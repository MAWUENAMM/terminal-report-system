-- The lock order matches close_term and reopen_term. Only the context check
-- needs elevated privileges. Writes remain subject to the staff member's RLS.
create or replace function private.require_report_context(learner_id uuid, notes jsonb)
returns void language plpgsql security definer set search_path='' as $guard$
declare school public.schools;
begin
  select * into school from public.schools where id=private.member_school() for share;
  if school.id is null or not exists (
    select 1 from public.academic_terms t where t.school_id=school.id
      and t.academic_year=school.academic_year and t.term=school.current_term
      and t.status='OPEN' and t.id=(notes->>'expected_term_id')::uuid
      and t.archive_revision=(notes->>'expected_revision')::integer
  ) then raise exception 'Term changed. Refresh and reopen the form.'; end if;
  perform 1 from public.students st where st.id=learner_id and st.school_id=school.id
    and st.class_id=(notes->>'expected_class_id')::uuid and st.status='ACTIVE' for share;
  if not found then raise exception 'Learner changed. Refresh and reopen the form.'; end if;
end $guard$;
revoke all on function private.require_report_context(uuid,jsonb) from public, anon;
grant execute on function private.require_report_context(uuid,jsonb) to authenticated;

-- Lock the expected term revision and learner placements before changing a
-- batch. Existing row policies and grading triggers still check every mark.
create or replace function public.save_assessment_drafts(
  expected_term_id uuid, expected_revision integer, drafts jsonb
) returns integer language plpgsql security invoker set search_path='' as $scores$
declare draft public.scores; saved integer;
begin
  if auth.uid() is null or coalesce(jsonb_array_length(drafts),0)=0 then
    raise exception 'Sign in and select marks to save.';
  end if;
  for draft in select * from jsonb_populate_recordset(null::public.scores,drafts) order by student_id loop
    perform private.require_report_context(draft.student_id,jsonb_build_object(
      'expected_term_id',expected_term_id,'expected_revision',expected_revision,
      'expected_class_id',draft.class_id));
    if not exists(select 1 from public.academic_terms t where t.id=expected_term_id
      and t.school_id=draft.school_id and t.academic_year=draft.academic_year and t.term=draft.term)
    then raise exception 'Marks belong to a different term.'; end if;
  end loop;
  insert into public.scores(school_id,student_id,class_id,subject_id,academic_year,term,
    sba_raw,exam_raw,subject_remark,descriptive_assessment)
  select d.school_id,d.student_id,d.class_id,d.subject_id,d.academic_year,d.term,
    d.sba_raw,d.exam_raw,coalesce(d.subject_remark,''),d.descriptive_assessment
  from jsonb_populate_recordset(null::public.scores,drafts) d order by d.student_id
  on conflict(student_id,subject_id,term,academic_year) do update set
    sba_raw=excluded.sba_raw, exam_raw=excluded.exam_raw,
    subject_remark=excluded.subject_remark, descriptive_assessment=excluded.descriptive_assessment;
  get diagnostics saved=row_count;
  if saved<>jsonb_array_length(drafts) then raise exception 'Some marks could not be saved.'; end if;
  return saved;
end $scores$;
revoke all on function public.save_assessment_drafts(uuid,integer,jsonb) from public,anon;
grant execute on function public.save_assessment_drafts(uuid,integer,jsonb) to authenticated;

-- Save attendance and both kinds of remarks atomically under the caller's RLS permissions.
create or replace function public.save_report_notes(learner_id uuid,notes jsonb) returns void language plpgsql security invoker set search_path='' as $$
declare s public.schools; existing public.remarks; c text; h text;
begin
 if auth.uid() is null then raise exception 'Sign in to continue.'; end if;
 perform private.require_report_context(learner_id,notes);
 select * into s from public.schools where id=private.member_school();
 if s.id is null then raise exception 'School access required.'; end if;
 -- Serialize edits to one learner so separate staff cannot overwrite each other's remarks.
 perform pg_advisory_xact_lock(hashtextextended(learner_id::text,0));
 if notes ? 'days_present' then
  insert into public.attendance(school_id,student_id,academic_year,term,days_present,total_days) values(s.id,learner_id,s.academic_year,s.current_term,(notes->>'days_present')::int,(notes->>'total_days')::int)
  on conflict(student_id,term,academic_year) do update set days_present=excluded.days_present,total_days=excluded.total_days;
  insert into public.affective_records(school_id,student_id,academic_year,term,conduct,interest,attitude,talents) values(s.id,learner_id,s.academic_year,s.current_term,notes->>'conduct',notes->>'interest',notes->>'attitude',notes->>'talents')
  on conflict(student_id,term,academic_year) do update set conduct=excluded.conduct,interest=excluded.interest,attitude=excluded.attitude,talents=excluded.talents;
 end if;
 select * into existing from public.remarks where student_id=learner_id and academic_year=s.academic_year and term=s.current_term;
 c=case when notes ? 'class_teacher_remark' then notes->>'class_teacher_remark' else existing.class_teacher_remark end;
 h=case when notes ? 'headteacher_remark' then notes->>'headteacher_remark' else existing.headteacher_remark end;
 if length(coalesce(c,''))>500 or length(coalesce(h,''))>500 then raise exception 'Remarks must be no longer than 500 characters.'; end if;
 if existing.id is null then
  insert into public.remarks(school_id,student_id,academic_year,term,class_teacher_remark,headteacher_remark) values(s.id,learner_id,s.academic_year,s.current_term,c,h);
 else
  update public.remarks set class_teacher_remark=c,headteacher_remark=h where id=existing.id;
 end if;
end $$;
revoke all on function public.save_report_notes(uuid,jsonb) from public,anon;
grant execute on function public.save_report_notes(uuid,jsonb) to authenticated;

-- Term closure: retain report snapshots for learners with current-term academic
-- activity even if they withdrew, transferred or graduated before closure.
-- No existing report is modified, and the term workflow remains unchanged.
create or replace function private.close_term()
returns integer
language plpgsql
security definer
set search_path=''
as $close$
declare s public.schools; a public.academic_terms; n integer; revision_number integer;
begin
 if auth.uid() is null or coalesce(private.member_role(),'') not in ('ADMIN','HEADTEACHER') then
   raise exception 'School leadership access required.';
 end if;
 select * into s from public.schools where id=private.member_school() for update;
 select * into a from public.academic_terms
 where school_id=s.id and academic_year=s.academic_year and term=s.current_term for update;
 if a.status is distinct from 'OPEN' then raise exception 'There is no open term to close.'; end if;
 revision_number=a.archive_revision+1;
 -- Keep old scores in the ledger, but use only current subjects for this revision.
 with eligible as materialized (
   select cl.id as class_id, sub.id as subject_id, to_jsonb(sub) as subject
   from public.classes cl join public.subjects sub on sub.school_id=cl.school_id and sub.active
   where cl.school_id=s.id and (
     exists(select 1 from public.class_subjects cs where cs.class_id=cl.id and cs.subject_id=sub.id)
     or (sub.level in ('ALL',cl.level) and not exists(
       select 1 from public.class_subjects cs where cs.class_id=cl.id))
   )
 ), ranked as (
   select sc.class_id, jsonb_agg(jsonb_build_object(
     'student_id',sc.student_id,'subject_id',sc.subject_id,'total',sc.total,'exam_raw',sc.exam_raw
   )) as scores
   from public.scores sc
   join public.students peer on peer.id=sc.student_id and peer.class_id=sc.class_id and peer.status='ACTIVE'
   join eligible e on e.class_id=sc.class_id and e.subject_id=sc.subject_id
   where sc.school_id=s.id and sc.academic_year=s.academic_year and sc.term=s.current_term
   group by sc.class_id
 )
 insert into public.report_archives(school_id,student_id,class_id,academic_year,term,revision,snapshot)
 select s.id,st.id,st.class_id,s.academic_year,s.current_term,revision_number,jsonb_build_object(
  'school',to_jsonb(s),'student',to_jsonb(st),'class',to_jsonb(c),
  'grading_version',1,
  'subjects',coalesce((select jsonb_agg(e.subject) from eligible e where e.class_id=c.id),'[]'::jsonb),
  'scores',coalesce((select jsonb_agg(to_jsonb(sc)) from public.scores sc
    join eligible e on e.class_id=sc.class_id and e.subject_id=sc.subject_id
    where sc.student_id=st.id and sc.class_id=c.id and sc.academic_year=s.academic_year and sc.term=s.current_term),'[]'::jsonb),
  'attendance',(select to_jsonb(att) from public.attendance att where att.student_id=st.id and att.academic_year=s.academic_year and att.term=s.current_term),
  'affective',(select to_jsonb(af) from public.affective_records af where af.student_id=st.id and af.academic_year=s.academic_year and af.term=s.current_term),
  'remarks',(select to_jsonb(r) from public.remarks r where r.student_id=st.id and r.academic_year=s.academic_year and r.term=s.current_term),
  'class_students',coalesce((select jsonb_agg(jsonb_build_object('id',st2.id)) from public.students st2 where st2.class_id=c.id and st2.status='ACTIVE'),'[]'::jsonb),
  'class_scores',coalesce(ranked.scores,'[]'::jsonb)
 ) from public.students st join public.classes c on c.id=st.class_id
 left join ranked on ranked.class_id=c.id
 where st.school_id=s.id and (
   st.status='ACTIVE' or
   exists(select 1 from public.scores sc where sc.student_id=st.id
     and sc.academic_year=s.academic_year and sc.term=s.current_term) or
   exists(select 1 from public.attendance att where att.student_id=st.id
     and att.academic_year=s.academic_year and att.term=s.current_term) or
   exists(select 1 from public.affective_records af where af.student_id=st.id
     and af.academic_year=s.academic_year and af.term=s.current_term) or
   exists(select 1 from public.remarks r where r.student_id=st.id
     and r.academic_year=s.academic_year and r.term=s.current_term)
 );
 get diagnostics n=row_count;
 update public.academic_terms set status='CLOSED',closed_at=now(),archive_revision=revision_number where id=a.id;
 insert into public.term_events(school_id,term_id,action,actor_name,actor_id,archive_revision)
 select s.id,a.id,'CLOSED',full_name,id,revision_number from public.school_users where id=private.member_id();
 return n;
end $close$;

-- Verify authorization at issuance time. Neither staff in another school nor
-- browser clients may forge a transcript with unrelated archive IDs.
create or replace function public.issue_student_transcript(
  p_student_id uuid,
  p_archive_ids uuid[]
) returns uuid
language plpgsql
security definer
set search_path=''
as $issue$
declare
  school_uuid uuid;
  recorded integer;
  issued uuid;
begin
  if auth.uid() is null or coalesce(private.member_role(),'') not in ('ADMIN','HEADTEACHER') then
    raise exception 'School leadership access required to issue a transcript';
  end if;
  school_uuid:=private.member_school();
  perform 1 from public.schools where id=school_uuid for share;
  if school_uuid is null or not exists(
    select 1 from public.students st where st.id=p_student_id and st.school_id=school_uuid
  ) then raise exception 'Student is not registered at your school'; end if;
  if p_archive_ids is null or cardinality(p_archive_ids)<1 or cardinality(p_archive_ids)>120 then
    raise exception 'Select at least one finalized term, up to 120';
  end if;
  select count(distinct id) into recorded
  from public.report_archives
  where id=any(p_archive_ids) and student_id=p_student_id and school_id=school_uuid;
  if recorded<>cardinality(p_archive_ids) then
    raise exception 'Unrecognized or duplicate archived reports';
  end if;
  if exists (
    select 1 from public.report_archives chosen
    where chosen.id=any(p_archive_ids) and exists(
      select 1 from public.report_archives newer
      where newer.school_id=chosen.school_id and newer.student_id=chosen.student_id
        and newer.academic_year=chosen.academic_year and newer.term=chosen.term
        and newer.revision>chosen.revision
    )
  ) then raise exception 'A newer corrected archive exists. Use the latest term revision.'; end if;
  if exists (
    select 1 from public.report_archives chosen
    where chosen.id=any(p_archive_ids) and not exists (
      select 1 from public.academic_terms t where t.school_id=chosen.school_id
        and t.academic_year=chosen.academic_year and t.term=chosen.term
        and t.status='CLOSED' and t.archive_revision=chosen.revision
    )
  ) then raise exception 'Only the current revision of a closed term can be issued.'; end if;
  insert into public.transcript_issuances(school_id,student_id,issued_by,archive_ids)
  values(school_uuid,p_student_id,auth.uid(),p_archive_ids)
  returning id into issued;
  return issued;
end $issue$;

revoke all on function public.issue_student_transcript(uuid,uuid[]) from public,anon,authenticated;
grant execute on function public.issue_student_transcript(uuid,uuid[]) to authenticated;

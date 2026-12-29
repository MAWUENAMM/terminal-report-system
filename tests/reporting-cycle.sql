-- Fictional class. Run on a disposable database after the migrations.
begin;
insert into public.schools(id,name) values ('a1000000-0000-4000-8000-000000000001','Reporting test');
insert into auth.users(id,email) values ('a2000000-0000-4000-8000-000000000001','reports@example.invalid');
insert into public.school_users(id,auth_user_id,school_id,full_name,email,role) values
 ('a2000000-0000-4000-8000-000000000001','a2000000-0000-4000-8000-000000000001',
  'a1000000-0000-4000-8000-000000000001','Test administrator','reports@example.invalid','ADMIN');
insert into public.classes(id,school_id,name,level,academic_year) values
 ('a3000000-0000-4000-8000-000000000001','a1000000-0000-4000-8000-000000000001','Grade 9','JHS','2026/2027');
insert into public.academic_terms(id,school_id,academic_year,term) values
 ('a6000000-0000-4000-8000-000000000001','a1000000-0000-4000-8000-000000000001','2026/2027',1);
insert into public.subjects(school_id,name,display_order)
select 'a1000000-0000-4000-8000-000000000001',subject,n
from unnest(array['English Language','Mathematics','Science','Social Studies','ICT','Music','Former','Inactive'])
with ordinality s(subject,n);
insert into public.class_subjects(school_id,class_id,subject_id)
select school_id,'a3000000-0000-4000-8000-000000000001',id from public.subjects
where school_id='a1000000-0000-4000-8000-000000000001';
insert into public.students(school_id,admission_number,first_name,last_name,gender,class_id)
select 'a1000000-0000-4000-8000-000000000001','TEST00'||n,'Learner','Example','F','a3000000-0000-4000-8000-000000000001'
from generate_series(1,3) n;

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"a2000000-0000-4000-8000-000000000001","role":"authenticated"}',true);
select public.save_assessment_drafts('a6000000-0000-4000-8000-000000000001',0,
  (select jsonb_agg(jsonb_build_object('school_id',st.school_id,'student_id',st.id,'class_id',st.class_id,
   'subject_id',sub.id,'academic_year','2026/2027','term',1,'sba_raw',0,'exam_raw',
   case when st.admission_number='TEST001' then 68
        when st.admission_number='TEST002' and sub.display_order>2 then 67 else 100 end))
   from public.students st cross join public.subjects sub));
delete from public.class_subjects where subject_id=(select id from public.subjects where name='Former');
update public.subjects set active=false where name='Inactive';
update public.students set status='WITHDRAWN' where admission_number='TEST003';

do $$
declare learner uuid; copy jsonb; first_version uuid; next_version uuid;
begin
  select id into strict learner from public.students where admission_number='TEST001';
  perform public.close_current_term();
  select id,snapshot into strict first_version,copy from public.report_archives where student_id=learner;
  if jsonb_array_length(copy->'class_students')<>2 or jsonb_array_length(copy->'class_scores')<>12
    or jsonb_array_length(copy->'subjects')<>6 or jsonb_array_length(copy->'scores')<>6
    or (select count(*) from jsonb_array_elements(copy->'class_scores') peer
          where (peer->>'exam_raw')::numeric=68)<>6
  then raise exception 'Unexpected Grade 9 archive roster, subjects or exam scores'; end if;
  if (select count(*) from public.scores)<>24 then raise exception 'Original marks were lost'; end if;
  perform public.issue_student_transcript(learner,array[first_version]);
  perform public.reopen_term('a6000000-0000-4000-8000-000000000001','Review Grade 9 exam score');
  begin
    perform public.issue_student_transcript(learner,array[first_version]);
    raise exception 'An open term was issued';
  exception when others then
    if sqlerrm not like 'Only the current revision%' then raise; end if;
  end;
  update public.scores set exam_raw=69 where student_id=learner
    and subject_id=(select id from public.subjects where name='Mathematics');
  perform public.close_current_term();
  select id into strict next_version from public.report_archives where student_id=learner and revision=2;
  perform public.issue_student_transcript(learner,array[next_version]);
  if (select snapshot from public.report_archives where id=first_version)<>copy
    or not exists(select 1 from public.report_archives a, jsonb_array_elements(a.snapshot->'class_scores') peer
      where a.id=next_version and (peer->>'exam_raw')::numeric=69)
  then raise exception 'Corrected version or original archive incorrect'; end if;
end $$;
rollback;

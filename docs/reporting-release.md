# Reporting and communications release

The first 32 files use the pilot database's recorded versions in order. The 22 timestamp changes below keep the previous SQL bodies intact. Two other local migrations already had conditional checks for an optional legacy helper. They remain in place for fresh installs. Do not run the renamed migrations again on an existing installation.

## Checks before rollout

1. Rebuild a disposable database from the migrations, run the SQL tests and run the application checks in the README. Use a development project with fictional learners for integration testing.
2. Verify the target project and recovery point. Inspect `supabase migration list` and `supabase db push --dry-run` for that target. The pilot recorded this release as `20261229172451_align_term_reports_and_transcripts.sql`. If a different installation has any former versions, stop and compare the recorded statements and schema before reconciling its history. Never run an automatic history repair from this table.
3. Coordinate the database migration, the `guardian-messages` Edge Function and the application release in one maintenance window. The new score page calls `save_assessment_drafts`. Attendance and remark saves require the expected term, revision and class. Ask staff to finish drafts first and reload after release. Old attendance forms will be rejected. Keep SMS live settings unchanged.
4. Use isolated checks for editing marks, learner changes, close and reopen, transcript issuance, a lost payment response and interrupted SMS. Check preview configuration before promoting. Avoid test submissions on the live school.
5. If a deployment fails, pause writes and deploy a compatible application and function pair. Reverting the app alone leaves old attendance forms incompatible. Preserve archive revisions and issuance history during any corrective database migration.

A reopened term is unavailable for new transcripts. Existing copies remain visible. New archives include raw peer exams. In earlier Grade 9 reports a missing rank means that the original peer exam marks are unavailable. Do not infer them from weighted totals.

## Migration versions

| Previous local | Pilot and current local | Migration |
|---|---|---|
| 20260928192500 | 20260928183913 | student_profiles_and_school_branding |
| 20261027190000 | 20261031073811 | accountant_finance_foundation |
| 20261027215500 | 20261031073819 | finance_fee_student_scope |
| 20261028060000 | 20261031073823 | item_payments_and_corrections |
| 20261031120000 | 20261031164447 | central_payment_sms |
| 20261031144947 | 20261031164449 | sms_payment_student_name_and_method |
| 20261031153011 | 20261031164452 | sms_custom_payment_recipient_and_credit_estimate |
| 20261031153447 | 20261031164454 | sms_extra_recipient_reason_not_null |
| 20261031175028 | 20261031175524 | repeatable_sms_test_outbox |
| 20261031175113 | 20261031175528 | fix_sms_test_phone_pattern |
| 20261120110000 | 20261120205101 | ark_academy_school_sender_routing |
| 20261120175000 | 20261120205125 | guardian_sms_contacts_and_drafts |
| 20261120175100 | 20261120205128 | guardian_sms_activation_gate |
| 20261120175200 | 20261120205131 | guardian_sms_phone_optout_guard |
| 20261120213000 | 20261120212639 | guardian_school_operational_sms |
| 20261120222000 | 20261120224406 | long_term_student_history_transcripts |
| 20261121163000 | 20261121163749 | sba60_next_term_date |
| 20261121172000 | 20261121165958 | fix_school_settings_new_column_grants |
| 20261123152000 | 20261123144521 | term_attendance_days |
| 20261123160000 | 20261123144524 | controlled_learner_erasure |
| 20261123173000 | 20261123175245 | grade9_exam_only_100_percent |
| 20261126163000 | 20261126173146 | early_years_descriptive_assessment |

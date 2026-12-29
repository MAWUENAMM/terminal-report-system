# EduReport — school workspaces

A working pilot for Ghanaian basic schools, built with Next.js 16, React 19, Supabase Auth/Postgres and PDF reports. The green and gold presentation design is retained. School records are shared through Supabase; the former browser-only store and public demo credentials have been removed.

## Accounts and responsibilities

| Account                | Access                                                                                                                     | Who grants it                                                                              |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Platform Administrator | Create/edit schools, review requests, activate/deactivate workspaces, reversible deletion/restoration and platform history | Database-controlled platform operator permission                                           |
| Administrator          | School settings, staff accounts, learner register/imports, classes, subjects, assignments, marks and terms                 | Platform owner creates the first school administrator; an administrator can add colleagues |
| Headmaster             | Learner register/imports, classes, school-wide reports, headmaster remarks and term management                             | School administrator                                                                       |
| Class teacher          | Marks, attendance, class remarks and reports for assigned classes                                                          | School administrator assigns the class                                                     |
| Accountant | Fees, balances, payments, receipts, sales and corrections | School administrator |
| Subject teacher        | Marks for assigned class/subject combinations                                                                              | School administrator assigns the subject and class                                         |

One staff account can also hold teaching assignments beyond its primary role. The platform owner has a separate, database-controlled permission for reviewing new school requests and managing the Schools directory; being a school administrator alone does not grant it. Staff cannot grant themselves roles through their profile or Auth metadata.

Share generated initial passwords privately. Staff must replace them before opening the school workspace. The **Forgot password** link uses Supabase Auth email recovery through `/auth/recovery` and `/update-password`. Configure the site's redirect URLs and email delivery for each environment. School administrators can also reset staff passwords.

## Main workflows

1. A representative submits **Request school access**. The platform owner reviews the representative, approves the request and privately gives the first administrator their account details.
2. The administrator creates staff and subjects and assigns subject teachers. Administrators and headmasters can create/edit classes, assign class teachers, and manage learner registration and imports. Subjects can be restricted to KG, Primary, JHS or all levels.
3. Register learners or import CSV/Excel `.xlsx`. Download the template from Students. Create the referenced classes first. Admission numbers must be unique within a school; format numeric identifiers as text in Excel to preserve leading zeros. Preview errors must be resolved before saving. Each import is one atomic database operation, limited to 1,000 learners and 2 MB.
4. Use the SBA maximum and percentage weights in the school's settings. Exam marks are out of 100. Grade 9 uses raw exam marks and the school mock scale. The aggregate uses four core subjects and the two best electives. Smaller complete aggregates rank higher. Crèche and nursery classes use descriptive assessments.
5. Class teachers enter attendance and their remarks. Headmasters add their own remarks without overwriting the teacher's. Download PDFs from Reports & attendance.
6. Leadership checks completeness, then types `CLOSE` to close a term. Records become read-only and report snapshots preserve school details, learner placement and results. Start a later term to get empty mark sheets while keeping learners and assignments. If closure was accidental, administrators and headmasters can reopen the most recent closed term before a later term has started, giving a reason and typing `REOPEN`. Learner class placement must still match the closed term. Reclosing creates a new numbered report version; every earlier snapshot remains available in Report archive. Term activity records the actor and reopening reason. Archived snapshots are loaded individually when downloaded.

Use **Withdraw** to retain a learner's history and **Restore** to return them to the active list. Administrators have a separate permanent erasure workflow that requires the exact admission number and can remove academic history. Attached financial records block erasure. Review the retention policy before using it.

Administrators and accountants can charge fees, take payments, allocate receipts and record item sales. Confirm the selected learner and amount before posting. After an interrupted operation, check the ledger before starting a new transaction. For guardian SMS, review recipients and provider records in Message history. Continue only queued recipients. Processing and unknown results require separate reconciliation.

Public totals come from a dedicated aggregate table. Public visitors cannot read learners, staff or requests. The landing page and open workspaces refresh on focus and every 30 seconds; a save refreshes the current workspace immediately. Totals include the explicitly labelled demonstration school.

## Platform school management

Platform Administrators open **Schools** in the sidebar. Existing approved schools appear automatically, with contact details, administrator contacts and learner/class/staff counts. Search and status filters use pages of 25 schools.

- **Add school** creates an isolated workspace, its first administrator and initial academic term. Choose Active or Inactive during creation. Save the initial credentials for private handover; no email is sent. Approval through School requests uses the same transaction for the school, membership, term, audit event and approval update.
- **Edit details** changes school identity/contact information. It does not change staff sign-in emails, grading rules or academic history.
- **Deactivate** requires a reason and blocks school data reads/writes through live database membership checks, including existing JWTs. The Edge Function also rejects school staff operations. Signed-in users see an inactive-workspace page on the next refresh (up to 30 seconds); they can still replace an initial password. Reactivation restores each staff member's previous permissions, respecting individually inactive accounts.
- **Delete school** requires its exact name and a reason. This is a reversible deletion: the school leaves the current directory and staff lose access, but accounts, learners and reports remain stored. Find it under **Deleted**, choose **Restore**, then **Activate** when ready. There is no permanent purge button.
- **History** shows the latest 50 platform changes and their actor, time and reason. Existing schools begin with an empty history. Direct audit writes/deletion are denied, including to platform operators.

Platform authority is independent of school activation, so suspending the owner's own school does not lock them out of Schools or School requests. It still blocks that school's academic data. Public totals include only active, nondeleted schools and their classes/active learners. No existing school's status is changed by the migration.

## Local development

Use Node.js 24.x, npm and Chrome. Run `npm ci` in the repository root. Copy `.env.example` to `.env.local` and set both values from an isolated development project.

- `NEXT_PUBLIC_SUPABASE_URL` is the development project's API URL.
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` is the matching browser key.

The app has no default database. Without both settings public pages remain available, and sign-in and form submission are unavailable. Keep secret and service-role keys out of browser variables. Restart development or rebuild after changing the settings. Use fictional data and keep paid messaging disabled during testing.

Run `npm run dev` for development. Stop the development server before running the production checks.

```sh
npm run lint
npm test
npm run build
npm run test:browser
```

The browser suite starts the production build on loopback. Dashboard tests use local adapters. The database job in [the pull request checks](.github/workflows/review.yml) rebuilds a disposable Supabase instance and runs the SQL suites.

## Database and privileged account operations

The migration directory follows the pilot's recorded timestamps. [Review the release instructions](docs/reporting-release.md) before applying changes to an existing project. Never replay the renamed history.

`supabase/functions/school-admin/index.ts` handles account creation, password setup/reset and approved school provisioning. It uses Supabase's built-in server-only service credentials. Deploy it as `school-admin` with gateway JWT verification disabled: the function explicitly validates bearer tokens with Auth `getUser`, checks the live staff profile, and restricts each action. The initial bootstrap action instead requires a hashed, expiring, one-use setup token and refuses to run once a platform operator exists.

For a fresh project's first owner, create a cryptographically random setup token **outside source control**, store its SHA-256 hash, the intended owner email and a short expiry in `private.setup_tokens`, then call `school-admin` with `action: bootstrap`, the owner's name, school name and `x-setup-token`. Save the returned initial password privately and delete the raw setup token. The existing project is already bootstrapped.

Authenticated data operations use the user's Supabase session and Row Level Security. Policies enforce school, class and subject boundaries independently of navigation. Database triggers validate score ranges, attendance, subject levels, same-school relationships, term locks and separate remark ownership. Deactivating a staff profile removes its data permissions. School records cannot be accessed until initial password setup is complete. Report archives are immutable to application users.

## Verification and deployment

- `tests/core.test.ts`: grade boundaries, ranking ties, import identifiers, duplicates and invalid files.
- `tests/permissions.sql`: transaction-scoped role, school isolation, forbidden mutations, attendance validation, password setup/deactivation and term/archive tests. Run with a database administrator; it rolls back every fixture. Do not remove the final rollback.
- `tests/platform-schools.sql`: platform-only creation/editing, activation, suspension, reversible deletion, restoration, audit integrity and existing-token restrictions. Also fully rolled back.
- `tests/school-admin.test.ts`: Edge handler authorization and provisioning/cleanup checks with controlled Auth/database adapters, without live credentials.
- `tests/public.spec.ts`: desktop/mobile public navigation and protected route smoke checks using Playwright. `npm run test:browser` requires a running production build's browser dependencies; the config starts the app automatically.
- `docs/verification.md`: checks performed for this implementation and remaining visual verification limits.

The GitHub-connected Vercel project builds with `npm run build`. Set the two public Supabase variables separately in each preview and production environment. Supabase migrations and Edge Functions are released separately.

## Pilot boundaries

Review grading rules, report wording and retention with each school. Check incomplete reports before closure and keep independent backups. Automatic promotion and institution-specific grading scales are outside this pilot. Free hosting/database quotas and availability still apply.

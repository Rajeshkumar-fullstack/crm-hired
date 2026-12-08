# HireIQ · AI Recruitment CRM · frontend for modules M1–M6

**Owner:** Hari Prakash (frontend) · **Backend pair:** Vignesh

**Stack:** Vite 8 · React 19 · Tailwind CSS 4 (`@tailwindcss/vite`) · React Router 7 · Axios · Bootstrap Icons · Recharts 3 · MediaPipe (face detection in the browser) · `@simplewebauthn/browser` (passkeys) · Monaco editor (`@monaco-editor/react` + `monaco-editor`, Round 2 only) · oxlint

| Module | What is in it |
|---|---|
| **M1** Login, users, roles, settings | Staff / candidate / client sign-in (password + passkey, passkey only, authenticator code), first-time setup code, 30-minute idle timeout, dashboard, notifications, header search, reports, settings (company, users, roles & permissions, templates, integrations, notifications, audit log, subscription), Azure Marketplace welcome |
| **M2** Jobs and career page | Jobs list, create / edit with AI description and screening weights, HR approval (with agency-client approval), job status (hold / reopen / close), bulk CV upload, public career page, apply (details → CV → passkey), candidate portal home |
| **M3** Candidates and AI screening | Candidates and talent pool, add candidate, explainable AI match, override with reason, fake-CV review, compare, shortlist board, blind mode |
| **M4** Aptitude test and proctoring | Question bank, test builder, proctored test, report, integrity review |
| **M5** Scheduling and AI interview | Interview calendar, availability, slot picker, AI interview room, scorecard |
| **M6** Round 2 coding and practical tests | Assessment library by role, preview and "Send to candidate", coding test instructions, Monaco code editor with Run and Submit, debugging, real-time problem and project task (GitHub link or zip), Round 2 results and report (test cases, code, plagiarism, AI evaluation, copy-paste / tab-switch log), plagiarism review with reason |
| **Client portal** (agency clients) | Shared candidates with scores and reports, approve for HR interview or reject with a comment, comments, raise job requests, approve the job, offers & joinings |

Offers, onboarding (M7) and the chatbot belong to other teams; their staff menu items are greyed out. The client portal here covers the client workflow from the requirements (section 4A and "Client portal flow"), so the M7 team can build on it.

**All demo data is fictional.**

## Run it

```bash
npm install
cp .env.example .env      # VITE_USE_MOCK=true works with no backend
npm run dev               # http://localhost:5173
npm run build             # production build in dist/
npm run preview           # serve the production build
npm run lint              # check the code (oxlint)
```

Needs Node.js 20.19+ or 22.12+ (Vite 8). Camera, microphone and screen share only work on `localhost` or `https://`. Use Chrome or Edge on a laptop.

The mock backend keeps its data in page memory. A full page reload resets every change to the demo data; moving around inside the app keeps it.

## Demo accounts (fictional)

Password for every account: **`Demo@1234`** · authenticator code: **`246810`** · in the passkey sheet press **Use passkey**.

| Who | Email | What they see |
|---|---|---|
| Admin | rohan.desai@hireiq.in | Everything, including Settings changes and "End the test" |
| HR Manager | nisha.kapoor@hireiq.in | Approves jobs, overrides AI, reviews tests, changes Pass/Fail; Settings read-only |
| Recruiter | kiran.rao@hireiq.in | Own jobs and their candidates; no approve |
| Interviewer | karthik.m@hireiq.in | Only the candidates and interviews assigned to them |
| Management | farah.zaidi@hireiq.in | Dashboard, reports, read-only views |
| Client (Nova Bank) | meena.iyer@novabank.example | Client portal: Nova Bank's jobs and the candidates shared with Nova Bank |
| Other company (must be refused) | daniel.mathew@contoso.example | Can't sign in to the Zenith Tech workspace |

Candidates (portal at `/portal/login`):

| Email | State | Link in the portal |
|---|---|---|
| priya.s@mail.com | Waiting for client approval | — |
| aisha.k@mail.com | Aptitude invited | test `/test/demo-token` |
| ravi.n@mail.com | Aptitude invited | test `/test/demo-2` |
| anil.k@mail.com | Aptitude invited (Admin set "End the test") | test `/test/demo-terminate` |
| divya.m@mail.com | Aptitude passed → pick Round 1 time | `/interview/r1-divya` |
| mohammed.j@mail.com | Round 1 booked | `/interview/r1-javed` |
| karan.s@mail.com | Missed Round 1 → one more slot | `/interview/r1-missed` |
| farhan.a@mail.com | No-show | `/interview/r1-noshow` |
| sameer.k@mail.com | Test flagged, waiting for review | `/interview/r1-30` after HR marks the test Valid |
| asha.t@mail.com | Round 1 passed → coding test | `/round2/r2-asha` |
| nandini.d@mail.com | HR interview booked (can change the time once) | `/portal/interviews` |
| ravi.s@mail.com | Offer waiting: accept with passkey or reject | `/portal/offers` |
| ritu.s@mail.com | Offer expired | `/portal/offers` |
| arjun.m@mail.com | Offer accepted → upload documents, one rejected by HR | `/portal/documents` |

Setup codes: **K7Q4-29XM** (Manoj Singh, Recruiter, valid) · **P3X8-M2KD** (Ananya Bose, expired) · **C9L2-7QWE** (Rahul Bhat, Orbit Labs client).

A test or interview link opens only for the signed-in candidate it belongs to.

## Manual test scenarios (synthetic data)

Run `npm run dev` and follow each one from a fresh page load.

1. **Sign in and roles.**
   1. Open `/`. You land on "Welcome back" with the Staff / Candidate / Client tabs.
   2. Sign in as `nisha.kapoor@hireiq.in` with a wrong password: you see "Email or password is wrong".
   3. Sign in with `Demo@1234`, then press **Use passkey**. You land on the Dashboard (KPIs, hiring funnel, AI insights, recent candidates).
   4. Sign out and sign in as `daniel.mathew@contoso.example`: refused.
2. **First-time setup.**
   1. Open `/setup` and enter `P3X8-M2KD`: "expired".
   2. Enter `K7Q4-29XM`: shows Manoj Singh.
   3. Set a password with 10+ characters, a capital letter and a number.
   4. Add a passkey, then **Finish setup** and **Open HireIQ**: you're signed in as Recruiter.
3. **Admin: users, permissions, audit.**
   1. As Rohan, go to Settings → Users → **Add user** (Interviewer). You get a one-time code in `XXXX-XXXX` form, and the user is listed as "Setup pending".
   2. Roles & permissions → Interviewer: untick "Aptitude tests & questions: Read" → **Save permissions**.
   3. The Audit log shows `role_permissions.update` and the new user.
4. **Templates carry links only.** In Settings → Templates, type "your OTP is 1234" in a message: an alert appears and **Save template** is disabled. Replace it with a `[portal_link]` message: "Template saved".
5. **Access limits.**
   1. As Nisha, Settings is "View only".
   2. As `karthik.m@hireiq.in` (Interviewer) there is no Settings menu. `/settings/users` shows "You don’t have access", and **Request access** sends a note to the Admin.
   3. `/candidates` lists only Mohammed Javed and the other assigned candidates (no Kavya Raman).
6. **Create and approve a job.**
   1. As Kiran, go to Jobs → **Create job**: title, location, 3 skills, **✦ Write with AI**.
   2. Set the Skills weight to 50: "Weights must add up to 100 (now 110)" and sending is blocked. Set it back to 40 → **Send for HR approval**.
   3. As Nisha, open the job from the "pending" tab → **Send back**. The comment needs 10+ characters; the job returns to Draft with the comment.
   4. `/jobs/3/approve` (AI/ML Engineer, agency job) shows "Nova Bank approved" → **Approve & publish**: the job is Open.
7. **Job status and bulk upload.**
   1. `/jobs/9` → **Put on hold** (reason required) → **Reopen**.
   2. `/jobs/2` → **Upload CVs** with 2 PDFs/Word files and 1 PNG: "2 CVs uploaded · AI screening started · 1 skipped".
8. **Career page and apply.**
   1. Signed out, open `/careers`: on-hold and draft jobs are not listed. Search "Django".
   2. Apply to Senior React Developer as a new person (name, email, 10-digit mobile, strong password → CV PDF + consent → passkey → **Submit application**). You land in the portal with "Application sent".
   3. Applying again to the same job: "already applied".
   4. Applying while signed in to a second job: "linked to your existing profile".
   5. Signed out with `priya.s@mail.com`: "You already have a candidate account… sign in".
9. **Screening.**
   1. As Nisha, go to Candidates → Status "Recruiter review": shows Kavya Raman (55%), Pranav Shetty (56%), Deepak Rawat (49%) and Imran Sheikh (55%).
   2. Open Kavya → **Override AI** → Shortlist. The reason needs 10+ characters → "Overridden by Nisha Kapoor", and it's in the audit log.
   3. Fake CV: on the banner open Applicant #1121 (91% same text). **Mark genuine** needs a note.
   4. **Add candidate** (Referral) → the profile opens with its AI match.
10. **Profile, compare, board, blind mode.**
    1. `/candidates/1001` (Priya): timeline, matched / missing skills, CV evidence, how the score is made (40/25/15/10/10), Hire Confidence PDF.
    2. `/candidates/compare?ids=1001,1011,1020` shows a Top match.
    3. `/board/1`: **Move** on Varun Reddy sends the test link. Vikram Nair → Share to client.
    4. `/candidates?job=7` (Full Stack, blind): unshortlisted names show as "Candidate #xxxx".
11. **Aptitude test (M4).**
    1. Sign in as `ravi.n@mail.com`. In the portal, **Take your aptitude test** opens Device checks (camera, mic, screen, face, consent).
    2. In the test, switch tab 3 times: warning 1 → final warning → paused for review.
    3. While signed in as Ravi, `/test/demo-terminate` says "belongs to another candidate".
12. **Integrity review → Round 1 (M4 → M5).**
    1. As Nisha, go to Proctoring → Sameer Khan (66%) → **Valid** with a reason → **Save · move to Round 1**.
    2. Interviews shows Sameer under "Waiting for the candidate to pick a slot".
    3. Sign in as `sameer.k@mail.com` and book `/interview/r1-30`. The booking appears on the calendar (it may be next week).
13. **AI interview (M5).**
    1. Sign in as `divya.m@mail.com`. **Pick your interview time** → book → portal shows "Round 1 scheduled".
    2. **Join interview** → checks + consent → answer by typing. A very short answer gets a follow-up.
    3. "Interview finished" shows no score.
    4. As Nisha, the calendar entry opens a scorecard with weighted scores, evidence and the recording.
    5. HR override of Pass/Fail needs a 10+ character reason.
14. **Reports and session.**
    1. As `farah.zaidi@hireiq.in`, open Reports: time to hire, source quality, recruiter performance, cost per hire. Filter by Source. **Export Excel** downloads a CSV.
    2. Leave the app idle for 30 minutes (or edit `last` in `localStorage['hireiq-session']`): "Your session has ended".
15. **Client portal.**
    1. Sign in as `meena.iyer@novabank.example` (Client tab). You land on Candidates: Priya Sharma waits for you; Approved lists Meera, Arjun and Anita. No phone numbers or emails are shown.
    2. Open Priya → scores (aptitude + integrity, Round 1, Round 2), AI match evidence, Hire Confidence → add a comment → **Approve for HR interview**.
    3. Job requests → **Review & approve** Mobile Developer (Flutter). As Nisha, `/jobs` → that job → Approve shows "Nova Bank approved" and can be published.
    4. **Raise job request** (title, location, experience, salary, skills). As `kiran.rao@hireiq.in`, Jobs shows "Client job requests" → **Create job from request** opens a prefilled job form.
    5. As Kiran, `/board/1` → Vikram Nair → **Share to client**. As Meena, **Reject** needs a 10+ character comment; staff see the reason on Vikram's profile.
    6. Offers & joinings shows Arjun Mehta: offer accepted with the joining date.
    7. Opening `/dashboard` as a client sends you to the staff sign-in; another client's candidate shows "Not found".
16. **Round 2 coding test (M6).**
    1. Sign in as `asha.t@mail.com` → **Take your coding test (Round 2)**. **Start the test** stays disabled until the rules box is ticked.
    2. Task 1: **Run** on the starter code fails both sample tests. Write a solution (for example a `Map` with `get(...) ?? 0`) → **Run** shows 2/2 → **Submit task**.
    3. Task 2 (debugging): **Run** fails ("page 1 shows 11–20"). Remove a `)` → **Run** shows "The code didn’t compile". Fix it to `(page - 1) * size`; the toolbar shows **Saved**.
    4. Task 3 (project): `github.com/x` keeps **Save link** disabled; a `.txt` file is refused; `https://github.com/you/jobs-list` → "Saved for this task".
    5. Switch to another browser tab and back: "You left the test tab 1 time". **Finish test** lists the tasks not yet submitted → **Finish and submit all** → the portal shows "You passed Round 2".
    6. Every run says "Demo mode: … not a real Judge0 run". The mock never runs code.
17. **Round 2 review (M6).**
    1. As `kiran.rao@hireiq.in`: Assessments → **Round 2 library**. Filter by role (Java → 1), by task type (Project → 5), or search `zzz` → **Clear filters**.
    2. Open React frontend developer → **Send to candidate** → Asha (Matches role) → "Round 2 link sent".
    3. **Round 2 results** → **Needs review** → Rohan Kapoor: 100% plagiarism match, paste and tab-switch log, AI evaluation marked "Recommendation".
    4. **Review the match** → Copied needs a reason of 10+ characters → Rohan is Rejected with the reason. (Reload first, then as `nisha.kapoor@hireiq.in` choose **Own work**: the score stands and he passes Round 2.)
    5. As `aditi.rao@hireiq.in` (Interviewer), only Rohan (assigned) is listed and there is no review button. As `farah.zaidi@hireiq.in`, the report opens read-only and the library says "You don’t have access".
18. **Phone.** At 390 px wide, the staff pages show the bottom bar (Home · Jobs · Candidates · More) and nothing scrolls sideways.

## Pages and routes

### M1
| Page | Route | Who |
|---|---|---|
| Sign in (staff / candidate / client) | `/login?as=staff\|candidate\|client` | Everyone |
| Candidate login (inside the career site) | `/portal/login` | Candidates |
| First-time setup code | `/setup` | New staff / client users |
| Session ended | `/session-ended` | After 30 idle minutes |
| Dashboard | `/dashboard` | `reports.read` |
| Notifications | `/notifications` | All staff |
| Reports | `/reports` | `reports.read` |
| Settings: company, users, roles, templates, integrations, notifications, subscription | `/settings/*` | `users.read` (edit: Admin) |
| Audit log | `/settings/audit` | `audit.read` |
| Azure Marketplace welcome | `/marketplace?token=…` | New subscriber |
| Client portal: candidates, candidate, job requests, raise request, offers & joinings | `/client`, `/client/candidates/:id`, `/client/jobs`, `/client/jobs/new`, `/client/offers` | Client users (own company only) |

### M2
| Page | Route | Who |
|---|---|---|
| Jobs list | `/jobs` | `jobs.read` (Recruiter: own jobs) |
| Job detail (status, blind mode, bulk upload) | `/jobs/:id` | `jobs.read` |
| Create / edit job | `/jobs/new`, `/jobs/:id/edit` | `jobs.create` / `jobs.update` |
| Approve or send back | `/jobs/:id/approve` | `jobs.approve` (HR Manager, Admin) |
| Career page, job, apply | `/careers`, `/careers/jobs/:id`, `/careers/jobs/:id/apply` | Public |
| Candidate portal home | `/portal` | Signed-in candidate |
| Candidate: tests and interviews, offers, joining documents, profile | `/portal/interviews`, `/portal/offers`, `/portal/documents`, `/portal/profile` | Signed-in candidate |

### M3
| Page | Route | Who |
|---|---|---|
| Candidates and talent pool | `/candidates` | `candidates.read` |
| Profile | `/candidates/:id` | `candidates.read` |
| Compare | `/candidates/compare?ids=…` | `candidates.read` |
| Override AI | `/candidates/:id/override` | `screening.override` |
| Fake-CV list and review | `/candidates/fake-cv`, `/candidates/fake-cv/:id` | `screening.override` |
| Shortlist board | `/board`, `/board/:jobId` | `candidates.update` |

### M4
| Page | Route | Who |
|---|---|---|
| Question bank | `/assessments/questions` | Admin, HR Manager, Recruiter |
| Tests list, test builder | `/assessments/tests`, `/assessments/tests/new`, `/assessments/tests/:testId` | Admin, HR Manager, Recruiter (Interviewer read-only) |
| Results | `/assessments/results` | Admin, HR Manager, Recruiter |
| Pre-check, live test, submitted | `/test/:token`, `/test/:token/live`, `/test/:token/submitted` | The candidate the link belongs to |
| Test report | `/assessments/reports/:attemptId` | Recruiter, HR Manager |
| Review queue, integrity review | `/proctoring/review`, `/proctoring/review/:attemptId` | Recruiter, HR Manager |

### M5
| Page | Route | Who |
|---|---|---|
| Interview calendar | `/interviews` | `interviews.read` |
| Interviewer availability | `/interviews/availability` | Staff (Interviewer: own row only) |
| Scorecard | `/interviews/scorecards/:id` | Staff (Management: no recording) |
| Slot picker, consent, AI room, finished | `/interview/:token`, `/consent`, `/live`, `/done` | The candidate the link belongs to |

### M6
| Page | Route | Who |
|---|---|---|
| Round 2 library, assessment preview | `/assessments/round2`, `/assessments/round2/library/:id` | `assessments.read` (Send: `interviews.create`) |
| Round 2 results, report | `/assessments/round2/results`, `/assessments/round2/results/:id` | `interviews.read` (Interviewer: assigned only; review: Recruiter, HR, Admin) |
| Instructions, coding test, submitted | `/round2/:token`, `/live`, `/done` | The candidate the link belongs to |

## Folder structure

```
src/
  App.jsx                  top-level routes: public, staff, candidate layouts
  api/client.js            Axios instance (JWT header, readable error text)
  api/coreApi.js           M1–M3 API calls       · api/coreMock.js + api/store.js  fictional M1–M3 backend
  api/m4Api.js             M4 API calls          · api/mock.js                      fictional M4 backend
  api/m5Api.js             M5 API calls          · api/m5Mock.js                    fictional M5 backend
  api/m6Api.js             M6 API calls          · api/m6Mock.js                    fictional M6 backend (demo judge, never runs code)
  layout/                  StaffLayout (sticky sidebar, header search, bell, phone bar), CandidateLayout,
                           PublicLayout (career site), useSession (idle timeout, permission refresh)
  shared/auth.js           session, can('module.action'), 30-minute idle rule
  shared/permissions.js    role names and permission aliases
  shared/passkey.js        WebAuthn helpers (demo passkeys in mock mode)
  shared/components/       Allow, Load, NoAccess, StateView, PasskeySheet, Timer, MediaPermission,
                           WeekCalendar, DateStrip, ByPath, ui
  shared/hooks/useLoad.js  data loading (newest request wins)
  shared/utils/            time, IST, money and date helpers
  modules/m1 … m6/         pages, components and routes for each module
```

## Rules built in (frontend side)

- **Sign-in (3A).** No OTP by SMS, email or WhatsApp, ever. Sign-in is a password plus passkey, a passkey alone, or an authenticator code as backup. You're signed out after 30 idle minutes. Users of another company are refused.
- **Roles (4A).** Menus, buttons and pages follow the role's permissions from `/auth/me/`. A page the role can't open shows "You don’t have access" with **Request access**. The API checks everything again.
- **Templates.** Messages may carry links only. OTPs, passwords and scores are refused.
- **Jobs.**
  - Draft → Pending approval → Open, plus On hold, Closed, and Sent back with a comment of at least 10 characters.
  - Agency jobs need the client's approval recorded before HR can publish.
  - Screening weights must add up to 100.
- **Apply.**
  - The same email or mobile can't apply to the same job twice.
  - An existing candidate must sign in first; the new application then links to their profile. Nobody can apply into someone else's account.
  - CVs must be PDF or Word up to 5 MB, and consent is required.
- **Screening (6.1).**
  - Score weights: skills 40, experience 25, projects 15, qualification 10, other 10.
  - 60% or more → Shortlisted and the test link goes out. 40–59% → Recruiter review. Under 40% → Not qualified.
  - An override needs a reason of 10+ characters and is audit-logged.
  - A flagged fake CV waits for a human decision.
  - Blind mode hides names until the candidate is shortlisted.
- **M4.** See "How proctoring works" below. A test above the pass mark and cleared (no flags, or reviewed Valid) creates the Round 1 invite.
- **M5.**
  - Round 1 has 8–12 questions. A short answer gets one follow-up (at most 3).
  - Weights: technical 35, problem solving 25, practical 20, communication 10, confidence 10. 60% or more is a Pass.
  - The candidate can reschedule once. A missed interview gets one more slot, then the status is No-show.
  - Recordings are deleted after 90 days.
  - Only the HR Manager can change Pass/Fail, with a reason.

## How proctoring works (M4)

1. **Pre-check.** The candidate turns on:
   - camera and mic (`getUserMedia`)
   - entire-screen share (`getDisplayMedia`, must be "monitor")
   - full screen
   - face match with the ID photo
   - consent

   **Start test** stays disabled until all checks are green.
2. **During the test** `useProctoring` watches for:
   - tab or window switch
   - leaving full screen
   - screen share stopped
   - copy or paste
   - no face for 3 s
   - more than one face
   - looking away for more than 5 s (MediaPipe)
   - sustained voices
3. **Each violation** goes to `POST /m4/attempts/:id/violations/`. The backend decides the 3-strike action: `warn`, `final`, then `freeze` or `terminate`.
4. **Evidence.** A screenshot and a 10-second camera clip are uploaded in the background.
5. **Counting rules.**
   - The same type within 15 s counts once, and leaving the test (blur + full screen + share stopped together) counts as one strike.
   - Answers and violations are kept in the browser while offline.
6. **Phone detected** needs object detection on the server. The frontend only shows it when the backend reports it.

## API contract

The mock adapter serves these paths until the Django API is ready (`VITE_USE_MOCK=false` switches to `VITE_API_URL`).

**M1:**
- **Auth:** `POST /auth/login/` · `/auth/second-factor/` · `/auth/passkey/` · `/auth/totp/` · `GET /auth/passkeys/` · `GET /auth/me/` · `POST /auth/setup/check/` · `/auth/setup/complete/`
- **Settings:** `GET|PUT /settings/company/` · `GET|POST /users/` · `PATCH /users/:id/` · `POST /users/:id/setup-code/` · `GET /roles/` · `PUT /roles/:role/` · `GET /templates/` · `PUT /templates/:id/` · `POST /templates/:id/test/` · `GET /integrations/` · `POST /integrations/:key/` · `GET|PUT /settings/notifications/` · `GET /audit/` · `GET /subscription/`
- **Home and reports:** `GET /notifications/` · `POST /notifications/read/` · `POST /access-requests/` · `GET /dashboard/` · `GET /reports/` · `POST /reports/export/` · `GET /search/?q`
- **Marketplace:** `GET /marketplace/subscription/?token` · `POST /marketplace/activate/`

**M2:**
- **Jobs:** `GET|POST /jobs/` · `GET /jobs/defaults/` · `POST /jobs/draft-description/` · `GET|PUT|DELETE /jobs/:id/` · `POST /jobs/:id/approve/` · `/send-back/` (comment ≥ 10) · `/status/` · `/blind/` · `/client-approval/`
- **Career page and portal:** `GET /public/jobs/` · `GET /public/jobs/:id/` · `POST /public/apply/check/` · `POST /public/apply/` · `GET /portal/me/` · `POST /portal/export/` · `POST /portal/delete-request/`

**Client portal:** `GET /client/summary/` · `GET /client/candidates/?state=waiting|approved|rejected|all&job` · `GET /client/candidates/:id/` · `POST /client/candidates/:id/decision/` (`approve`, or `reject` with comment ≥ 10) · `POST /client/candidates/:id/comments/` · `GET /client/jobs/` · `POST /client/jobs/:id/approve/` · `POST /client/job-requests/` · `GET /client/offers/` · staff: `GET /job-requests/`, and `POST /jobs/` accepts `request_id`

**M3:** `GET|POST /candidates/` · `GET /candidates/:id/` · `POST /candidates/:id/override/` (reason ≥ 10) · `/fake-review/` · `/pool/` · `/move/` · `POST /candidates/share/` · `GET /candidates/compare/?ids` · `GET /candidates/fake-cv/` · `POST /candidates/bulk-upload/` · `GET /board/:jobId/`

**M4:**

| Method | Endpoint | Body → reply |
|---|---|---|
| GET | `/m4/questions/?topic&level&search` · `/m4/questions/summary/` | questions, bank counts |
| POST / PUT / DELETE | `/m4/questions/` · `/m4/questions/:id/` | `{text, topic, level, options[4], correct, marks}` |
| POST | `/m4/questions/import/` | file → `{added, skipped, message}` |
| GET | `/m4/jobs/` · `/m4/tests/` | jobs for "For job", tests list |
| GET / POST / PUT | `/m4/tests/:id/` · `/m4/tests/` | test settings |
| POST | `/m4/tests/:id/publish/` | 400 if the bank lacks questions for the mix |
| GET | `/m4/attempts/invite/:token/` | 401 not signed in · 403 another candidate's link · 404 · 409 taken · 410 expired |
| POST | `/m4/attempts/invite/:token/face-match/` · `/start/` | start resumes the same attempt after a refresh |
| PUT | `/m4/attempts/:id/answer/` | `{question_id, option, marked, time_spent_sec}` |
| POST | `/m4/attempts/:id/violations/` (+ `/:vid/clip/`) | → `{count, action, points, integrity}` |
| POST | `/m4/attempts/:id/submit/` | → `{answered, total, time_taken_sec, warnings, status}` |
| GET | `/m4/attempts/` · `/m4/attempts/:id/report/` · `/m4/reviews/?status=pending` | results, report, review queue |
| POST | `/m4/attempts/:id/review/` | `{decision: valid / malpractice, reason ≥ 10}` |

**M5:**
- **Staff side:** `GET /m5/interviews/?from&to` · `GET /m5/invites/?status=waiting` · `GET /m5/candidates/ready/` · `GET /m5/slots/?kind&from` · `POST /m5/interviews/` · `GET|PUT /m5/availability/` · `GET /m5/scorecards/:id/` · `/recording/` (410 if deleted) · `POST /m5/scorecards/:id/override/` · `/feedback/`
- **Candidate side (owner only):** `GET /m5/invites/:token/` · `/slots/` · `POST /m5/invites/:token/book/` · `/face-match/` · `/start/` · `POST /m5/sessions/:id/answers/` · `/recording/` · `/finish/`

**M6** (proposed contract – confirm with the Round 2 backend team in Swagger before switching off the mock):
- **Staff side:** `GET /m6/assessments/?category&kind&q` · `GET /m6/assessments/:id/` · `GET /m6/eligible/` · `POST /m6/invites/` `{candidate_id, assessment_id}` · `GET /m6/submissions/?state=all|review|pass|fail|open` · `GET /m6/submissions/:id/` · `POST /m6/submissions/:id/review/` `{decision: original / copied, reason ≥ 10}`
- **Candidate side (owner only):** `GET /m6/invites/:token/` (403 another candidate · 404 · 410 expired) · `POST /m6/invites/:token/start/` `{consent}` (resumes after a refresh) · `GET /m6/attempts/:id/` · `PUT /m6/attempts/:id/tasks/:key/` `{language, code}` · `POST …/tasks/:key/run/` (sample tests only, Judge0) · `POST …/tasks/:key/submit/` · `POST …/tasks/:key/project/` (`{github_url}` or multipart `file` .zip ≤ 20 MB) · `POST /m6/attempts/:id/events/` `{type: paste / copy / tab_switch}` · `POST /m6/attempts/:id/finish/` (hidden tests, plagiarism, AI evaluation)
- Every run and report carries `judge` (`judge0` in production); the page shows a "Demo mode" note when it is `demo`.

The backend must enforce everything the frontend hides:
- company check and role permissions on every call
- link ownership for tests and interviews
- the 3-strike rule
- never sending correct answers to the browser
- audit log entries for overrides, reviews, clip and recording views, and permission changes

Demo note: the mock lets a booked candidate join an interview at any time. The real API should allow joining only from 10 minutes before the slot.

## Merge into the team repo

1. Branch from `develop` (for example `feature/M1-M6-frontend`).
2. Copy `src/modules/m1…m6`, `src/layout`, `src/shared` and the `*Api.js` files.
3. Keep the mock files only for demos.
4. Set `VITE_USE_MOCK=false` and `VITE_API_URL` to the Django API.
5. Check each module with Vignesh against Swagger, then ask a teammate to review before merging.

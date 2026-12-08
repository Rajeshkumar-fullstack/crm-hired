import { useEffect } from 'react';
import { matchPath, useLocation } from 'react-router-dom';

const pageTitles = [
    // General
    ["/", "Dashboard"],
    ["/login", "Sign In"],
    ["/setup", "Account Setup"],
    ["/session-ended", "Session Ended"],
    ["/marketplace", "Marketplace"],
    ["/no-access", "Access Denied"],

    // M1
    ["/dashboard", "Dashboard"],
    ["/reports", "Reports"],
    ["/notifications", "Notifications"],
    ["/settings", "Settings"],
    ["/settings/company", "Company Settings"],
    ["/settings/users", "Users"],
    ["/settings/roles", "Roles & Permissions"],
    ["/settings/templates", "Templates"],
    ["/settings/integrations", "Integrations"],
    ["/settings/notifications", "Notification Settings"],
    ["/settings/subscription", "Subscription"],
    ["/settings/audit", "Audit Log"],

    // M2
    ["/jobs", "Jobs"],
    ["/jobs/new", "Create Job"],
    ["/jobs/:id/edit", "Edit Job"],
    ["/jobs/:id/approve", "Approve Job"],
    ["/jobs/:id", "Job Details"],
    ["/careers", "Careers"],
    ["/careers/jobs/:id/apply", "Apply for Job"],
    ["/careers/jobs/:id", "Career Job Details"],

    // M3
    ["/candidates", "Candidates"],
    ["/candidates/compare", "Compare Candidates"],
    ["/candidates/fake-cv", "Fake CV Review"],
    ["/candidates/fake-cv/:id", "Review Candidate CV"],
    ["/candidates/:id/override", "Screening Override"],
    ["/candidates/:id", "Candidate Profile"],
    ["/board", "Shortlist Board"],
    ["/board/:jobId", "Job Shortlist Board"],

    // M4
    ["/assessments", "Assessments"],
    ["/assessments/questions", "Question Bank"],
    ["/assessments/tests", "Tests"],
    ["/assessments/tests/new", "Create Test"],
    ["/assessments/tests/:testId", "Test Builder"],
    ["/assessments/results", "Test Results"],
    ["/assessments/reports/:attemptId", "Test Report"],
    ["/proctoring/review", "Proctoring Review"],
    ["/proctoring/review/:attemptId", "Integrity Review"],
    ["/test/:token", "Test Pre-check"],
    ["/test/:token/live", "Take Test"],
    ["/test/:token/submitted", "Test Submitted"],

    // M5
    ["/interviews", "Interview Calendar"],
    ["/interviews/availability", "Interview Availability"],
    ["/interviews/scorecards/:id", "Interview Scorecard"],
    ["/interview/:token", "Choose Interview Slot"],
    ["/interview/:token/consent", "Interview Consent"],
    ["/interview/:token/live", "AI Interview"],
    ["/interview/:token/done", "Interview Completed"],

    // M6
    ["/assessments/round2", "Round 2 Library"],
    ["/assessments/round2/library/:id", "Assessment Details"],
    ["/assessments/round2/results", "Round 2 Results"],
    ["/assessments/round2/results/:id", "Round 2 Report"],
    ["/round2/:token", "Round 2 Introduction"],
    ["/round2/:token/live", "Round 2 Workspace"],
    ["/round2/:token/done", "Round 2 Completed"],

    // M7
    ["/m7/interviews", "HR Interviews"],
    ["/m7/interviews/:id", "HR Interview Details"],
    ["/m7/interviews/:id/edit", "Edit HR Interview"],
    ["/m7/offers", "Offers"],
    ["/m7/offers/:id", "Offer Details"],
    ["/m7/offers/:id/edit", "Edit Offer"],
    ["/m7/onboarding", "Onboarding"],
    ["/m7/onboarding/:id", "Onboarding Details"],
    ["/m7/onboarding/:id/edit", "Edit Onboarding"],
    ["/m7/clients", "Client Setup"],

    // Client portal
    ["/client", "Client Candidates"],
    ["/client/candidates/:id", "Client Candidate Details"],
    ["/client/jobs", "Client Jobs"],
    ["/client/jobs/new", "Raise Job Request"],
    ["/client/offers", "Offers & Joinings"],

    // Candidate portal
    ["/portal/login", "Candidate Sign In"],
    ["/portal", "Candidate Dashboard"],
    ["/portal/interviews", "My Interviews"],
    ["/portal/offers", "My Offers"],
    ["/portal/offers/:id", "My Offer Details"],
    ["/portal/documents", "Joining Documents"],
    ["/portal/profile", "My Profile"],

];

// Prefer static routes over parameter routes, e.g. /jobs/new over /jobs/:id.
const routePriority = (path) => path.split('/').filter(Boolean)
    .reduce((score, segment) => score + (segment.startsWith(':') ? 1 : 10), 0);

const orderedTitles = [...pageTitles].sort(
    (a, b) => routePriority(b[0]) - routePriority(a[0])
);

export default function PageTitle() {
    const { pathname } = useLocation();

    useEffect(() => {
        const matched = orderedTitles.find(([path]) =>
            matchPath({ path, end: true }, pathname)
        );

        document.title = matched ? `HireIQ | ${matched[1]}` : 'HireIQ';
    }, [pathname]);

    return null;
}

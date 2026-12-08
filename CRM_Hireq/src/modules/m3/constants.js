// Candidate statuses for filters (main line, then side statuses)
export const STATUS_FILTER = [
  ['active', 'All active'], ['recruiter_review', 'Recruiter review'], ['screened', 'Screened'], ['shortlisted', 'Shortlisted'], ['aptitude_invited', 'Aptitude invited'],
  ['integrity_review', 'Integrity review'], ['aptitude_passed', 'Aptitude passed'], ['round1_scheduled', 'Round 1 scheduled'], ['round1_passed', 'Round 1 passed'],
  ['round2_passed', 'Round 2 passed'], ['client_review', 'Client approval'], ['client_approved', 'Client approved'], ['hr_interview', 'HR interview'], ['selected', 'Selected'],
  ['joined', 'Joined'], ['not_qualified', 'Not qualified'], ['rejected', 'Rejected'], ['on_hold', 'On hold'], ['no_show', 'No-show'], ['withdrawn', 'Withdrawn'],
];
export const DECISIONS = [['shortlisted', 'Shortlist', 'The test link goes out straight away'], ['recruiter_review', 'Keep for review', 'Stays in the 40–59% review queue'], ['not_qualified', 'Not qualified', 'The candidate sees a polite update in their portal']];

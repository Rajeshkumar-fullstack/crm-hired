// M5 labels shared by the calendar, scorecard and candidate pages.
export const KIND = {
  round1: { label: 'Round 1 · AI', long: 'Round 1 · AI interview', tone: 'blue' },
  hr: { label: 'HR interview', long: 'HR interview', tone: 'green' },
  client_call: { label: 'Client call', long: 'Client call', tone: 'slate' },
};
export const MEETING = { teams: 'Microsoft Teams', meet: 'Google Meet' };

// status → [label, badge kind]
export const STATUS = {
  booked: ['Booked', 'info'],
  confirmed: ['Confirmed', 'ok'],
  in_progress: ['In progress', 'info'],
  completed: ['Completed', 'mut'],
  missed: ['Missed · one more slot offered', 'warn'],
  no_show: ['No-show', 'err'],
  cancelled: ['Cancelled', 'mut'],
};

export const CRITERIA_HELP = {
  technical: 'Correct ideas and terms for the job',
  problem_solving: 'How the candidate breaks down and solves a problem',
  practical: 'Real examples from their own work',
  communication: 'Clear, complete answers',
  confidence: 'Answers every question without long pauses',
};

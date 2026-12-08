// Job statuses (M2): Draft → Pending approval → Open → On hold → Closed (filled / cancelled)
export const JOB_STATUS = {
  draft: ['Draft', 'mut'], pending: ['Pending approval', 'warn'], open: ['Open', 'ok'], on_hold: ['On hold', 'warn'], closed: ['Closed', 'mut'],
};
export const JOB_TABS = [['', 'All'], ['open', 'Open'], ['pending', 'Pending approval'], ['draft', 'Draft'], ['on_hold', 'On hold'], ['closed', 'Closed']];
export const CHANNELS = [['career', 'Career page', 'globe'], ['naukri', 'Naukri', 'briefcase'], ['linkedin', 'LinkedIn', 'linkedin'], ['indeed', 'Indeed', 'search'], ['whatsapp', 'WhatsApp', 'whatsapp']];
export const WEIGHTS = [['skills', 'Skills'], ['experience', 'Experience'], ['projects', 'Projects'], ['qualification', 'Qualification'], ['other', 'Other']];
export const ROUND_LABEL = { aptitude: 'Proctored aptitude test', round1: 'AI interview · Round 1', round2: 'Coding test · Round 2', client_hr: 'Client approval' };

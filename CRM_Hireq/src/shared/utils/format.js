// Badge colour per difficulty level, and capitalise a word.
export const LEVEL_BADGE = { easy: 'ok', medium: 'info', hard: 'warn' };
export const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : '');

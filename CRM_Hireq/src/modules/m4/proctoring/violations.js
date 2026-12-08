// Violation types, labels and default points (rule 6.2). The backend decides the final points.
export const VIOLATIONS = {
  tab_switch: { label: 'Tab or window switch', points: 10, icon: 'window-stack' },
  left_fullscreen: { label: 'Left full screen', points: 10, icon: 'fullscreen-exit' },
  screen_share_stopped: { label: 'Screen share stopped', points: 10, icon: 'display' },
  copy_paste: { label: 'Copy or paste', points: 10, icon: 'clipboard' },
  no_face: { label: 'No face in camera', points: 10, icon: 'person-x' },
  multiple_faces: { label: 'More than one face', points: 25, icon: 'people' },
  looking_away: { label: 'Looking away over 5 s', points: 5, icon: 'eye-slash' },
  other_voice: { label: 'Talking or other voices', points: 15, icon: 'mic' },
  phone_detected: { label: 'Phone detected', points: 25, icon: 'phone' },
};
export const violationLabel = (t) => VIOLATIONS[t]?.label || 'Rule break';
export const violationIcon = (t) => VIOLATIONS[t]?.icon || 'exclamation-circle';

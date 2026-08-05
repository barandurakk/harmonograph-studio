export const MIN_COMPUTER_OCTAVE = 1;
export const MAX_COMPUTER_OCTAVE = 7;
export const DEFAULT_COMPUTER_OCTAVE = 4;

export const COMPUTER_NOTE_KEYS = Object.freeze({
  KeyA: { label: 'A', semitone: 0, noteKey: 'root' },
  KeyW: { label: 'W', semitone: 1, noteKey: 'flat9' },
  KeyS: { label: 'S', semitone: 2, noteKey: 'ninth' },
  KeyE: { label: 'E', semitone: 3, noteKey: 'minor3' },
  KeyD: { label: 'D', semitone: 4, noteKey: 'major3' },
  KeyF: { label: 'F', semitone: 5, noteKey: 'fourth' },
  KeyT: { label: 'T', semitone: 6, noteKey: 'tritone' },
  KeyG: { label: 'G', semitone: 7, noteKey: 'fifth' },
  KeyY: { label: 'Y', semitone: 8, noteKey: 'flat6' },
  KeyH: { label: 'H', semitone: 9, noteKey: 'thirteenth' },
  KeyU: { label: 'U', semitone: 10, noteKey: 'dom7' },
  KeyJ: { label: 'J', semitone: 11, noteKey: 'major7' },
});

export const COMPUTER_OCTAVE_KEYS = Object.freeze({
  KeyZ: -1,
  KeyX: 1,
});

export function clampComputerOctave(octave) {
  return Math.min(MAX_COMPUTER_OCTAVE, Math.max(MIN_COMPUTER_OCTAVE, octave));
}

export function computerKeyToMidiNote(code, octave = DEFAULT_COMPUTER_OCTAVE) {
  const key = COMPUTER_NOTE_KEYS[code];
  if (!key) return null;
  return (clampComputerOctave(octave) + 1) * 12 + key.semitone;
}

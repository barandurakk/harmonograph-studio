export const PITCH_CLASS_NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
export const INTERVAL_LABELS = ['1', '♭2', '2', '♭3', '3', '4', '♯4', '5', '♭6', '6', '♭7', '7'];
export const INTERVAL_NOTE_KEYS = [
  'root',
  'flat9',
  'ninth',
  'minor3',
  'major3',
  'fourth',
  'tritone',
  'fifth',
  'flat6',
  'thirteenth',
  'dom7',
  'major7',
];

const CHORD_TEMPLATES = [
  { quality: 'MAJ7', intervals: [0, 4, 7, 11], identity: 4 },
  { quality: 'DOM7', intervals: [0, 4, 7, 10], identity: 4 },
  { quality: 'MIN7', intervals: [0, 3, 7, 10], identity: 3 },
  { quality: 'MIN MAJ7', intervals: [0, 3, 7, 11], identity: 3 },
  { quality: 'HALF DIM', intervals: [0, 3, 6, 10], identity: 3 },
  { quality: 'DIM7', intervals: [0, 3, 6, 9], identity: 3 },
  { quality: 'MAJ6', intervals: [0, 4, 7, 9], identity: 4 },
  { quality: 'MIN6', intervals: [0, 3, 7, 9], identity: 3 },
  { quality: 'MAJ7', intervals: [0, 4, 11], identity: 4, shell: true },
  { quality: 'DOM7', intervals: [0, 4, 10], identity: 4, shell: true },
  { quality: 'MIN7', intervals: [0, 3, 10], identity: 3, shell: true },
  { quality: 'MIN MAJ7', intervals: [0, 3, 11], identity: 3, shell: true },
  { quality: 'MAJOR', intervals: [0, 4, 7], identity: 4 },
  { quality: 'MINOR', intervals: [0, 3, 7], identity: 3 },
  { quality: 'DIM', intervals: [0, 3, 6], identity: 3 },
  { quality: 'AUG', intervals: [0, 4, 8], identity: 4 },
  { quality: 'SUS2', intervals: [0, 2, 7], identity: 2 },
  { quality: 'SUS4', intervals: [0, 5, 7], identity: 5 },
];

const mod12 = (value) => ((value % 12) + 12) % 12;

export function parseMidiMessage(data) {
  if (!data || data.length < 3) return null;
  const status = data[0];
  const command = status & 0xf0;
  const channel = status & 0x0f;
  const note = Number(data[1]);
  const velocity = Number(data[2]);
  if (!Number.isInteger(note) || note < 0 || note > 127) return null;
  if (command === 0x90 && velocity > 0) return { type: 'noteon', channel, note };
  if (command === 0x80 || (command === 0x90 && velocity === 0)) {
    return { type: 'noteoff', channel, note };
  }
  return null;
}

export function midiNoteToFrequency(note) {
  return 440 * (2 ** ((note - 69) / 12));
}

export function midiNoteName(note) {
  return `${PITCH_CLASS_NAMES[mod12(note)]}${Math.floor(note / 12) - 1}`;
}

function normalizeHeldNotes(heldNotes) {
  return heldNotes
    .map((entry, index) => {
      if (typeof entry === 'number') return { note: entry, order: index };
      return { ...entry, order: entry.order ?? index };
    })
    .filter((entry) => Number.isInteger(entry.note) && entry.note >= 0 && entry.note <= 127)
    .sort((a, b) => a.note - b.note || a.order - b.order);
}

function buildPitchClassRepresentatives(heldNotes) {
  const representatives = new Map();
  heldNotes.forEach((entry) => {
    const pitchClass = mod12(entry.note);
    const current = representatives.get(pitchClass);
    if (!current || entry.note < current.note || (entry.note === current.note && entry.order < current.order)) {
      representatives.set(pitchClass, { ...entry, pitchClass });
    }
  });
  return representatives;
}

function compareMatches(a, b) {
  if (!b) return 1;
  if (a.definingToneCount !== b.definingToneCount) return a.definingToneCount - b.definingToneCount;
  if (a.unexplainedToneCount !== b.unexplainedToneCount) return b.unexplainedToneCount - a.unexplainedToneCount;
  if (a.rootIsBass !== b.rootIsBass) return Number(a.rootIsBass) - Number(b.rootIsBass);
  if (a.rootOrder !== b.rootOrder) return b.rootOrder - a.rootOrder;
  return b.templateIndex - a.templateIndex;
}

function inferHarmony(representatives, bassPitchClass) {
  const pitchClasses = new Set(representatives.keys());
  let bestMatch = null;

  pitchClasses.forEach((rootPitchClass) => {
    const intervals = new Set([...pitchClasses].map((pitchClass) => mod12(pitchClass - rootPitchClass)));
    CHORD_TEMPLATES.forEach((template, templateIndex) => {
      if (!template.intervals.every((interval) => intervals.has(interval))) return;
      const match = {
        rootPitchClass,
        quality: template.quality,
        identity: template.identity,
        definingIntervals: template.intervals,
        definingToneCount: template.intervals.length,
        unexplainedToneCount: intervals.size - template.intervals.length,
        rootIsBass: rootPitchClass === bassPitchClass,
        rootOrder: representatives.get(rootPitchClass).order,
        templateIndex,
      };
      if (compareMatches(match, bestMatch) > 0) bestMatch = match;
    });
  });

  if (bestMatch) return bestMatch;
  const fallback = representatives.get(bassPitchClass);
  return {
    rootPitchClass: bassPitchClass,
    quality: representatives.size === 1 ? 'NOTE' : 'INTERVAL',
    identity: null,
    definingIntervals: [0],
    definingToneCount: 1,
    unexplainedToneCount: Math.max(0, representatives.size - 1),
    rootIsBass: true,
    rootOrder: fallback?.order ?? 0,
    templateIndex: CHORD_TEMPLATES.length,
  };
}

function selectIntervals(intervals, harmony) {
  if (intervals.length <= 3) {
    const rootFirst = [0, ...intervals.filter((interval) => interval !== 0)];
    if (rootFirst.length <= 2) return rootFirst;
  }

  const selected = [0];
  const identityCandidates = harmony.identity != null
    ? [harmony.identity]
    : [3, 4, 5, 2];
  const identity = identityCandidates.find((interval) => intervals.includes(interval));
  if (identity != null && !selected.includes(identity)) selected.push(identity);

  const guide = [10, 11].find((interval) => intervals.includes(interval) && !selected.includes(interval));
  if (guide != null && selected.length < 3) selected.push(guide);

  const colorPriority = [9, 1, 8, 6, 7, 2, 5, 3, 4, 10, 11];
  while (selected.length < Math.min(3, intervals.length)) {
    const next = colorPriority.find((interval) => intervals.includes(interval) && !selected.includes(interval))
      ?? intervals.find((interval) => !selected.includes(interval));
    if (next == null) break;
    selected.push(next);
  }
  return selected;
}

export function analyzeHeldNotes(heldNotes) {
  const normalized = normalizeHeldNotes(heldNotes);
  if (normalized.length === 0) {
    return {
      heldCount: 0,
      distinctPitchClassCount: 0,
      rootPitchClass: null,
      rootName: null,
      quality: 'NONE',
      chordName: 'No notes',
      bassNote: null,
      selected: [],
    };
  }

  const representatives = buildPitchClassRepresentatives(normalized);
  const bassNote = normalized[0].note;
  const bassPitchClass = mod12(bassNote);
  const harmony = inferHarmony(representatives, bassPitchClass);
  const intervals = [...representatives.keys()]
    .map((pitchClass) => mod12(pitchClass - harmony.rootPitchClass))
    .sort((a, b) => a - b);
  const selectedIntervals = selectIntervals(intervals, harmony);
  const selected = selectedIntervals.map((interval, axis) => {
    const pitchClass = mod12(harmony.rootPitchClass + interval);
    const representative = representatives.get(pitchClass);
    return {
      axis,
      note: representative.note,
      pitchClass,
      noteName: midiNoteName(representative.note),
      interval,
      intervalLabel: INTERVAL_LABELS[interval],
      noteKey: INTERVAL_NOTE_KEYS[interval],
      role: axis === 0 ? 'root' : axis === 1 ? 'identity' : 'color',
    };
  });
  const rootName = PITCH_CLASS_NAMES[harmony.rootPitchClass];
  const chordName = harmony.quality === 'NOTE'
    ? rootName
    : `${rootName} ${harmony.quality}`;

  return {
    heldCount: normalized.length,
    distinctPitchClassCount: representatives.size,
    rootPitchClass: harmony.rootPitchClass,
    rootName,
    quality: harmony.quality,
    chordName,
    bassNote,
    selected,
  };
}

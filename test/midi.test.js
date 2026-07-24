import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeHeldNotes,
  midiNoteToFrequency,
  parseMidiMessage,
} from '../src/midi.js';

const notes = (...values) => values.map((note, order) => ({ note, order }));
const selectedNotes = (analysis) => analysis.selected.map((entry) => entry.note);
const selectedIntervals = (analysis) => analysis.selected.map((entry) => entry.interval);

test('parses note-on, note-off, and velocity-zero note-off messages', () => {
  assert.deepEqual(parseMidiMessage([0x92, 60, 100]), { type: 'noteon', channel: 2, note: 60 });
  assert.deepEqual(parseMidiMessage([0x82, 60, 64]), { type: 'noteoff', channel: 2, note: 60 });
  assert.deepEqual(parseMidiMessage([0x92, 60, 0]), { type: 'noteoff', channel: 2, note: 60 });
  assert.equal(parseMidiMessage([0xb0, 64, 127]), null);
});

test('recognizes C major in every inversion', () => {
  for (const voicing of [[60, 64, 67], [64, 67, 72], [55, 60, 64]]) {
    const analysis = analyzeHeldNotes(notes(...voicing));
    assert.equal(analysis.rootPitchClass, 0);
    assert.equal(analysis.quality, 'MAJOR');
    assert.deepEqual(selectedIntervals(analysis), [0, 4, 7]);
  }
});

test('recognizes common triads, sevenths, diminished, suspended, and sixth chords', () => {
  const cases = [
    { voicing: [62, 65, 69, 72], root: 2, quality: 'MIN7' },
    { voicing: [55, 59, 62, 65], root: 7, quality: 'DOM7' },
    { voicing: [60, 64, 67, 71], root: 0, quality: 'MAJ7' },
    { voicing: [60, 63, 67, 71], root: 0, quality: 'MIN MAJ7' },
    { voicing: [62, 65, 68, 72], root: 2, quality: 'HALF DIM' },
    { voicing: [59, 62, 65, 68], root: 11, quality: 'DIM7' },
    { voicing: [60, 63, 66], root: 0, quality: 'DIM' },
    { voicing: [60, 64, 68], root: 0, quality: 'AUG' },
    { voicing: [60, 62, 67], root: 0, quality: 'SUS2' },
    { voicing: [60, 65, 67], root: 0, quality: 'SUS4' },
    { voicing: [60, 64, 67, 69], root: 0, quality: 'MAJ6' },
    { voicing: [57, 60, 64, 66], root: 9, quality: 'MIN6' },
  ];
  cases.forEach(({ voicing, root, quality }) => {
    const analysis = analyzeHeldNotes(notes(...voicing));
    assert.equal(analysis.rootPitchClass, root);
    assert.equal(analysis.quality, quality);
  });
});

test('uses the bass to resolve the ambiguous Am7 and C6 pitch set', () => {
  const aMinor = analyzeHeldNotes(notes(57, 60, 64, 67));
  assert.equal(aMinor.rootPitchClass, 9);
  assert.equal(aMinor.quality, 'MIN7');

  const cSix = analyzeHeldNotes(notes(60, 64, 67, 69));
  assert.equal(cSix.rootPitchClass, 0);
  assert.equal(cSix.quality, 'MAJ6');
});

test('selects root, identity tone, and guide tone from larger chords', () => {
  const g13 = analyzeHeldNotes(notes(55, 59, 62, 65, 64));
  assert.equal(g13.rootPitchClass, 7);
  assert.deepEqual(selectedIntervals(g13), [0, 4, 10]);
});

test('collapses octave duplicates visually and preserves the lowest physical instance', () => {
  const analysis = analyzeHeldNotes(notes(48, 60, 64, 67, 72));
  assert.equal(analysis.heldCount, 5);
  assert.equal(analysis.distinctPitchClassCount, 3);
  assert.deepEqual(selectedNotes(analysis), [48, 64, 67]);
});

test('converts MIDI note numbers to equal-tempered frequencies', () => {
  assert.equal(midiNoteToFrequency(69), 440);
  assert.ok(Math.abs(midiNoteToFrequency(0) - 8.1757989156) < 1e-9);
  assert.ok(Math.abs(midiNoteToFrequency(127) - 12543.853951) < 1e-6);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COMPUTER_NOTE_KEYS,
  DEFAULT_COMPUTER_OCTAVE,
  MAX_COMPUTER_OCTAVE,
  MIN_COMPUTER_OCTAVE,
  clampComputerOctave,
  computerKeyToMidiNote,
} from '../src/computer-keyboard.js';

test('maps the Logic Pro musical typing layout to one chromatic octave', () => {
  const codes = ['KeyA', 'KeyW', 'KeyS', 'KeyE', 'KeyD', 'KeyF', 'KeyT', 'KeyG', 'KeyY', 'KeyH', 'KeyU', 'KeyJ'];
  assert.deepEqual(codes.map((code) => COMPUTER_NOTE_KEYS[code].semitone), [...Array(12).keys()]);
  assert.deepEqual(codes.map((code) => computerKeyToMidiNote(code)), [...Array(12).keys()].map((offset) => 60 + offset));
  assert.equal(DEFAULT_COMPUTER_OCTAVE, 4);
});

test('moves notes by octaves and clamps the supported range', () => {
  assert.equal(computerKeyToMidiNote('KeyA', 3), 48);
  assert.equal(computerKeyToMidiNote('KeyJ', 5), 83);
  assert.equal(clampComputerOctave(MIN_COMPUTER_OCTAVE - 3), MIN_COMPUTER_OCTAVE);
  assert.equal(clampComputerOctave(MAX_COMPUTER_OCTAVE + 3), MAX_COMPUTER_OCTAVE);
  assert.equal(computerKeyToMidiNote('Space', 4), null);
});

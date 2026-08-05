import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import './style.css';
import {
  INTERVAL_LABELS,
  INTERVAL_NOTE_KEYS,
  analyzeHeldNotes,
  midiNoteToFrequency,
  parseMidiMessage,
} from './midi.js';
import {
  COMPUTER_NOTE_KEYS,
  COMPUTER_OCTAVE_KEYS,
  DEFAULT_COMPUTER_OCTAVE,
  MAX_COMPUTER_OCTAVE,
  MIN_COMPUTER_OCTAVE,
  clampComputerOctave,
  computerKeyToMidiNote,
} from './computer-keyboard.js';

const NOTES = {
  off: { label: 'Ø — Clear axis', short: 'No signal', ratio: 0, fraction: '—' },
  root: { label: '1 — Root', short: 'Root', ratio: 1, fraction: '1' },
  minor3: { label: '♭3 — Minor 3rd', short: 'Minor 3rd', ratio: 6 / 5, fraction: '6/5' },
  major3: { label: '3 — Major 3rd', short: 'Major 3rd', ratio: 5 / 4, fraction: '5/4' },
  fourth: { label: '4 — Perfect 4th', short: 'Fourth', ratio: 4 / 3, fraction: '4/3' },
  tritone: { label: '♯4 — Tritone', short: 'Tritone', ratio: 45 / 32, fraction: '45/32' },
  fifth: { label: '5 — Perfect 5th', short: 'Fifth', ratio: 3 / 2, fraction: '3/2' },
  flat6: { label: '♭6 — Minor 6th', short: 'Flat 6th', ratio: 8 / 5, fraction: '8/5' },
  dom7: { label: '♭7 — Dominant 7th', short: 'Dominant 7th', ratio: 7 / 4, fraction: '7/4' },
  major7: { label: '7 — Major 7th', short: 'Major 7th', ratio: 15 / 8, fraction: '15/8' },
  ninth: { label: '9 — Major 9th', short: 'Ninth', ratio: 9 / 8, fraction: '9/8' },
  flat9: { label: '♭9 — Minor 9th', short: 'Flat 9th', ratio: 16 / 15, fraction: '16/15' },
  thirteenth: { label: '13 — Major 13th', short: 'Thirteenth', ratio: 5 / 3, fraction: '5/3' },
};

const JOURNEYS = {
  gravity: {
    label: 'GRAVITY',
    note: 'Upper tensions fold inward toward a clear major center.',
    stageLabels: ['TENSION', 'COLOR', 'HOME'],
    stages: [
      ['major7', 'ninth', 'fourth'],
      ['major7', 'major3', 'fifth'],
      ['root', 'major3', 'fifth'],
    ],
  },
  suspended: {
    label: 'SUSPENDED',
    note: 'The third is withheld, then revealed through suspended color.',
    stageLabels: ['SUS 4', 'SUS 2', 'MAJOR'],
    stages: [
      ['root', 'fourth', 'fifth'],
      ['root', 'ninth', 'fifth'],
      ['root', 'major3', 'fifth'],
    ],
  },
  shadow: {
    label: 'SHADOW',
    note: 'A dark flat-nine loosens into minor, then opens into major.',
    stageLabels: ['FLAT 9', 'MINOR', 'MAJOR'],
    stages: [
      ['root', 'flat9', 'fifth'],
      ['root', 'minor3', 'fifth'],
      ['root', 'major3', 'fifth'],
    ],
  },
  plagal: {
    label: 'PLAGAL',
    note: 'F minor opens through D diminished, then both upper voices fall into C major.',
    stageLabels: ['F MIN', 'D DIM / F', 'C / E'],
    stages: [
      ['fourth', 'flat6', 'root'],
      ['fourth', 'flat6', 'ninth'],
      ['major3', 'fifth', 'root'],
    ],
  },
  altered: {
    label: 'ALTERED',
    note: 'A rootless V7 flat-nine pivots through its tritone substitute to I6.',
    stageLabels: ['V7 FLAT9', 'SUB V', 'I SIX'],
    stages: [
      ['major7', 'fourth', 'flat6'],
      ['fourth', 'major7', 'flat9'],
      ['root', 'major3', 'thirteenth'],
    ],
  },
  quartal: {
    label: 'FOURTHS',
    note: 'Parallel fourth stacks trade tonal gravity for open modal space.',
    stageLabels: ['C F B♭', 'D G C', 'E A D'],
    stages: [
      ['root', 'fourth', 'dom7'],
      ['ninth', 'fifth', 'root'],
      ['major3', 'thirteenth', 'ninth'],
    ],
  },
  twofiveone: {
    label: 'II–V–I',
    note: 'Root-position bass motion and lifted sevenths make D minor, G7, and C major speak clearly.',
    stageLabels: ['II MIN7', 'V DOM7', 'I MAJOR'],
    stages: [
      ['ninth', 'fourth', 'root'],
      ['fifth', 'major7', 'fourth'],
      ['root', 'major3', 'fifth'],
    ],
    audioOctaves: [
      [0, 0, 1],
      [0, 0, 1],
      [0, 0, 0],
    ],
  },
  cadence: {
    label: 'CADENCE',
    note: 'F minor over C tightens into a G7 flat-nine shell before resolving home.',
    stageLabels: ['F MIN / C', 'V7 FLAT9', 'C MAJOR'],
    stages: [
      ['root', 'fourth', 'flat6'],
      ['major7', 'fourth', 'flat6'],
      ['root', 'major3', 'fifth'],
    ],
  },
  tattoo: {
    label: 'TATTOO',
    note: 'Visual shells move from minor identity through broken dominant symmetry into a doubled-tonic home.',
    stageLabels: ['II MINOR', 'V DOM7', 'I MAJOR'],
    stages: [
      ['ninth', 'fourth', 'thirteenth'],
      ['fifth', 'major7', 'fourth'],
      ['root', 'major3', 'fifth'],
    ],
    audioOctaves: [
      [0, 0, 0],
      [0, 0, 1],
      [0, 0, 0],
    ],
    visualRatios: [
      [5, 6, 10],
      [4, 5, 7],
      [4, 5, 8],
    ],
    visualRatioLabels: [
      ['5', '6', '10'],
      ['4', '5', '7'],
      ['4', '5', '8'],
    ],
    visualPhases: [
      [0, Math.PI * 0.5, Math.PI * 0.2],
      [0, Math.PI * 0.35, Math.PI * 0.72],
      [0, 0, 0],
    ],
    trace: 1,
    tattooMode: true,
  },
};

const PALETTES = {
  aurora: ['#ff765f', '#63eadc', '#9b86ff'],
  solar: ['#ff4d1f', '#ffd166', '#ff3f91'],
  nocturne: ['#325dff', '#a855f7', '#22d3ee'],
};
const PALETTE_ORDER = ['aurora', 'solar', 'nocturne'];
const PALETTE_COLORS = Object.fromEntries(
  Object.entries(PALETTES).map(([name, colors]) => [name, colors.map((color) => new THREE.Color(color))])
);

const state = {
  notes: ['off', 'off', 'off'],
  selectionOrder: [],
  journey: 'gravity',
  journeyStage: null,
  trace: 8,
  breath: 24,
  flow: 46,
  palette: 'auto',
  autoRotate: !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  speed: 24,
  viewMode: 'free',
  wasAutoRotate: true,
  soundOn: false,
  voicesOn: [true, true, true],
  voiceOctaves: [0, 0, 0],
  voiceMidiNotes: [null, null, null],
  inputSource: 'screen',
  midiConnected: false,
  inputAnalysis: null,
  computerOctave: DEFAULT_COMPUTER_OCTAVE,
  visualRatios: null,
  visualRatioLabels: null,
  visualPhases: null,
  journeyTrace: null,
  tattooMode: false,
  volume: 58,
};

const VOICE_GAIN = 0.085;

const canvas = document.querySelector('#scene');
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x050507, 0.055);

const perspectiveCamera = new THREE.PerspectiveCamera(34, innerWidth / innerHeight, 0.1, 100);
const tattooCamera = new THREE.OrthographicCamera(-4, 4, 4, -4, 0.1, 100);
let camera = perspectiveCamera;
const defaultCamera = new THREE.Vector3(5.8, 3.5, 7.8);
camera.position.copy(defaultCamera);
const defaultCameraUp = new THREE.Vector3(0, 1, 0);

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.setClearColor(0x050507, 0);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const composer = new EffectComposer(renderer);
const renderPass = new RenderPass(scene, camera);
composer.addPass(renderPass);
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.72, 0.62, 0.25);
composer.addPass(bloom);

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.055;
controls.enablePan = false;
controls.minDistance = 4.6;
controls.maxDistance = 16;
controls.target.set(0, 0, 0);

const field = new THREE.Group();
field.position.x = innerWidth > 900 ? 0.75 : 0;
scene.add(field);

scene.add(new THREE.HemisphereLight(0xc9ecff, 0x1f0d25, 1.25));
const keyLight = new THREE.PointLight(0xffc2a3, 16, 14, 2);
keyLight.position.set(3.4, 4.6, 4.8);
scene.add(keyLight);
const rimLight = new THREE.PointLight(0x69e8ff, 20, 13, 2);
rimLight.position.set(-4.5, -1.6, 2.4);
scene.add(rimLight);

const cage = new THREE.Group();
field.add(cage);
const ringMaterial = new THREE.MeshBasicMaterial({ color: 0x6d6a7b, transparent: true, opacity: 0.105, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
for (let i = 0; i < 3; i++) {
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.65, 0.004, 3, 180), ringMaterial);
  if (i === 0) ring.rotation.x = Math.PI / 2;
  if (i === 1) ring.rotation.y = Math.PI / 2;
  cage.add(ring);
}

const starCount = 420;
const starPositions = new Float32Array(starCount * 3);
for (let i = 0; i < starCount; i++) {
  const r = 5 + Math.random() * 10;
  const theta = Math.random() * Math.PI * 2;
  const phi = Math.acos(2 * Math.random() - 1);
  starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
  starPositions[i * 3 + 1] = r * Math.cos(phi);
  starPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
}
const starGeometry = new THREE.BufferGeometry();
starGeometry.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
const stars = new THREE.Points(starGeometry, new THREE.PointsMaterial({ color: 0xc5d0dd, size: 0.012, transparent: true, opacity: 0.38, depthWrite: false }));
scene.add(stars);

let sculpture;
let activeCurve;
let energyNodes = [];
let retiringSculptures = [];
let revealStarted = 0;
let cameraTransition = null;
let tattooPresentationBackup = null;
let audioContext = null;
let masterGain = null;
let synthVoices = [];
let midiAccess = null;
let midiEventTimer = null;
let midiOrder = 0;
let midiShouldArticulate = false;
const midiHeldNotes = new Map();
let computerNoteOrder = 0;
const computerHeldNotes = new Map();
let autoPaletteStarted = performance.now();
const paletteScratch = [new THREE.Color(), new THREE.Color(), new THREE.Color()];

class HarmonicCurve extends THREE.Curve {
  constructor(frequencies, trace, phases) {
    super();
    this.frequencies = frequencies;
    this.trace = trace;
    this.phases = phases;
  }
  getPoint(u, target = new THREE.Vector3()) {
    const t = u * Math.PI * 2 * this.trace;
    const signal = (axis) => {
      const frequency = this.frequencies[axis];
      if (frequency === 0) return 0;
      const phase = this.phases[axis];
      return Math.sin(frequency * t + phase);
    };
    return target.set(signal(0), signal(1), signal(2)).multiplyScalar(2.15);
  }
}

const tubeVertexShader = `
  varying vec2 vUv;
  varying vec3 vNormalView;
  varying vec3 vViewDirection;
  void main() {
    vUv = uv;
    vec4 viewPosition = modelViewMatrix * vec4(position, 1.0);
    vNormalView = normalize(normalMatrix * normal);
    vViewDirection = normalize(-viewPosition.xyz);
    gl_Position = projectionMatrix * viewPosition;
  }
`;

const tubeFragmentShader = `
  uniform float uTime;
  uniform float uFlow;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  uniform vec3 uColorC;
  uniform float uReveal;
  uniform float uOpacity;
  varying vec2 vUv;
  varying vec3 vNormalView;
  varying vec3 vViewDirection;

  void main() {
    if (vUv.x > uReveal) discard;
    float phase = vUv.x * 12.56637 - uTime * uFlow * 0.75;
    float blendA = 0.5 + 0.5 * sin(phase);
    float blendB = 0.5 + 0.5 * sin(phase + 2.0944);
    vec3 spectral = mix(uColorA, uColorB, smoothstep(0.12, 0.88, blendA));
    spectral = mix(spectral, uColorC, smoothstep(0.5, 0.98, blendB) * 0.72);

    float movingBand = pow(0.5 + 0.5 * sin(vUv.x * 150.0 - uTime * uFlow * 5.2), 14.0);
    float slowWash = 0.5 + 0.5 * sin(vUv.x * 31.0 + uTime * uFlow * 0.7);
    float facing = abs(dot(normalize(vNormalView), normalize(vViewDirection)));
    float edgeSoftness = smoothstep(0.04, 0.32, facing);
    float light = 0.48 + slowWash * 0.22 + movingBand * (0.7 + uFlow * 0.55);
    float revealHead = 1.0 - smoothstep(0.0, 0.022, abs(vUv.x - uReveal));
    vec3 color = spectral * light * (0.72 + 0.28 * edgeSoftness) + vec3(revealHead * 0.8);
    gl_FragColor = vec4(color, uOpacity);
  }
`;

function buildSculpture() {
  if (sculpture) {
    sculpture.material.transparent = true;
    sculpture.material.depthWrite = false;
    sculpture.material.needsUpdate = true;
    retiringSculptures.push({ mesh: sculpture, started: performance.now() });
    energyNodes.forEach((node) => {
      field.remove(node);
      node.geometry.dispose();
      node.material.dispose();
    });
    energyNodes = [];
    sculpture = null;
  }

  const frequencies = state.visualRatios || state.notes.map((key) => NOTES[key].ratio);
  if (frequencies.every((frequency) => frequency === 0)) {
    activeCurve = null;
    return;
  }
  const phases = state.visualPhases || [0, Math.PI * 0.5, Math.PI * 0.25];
  const curveTrace = state.journeyTrace ?? state.trace;
  activeCurve = new HarmonicCurve(frequencies, curveTrace, phases);
  const segments = Math.min(2200, Math.max(curveTrace * 170, Math.max(...frequencies) * 64));
  const closesCleanly = activeCurve.getPoint(0).distanceTo(activeCurve.getPoint(1)) < 0.002;
  const geometry = new THREE.TubeGeometry(activeCurve, segments, 0.0185, 12, closesCleanly);
  const palette = PALETTES[state.palette] || PALETTES.aurora;
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uFlow: { value: state.flow / 100 },
      uColorA: { value: new THREE.Color(palette[0]) },
      uColorB: { value: new THREE.Color(palette[1]) },
      uColorC: { value: new THREE.Color(palette[2]) },
      uReveal: { value: 0 },
      uOpacity: { value: 1 },
    },
    vertexShader: tubeVertexShader,
    fragmentShader: tubeFragmentShader,
    depthTest: true,
    depthWrite: true,
    toneMapped: false,
  });
  sculpture = new THREE.Mesh(geometry, material);
  field.add(sculpture);
  revealStarted = performance.now();

  energyNodes = palette.map((color, index) => {
    const node = new THREE.Mesh(
      new THREE.SphereGeometry(0.038, 16, 12),
      new THREE.MeshBasicMaterial({ color, toneMapped: false })
    );
    node.userData.offset = index / 3;
    node.visible = !state.tattooMode;
    field.add(node);
    return node;
  });
}

function createImpulse(context, duration = 2.4, decay = 3.2) {
  const length = Math.floor(context.sampleRate * duration);
  const impulse = context.createBuffer(2, length, context.sampleRate);
  for (let channel = 0; channel < 2; channel++) {
    const data = impulse.getChannelData(channel);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay);
  }
  return impulse;
}

function ensureAudio() {
  if (audioContext) return;
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  audioContext = new AudioContextClass();

  masterGain = audioContext.createGain();
  masterGain.gain.value = 0;
  const compressor = audioContext.createDynamicsCompressor();
  compressor.threshold.value = -22;
  compressor.knee.value = 18;
  compressor.ratio.value = 4;
  const dry = audioContext.createGain();
  dry.gain.value = 0.78;
  const wet = audioContext.createGain();
  wet.gain.value = 0.22;
  const reverb = audioContext.createConvolver();
  reverb.buffer = createImpulse(audioContext);
  dry.connect(compressor);
  reverb.connect(wet).connect(compressor);
  compressor.connect(masterGain).connect(audioContext.destination);

  synthVoices = state.notes.map((noteKey, axis) => {
    const voiceGain = audioContext.createGain();
    voiceGain.gain.value = state.voicesOn[axis] && NOTES[noteKey].ratio > 0 ? VOICE_GAIN : 0;
    const filter = audioContext.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 820 + axis * 160;
    filter.Q.value = 0.7;
    const panner = audioContext.createStereoPanner();
    panner.pan.value = [-0.38, 0, 0.38][axis];
    const baseGain = audioContext.createGain();
    baseGain.gain.value = 0.82;
    const overtoneGain = audioContext.createGain();
    overtoneGain.gain.value = 0.11;
    const base = audioContext.createOscillator();
    base.type = 'sine';
    const overtone = audioContext.createOscillator();
    overtone.type = 'triangle';
    overtone.detune.value = axis === 0 ? -3 : axis === 2 ? 3 : 0;
    base.connect(baseGain).connect(voiceGain);
    overtone.connect(overtoneGain).connect(voiceGain);
    voiceGain.connect(filter).connect(panner);
    panner.connect(dry);
    panner.connect(reverb);
    base.start();
    overtone.start();
    return { base, overtone, gain: voiceGain, overtoneGain, filter, noteKey };
  });
  updateSynthFrequencies(true);
}

function updateSynthFrequencies(immediate = false, articulate = false) {
  if (!audioContext || synthVoices.length === 0) return;
  const now = audioContext.currentTime;
  state.notes.forEach((noteKey, axis) => {
    const midiNote = state.voiceMidiNotes[axis];
    const frequency = midiNote != null
      ? midiNoteToFrequency(midiNote)
      : 130.8128 * NOTES[noteKey].ratio * (2 ** state.voiceOctaves[axis]);
    const voice = synthVoices[axis];
    const audible = NOTES[noteKey].ratio > 0 && state.voicesOn[axis];
    const enteringFromSilence = voice.noteKey === 'off' && noteKey !== 'off';
    const restingCutoff = Math.min(9000, Math.max(820 + axis * 160, frequency * 4.5));
    if (frequency > 0 && (immediate || enteringFromSilence)) {
      voice.base.frequency.setValueAtTime(frequency, now);
      voice.overtone.frequency.setValueAtTime(frequency * 2, now);
    } else if (frequency > 0) {
      const glide = articulate ? 0.035 : 0.12;
      voice.base.frequency.setTargetAtTime(frequency, now, glide);
      voice.overtone.frequency.setTargetAtTime(frequency * 2, now, glide);
    }
    const targetGain = audible ? VOICE_GAIN : 0;
    if (articulate && audible) {
      voice.gain.gain.cancelScheduledValues(now);
      voice.gain.gain.setValueAtTime(Math.min(voice.gain.gain.value, VOICE_GAIN * 0.72), now);
      voice.gain.gain.linearRampToValueAtTime(VOICE_GAIN * 1.12, now + 0.055);
      voice.gain.gain.setTargetAtTime(VOICE_GAIN, now + 0.07, 0.1);
      voice.filter.frequency.cancelScheduledValues(now);
      voice.filter.frequency.setValueAtTime(restingCutoff * 0.72, now);
      voice.filter.frequency.exponentialRampToValueAtTime(restingCutoff * 1.55, now + 0.045);
      voice.filter.frequency.exponentialRampToValueAtTime(restingCutoff, now + 0.32);
    } else {
      voice.gain.gain.setTargetAtTime(targetGain, now, enteringFromSilence ? 0.16 : 0.08);
      if (frequency > 0) voice.filter.frequency.setTargetAtTime(restingCutoff, now, 0.12);
    }
    voice.noteKey = noteKey;
  });
}

function updateKeyboard() {
  const heldInput = state.inputSource === 'midi' || state.inputSource === 'computer';
  const analysis = heldInput ? state.inputAnalysis : null;
  const heldComputerPitchClasses = new Set(
    [...computerHeldNotes.values()].map((entry) => entry.note % 12)
  );
  document.querySelectorAll('[data-note]').forEach((key) => {
    const pitchClass = INTERVAL_NOTE_KEYS.indexOf(key.dataset.note);
    const heldSelection = heldInput
      ? analysis?.selected.find((entry) => entry.pitchClass === pitchClass)
      : null;
    const axis = heldInput
      ? (heldSelection?.axis ?? -1)
      : state.notes.indexOf(key.dataset.note);
    const selected = axis >= 0;
    const degree = key.querySelector('small');
    if (!degree.dataset.defaultDegree) degree.dataset.defaultDegree = degree.textContent;
    if (heldInput && analysis?.rootPitchClass != null) {
      const interval = (pitchClass - analysis.rootPitchClass + 12) % 12;
      degree.textContent = INTERVAL_LABELS[interval];
    } else {
      degree.textContent = degree.dataset.defaultDegree;
    }
    key.classList.toggle('selected', selected);
    key.classList.toggle('axis-x', axis === 0);
    key.classList.toggle('axis-y', axis === 1);
    key.classList.toggle('axis-z', axis === 2);
    key.classList.toggle('computer-held', state.inputSource === 'computer' && heldComputerPitchClasses.has(pitchClass));
    key.setAttribute('aria-pressed', String(selected));
    key.querySelector('i').textContent = selected ? ['X', 'Y', 'Z'][axis] : '';
    key.setAttribute('aria-disabled', String(state.midiConnected));
  });
  const count = state.notes.filter((note) => note !== 'off').length;
  if (state.inputSource === 'midi') {
    const rootText = analysis?.rootName ? ` · ROOT ${analysis.rootName}` : ' · READY';
    document.getElementById('keyboard-source').innerHTML = `<b>MIDI</b>${rootText}`;
    document.getElementById('keyboard-count').textContent = `${analysis?.heldCount ?? 0} HELD · ${count} / 3`;
  } else if (state.inputSource === 'computer') {
    document.getElementById('keyboard-source').innerHTML = `<b>MAC KEYS</b> · C${state.computerOctave}`;
    document.getElementById('keyboard-count').textContent = `${analysis?.heldCount ?? 0} HELD · ${count} / 3`;
  } else {
    document.getElementById('keyboard-source').innerHTML = `<b>MAC KEYS</b> · C${state.computerOctave}`;
    document.getElementById('keyboard-count').textContent = `${count} / 3 VOICES`;
  }
  document.getElementById('keyboard-octave').textContent = `C${state.computerOctave}`;
  document.getElementById('octave-down').disabled = state.midiConnected || state.computerOctave <= MIN_COMPUTER_OCTAVE;
  document.getElementById('octave-up').disabled = state.midiConnected || state.computerOctave >= MAX_COMPUTER_OCTAVE;
  document.querySelector('.keyboard-surface').classList.toggle('midi-connected', state.midiConnected);
}

function clearJourneySelection(name = 'CUSTOM', note = 'Your selected notes are mapped to X, Y, and Z in the order played.') {
  state.journey = null;
  state.journeyStage = null;
  document.getElementById('journey-name').textContent = name;
  document.getElementById('journey-note').textContent = note;
  document.querySelectorAll('[data-journey], [data-stage]').forEach((button) => {
    button.classList.remove('active');
    button.setAttribute('aria-pressed', 'false');
  });
}

function wakeSoundFromInstrument() {
  if (!audioContext) setSound(true);
}

function strikeKey(key) {
  key.classList.remove('struck');
  void key.offsetWidth;
  key.classList.add('struck');
}

function toggleKeyboardNote(noteKey, keyElement) {
  if (state.midiConnected) return;
  wakeSoundFromInstrument();
  if (state.tattooMode) setTattooPresentation(false);
  state.inputSource = 'screen';
  state.inputAnalysis = null;
  state.voiceMidiNotes = [null, null, null];
  state.voiceOctaves = [0, 0, 0];
  state.visualRatios = null;
  state.visualRatioLabels = null;
  state.visualPhases = null;
  state.journeyTrace = null;
  const existingAxis = state.notes.indexOf(noteKey);
  if (existingAxis >= 0) {
    state.notes[existingAxis] = 'off';
    state.selectionOrder = state.selectionOrder.filter((axis) => axis !== existingAxis);
  } else {
    let axis = state.notes.indexOf('off');
    if (axis < 0) axis = state.selectionOrder.shift();
    state.notes[axis] = noteKey;
    state.selectionOrder = state.selectionOrder.filter((item) => item !== axis);
    state.selectionOrder.push(axis);
  }
  clearJourneySelection();
  strikeKey(keyElement);
  refresh();
}

function applyJourneyStage(journeyKey, stageIndex) {
  if (state.midiConnected && midiHeldNotes.size > 0) return;
  wakeSoundFromInstrument();
  const journey = JOURNEYS[journeyKey];
  if (journey.tattooMode) setTattooPresentation(true);
  else if (state.tattooMode) setTattooPresentation(false);
  state.journey = journeyKey;
  state.journeyStage = stageIndex;
  state.inputSource = 'journey';
  state.inputAnalysis = null;
  state.voiceMidiNotes = [null, null, null];
  state.notes = [...journey.stages[stageIndex]];
  state.voiceOctaves = [...(journey.audioOctaves?.[stageIndex] || [0, 0, 0])];
  state.visualRatios = journey.visualRatios ? [...journey.visualRatios[stageIndex]] : null;
  state.visualRatioLabels = journey.visualRatioLabels ? [...journey.visualRatioLabels[stageIndex]] : null;
  state.visualPhases = journey.visualPhases ? [...journey.visualPhases[stageIndex]] : null;
  state.journeyTrace = journey.trace ?? null;
  state.selectionOrder = [0, 1, 2];
  document.getElementById('journey-name').textContent = journey.label;
  document.getElementById('journey-note').textContent = journey.note;
  document.querySelectorAll('[data-journey]').forEach((button) => {
    const active = button.dataset.journey === journeyKey;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
  });
  document.querySelectorAll('[data-stage]').forEach((button) => {
    const active = Number(button.dataset.stage) === stageIndex;
    const label = journey.stageLabels[Number(button.dataset.stage)];
    button.querySelector('span').textContent = label;
    button.setAttribute('aria-label', `${button.querySelector('b').textContent} ${label}`);
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
  });
  refresh(true);
}

function updateReadouts() {
  const selected = state.notes.map((key) => NOTES[key]);
  const sounding = selected.filter((note) => note.ratio > 0);
  const voicingName = sounding.length ? sounding.map((n) => n.short).join(' · ') : 'No notes';
  const heldChordName = state.inputAnalysis?.selected.length
    ? state.inputAnalysis.chordName
    : 'No notes';
  const heldInput = state.inputSource === 'midi' || state.inputSource === 'computer';
  const displayedName = heldInput ? heldChordName : voicingName;
  document.getElementById('chord-name').textContent = `${displayedName} · ${sounding.length}D`;
  const ratioLabels = state.visualRatioLabels || selected.map((note) => note.fraction);
  document.getElementById('ratio-readout').textContent = ratioLabels.join(' : ');
  const terms = selected.map((note, axis) => note.ratio === 0 ? `${['x', 'y', 'z'][axis]}(t) = 0` : `${['x', 'y', 'z'][axis]}(t) = sin(${ratioLabels[axis]}t${axis === 1 ? ' + φ' : axis === 2 ? ' + ψ' : ''})`);
  document.getElementById('equation').textContent = terms.join(' · ');
  selected.forEach((note, axis) => {
    const heldVoice = heldInput ? state.inputAnalysis?.selected[axis] : null;
    const voiceLabel = heldVoice ? `${heldVoice.noteName} · ${note.short}` : note.short;
    document.getElementById(['voice-note-x', 'voice-note-y', 'voice-note-z'][axis]).textContent = voiceLabel;
    const voiceButton = document.querySelector(`[data-voice="${axis}"]`);
    const available = note.ratio > 0;
    voiceButton.disabled = !available;
    voiceButton.classList.toggle('unavailable', !available);
  });
  updateKeyboard();
}

function refresh(articulate = false) {
  updateReadouts();
  buildSculpture();
  updateSynthFrequencies(false, articulate);
}

const midiConnectButton = document.getElementById('midi-connect');
const midiStatus = document.getElementById('midi-status');

function setMidiStatus(label, status) {
  midiStatus.textContent = label;
  midiConnectButton.dataset.status = status;
  midiConnectButton.classList.toggle('connected', status === 'connected');
  midiConnectButton.disabled = status === 'requesting' || status === 'unsupported';
}

function updateMidiControlAvailability() {
  const midiIsHeld = state.midiConnected && (midiHeldNotes.size > 0 || midiEventTimer != null);
  document.querySelectorAll('[data-journey], [data-stage]').forEach((button) => {
    button.disabled = midiIsHeld;
  });
}

function applyHeldNoteAnalysis(source, analysis, articulate = false) {
  if (state.tattooMode) setTattooPresentation(false);
  state.inputSource = source;
  state.inputAnalysis = analysis;
  state.notes = analysis.selected.map((entry) => entry.noteKey);
  state.voiceMidiNotes = analysis.selected.map((entry) => entry.note);
  while (state.notes.length < 3) state.notes.push('off');
  while (state.voiceMidiNotes.length < 3) state.voiceMidiNotes.push(null);
  state.voiceOctaves = [0, 0, 0];
  state.visualRatios = null;
  state.visualRatioLabels = null;
  state.visualPhases = null;
  state.journeyTrace = null;
  state.selectionOrder = analysis.selected.map((_, index) => index);
  const sourceName = source === 'midi' ? 'MIDI' : 'MAC KEYS';
  const description = analysis.selected.length
    ? `${analysis.chordName} · chord-aware selection from ${analysis.heldCount} held note${analysis.heldCount === 1 ? '' : 's'}.`
    : source === 'midi'
      ? 'Play the connected keyboard to map its harmony across X, Y, and Z.'
      : 'Use A–J for notes and Z/X to change octaves.';
  clearJourneySelection(sourceName, description);
  updateMidiControlAvailability();
  refresh(articulate);
}

function applyMidiAnalysis(analysis, articulate = false) {
  applyHeldNoteAnalysis('midi', analysis, articulate);
}

function flushMidiNotes() {
  midiEventTimer = null;
  const analysis = analyzeHeldNotes([...midiHeldNotes.values()]);
  applyMidiAnalysis(analysis, midiShouldArticulate);
  midiShouldArticulate = false;
}

function scheduleMidiRefresh(articulate) {
  midiShouldArticulate ||= articulate;
  if (midiEventTimer) clearTimeout(midiEventTimer);
  midiEventTimer = setTimeout(flushMidiNotes, 25);
  updateMidiControlAvailability();
}

function handleMidiMessage(event, input) {
  const message = parseMidiMessage(event.data);
  if (!message) return;
  const key = `${input.id}:${message.channel}:${message.note}`;
  if (message.type === 'noteon') {
    if (!midiHeldNotes.has(key)) {
      midiHeldNotes.set(key, {
        inputId: input.id,
        channel: message.channel,
        note: message.note,
        order: midiOrder++,
      });
    }
    wakeSoundFromInstrument();
    updateMidiControlAvailability();
    scheduleMidiRefresh(true);
    return;
  }
  midiHeldNotes.delete(key);
  updateMidiControlAvailability();
  scheduleMidiRefresh(false);
}

function connectedMidiInputs() {
  if (!midiAccess) return [];
  return [...midiAccess.inputs.values()].filter((input) => input.state !== 'disconnected');
}

function syncMidiInputs() {
  const inputs = connectedMidiInputs();
  const connectedIds = new Set(inputs.map((input) => input.id));
  inputs.forEach((input) => {
    input.onmidimessage = (event) => handleMidiMessage(event, input);
  });
  let removedHeldNote = false;
  [...midiHeldNotes.entries()].forEach(([key, entry]) => {
    if (!connectedIds.has(entry.inputId)) {
      midiHeldNotes.delete(key);
      removedHeldNote = true;
    }
  });

  const wasConnected = state.midiConnected;
  state.midiConnected = inputs.length > 0;
  if (state.midiConnected) {
    computerHeldNotes.clear();
    const label = inputs.length === 1 ? (inputs[0].name || 'MIDI READY') : `${inputs.length} MIDI INPUTS`;
    setMidiStatus(label.toUpperCase(), 'connected');
    if (!wasConnected) applyMidiAnalysis(analyzeHeldNotes([]));
    else if (removedHeldNote && state.inputSource === 'midi') flushMidiNotes();
  } else {
    setMidiStatus(midiAccess ? 'NO MIDI INPUT' : 'CONNECT MIDI', midiAccess ? 'empty' : 'idle');
    if (wasConnected || state.inputSource === 'midi') {
      if (midiEventTimer) clearTimeout(midiEventTimer);
      midiEventTimer = null;
      midiHeldNotes.clear();
      state.inputSource = 'screen';
      state.inputAnalysis = null;
      state.voiceMidiNotes = [null, null, null];
      state.notes = ['off', 'off', 'off'];
      clearJourneySelection();
      updateMidiControlAvailability();
      refresh();
    } else {
      updateKeyboard();
    }
  }
}

async function connectMidi() {
  if (!('requestMIDIAccess' in navigator)) {
    setMidiStatus('MIDI UNSUPPORTED', 'unsupported');
    return;
  }
  if (midiAccess) {
    syncMidiInputs();
    return;
  }
  setMidiStatus('REQUESTING…', 'requesting');
  try {
    midiAccess = await navigator.requestMIDIAccess({ sysex: false });
    midiAccess.onstatechange = syncMidiInputs;
    syncMidiInputs();
  } catch {
    setMidiStatus('MIDI DENIED · RETRY', 'denied');
  }
}

function isEditableKeyboardTarget(target) {
  return target instanceof Element
    && Boolean(target.closest('input, select, textarea, [contenteditable="true"]'));
}

function setComputerOctave(nextOctave) {
  const octave = clampComputerOctave(nextOctave);
  if (octave === state.computerOctave) return;
  state.computerOctave = octave;
  updateKeyboard();
}

function updateComputerHeldNotes(articulate = false) {
  applyHeldNoteAnalysis('computer', analyzeHeldNotes([...computerHeldNotes.values()]), articulate);
}

function handleComputerKeyDown(event) {
  const noteKey = COMPUTER_NOTE_KEYS[event.code];
  const octaveDelta = COMPUTER_OCTAVE_KEYS[event.code];
  if (!noteKey && !octaveDelta) return;
  if (event.isComposing || event.metaKey || event.ctrlKey || event.altKey || isEditableKeyboardTarget(event.target)) return;
  if (state.midiConnected) return;
  event.preventDefault();

  if (octaveDelta) {
    if (!event.repeat) setComputerOctave(state.computerOctave + octaveDelta);
    return;
  }
  if (event.repeat || computerHeldNotes.has(event.code)) return;

  computerHeldNotes.set(event.code, {
    code: event.code,
    note: computerKeyToMidiNote(event.code, state.computerOctave),
    order: computerNoteOrder++,
  });
  wakeSoundFromInstrument();
  const pianoKey = document.querySelector(`[data-note="${noteKey.noteKey}"]`);
  if (pianoKey) strikeKey(pianoKey);
  updateComputerHeldNotes(true);
}

function handleComputerKeyUp(event) {
  if (!computerHeldNotes.has(event.code)) return;
  event.preventDefault();
  computerHeldNotes.delete(event.code);
  if (!state.midiConnected) updateComputerHeldNotes(false);
}

function releaseComputerNotes() {
  if (computerHeldNotes.size === 0) return;
  computerHeldNotes.clear();
  if (!state.midiConnected && state.inputSource === 'computer') updateComputerHeldNotes(false);
}

document.querySelectorAll('[data-note]').forEach((key) => key.addEventListener('click', () => toggleKeyboardNote(key.dataset.note, key)));
midiConnectButton.addEventListener('click', connectMidi);
document.getElementById('octave-down').addEventListener('click', () => setComputerOctave(state.computerOctave - 1));
document.getElementById('octave-up').addEventListener('click', () => setComputerOctave(state.computerOctave + 1));
window.addEventListener('keydown', handleComputerKeyDown);
window.addEventListener('keyup', handleComputerKeyUp);
window.addEventListener('blur', releaseComputerNotes);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) releaseComputerNotes();
});
if (!('requestMIDIAccess' in navigator)) setMidiStatus('MIDI UNSUPPORTED', 'unsupported');

document.querySelectorAll('[data-journey]').forEach((button) => {
  button.addEventListener('click', () => applyJourneyStage(button.dataset.journey, 0));
});

document.querySelectorAll('[data-stage]').forEach((button) => {
  button.addEventListener('click', () => applyJourneyStage(state.journey || 'gravity', Number(button.dataset.stage)));
});

function bindRange(id, key, outputId, suffix, rebuild = false) {
  const input = document.getElementById(id);
  const paint = () => input.style.setProperty('--fill', `${((input.value - input.min) / (input.max - input.min)) * 100}%`);
  paint();
  input.addEventListener('input', () => {
    state[key] = Number(input.value);
    paint();
    if (outputId) document.getElementById(outputId).textContent = `${input.value}${suffix}`;
    if (rebuild) refresh();
  });
}
bindRange('trace', 'trace', 'trace-value', '×', true);
bindRange('breath', 'breath', 'breath-value', '%', true);
bindRange('flow', 'flow', 'flow-value', '%', false);
bindRange('speed', 'speed', null, '', false);
bindRange('volume', 'volume', null, '', false);
const volumeToDb = (value) => -24 + value * 0.33;
const dbToGain = (db) => Math.pow(10, db / 20);
function updateVolumeReadout() {
  const db = volumeToDb(state.volume);
  document.getElementById('volume-value').textContent = `${db >= 0 ? '+' : '−'}${Math.abs(Math.round(db))} dB`;
}
updateVolumeReadout();
document.getElementById('volume').addEventListener('input', () => {
  updateVolumeReadout();
  if (!audioContext || !masterGain || !state.soundOn) return;
  masterGain.gain.setTargetAtTime(dbToGain(volumeToDb(state.volume)), audioContext.currentTime, 0.08);
});

const soundToggle = document.getElementById('sound-toggle');
const soundState = document.getElementById('sound-state');
function setSound(active) {
  if (active) {
    ensureAudio();
    audioContext.resume().catch(() => {});
  }
  state.soundOn = active;
  soundToggle.classList.toggle('active', active);
  soundToggle.setAttribute('aria-checked', String(active));
  soundState.textContent = active ? 'SOUND ON' : 'MUTED';
  if (masterGain) masterGain.gain.setTargetAtTime(active ? dbToGain(volumeToDb(state.volume)) : 0, audioContext.currentTime, 0.12);
}
soundToggle.addEventListener('click', () => setSound(!state.soundOn));

document.querySelectorAll('[data-voice]').forEach((button) => {
  button.addEventListener('click', () => {
    const axis = Number(button.dataset.voice);
    if (state.notes[axis] === 'off') return;
    state.voicesOn[axis] = !state.voicesOn[axis];
    button.classList.toggle('active', state.voicesOn[axis]);
    button.setAttribute('aria-checked', String(state.voicesOn[axis]));
    if (audioContext && synthVoices[axis]) synthVoices[axis].gain.gain.setTargetAtTime(state.voicesOn[axis] ? VOICE_GAIN : 0, audioContext.currentTime, 0.06);
  });
});

const rotateToggle = document.getElementById('rotate-toggle');
const motionState = document.getElementById('motion-state');
function setRotation(active) {
  if (state.viewMode !== 'free' && active) return;
  state.autoRotate = active;
  rotateToggle.classList.toggle('active', active);
  rotateToggle.setAttribute('aria-checked', String(active));
  motionState.textContent = active ? 'Flowing slowly' : 'Held in space';
}
setRotation(state.autoRotate);
rotateToggle.addEventListener('click', () => setRotation(!state.autoRotate));

function viewStatusForMode(mode) {
  if (mode === 'free') return 'DRAG TO ORBIT · SCROLL TO ZOOM';
  return `LOOKING ALONG ${mode.toUpperCase()} · ${mode === 'x' ? 'YZ' : mode === 'y' ? 'XZ' : 'XY'} PLANE`;
}

function updateTattooCamera() {
  const viewHeight = 6.4;
  const aspect = innerWidth / innerHeight;
  tattooCamera.left = -(viewHeight * aspect) / 2;
  tattooCamera.right = (viewHeight * aspect) / 2;
  tattooCamera.top = viewHeight / 2;
  tattooCamera.bottom = -viewHeight / 2;
  tattooCamera.zoom = 1;
  const center = new THREE.Vector3(field.position.x, 0, 0);
  const direction = new THREE.Vector3(1, 0, 1.2).normalize();
  tattooCamera.position.copy(center).addScaledVector(direction, 10);
  tattooCamera.up.set(0, 1, 0);
  tattooCamera.lookAt(center);
  tattooCamera.updateProjectionMatrix();
}

function setTattooPresentation(active) {
  if (active === state.tattooMode) return;
  const traceInput = document.getElementById('trace');
  const breathInput = document.getElementById('breath');
  if (active) {
    tattooPresentationBackup = {
      position: perspectiveCamera.position.clone(),
      up: perspectiveCamera.up.clone(),
      target: controls.target.clone(),
      fieldRotation: field.rotation.clone(),
      viewMode: state.viewMode,
      autoRotate: state.autoRotate,
      wasAutoRotate: state.wasAutoRotate,
    };
    state.tattooMode = true;
    state.viewMode = 'tattoo';
    state.autoRotate = false;
    cameraTransition = null;
    field.rotation.set(0, 0, 0);
    camera = tattooCamera;
    updateTattooCamera();
    renderPass.camera = camera;
    controls.object = camera;
    controls.target.set(field.position.x, 0, 0);
    controls.enableRotate = false;
    controls.enableZoom = true;
    controls.update();
    cage.visible = false;
    energyNodes.forEach((node) => { node.visible = false; });
    rotateToggle.disabled = true;
    rotateToggle.classList.remove('active');
    rotateToggle.setAttribute('aria-checked', 'false');
    document.querySelectorAll('[data-view]').forEach((button) => {
      button.classList.remove('active');
      button.setAttribute('aria-pressed', 'false');
    });
    document.getElementById('view-status').textContent = 'TATTOO · ORTHOGRAPHIC 3/4 · CAMERA LOCKED';
    motionState.textContent = 'Tattoo projection locked';
    traceInput.disabled = true;
    breathInput.disabled = true;
    document.getElementById('trace-value').textContent = '1×';
    document.getElementById('breath-value').textContent = '0%';
    return;
  }

  const backup = tattooPresentationBackup;
  state.tattooMode = false;
  camera = perspectiveCamera;
  renderPass.camera = camera;
  controls.object = camera;
  if (backup) {
    camera.position.copy(backup.position);
    camera.up.copy(backup.up);
    controls.target.copy(backup.target);
    field.rotation.copy(backup.fieldRotation);
    state.viewMode = backup.viewMode;
    state.autoRotate = backup.autoRotate;
    state.wasAutoRotate = backup.wasAutoRotate;
  } else {
    camera.position.copy(defaultCamera);
    camera.up.copy(defaultCameraUp);
    controls.target.set(0, 0, 0);
    field.rotation.set(0, 0, 0);
    state.viewMode = 'free';
  }
  controls.enableRotate = state.viewMode === 'free';
  controls.enableZoom = true;
  controls.update();
  cage.visible = true;
  energyNodes.forEach((node) => { node.visible = true; });
  rotateToggle.disabled = state.viewMode !== 'free';
  rotateToggle.classList.toggle('active', state.autoRotate);
  rotateToggle.setAttribute('aria-checked', String(state.autoRotate));
  document.querySelectorAll('[data-view]').forEach((button) => {
    const selected = button.dataset.view === state.viewMode;
    button.classList.toggle('active', selected);
    button.setAttribute('aria-pressed', String(selected));
  });
  document.getElementById('view-status').textContent = viewStatusForMode(state.viewMode);
  motionState.textContent = state.viewMode === 'free'
    ? (state.autoRotate ? 'Flowing slowly' : 'Held in space')
    : 'Projection locked';
  traceInput.disabled = false;
  breathInput.disabled = false;
  document.getElementById('trace-value').textContent = `${state.trace}×`;
  document.getElementById('breath-value').textContent = `${state.breath}%`;
  tattooPresentationBackup = null;
}

function setViewMode(mode) {
  if (mode === state.viewMode) return;
  if (mode !== 'free' && state.viewMode === 'free') state.wasAutoRotate = state.autoRotate;
  state.viewMode = mode;
  const center = new THREE.Vector3(field.position.x, 0, 0);
  const distance = 10;
  const targets = {
    free: { position: defaultCamera.clone(), up: defaultCameraUp.clone(), target: new THREE.Vector3() },
    x: { position: center.clone().add(new THREE.Vector3(distance, 0, 0)), up: new THREE.Vector3(0, 1, 0), target: center },
    y: { position: center.clone().add(new THREE.Vector3(0, distance, 0)), up: new THREE.Vector3(0, 0, -1), target: center },
    z: { position: center.clone().add(new THREE.Vector3(0, 0, distance)), up: new THREE.Vector3(0, 1, 0), target: center },
  };
  if (mode !== 'free') {
    setRotation(false);
    field.rotation.set(0, 0, 0);
  }
  controls.enableRotate = mode === 'free';
  rotateToggle.disabled = mode !== 'free';
  cameraTransition = {
    started: performance.now(),
    duration: 720,
    fromPosition: camera.position.clone(),
    fromUp: camera.up.clone(),
    fromTarget: controls.target.clone(),
    ...targets[mode],
  };
  document.querySelectorAll('[data-view]').forEach((button) => {
    const active = button.dataset.view === mode;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
  });
  document.getElementById('view-status').textContent = viewStatusForMode(mode);
  motionState.textContent = mode === 'free' ? (state.autoRotate ? 'Flowing slowly' : 'Held in space') : 'Projection locked';
  if (mode === 'free') setRotation(state.wasAutoRotate);
}
document.querySelectorAll('[data-view]').forEach((button) => button.addEventListener('click', () => {
  if (state.tattooMode) setTattooPresentation(false);
  setViewMode(button.dataset.view);
}));

document.querySelectorAll('[data-palette]').forEach((button) => {
  button.addEventListener('click', () => {
    state.palette = button.dataset.palette;
    if (state.palette === 'auto') autoPaletteStarted = performance.now();
    document.querySelectorAll('[data-palette]').forEach((item) => {
      const active = item === button;
      item.classList.toggle('active', active);
      item.setAttribute('aria-pressed', String(active));
    });
    if (!sculpture) return;
  });
});

function updatePalette(now) {
  if (!sculpture) return;
  if (state.palette === 'auto') {
    const secondsPerPalette = 14;
    const cursor = ((now - autoPaletteStarted) / 1000) / secondsPerPalette;
    const fromIndex = Math.floor(cursor) % PALETTE_ORDER.length;
    const toIndex = (fromIndex + 1) % PALETTE_ORDER.length;
    const localProgress = cursor - Math.floor(cursor);
    const blend = localProgress * localProgress * (3 - 2 * localProgress);
    const from = PALETTE_COLORS[PALETTE_ORDER[fromIndex]];
    const to = PALETTE_COLORS[PALETTE_ORDER[toIndex]];
    paletteScratch.forEach((color, index) => color.lerpColors(from[index], to[index], blend));
  } else {
    const target = PALETTE_COLORS[state.palette];
    paletteScratch.forEach((color, index) => color.copy(target[index]));
  }
  const ease = state.palette === 'auto' ? 0.08 : 0.055;
  sculpture.material.uniforms.uColorA.value.lerp(paletteScratch[0], ease);
  sculpture.material.uniforms.uColorB.value.lerp(paletteScratch[1], ease);
  sculpture.material.uniforms.uColorC.value.lerp(paletteScratch[2], ease);
  energyNodes.forEach((node, index) => node.material.color.lerp(paletteScratch[index], ease));
}

document.getElementById('reset-view').addEventListener('click', () => {
  if (state.tattooMode) setTattooPresentation(false);
  if (state.viewMode !== 'free') setViewMode('free');
  else {
    camera.position.copy(defaultCamera);
    camera.up.copy(defaultCameraUp);
    controls.target.set(0, 0, 0);
    field.rotation.set(0, 0, 0);
    controls.update();
  }
});

document.getElementById('collapse-panel').addEventListener('click', (event) => {
  const panel = document.getElementById('control-panel');
  panel.classList.toggle('collapsed');
  event.currentTarget.setAttribute('aria-expanded', String(!panel.classList.contains('collapsed')));
});

let lastTime = performance.now();
function animate(now) {
  requestAnimationFrame(animate);
  const delta = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;
  if (cameraTransition) {
    const progress = Math.min((now - cameraTransition.started) / cameraTransition.duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3);
    camera.position.lerpVectors(cameraTransition.fromPosition, cameraTransition.position, eased);
    camera.up.lerpVectors(cameraTransition.fromUp, cameraTransition.up, eased).normalize();
    controls.target.lerpVectors(cameraTransition.fromTarget, cameraTransition.target, eased);
    if (progress === 1) cameraTransition = null;
  }
  if (state.autoRotate) {
    const velocity = 0.025 + state.speed * 0.0018;
    field.rotation.y += delta * velocity;
    field.rotation.x += delta * velocity * 0.18;
  }
  stars.rotation.y -= delta * 0.002;
  retiringSculptures = retiringSculptures.filter(({ mesh, started }) => {
    const progress = Math.min((now - started) / 680, 1);
    mesh.material.uniforms.uTime.value = now / 1000;
    mesh.material.uniforms.uOpacity.value = 1 - progress;
    mesh.scale.multiplyScalar(1 + delta * 0.035);
    if (progress < 1) return true;
    field.remove(mesh);
    mesh.geometry.dispose();
    mesh.material.dispose();
    return false;
  });
  if (sculpture && activeCurve) {
    updatePalette(now);
    sculpture.material.uniforms.uTime.value = now / 1000;
    sculpture.material.uniforms.uFlow.value = state.flow / 100;
    const revealProgress = Math.min((now - revealStarted) / 920, 1);
    sculpture.material.uniforms.uReveal.value = 1 - Math.pow(1 - revealProgress, 3);
    const breathAmount = state.tattooMode ? 0 : (state.breath / 100) * (state.soundOn ? 0.028 : 0.018);
    const breathingScale = 1 + Math.sin(now * 0.00115) * breathAmount;
    sculpture.scale.setScalar(breathingScale);
    const travelSpeed = 0.012 + (state.flow / 100) * 0.045;
    energyNodes.forEach((node, index) => {
      const progress = (now * 0.001 * travelSpeed + node.userData.offset) % 1;
      activeCurve.getPoint(progress, node.position);
      node.position.multiplyScalar(breathingScale);
      const shimmer = 0.82 + 0.35 * Math.sin(now * 0.004 + index * 2.1);
      node.scale.setScalar(shimmer * breathingScale);
    });
  }
  controls.update();
  composer.render();
}

function onResize() {
  perspectiveCamera.aspect = innerWidth / innerHeight;
  perspectiveCamera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(innerWidth, innerHeight);
  composer.setSize(innerWidth, innerHeight);
  bloom.setSize(innerWidth, innerHeight);
  field.position.x = innerWidth > 900 ? 0.75 : 0;
  if (state.tattooMode) {
    updateTattooCamera();
    controls.target.set(field.position.x, 0, 0);
    controls.update();
  }
}
window.addEventListener('resize', onResize);

refresh();
requestAnimationFrame(animate);

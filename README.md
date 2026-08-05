# Harmonic Field

An interactive three-dimensional harmonograph built with Three.js and Vite. Each axis is driven by a note's pure frequency ratio, turning a three-note voicing into one continuous spatial curve.

## Run locally

```bash
pnpm install
pnpm dev
```

Open the local URL printed by Vite. Create a production bundle with:

```bash
pnpm test
pnpm build
```

## Controls

- Map root, minor/major third, fifth, dominant seventh, ninth, flat ninth, or thirteenth to any of the X/Y/Z axes.
- Clear selected keys to reduce the form from 3D to 2D, 1D, or the empty state.
- Play a fixed-C chromatic octave keyboard: selected keys fill X/Y/Z, toggling a key clears it, and a fourth note replaces the oldest voice.
- Play from a Mac keyboard with Logic-style Musical Typing: A/W/S/E/D/F/T/G/Y/H/U/J play C through B while held, and Z/X move the range down/up by octaves (C1–C7).
- Connect a MIDI keyboard in Chrome or Edge: held notes are grouped into chords, inversions are recognized, and the root plus two defining tones drive X/Y/Z while the synth preserves the controller's real register.
- Hold any number of MIDI notes across the full 0–127 range; the harmonic selector reduces them to three visual voices and note releases collapse the form back through 2D, 1D, and empty.
- Move through nine researched harmonic journeys spanning suspended harmony, clear ii–V–I and minor-plagal cadences, altered harmony, quartal voicings, and common-tone dominant resolution.
- Enter the Tattoo journey to compare one-period `5:6:10`, `4:5:7`, and `4:5:8` visual shells with stage-specific phases and an automatic locked orthographic camera.
- Start from the minor, major, dominant, or open-voicing presets.
- Shape the curve with trace length, animated breath, flowing shader light, and selectable color palettes.
- Leave the palette on Auto to slowly crossfade Aurora → Solar → Night, or choose a fixed palette manually.
- Pause/resume automatic rotation and set its speed.
- Lock the camera to X, Y, or Z for exact 2D projections, then return to free orbit.
- Unmute a soft Web Audio synth whose three voices follow the same pure note ratios; each axis voice can also be muted independently.
- Drag to orbit and scroll/pinch to zoom; **Reset view** restores the original composition.

Web MIDI requires explicit browser permission. Localhost works for development; hosted versions must use HTTPS. Velocity, sustain, pitch bend, aftertouch, CC messages, MIDI output, and SysEx are intentionally ignored.

The default major form uses:

```text
x(t) = sin(t)
y(t) = sin(5/4 t + φ)
z(t) = sin(3/2 t + ψ)
```

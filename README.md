# Harmonic Field

An interactive three-dimensional harmonograph built with Three.js and Vite. Each axis is driven by a note's pure frequency ratio, turning a three-note voicing into one continuous spatial curve.

## Run locally

```bash
pnpm install
pnpm dev
```

Open the local URL printed by Vite. Create a production bundle with:

```bash
pnpm build
```

## Controls

- Map root, minor/major third, fifth, dominant seventh, ninth, flat ninth, or thirteenth to any of the X/Y/Z axes.
- Clear any axis to reduce the form from 3D to 2D or 1D; at least one axis always remains active.
- Start from the minor, major, dominant, or open-voicing presets.
- Shape the curve with an understandable trace length, voice-texture harmonics, and a slow breathing contour.
- Pause/resume automatic rotation and set its speed.
- Lock the camera to X, Y, or Z for exact 2D projections, then return to free orbit.
- Unmute a soft Web Audio synth whose three voices follow the same pure note ratios; each axis voice can also be muted independently.
- Drag to orbit and scroll/pinch to zoom; **Reset view** restores the original composition.

The default major form uses:

```text
x(t) = sin(t)
y(t) = sin(5/4 t + φ)
z(t) = sin(3/2 t + ψ)
```

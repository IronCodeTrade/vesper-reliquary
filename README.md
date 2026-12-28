# Vesper Reliquary

A playable 3D browser game for the **Z-Axis Awards** (Meshy), **Gaming** track.

**Play in the browser:** see the live demo link below (once published).
**Source:** https://github.com/IronCodeTrade/vesper-reliquary

The floating isles of Vesper have gone dark. You are the Lantern-Bearer, a hooded warden carrying a brass lantern. Twelve gilded star-seeds have fallen across four outer isles joined to the heart isle by narrow bridges. Gather them, carry at most three at a time, and bring them home to the Celestial Reliquary at the centre. Each seed returned makes the reliquary burn brighter. Frostveil Lantern Wraiths patrol the bridges and chase you; a touch drains your lantern and knocks a carried seed loose, but the seed falls nearby, so the night can still be finished. Dash with Shift to slip past them. Return all twelve seeds and the night is won; if the lantern goes out, it is lost.

The game runs entirely in the browser with [Three.js](https://threejs.org/) and WebGL, with no install.

## 3D models (Meshy 6 Lite)

All six key 3D assets were generated with **Meshy 6 Lite** (Image-to-3D) from original reference images (`meshy-refs/`):

| Asset | File | Role in the game |
| --- | --- | --- |
| Lantern-Bearer | `public/models/player.glb` | Player character |
| Celestial Reliquary | `public/models/reliquary.glb` | Central shrine where seeds are returned |
| Frostveil Lantern Wraith | `public/models/wisp.glb` | Enemy (5 instances) |
| Violet Elderwood | `public/models/tree.glb` | Island trees (16 instances) |
| Amethyst & Turquoise Crystal Shrine | `public/models/crystal.glb` | Glowing island props (6 instances) |
| Gilded Sunheart star-seed | `public/models/seed.glb` | Collectible (12 instances) |

The raw Meshy downloads were very dense (about 44 MB in total). They were simplified with meshoptimizer, given recomputed normals, quantised and meshopt-compressed (`EXT_meshopt_compression`), down to about 5.2 MB for all six. Because free-plan Meshy downloads are untextured, colour was baked into each mesh as vertex colours projected from the reference image, plus a per-vertex glow mask for the parts that emit light. `public/models/manifest.json` controls each model's scale, ground placement, facing and material settings.

**Credit:** 3D models created with Meshy – CC BY 4.0 License. (Free-plan Meshy models are licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The same credit is shown on the game's title screen.)

## Controls

- **WASD** or **arrow keys**: move, relative to the camera
- **Shift**: dash
- **Drag** with the mouse: orbit the camera
- **Wheel**: zoom
- **M**: mute
- **Enter** or **Space**: start or restart
- **Touch** (phones and tablets): left stick and a Dash button

## Run locally

Requires Node.js 20 or newer.

```bash
git clone https://github.com/IronCodeTrade/vesper-reliquary.git
cd vesper-reliquary
npm install
npm run dev
```

Then open the local URL printed by Vite (usually http://localhost:5173).

Production build:

```bash
npm run build      # writes the static site to dist/
npm run preview    # serves dist/ locally
```

The `dist/` folder is a plain static site and can be hosted anywhere (for example Vercel, GitHub Pages or Netlify).

Smoke test (builds first; serves `dist/` and drives headless Chrome through Playwright):

```bash
npm run build
npm test
```

To check that all six Meshy models load with no console errors, serve `dist/` on port 4179 and run `node scripts/verify-meshy.mjs`.

## Project layout

- `index.html`, `src/`: game code (world, gameplay, assets loader, procedural audio, styles)
- `public/models/`: the six optimised Meshy GLB models and `manifest.json`
- `meshy-refs/`: reference images used for Meshy Image-to-3D and colour baking
- `shots/`: screenshots, including the cover and the Meshy workflow collage
- `scripts/`: model optimisation, colour baking, screenshot and verification scripts
- `SUBMISSION_DRAFT.md`: the Z-Axis Awards submission text

## Sound

All sound is generated in the browser with the Web Audio API. There are no third-party audio files.

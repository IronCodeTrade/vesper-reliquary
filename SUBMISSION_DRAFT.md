# Z-Axis Awards — submission draft (NOT submitted)

Status: draft for Krzysztof's review. The game is published on GitHub and deployed on Vercel; the Z-Axis Awards form has not been submitted.
Deadline: 24 January 2027, 23:59 UTC (25 January 2027, 00:59 CET).

---

## Title

Vesper Reliquary

## Track

Gaming

(Declaring Meshy as a tool also enters the work for the Best Use of Meshy tool award.)

## Entrant

Krzysztof Michalak

## Cover image

`shots/cover-meshy.png` (1280×720)

## Images of the work

- `shots/cover-meshy.png` — title / scenic cover
- `shots/play-meshy-1.png` — gameplay: the Lantern-Bearer, Violet Elderwood trees, crystal shrine and a star-seed
- `shots/play-meshy-2.png` — close-up: the Celestial Reliquary and a Frostveil Lantern Wraith
- `shots/meshy-workflow.png` — workflow proof: reference images → Meshy 6 Lite models → in-game renders

A demo video is not made yet. The rules accept images instead of a video.

## Description

Vesper Reliquary is a playable 3D browser game set on the floating isles of Vesper, which have gone dark. You are the Lantern-Bearer, a hooded warden carrying a brass lantern. Twelve gilded star-seeds have fallen across four outer isles joined to the heart isle by narrow bridges. Gather them, carry at most three at a time, and bring them home to the Celestial Reliquary at the centre. Each seed returned makes the reliquary burn brighter. Frostveil Lantern Wraiths patrol the bridges and chase you; a touch drains your lantern and knocks a carried seed loose, but the seed falls nearby, so the night can still be finished. Dash with Shift to slip past them. Return all twelve seeds and the night is won; if the lantern goes out, it is lost.

The game runs entirely in the browser with Three.js and WebGL, with no install. Controls: WASD or arrow keys to move (relative to the camera), Shift to dash, drag to orbit the camera, wheel to zoom, M to mute, plus touch controls on phones and tablets. All sound is generated live with the Web Audio API.

The world is lit as a dusk-to-night scene: a rose and violet sky, aurora ribbons, a dark sea of clouds below the isles, warm lantern light around the player, and bloom on every glowing object — lantern glass, star-seeds, crystal shards and the reliquary's golden star.

## Creative workflow

1. **Concept and art direction.** I designed the world, story and six hero assets: the Lantern-Bearer, the Celestial Reliquary, the Frostveil Lantern Wraith, the Violet Elderwood tree, the Amethyst & Turquoise Crystal Shrine and the Gilded Sunheart star-seed. For each asset I prepared a studio reference image that fixes silhouette, costume, ornament and colour palette.
2. **Meshy Image-to-3D.** Each reference image was turned into a 3D model with Meshy 6 Lite (Image-to-3D) on the free plan, which provides untextured meshes. The six GLB downloads keep the fine sculpted detail of the references: embroidery and folds on the robe, gothic tracery on the reliquary, roots and bark on the elderwood, and facets on the crystals.
3. **Optimisation.** The raw downloads were very dense (about 160k–913k triangles each, 44 MB in total, the tree alone 16 MB). I simplified them with meshoptimizer to about 14k–45k triangles, keeping the silhouettes, recomputed normals, quantised the attributes and applied meshopt compression. The result is about 5.2 MB for all six models, so the game loads in a few seconds.
4. **Colour without textures.** Because free-plan Meshy downloads are untextured, I baked colour into each mesh: the reference image is projected from the front onto the model and stored as vertex colours, and a per-vertex glow mask marks the parts that should emit light (lantern glass, the wraith's cyan lantern and wisps, the star-seed's golden heart, turquoise crystal shards, the star in the reliquary niche). In the engine each model gets a stylized physically based material tuned per asset — cloth-like roughness for the robe and trees, polished metal for the gold reliquary and star-seed, glossy crystal — plus emissive accents driven by the glow mask.
5. **Game and world.** The islands, bridges, sky, aurora, lighting, gameplay rules, camera, HUD and procedural audio were built in Three.js. A manifest controls each model's scale, ground placement, facing and material settings, and the Meshy models replace the earlier placeholder shapes.
6. **Testing.** The production build was checked in headless Chrome: all six Meshy models load (HTTP 200) and appear in the scene, with zero console errors and zero failed network requests.

## Where Meshy was used

Meshy 6 Lite (Image-to-3D) generated all six key 3D assets of the game from my reference images:

| Asset | File | Role in the game |
| --- | --- | --- |
| Lantern-Bearer | `player.glb` | Player character |
| Celestial Reliquary | `reliquary.glb` | Central shrine where seeds are returned |
| Frostveil Lantern Wraith | `wisp.glb` | Enemy (5 instances) |
| Violet Elderwood | `tree.glb` | Island trees (16 instances) |
| Amethyst & Turquoise Crystal Shrine | `crystal.glb` | Glowing island props (6 instances) |
| Gilded Sunheart star-seed | `seed.glb` | Collectible (12 instances) |

Meshy is central to the look of the game: every character, enemy, collectible and landmark prop the player sees is a Meshy model. The workflow collage `shots/meshy-workflow.png` shows the reference images, the Meshy models and the final in-game renders.

## Attribution

3D models created with Meshy – CC BY 4.0 License.

(Free-plan Meshy models are licensed CC BY 4.0 and must credit Meshy. The same credit is shown on the game's title screen.)

## AI and creative tools used

- **Meshy 6 Lite** (Image-to-3D, free plan) — the six 3D models
- **Three.js** — 3D engine, lighting, shadows, bloom post-processing
- **Vite** — build
- **glTF Transform + meshoptimizer** — mesh simplification, quantisation and meshopt compression
- **Python (NumPy, SciPy, Pillow)** — baking vertex colours and glow masks from the reference images; workflow collage
- **Web Audio API** — procedural sound
- **Playwright + headless Chrome** — automated testing and screenshots
- **AI assistant (Grok Bot)** — programming, asset processing and testing support

## Links (optional fields)

- Playable demo link: https://vesper-reliquary.vercel.app (public, verified HTTP 200, all six Meshy models load, 0 console errors)
- Source code repository: https://github.com/IronCodeTrade/vesper-reliquary (public, verified HTTP 200)
- Model files: `public/models/*.glb` (optimised, in the repository)

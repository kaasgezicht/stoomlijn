# Art style guide

Everything in the world is a **voxel model** rendered to pixel sprites by `render/voxel.js`, so all art shares one light, one palette and one outline rule. Recipes live in `models/`, built from the parts in `models/kit.js`, using only materials from `models/palette.js`.

## Scale
- **1 world unit = 1 screen pixel** along x. A tile is **16 units** (32×16 px diamond), which stands for 16 m.
- **Voxel size 0.5 units** (`VOXEL`). Details thinner than 0.5 vanish, so make rails, rods and window bars at least 0.6.
- Heights: a person ≈ 6 units, a coach roof ≈ 17, a station eave ≈ 24, a terrain level = 8 px.
- Rolling stock: track gauge ±3 (wheels at y ±3.6), buffers at z 4.2, rail top at z 0; models are centred on x = 0, with +x as the front.

## Projection and depth
- Screen: `sx = x − y`, `sy = (x + y)/2 − z`. Depth `D = x + y + z`: bigger is nearer the viewer.
- Sprites carry depth per pixel; the compositor (`render/frame.js`) keeps the nearest pixel, so overlaps are always exact.
- Visible faces are +x (lower right), +y (lower left) and +z (top).

## Light and shading
- One sun: `LG = normalize(−0.55, 0.25, 1)`, from the upper left and slightly behind. Shadows fall to the lower right.
- Brightness = 0.3 + 0.8 × max(0, normal·light), plus per-voxel noise for textured materials (`tex`).
- Shiny materials (`spec`, e.g. brass, iron, glass) get a white highlight where the half vector lines up.
- Brightness is mapped onto the material's **ramp** (3–6 colours, dark → light) with a 4×4 **Bayer dither**, so shading stays in the palette.
- **Edges**: a pixel one ramp step darker wherever depth jumps by more than 2.5 behind a neighbour.
- **Outline**: a 1 px rim around every sprite in the material's darkest colour × (0.6, 0.6, 0.66).

## Palette rules
- New colours go into `models/palette.js` as a new material with a full ramp, never as a raw colour in a recipe.
- Ramps run dark → light with a slight hue shift (cooler shadows, warmer lights). 5 steps is the norm.
- Saturated colours (red, brass, lamp) are for small accents; large areas use muted ramps (slate, stone, cream, grass).

## Models and the atlas
- Rolling stock is baked at **32 headings**, buildings at **4 quarter turns** (`models/index.js`).
- After changing a recipe: `node tools/bake-atlas.js`, then `node tools/shot.js atlas` and look at `shots/atlas.png`.
- Static buildings (`models/sites/`) are drawn into the terrain chunks: every pixel belongs to the footprint tile of the voxel it shows, and only that tile's chunk draws it, so they may cross chunk edges. They must stay under `ABOVE` (72 px) above their tile (a test checks). Things that move (cranes, trains, animals) are separate sprites.

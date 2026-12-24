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
- **Never colour alone** (PLAN §97): lines that differ only by colour stay 12 apart in OKLab to every kind of colour-blind eye (`usability.test.js`), and anything more has a shape, a sign or a word as well.
- **After dark** (PLAN §58) `glass`, `lamp`, `fire`, `siglit` and `siggreen` shine by themselves: use them for what should be lit, and never put one of their colours in another ramp.

With "Improved lighting" on (PLAN §80) shadows and lamps come from the depth of every pixel. So give a model its true depth, close it at the back, and let it stand on the ground: a part that floats throws a shadow that floats. Look at new art with the switch on and off.

## The detailed style (PLAN §68): for every new engine, wagon and building
Pictures: `docs/style/` (`before-after`, `sizes`, `styles`, `zooms`; made by the scene `study`). Examples to start from: `models/study/villa.js`, `station.js`, their parts in `parts.js`. Drawn by `render/detail.js`, style `rich`. `node tools/study.js out.png villa 4 rich 16 0` shows one model large (name, pixels a unit, style, pixels of the picture a unit, quarter turns).
- **Resolution: 4 pixels a world unit** at 4x zoom, 2 at 2x, 1 at 1x and further out. One recipe takes `S` and leaves out what would be thinner than a pixel. Never more than one art pixel to a pixel of the game's screen. 8 is not used: no longer pixel art, and six times the work.
- **Least sizes** in units: at S 4 a line 0.25, a gap 0.25, a thing to recognise 0.75; at S 2 twice that.

Do:
- Start with the **silhouette**: gables, chimneys, finials, domes, a cab roof. It must be known by its outline alone, and at 1x.
- Give each face **three sizes of things**: large (bay, gable, canopy), middle (windows, doors, bands), small (glazing bars, ridge crest, rivets). Leave plain wall between them, so that the eye rests.
- Give things **real depth**: windows stand back 0.3 to 0.5, sills and bands stick out, eaves hang over. The renderer turns that into shadow; never paint a shadow.
- Give flat things a flat colour. **Texture in clumps**: a few bricks or slates darker or lighter, together, most of them plain. Courses of slate as one dark line each.
- Use **round shapes only for what is round** (boiler, dome, pots, wheels), with the exact direction of the surface (`n` of `P`; `cylX`, `cylZ`, `sph` have it). Everything else gets hard edges.
- **Contrast at the edges**: pale stone or white paint round openings, corners and gables against dark brick; brass and red only as accents.
- Use the seven-step ramps (`wallR` to `hedge`, `soot`): shadows towards blue and violet, lights towards yellow.
- Windows: a frame, a middle rail, bars, a pale arch or lintel, a sill, and curtains or a blind that differ from window to window. Glass is `glass`, or it won't shine at night.

Don't:
- No dither, noise or checks on a surface; no pixel that stands alone (a test looks for them).
- No black outline all round: dark below and on the shaded side, a soft one on the lit side. The renderer does it.
- No rows of the same window on every wall, no bare back or side walls, no roof without ridge, courses and gutter.
- No detail for its own sake: if it can't be recognised at 4x, leave it out.
- Don't mix sizes of pixels on one thing.
- Letters start on a quarter unit; nothing (strap, chain, rib) crosses them. A size only changes the picture in steps of the voxel: 0.25 at 4x, 0.5 at 1x (PLAN §74).

- **Machines on wheels off the rails** (V10, `models/farm/`): wheels are live parts; the body holds a thin hoop hidden in each rim (`hoop`), or the machine floats without a shadow. A straw hat needs a wide brim and a band, or it reads as fair hair.
- **Trees and bushes** (V12a, `models/scenery/`): clumps of leaves (`clump`) on limbs (`limb`), never one ball: many small clumps of like size, gaps between them, the light on the crown as a whole.
- **Seasons** (L1b, `models/scenery/year.js`, `render/season.js`): greens go yellow in spring, olive in autumn, dull in winter, never brown. Leaves go one by one. Bare twigs: no outline, lighter than the trunk, a haze rather than a tangle. No season's colour may be one that shines at night. Known by the outline alone: first the big shape, then where the trunk shows. Look at each one at 1x too, where twigs vanish, and in a wood of its own kind.
- **Worked ground** (V10, `render/farms/`): colour from a ramp of six per crop, light from height, in clumps; between two crops' colours a third one, never two hard ones side by side.

Victorian vocabulary: red brick with bands and arches of yellow, blue or stone; corner stones; slate with red ridge tiles and a crest; carved barge-boards and finials; tall stacks with bands, caps and pots; sashes and bays; iron columns with brackets, glazed canopies with a toothed board; railings; enamel signs; gas lamps. Paint: maroon, bottle green, dark blue, off-white.

**How it is stored and drawn** (built in V6a for trains, PLAN §69; V9a for houses, PLAN §75; V9b for stations and depots, PLAN §76; V9c for industries): sprites at 2 and 4 pixels a unit are **made on the device from the recipes, in a worker**, when first needed; the coarser one shows until then. Nothing is added to the download but code. The filled grid is kept while its model is in view, so another heading only has to be drawn. At most 48 MB of finished sprites, the longest unseen go first. What moves is not in the sprite: it is drawn live (`render/live.js`), so a recipe leaves wheels and rods out.

## Double density (PLAN §59)
All engines and wagons are in the detailed style: 2x and the store show the same recipe at `S` 2, made on the device (PLAN §73, §74). What still holds:
- A model may have a second recipe (`fine`) drawn at 2 pixels a world unit with voxels of 0.25: shown at 2x zoom and in the store. Details may be 0.25 to 0.5 thick there. Hardly any dither; upper edges a step lighter, so that plates and corners look crisp.
- Both versions keep the same outline. Leave rivets, clamps and lettering out of the plain one. Spokes get a dark ground, or the far wheels show through.

## Palette rules
- New colours go into `models/palette.js` as a new material with a full ramp, never as a raw colour in a recipe.
- Ramps run dark → light with a slight hue shift (cooler shadows, warmer lights). 5 steps is the norm.
- Saturated colours (red, brass, lamp) are for small accents; large areas use muted ramps (slate, stone, cream, grass).

## Models and the atlas
- Rolling stock is baked at **32 headings**, buildings at **4 quarter turns** (`models/index.js`).
- After changing a recipe: `node tools/bake-atlas.js`, then `node tools/shot.js atlas` and look at `shots/atlas.png`.
- Fine buildings (`BUILDINGS` in `models/sites/index.js`) are in the chunks at 1x only; at 2x and 4x they are sprites over a chunk drawn bare (`render/buildings.js`). What lies on the ground is at least half a unit thick, or the land shows through. At 1x a window is glass with one pale line, so that towns shine at night.
- Static buildings (`models/sites/`) are drawn into the terrain chunks: every pixel belongs to the footprint tile of the voxel it shows, and only that tile's chunk draws it, so they may cross chunk edges. They must stay under `ABOVE` (72 px) above their tile (a test checks). Things that move (cranes, trains, animals) are separate sprites.
- A large works is made of parts (`models/sites/works/index.js`), each with its own tiles and sprite: keep a part's grid under 25 million cells at 4x. Name boards hang in front of the gutter, not behind it.
- Parts of stations and depots (`models/stations/index.js`) are never baked, at 1x neither. A part that goes on into the next tile is drawn past the edge and cut there (`clip`). Nothing that must show at 1x is thinner than half a unit.
- Machines (`models/machines.js`): something that moves needs steps small enough that no edge jumps more than about 2.5 units; a leaning leg is a `post` (cut level), a tie or brace a `bar`. A part that slides is a sprite of its own, not more steps.
- The face of a clock is `dialV`: it shines at night, so use it for nothing else.

## The interface (PLAN §49, §50)
- Look at `?view=parts`: every part in every state. Use those parts; a new kind of part goes on that page first.
- One art pixel is **2 px**, never a fraction; light from the upper left; a 1 pixel rim in the darkest colour. No rounded corners, blur, gradients or hairlines.
- Materials: **walnut** panels, **brass** frames and what is chosen, **navy enamel** buttons and signs, **green enamel** to go ahead (`.go`), **red** for trouble (`.bad`), amber for a warning, `.main` (brass) for the one button that matters on a screen.
- Every button has a normal, hover, pressed, chosen (`.on`), off (`disabled`) and too-dear (`.dear`) look, told apart by shape as well as colour, and keeps its size in all of them.
- Icons are 16 x 16 in the colours of `INK` (`ui/pixelart.js`), shown at 32 px, or 16 px beside text. Show the thing itself; one idea an icon. White is for arrows and signs, yellow for "what this does".
- Pixel letters (`--px-font`) for titles, buttons, prices and labels at 18.7 px or 15 px; sentences in the system font, 12 px or more. Lettering keeps a contrast of 4.5.
- Places and sizes go in `style.css`, looks in `ui/skin.css`, pictures in `ui/skin.js` and `ui/icons.js`.
- Paper (`.card`) is for things to pick or buy, with a picture of the thing itself (`ui/portrait.js`) and a price tag (`.tag`, `.tag.dear`). Something locked is a silhouette with what it needs.
- Ask in the panel itself (`.sure`: the question, the red plate, the way back), never with the browser's dialogs. A long panel keeps its header with the × in view.
- Graphs stand in a sunken window: level steps, square bars, dotted grid lines, figures in pixel letters.

**Masonry** (`render/walls.js`): courses 4 units high, stones 9 long, joints one step darker and one pixel wide, a lighter coping on top. No grain on it: texture noise hides the joints. Green and dark in the lowest three units at water.

## The land (PLAN §88)
- Light goes with the hill, not with the triangle: never one flat shade a tile, never a shadow with the shape of a tile.
- Grounds meet in a wandering line; only what people laid (lanes, yards, streets, fields) is straight.
- At 2x and 4x every ground has marks of its own in groups (tufts, slabs, pebbles, ripples) with plain ground between them. Marks stay within a step of the ramp or so of what is around them; a new ground gets its recipe in `render/landtex.js`.
- Rocks have faces, not curves.

## People, animals and signals (PLAN §89)
- One figure, one set of clothes at every size: a new person needs its letters in `models/scenery/people.js` and the same colours in the palette.
- A face must show: brims stay narrow and sit back on the head. At 4x eyes are one dark dot; nothing smaller.
- Coats, wool and feathers get their marks in rows or folds, never as noise.
- Animals (L2b): long legs and a short barrel, or a cow becomes a sausage. Patches are few and large. What tells a kind apart (antlers, a comb, a white tail) must show at 1x. Birds are bent wings with dark tips, never a cross or a V.

- **Snow** (L1c, `render/snow.js`): blue-grey in shadow, never grey or black; the brightest white only on edges and lit tops. It lies in soft patches with a thin darker rim, on what faces the sky, and keeps the shape below it; a roof is never one flat white. Twigs get a little, in clumps, or a wood turns to noise. Rails, coal and chimneys stay bare.
- **Weather** (L2a): rain and flakes are square pixels, never soft lines; near ones longer and brighter than far ones. A dull day is greyer, not only darker. Fog and cloud shadows go in dithered steps, blue in the shade, and leave the names of stations and all buttons clear.

## Walls and bridges at 2x and 4x (PLAN §90)
- A stone is 4 units high and 6 to 9 long: a joint, a light upper edge, a dark lower one, its own tone; one in three is split. Bricks at 4x are 4 pixels high with their joint, at 2x two courses are one.
- Draw a beam as flat sides along its length, light on the upper edge and dark on the lower; never as a row of cubes.
- Something that carries must be seen to: caps on piers, plates where beams meet, kerbs beside the ballast. An end is closed: a wall, a slope or a buffer stop.
- What lies in shadow keeps half its contrast, or it is a flat patch.
- A tunnel's mouth stands in the hill, never before it: earth lies over it up to the coping, rounded, running out on the land in the land's own green, and wing walls come down at both sides to an end pier (`render/mouth.js`).

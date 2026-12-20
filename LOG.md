# Log (one line per commit)
- 2026-12-19 A1: repository skeleton, seeded RNG, 10 Hz clock and calendar, frame loop with budget and interpolation, HUD, version stamp, tests, check tools.
- 2026-12-19 A2: voxel renderer as modules, palette and recipe kit, demo models as recipes, atlas baker (colour + depth PNG), loader, depth compositor, gallery view, style guide; atlas matches the demo pixel for pixel.
- 2026-12-19 A3: corner-height TileMap, test map, seamless chunk rasterizer in workers, LRU chunk cache with prefetch, zoom steps and map view, camera controls, terrain scene, 2048² benchmark baseline.
- 2026-12-20 Phones: resolution follows the window (whole-pixel scale, portrait and landscape), touch input reaches the game, zoom and map buttons, Pixel 9a scene.
- 2026-12-20 Smooth camera: animated zoom steps, continuous pinch that settles on a crisp step, gliding pan after a drag, softer key stop.
- 2026-12-20 A4: saves (seed + edits, versioned, gzip, IndexedDB, autosave, export/import), start and pause menu, settings, bug report file, crash notice, menu scene with round-trip and damaged-save checks.
- 2026-12-20 B1: world generator in a worker (map shapes, six sliders, presets, mountain ranges, rivers that cut canyons, lakes), New game panel with progress, save v3, 50-seed check, worlds scene.
- 2026-12-20 B2: terrain shadows, rock layers, animated water (shimmer, flow, foam, waterfalls), xray outlines, forests slider with trees from the demo and their shadows; landscape scene; draw time back under B1.
- 2026-12-20 B3: villages (lane plans, plots, hamlets, ponds), five industry sites by ground rules, farms, rocks, Villages and Industries sliders, buildings drawn into chunks per tile, animals from the demo, sites scene, 50-seed reachability check.

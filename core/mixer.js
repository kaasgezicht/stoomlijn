// The player's own sound mix (PLAN §103): which slider each sound belongs to, and how loud that makes it. Pure. The sliders are settings of the
// device (`mix-engine` and so on, in percent, 100 as the game was made); below them come the volumes of trains, surroundings and all.
export const USUAL = 100, MOST_MIX = 150;

/** try: what a tap on the name plays: [sound, loudness, starts after (s), lasts (s, a loop needs it)]. */
export const SOURCES = {
  engine: { sounds: ['chuff1', 'chuff2', 'chuff3', 'chuff4', 'chuff5', 'chuff6', 'idle', 'hiss'], try: [['idle', 0.35, 0, 2.6], ['chuff1', 0.8, 0.5], ['chuff2', 0.65, 0.95], ['chuff3', 0.7, 1.4], ['chuff4', 0.65, 1.85]] },
  whistle: { sounds: ['whistle', 'whistle2', 'pip'], try: [['whistle', 0.7]] },
  wheels: { sounds: ['roll'], try: [['roll', 0.5, 0, 3]] },
  brakes: { sounds: ['brake'], try: [['brake', 0.3, 0, 2.5]] },
  mending: { sounds: ['spike', 'derrick'], try: [['derrick', 0.3, 0, 1.4], ['spike', 0.45, 1.6], ['spike', 0.4, 2], ['spike', 0.45, 2.4]] },
  rivers: { sounds: ['stream'], try: [['stream', 0.18, 0, 4]] },
  lakes: { sounds: ['lake'], try: [['lake', 0.4, 0, 4]] },
  rain: { sounds: ['rain'], try: [['rain', 0.6, 0, 3]] },
  wind: { sounds: ['wind'], try: [['wind', 0.5, 0, 4]] },
  thunder: { sounds: ['thunder'], try: [['thunder', 0.55]] },
  birds: { sounds: ['tit', 'robin', 'blackbird', 'cuckoo', 'owl', 'rook', 'gull', 'goose', 'crickets'], try: [['blackbird', 0.32], ['tit', 0.3, 1.9]] },
  beasts: { sounds: ['cow', 'sheep', 'hen', 'duck', 'dog'], try: [['cow', 0.5], ['sheep', 0.4, 1.9]] },
  tractors: { sounds: ['traction'], try: [['traction', 0.35, 0, 3]] },
  talking: { sounds: ['crowd'], try: [['crowd', 0.35, 0, 3.5]] },
  bells: { sounds: ['bell'], try: [['bell', 0.4]] },
  saws: { sounds: ['saw', 'handsaw'], try: [['saw', 0.3, 0, 1.6], ['handsaw', 0.35, 1.8, 2.2]] },
  furnace: { sounds: ['furnace', 'hammer'], try: [['furnace', 0.5, 0, 3], ['hammer', 0.25, 0.8], ['hammer', 0.25, 1.7]] },
  cranes: { sounds: ['crane', 'thud', 'winding', 'pour'], try: [['crane', 0.3, 0, 1.6], ['thud', 0.45, 1.7]] },
  signals: { sounds: ['clank'], try: [['clank', 0.5]] },
};
/** The groups in the settings; one with a single source is not folded. */
export const GROUPS = [['trains', ['engine', 'whistle', 'wheels', 'brakes', 'mending']], ['water', ['rivers', 'lakes']], ['weather', ['rain', 'wind', 'thunder']], ['farm', ['beasts', 'tractors']], ['people', ['talking', 'bells']], ['works', ['saws', 'furnace', 'cranes']], ['birds', ['birds']], ['signals', ['signals']]];

export const keyOf = source => `mix-${source}`;
/** The settings a new player has. */
export const MIX = Object.fromEntries(Object.keys(SOURCES).map(s => [keyOf(s), USUAL]));
const OF = new Map(Object.entries(SOURCES).flatMap(([id, s]) => s.sounds.map(n => [n, id])));
/** Sounds of core/synth.js that go with the trains, under their volume. */
export const WITH_TRAINS = new Set(SOURCES.mending.sounds);
export const sourceOf = sound => OF.get(sound);
/** What a sound's loudness is multiplied by: 1 as made, 0 is off. */
export function levelOf(settings, sound) { const v = settings[keyOf(OF.get(sound))]; return ((Number.isFinite(v) ? Math.max(0, Math.min(MOST_MIX, v)) : USUAL) / 100) ** 2; }

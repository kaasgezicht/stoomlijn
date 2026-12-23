// How a planned line weighs its choices (PLAN §4.2). One profile per Draw mode and per Route
// preference. The heights planner (heights.js) uses the grade, earth and span terms; the route
// search (route.js) adds length, curves and an estimate of the slope it has to climb.
// Costs are money-like (a tile of plain track is 100), so they mix with the build prices.
import { PRICES } from '../data.js';
import { longest } from './bridges.js';

const TRACK = PRICES.track, BRIDGE = PRICES.bridges.girder.perTile, TUNNEL = PRICES.tunnel.perTile, PORTALS = 2 * PRICES.tunnel.portal;
export const SPAN = PRICES.bridges.viaduct.maxLen;                        // no limit of its own: as long as the company can build

// grade costs per piece: [easy, steep] (a quarter level per tile is easy, two are steep), and a
// change of grade
const base = {
  grade: [2, 30], change: 3,
  earth: 1, bridge: BRIDGE, tunnel: TUNNEL, portals: PORTALS, maxBridge: SPAN, maxTunnel: PRICES.tunnel.maxLen,
  // route search only
  len: TRACK, turn: 60, tight: 120, wiggle: 40, diamond: 300,
  slope: [10, 120], excess: 220, water: BRIDGE,
};

export const PROFILES = {
  // Draw tool
  level: { ...base, grade: [1e5, 1e5], change: 0 },
  follow: { ...base },
  // Route tool: cheapest overall
  cheapest: { ...base },
  // short and straight: earthworks and spans count for little, curves for a lot
  direct: { ...base, earth: 0.3, bridge: BRIDGE * 0.5, tunnel: TUNNEL * 0.5, portals: PORTALS * 0.5, turn: 250, tight: 500, wiggle: 200, len: TRACK * 2, slope: [4, 30], excess: 15, water: BRIDGE * 0.5 },
  // straight through mountains on an easy grade: steep grades barely allowed, tunnels cheap
  tunnels: { ...base, grade: [6, 5000], tunnel: TUNNEL * 0.4, portals: PORTALS * 0.5, turn: 150, tight: 300, len: TRACK * 1.5, slope: [10, 400], excess: 25 },
  // winds round hills: earthworks dear, only short bridges and tunnels
  ground: { ...base, earth: 3, maxBridge: 4, maxTunnel: 4, turn: 30, tight: 60, wiggle: 20, slope: [6, 60], excess: 900, water: BRIDGE * 2 },
};

export const ROUTE_PREFS = ['cheapest', 'direct', 'tunnels', 'ground'];

/** The longest bridge (pieces) for profile P on this map. */
export const bridgeMax = (P, map) => (P.maxBridge < SPAN ? P.maxBridge : longest('bridge', map));

/** A quarter on a slanting piece is 1.4 a tile: this far from easy to steep. */
export const SLANT = 0.41;
/** The cost of grade g (quarters on the piece, -2..2) after grade gp under profile P; most: the most this piece may rise (1: a slanting one). */
export function gradeCost(P, g, gp, most = 2) {
  const a = Math.abs(g), [easy, steep] = P.grade;
  return (a ? (most === 1 ? easy + (steep - easy) * SLANT : P.grade[a - 1]) : 0) + (g !== gp ? P.change : 0);
}

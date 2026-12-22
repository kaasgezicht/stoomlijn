// Where a station's footbridge stands and comes down (PLAN §2.4, §33): worked out from the station, only
// drawn (render/trains.js). It joins every platform of a station with more than one, and the ground beside
// the building when the track there has its platform on the far side (site.stair, stationsite.js). A grand
// station has a subway instead, with stairs on every platform; at a terminus one walks round by the concourse.
import { layoutOf } from './stations.js';

/** The first of the two tiles along the station that the bridge and its stairs take. */
export const bridgeAt = s => Math.max(0, s.len - (s.len > 8 ? 3 : 2));

/** { subway, i: tile along the station (deck; the stairs run on over i + 1), feet: [{ o, kind: 'side' | 'island' | 'ground', side }] in order of offset } or null. */
export function bridgeOf(s) {
  const { lanes, islands } = layoutOf(s); if (lanes.length < 2 || s.conc) return null;
  const feet = [...lanes.filter(l => !islands.includes(l.o + l.side)).map(l => ({ o: l.o, kind: 'side', side: l.side })), ...islands.map(o => ({ o, kind: 'island', side: 1 }))];
  if (s.site?.stair) feet.push({ o: s.site.side > 0 ? lanes[lanes.length - 1].o + 1 : lanes[0].o - 1, kind: 'ground', side: s.site.side });
  return feet.length > 1 ? { subway: s.cls === 'grand', i: bridgeAt(s), feet: feet.sort((a, b) => a.o - b.o) } : null;
}

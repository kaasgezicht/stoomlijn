// "This layout can lock" (PLAN §5.2, §31). On single track, trains can only pass each other at places with
// more than one track: a passing loop, or the platforms at the end of the line. Two such places next to
// each other lock when the first is full of trains that want to go to the second, and the second full
// of trains that want to go to the first. So with as many trains as the two have tracks together it can
// happen, with fewer it can't. A loop with one-way signals on its tracks can't fill up in one direction:
// the line then only locks when the places on both sides of it, and its own tracks, are all taken.
// Where the graph falls apart without an edge (a bridge, in graph terms), that edge is single line.

/** The graph's single lines and what lies between them: { single: Set of edge ids, part: node id -> part, tracks: part -> tracks side by side (1: none) }. */
export function singleLines(graph) {
  if (graph.lines?.version === graph.version) return graph.lines;
  const next = new Map(), at = new Map(), low = new Map(), single = new Set(); let n = 0;
  for (const id of graph.nodes.keys()) next.set(id, []);
  for (const e of graph.edges.values()) if (e.a !== e.b) { next.get(e.a)?.push([e.b, e.id]); next.get(e.b)?.push([e.a, e.id]); }
  for (const root of next.keys()) {
    if (at.has(root)) continue;
    const stack = [{ id: root, by: 0, i: 0 }]; at.set(root, n); low.set(root, n++);
    while (stack.length) {
      const t = stack[stack.length - 1], ways = next.get(t.id);
      if (t.i < ways.length) {
        const [to, e] = ways[t.i++]; if (e === t.by) continue;
        if (at.has(to)) low.set(t.id, Math.min(low.get(t.id), at.get(to)));
        else { at.set(to, n); low.set(to, n++); stack.push({ id: to, by: e, i: 0 }); }
      } else {
        stack.pop(); const up = stack[stack.length - 1];
        if (up) { low.set(up.id, Math.min(low.get(up.id), low.get(t.id))); if (low.get(t.id) > at.get(up.id)) single.add(t.by); }
      }
    }
  }
  const part = new Map(), tracks = new Map();
  for (const root of next.keys()) {
    if (part.has(root)) continue;
    const todo = [root]; let nodes = 0, ends = 0; part.set(root, root);
    while (todo.length) { const id = todo.pop(); nodes++; for (const [to, e] of next.get(id)) if (!single.has(e)) { ends++; if (!part.has(to)) { part.set(to, root); todo.push(to); } } }
    tracks.set(root, ends / 2 - nodes + 2);
  }
  return (graph.lines = { version: graph.version, single, part, tracks });
}

/**
 * Is this part (singleLines) one loop to turn round in, and not two tracks beside each other? A train can run on round it, but for the one switch where it comes back to itself;
 * on two tracks side by side there are two such switches, one at each end. The guided start's loops are such, also round a platform (PLAN §105).
 */
export const turning = (graph, p) => singleLines(graph).tracks.get(p) === 2 && shuts(graph, p) < 2;
/** The switches of a part where a train on one of its tracks can't run on over the next: two where two tracks lie side by side, three in a triangle. */
export function shuts(graph, p) {
  const { single, part } = singleLines(graph); let shut = 0;
  for (const [id, q] of part) {
    if (q !== p) continue; const pt = graph.nodes.get(id), at = [];
    for (const e of graph.edges.values()) if (e.a !== e.b && !single.has(e.id) && (e.a === id || e.b === id)) { const [x, y, k] = e.a === id ? e.pieces[0] : e.pieces[e.pieces.length - 1]; at.push(pt.ends.findIndex(n => n.x === x && n.y === y && n.p === k)); }
    if (at.length === 2 && !pt.partners[at[0]]?.includes(at[1])) shut++;
  }
  return shut;
}

/**
 * Where the trains' rounds can lock: [{ trains (ids), most (as many as can never lock), at (a tile) }],
 * one for each set of trains, the tightest place. rounds: train id -> orders.round(train).
 */
export function lockRisks(world, rounds) {
  const g = world.graph, { single, part, tracks } = singleLines(g), st = world.stations, dirs = new Map(), users = new Map();
  for (const [id, r] of rounds) for (const [e, d] of r.dirs) { dirs.set(e, (dirs.get(e) || 0) | d); if (!users.has(e)) users.set(e, new Set()); users.get(e).add(id); }
  const round = new Map();                                   // parts with a turning loop -> its one-way signals: as many trains can wait in it
  const oneway = new Set();                                  // parts whose tracks are kept apart by one-way signals
  for (const q of world.signals.list.values()) if (q.kind === 'oneway') { const e = g.at.get(g.pieceKey(q.x, q.y, q.p))?.e; if (e?.a === e?.b) { if (e) round.set(part.get(e.a), (round.get(part.get(e.a)) || 0) + 1); } else if (!single.has(e.id)) oneway.add(part.get(e.a)); }
  // the tree of single lines run in both directions, between the parts
  const near = new Map(), join = (a, b, e) => { if (!near.has(a)) near.set(a, []); near.get(a).push([b, e]); };
  for (const [id, d] of dirs) { const e = g.edges.get(id); if (e && d === 3 && single.has(id)) { join(part.get(e.a), part.get(e.b), e); join(part.get(e.b), part.get(e.a), e); } }
  const places = new Map();                                  // part -> { key, tracks, oneway }
  for (const [p, ways] of near) {
    if (tracks.get(p) > 1) { places.set(p, { key: p, tracks: tracks.get(p), oneway: oneway.has(p) }); continue; }
    if (ways.length > 1) continue;
    if (round.has(p)) { places.set(p, { key: p, tracks: round.get(p) }); continue; }
    const e = ways[0][1], from = part.get(e.a) === p ? e.pieces : [...e.pieces].reverse();
    for (const [x, y] of from) { const s = st.stationAt(x, y); if (s) { places.set(p, { key: `s${s.id}`, tracks: s.tracks.length }); break; } }      // the end of the line
  }
  const found = new Map();
  for (const [p, from] of places) {
    if (from.oneway) continue;
    const seen = new Set([p]), todo = near.get(p).map(([to, e]) => ({ to, first: e, last: e, mid: null, sum: from.tracks }));
    while (todo.length) {
      const t = todo.pop(); if (seen.has(t.to)) continue; seen.add(t.to);
      const pl = places.get(t.to);
      if (pl && !pl.oneway) {
        if (pl.key === from.key) continue;
        const trains = [...users.get(t.first.id)].filter(id => users.get(t.last.id).has(id)).sort((a, b) => a - b), most = t.sum + pl.tracks - 1;
        if (trains.length <= most) continue;
        const key = trains.join(), old = found.get(key), line = t.first.len >= t.last.len ? t.first : t.last, q = line.pieces[line.pieces.length >> 1];
        if (!old || most < old.most) found.set(key, { trains, most, at: [q[0], q[1]] });
        continue;
      }
      for (const [to, e] of near.get(t.to)) todo.push({ to, first: t.first, last: e, sum: t.sum + (pl ? pl.tracks : 0) });
    }
  }
  return [...found.values()];
}

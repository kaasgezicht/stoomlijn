// Searches a route off the main thread (the Route tool, PLAN §4.2, §9.3). The page sends a cut-out of
// the world (sim/build/routemap.js), the start heads, the points to go through and the preference;
// the worker answers with progress and then the found pieces. To cancel, the page ends the worker.
let route = null;

onmessage = async e => {
  const m = e.data;
  if (m.init) {
    const { load } = await import(m.init.loader);
    route = await load(m.init.entry, m.init.map, m.init.base);
    postMessage({ ready: true });
    return;
  }
  try {
    let last = -1;
    const legs = route.routeLegs(new route.RouteMap(m.cut), m.starts, m.points, m.pref, f => {
      const p = Math.floor(f * 100);
      if (p !== last) { last = p; postMessage({ id: m.id, progress: f }); }
    }, new Set(m.shun), m.cross);
    postMessage({ id: m.id, legs });
  } catch (err) {
    postMessage({ id: m.id, error: String(err?.message || err) });
  }
};

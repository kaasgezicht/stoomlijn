// The build bar and its tools (PLAN §4.2, §4.3). Pieces: pick a start (a gold ring at a track
// end, a point on a line to branch from, or open ground), add pieces from the palette, see the
// ghost go green, amber or red with the price, then Build. Draw: draw a line (ui/draw.js), it
// becomes the same kind of plan, level or following the land. Route: tap a start and an end, the line
// is searched (ui/route.js). Profile: the plan's heights. Halt, Station, Wood, Coal & iron (ui/stationtool.js):
// press on straight level track and drag. Depot: tap a gold ring (a line's end). Demolish: tap or
// drag over track (a station or depot goes first). Junctions (ui/templates.js), Land
// (ui/terraform.js), Signals (ui/signaltool.js) and the station tools bring their own bar in .toolbar.
// Everything goes through world.builder, the one pipeline (sim/build/).
import { T } from './strings.js';
import { ICONS } from './icons.js';
import { planPieces, canPlace, tokensFor, openEnds, headOnGround, turnHead, PALETTE, GRADES } from '../sim/build/pieces.js';
import { BRIDGE_TYPES, typesFor } from '../sim/build/bridges.js';
import { pick, drawPlan, drawRings, drawHead, tileOutline, toScreen, pointWorld, drawTunnels, lineHead, STATUS_LINE } from '../render/ghost.js';
import { ghostSprite, GHOST_XRAY } from '../render/ghosttrack.js';
import { DrawTool } from './draw.js';
import { profileOf, drawProfile } from './profile.js';
import { RouteTool } from './route.js';
import { statusHtml, costList, checkHtml } from './buildstatus.js';
import { TemplateTool } from './templates.js';
import { TerraTool } from './terraform.js';
import { StationTool } from './stationtool.js';
import { LinesideTool } from './linesidetool.js';
import { SignalTool } from './signaltool.js';
import { STATION_CLASSES } from '../sim/data.js';
import { ROUTE_PREFS } from '../sim/build/prefs.js';

const B = T.build, RING_PX = 18;

export function createBuild({ getWorld, getCam }) {
  const el = document.getElementById('build');
  const btn = (attrs, icon, label, tip, cls = '') => `<button ${attrs} title="${tip}" aria-label="${label}"${cls ? ` class="${cls}"` : ''}>${ICONS[icon]}${label && cls !== 'icon' ? `<small>${label}</small>` : ''}</button>`;
  const S = B.short, pieceKeys = ['tightLeft', 'left', 'straight', 'right', 'tightRight'];
  el.innerHTML = `
    <div class="profile" hidden><canvas></canvas></div>
    <div class="status"></div>
    <div class="drawbar" hidden>${['follow', 'level'].map(m => btn(`data-mode="${m}"`, m, B.modes[m], B.modeTips[m])).join('')}${ROUTE_PREFS.map(q => btn(`data-pref="${q}"`, q, B.prefs[q], B.prefTips[q])).join('')}${btn('data-act="cross"', 'crossing', B.cross, B.crossTip)}${btn('data-act="join"', 'joining', B.join, B.joinTip)}</div>
    <div class="toolbar" hidden></div>
    <div class="palette" hidden>
      <div class="row">${pieceKeys.map(k => btn(`data-piece="${k}"`, k, B.pieces[k], B.pieceTips[k], 'icon')).join('')}${btn('data-act="back"', 'back', B.back, B.back, 'icon')}</div>
      <div class="row slopes" role="group" aria-label="${B.slope}">${['auto', '-', '', '+'].map(g => btn(`data-grade="${g}"`, g === 'auto' ? 'follow' : g, B.grades[g], B.gradeTips[g])).join('')}${['bridge', 'tunnel'].map(k => btn(`data-piece="${k}"`, k, S[k], B.pieceTips[k])).join('')}</div>
      <div class="row now">${btn('data-menu="type"', 'auto', B.types[''], B.typeTip)}${btn('data-act="rotL"', 'rotL', S.turn, B.rotate)}${btn('data-act="rotR"', 'rotR', S.turn, B.rotate)}</div>
      <div class="pop" data-pop="type" hidden>${['', ...BRIDGE_TYPES].map(t => btn(`data-type="${t}"`, t || 'auto', B.types[t], B.typeTip)).join('')}</div>
    </div>
    <div class="dock">${Object.keys(B.tools).map(k => btn(`data-tool="${k}"`, k, B.tools[k], B.toolTips[k] || B.bulkTips.both)).join('')}
      ${btn('data-act="undo"', 'undo', B.undo, B.undoTip)}${btn('data-act="profile"', 'profile', B.profile, B.profileTip)}<span class="gap"></span>
      ${btn('data-act="cancel"', 'cancel', B.cancel, B.cancelTip)}${btn('data-act="build"', 'build', B.buildIt, B.buildTip, 'go')}</div>`;
  const $ = s => el.querySelector(s), $$ = s => [...el.querySelectorAll(s)];
  const st = { tool: null, head: null, steps: [], last: null, repeat: false, grade: 'auto', plan: null, check: null, hover: null, rings: [], msg: '', dragSeen: new Set(), drag: 0, type: '', menu: null, mode: 'follow', pref: 'cheapest', showProfile: false, drawErr: null };

  const world = () => getWorld(), track = () => world().track;
  const planning = () => st.tool === 'pieces' || st.tool === 'draw' || st.tool === 'route';
  // Draw and Route start on a ring or a line's point; both end in steps for the pipeline
  const startAt = (px, py) => { const r = ringAt(px, py); if (r) return r; const w = world(), hit = pick(w.map, getCam(), px, py); return hit && w.track.bitsAt(hit.x, hit.y) ? lineHead(w, getCam(), hit, px, py) : null; };
  const onPlan = r => { st.msg = ''; st.head = r && !r.error ? r.head : null; st.steps = r && !r.error ? r.steps : []; st.drawErr = r?.error || null; st.eased = !!r?.eased; st.joins = r && !r.error ? { joined: r.joined, apart: r.apart } : null; recompute(); };
  const draw = new DrawTool({ world, cam: getCam, startAt, onPlan });
  const route = new RouteTool({ world, cam: getCam, ringAt: (px, py) => ringAt(px, py), plan: () => st.plan, onPlan, onChange: () => refresh() });
  const tpl = new TemplateTool({ world, cam: getCam, ringAt: (x, y) => ringAt(x, y) }), terra = new TerraTool({ world, cam: getCam }), stn = new StationTool({ world, cam: getCam, onChange: () => refresh() }), sig = new SignalTool({ world, cam: getCam }), line = new LinesideTool({ world, cam: getCam });
  // tools with a bar of their own; own(): those that plan and build by themselves (not through a track plan)
  const own = () => (st.tool === 'terraform' ? terra : st.tool === 'signals' ? sig : st.tool === 'depot' && line.kind ? line : STATION_CLASSES[st.tool] ? stn : null);
  const extra = () => (st.tool === 'template' ? tpl : st.tool === 'depot' ? line : own());
  const clearPlan = () => { st.head = null; st.steps = []; st.drawErr = null; draw.forget(); route.forget(); tpl.forget(); terra.forget(); stn.forget(); sig.forget(); line.forget(); };
  const ringAt = (px, py) => { let i = -1, near = RING_PX; st.rings.forEach(([x, y], k) => { const d = Math.hypot(x - px, y - py); if (d < near) { near = d; i = k; } }); return i >= 0 ? st.ringHeads[i] : null; };

  /** With nothing planned, the last built pieces are planned again: Build repeats them. */
  function prefill() {
    if (st.head && !st.steps.length && st.last) { st.steps = st.last.map(x => (Array.isArray(x) ? [...x] : { ...x })); st.repeat = true; }
  }
  /** Throw a repeated plan away before the player plans something else. */
  function unrepeat() { if (st.repeat) { st.steps = []; st.repeat = false; } }

  function recompute() {
    const w = world();
    if (!st.steps.length) st.repeat = false;
    st.plan = st.check = null;
    if (w && st.head) {
      st.plan = planPieces(w.track, st.head, st.steps);
      if (st.steps.length) st.check = w.builder.check(st.plan.pieces, st.plan.spans);
    }
    if (w && st.tool === 'template') { tpl.replan(); st.plan = tpl.plan; st.check = tpl.check(); }
    if (st.tool === 'terraform') terra.replan();
    refresh();
  }

  function refresh() {
    el.hidden = !world();
    const w = world(), c = st.check, on = st.tool === 'pieces' && !!st.head, show = (q, v) => $$(q).forEach(b => { b.hidden = !v; });
    $$('[data-tool]').forEach(b => { b.classList.toggle('on', b.dataset.tool === st.tool); b.hidden = !!w && !w.stages.tool(b.dataset.tool); b.classList.toggle('new', !!w && w.intro.fresh.has(b.dataset.tool)); });       // what isn't open yet isn't there (PLAN §118.3)
    { const k = w?.stages.bulk() || 'both', b = $('[data-tool="bulk"]'); if (b.dataset.for !== k) { b.dataset.for = k; b.title = B.bulkTips[k]; b.querySelector('small').textContent = B.bulkTool[k]; } }
    $('.palette').hidden = !on;
    if (!on) st.menu = null;
    $$('[data-pop]').forEach(p => { p.hidden = p.dataset.pop !== st.menu; });
    $$('[data-menu]').forEach(b => b.classList.toggle('open', b.dataset.menu === st.menu));
    for (const b of $$('[data-grade]')) {                                    // Up and Down show the steep one once it is chosen (a second tap)
      const g = b.dataset.grade, on = g && st.grade.startsWith(g), as = on ? st.grade : g, h = `${ICONS[as === 'auto' ? 'follow' : as]}<small>${B.grades[as]}</small>`;
      b.classList.toggle('on', on || g === st.grade); if (b.innerHTML !== h) b.innerHTML = h;
    }
    $$('[data-type]').forEach(b => b.classList.toggle('on', b.dataset.type === st.type));
    show('[data-type="steel"]', !!w?.map.steel);
    $('[data-menu="type"]').innerHTML = ICONS[st.type || 'auto'] + `<small>${B.types[st.type]}</small>`;
    // a piece that can't be placed looks off, but a tap on it says why
    if (w && st.head) for (const b of $$('[data-piece]')) { const off = typeof PALETTE[b.dataset.piece] !== 'string' && !canPlace(w.track, st.head, st.steps, b.dataset.piece, st.grade); b.classList.toggle('off', off); b.setAttribute('aria-disabled', off); }
    const turn = !!st.head?.ground && (!st.steps.length || st.repeat);
    show('[data-act="rotL"],[data-act="rotR"]', turn);
    $('[data-act="back"]').disabled = !st.steps.length;
    const typed = st.type !== '' || st.steps.some(s => s.span === 'bridge'); show('[data-menu="type"]', typed); show('.now', turn || typed);
    $('.drawbar').hidden = st.tool !== 'draw' && st.tool !== 'route';
    show('[data-mode]', st.tool === 'draw'); show('[data-pref]', st.tool === 'route');
    $$('[data-mode]').forEach(b => b.classList.toggle('on', b.dataset.mode === st.mode));
    $$('[data-pref]').forEach(b => b.classList.toggle('on', b.dataset.pref === st.pref));
    show('[data-act="cross"],[data-act="join"]', st.tool === 'route'); for (const k of ['cross', 'join']) $(`[data-act="${k}"]`).classList.toggle('on', route[k]);
    show('[data-act="profile"]', planning());
    $('[data-act="profile"]').classList.toggle('on', st.showProfile);
    const prof = $('.profile'), pts = w && st.showProfile && planning() ? profileOf(w.track, st.head, st.plan) : [];
    prof.hidden = pts.length < 2;
    if (!prof.hidden) drawProfile(prof.firstChild, pts, c?.status || 'red');
    show('[data-act="cancel"], .gap', !!st.tool);
    const x = extra(), tr = own()?.result, go = $('[data-act="build"]');
    $('.toolbar').hidden = !x; x?.sync($('.toolbar'));
    go.hidden = !on && !((st.tool === 'draw' || st.tool === 'route') && st.head) && !(st.tool === 'template' && c && tpl.fixed) && !tr;
    go.disabled = tr ? tr.status === 'red' : !c || c.status === 'red';
    { const cost = tr?.cost?.total ?? c?.cost?.total ?? 0; go.classList.toggle('dear', go.disabled && !!w && cost > w.money.cash); }
    go.querySelector('small').textContent = tr ? B.money(tr.cost.total) : c ? B.money(c.cost.total) : B.buildIt;
    go.title = c ? `${st.repeat ? B.repeatTip : B.buildTip}: ${costList(c)}` : B.buildTip;
    go.classList.toggle('again', st.repeat);
    $('[data-act="undo"]').disabled = !w?.builder.canUndo;
    $('.status').innerHTML = st.msg || (st.tool === 'template' ? tpl.status(c, (k, p) => checkHtml(st, k, p)) : x && !(x === line && !line.kind) ? x.status() : statusHtml(st, w, route, planning()));
  }

  sig.changed = () => { st.msg = ''; recompute(); };
  let saying = 0;
  function say(m) { st.msg = m; refresh(); clearTimeout(saying); saying = setTimeout(() => { if (st.msg === m) { st.msg = ''; refresh(); } }, 4000); }

  function setTool(t) {
    if (st.tool !== t && world() && !world().stages.tool(t)) return;
    st.tool = st.tool === t ? null : t; if (t) world()?.intro.use(t);
    if (STATION_CLASSES[t]) stn.cls = t;
    clearPlan(); st.repeat = false; st.msg = '';
    $('.toolbar').innerHTML = extra()?.bar(btn) || '';
    recompute();
  }

  function addStep(entry) {
    const w = world(); if (!w || !st.head) return;
    unrepeat();
    const step = tokensFor(entry, st.grade, st.type || null), r = planPieces(w.track, st.head, [...st.steps, step]);
    if (r.error) { say(`<b class="red">${B.reasons[r.error] || B.reasons.turn}</b>`); return; }
    st.steps.push(step); st.msg = '';                                       // what was said of the last press is past
    recompute(); follow();
  }

  /** Keep the end of the ghost on screen: pan when it nears the edge. */
  function follow() {
    const cam = getCam(), h = st.plan?.head; if (!cam || !h) return;
    const [x, y] = toScreen(cam, ...pointWorld(h.x, h.y, h.side, h.z));
    const mx = cam.W * 0.2, my = cam.H * 0.2, low = Math.min(cam.H - my, el.getBoundingClientRect().top / innerHeight * cam.H - cam.H * 0.05);      // above the bar
    const dx = x < mx ? x - mx : x > cam.W - mx ? x - (cam.W - mx) : 0, dy = y < my ? y - my : y > low ? y - low : 0;
    if (dx || dy) cam.pan(dx, dy);
  }

  function doBuild() {
    const w = world(); if (!w) return;
    if (st.tool === 'terraform') { if (terra.result?.status !== 'green') return; const r = terra.build(); recompute(); if (r.status !== 'red') say(B.built(B.money(r.cost.total))); return; }
    if (own()) { if (own().result?.status !== 'green') return; const r = own().build(); recompute(); if (!r.why) say(B.stationBuilt(r.name)); return; }
    if (!st.check || st.check.status === 'red' || (st.tool === 'template' && !tpl.fixed)) return;
    const r = st.tool === 'template' ? tpl.build() : w.builder.build(st.plan.pieces, st.plan.spans);
    if (r.status === 'red') { recompute(); return; }
    if (st.tool === 'draw' || st.tool === 'route' || st.tool === 'template') { clearPlan(); recompute(); say(B.built(B.money(r.cost.total))); return; }
    st.last = st.steps.map(x => (Array.isArray(x) ? [...x] : { ...x }));
    st.head = { ...st.plan.head }; st.steps = [];
    prefill(); recompute(); follow(); say(B.built(B.money(r.cost.total)));
  }

  function undo() {
    const w = world(); if (!w) return;
    const k = w.builder.undo(); sig.msg = '';
    const no = { blocked: 'train', ridden: 'ridden', depotUsed: 'depotUsed', plansUsed: 'plansUsed', upgradeUsed: 'upgradeUsed' }[k];
    if (no) { say(`<b class="red">${B.reasons[no]}</b>`); return; }
    st.steps = []; st.repeat = false; if (st.head && !st.head.ground) st.head = null;
    recompute(); say(k ? B.undone : B.nothingToUndo);
  }

  function cancel() {
    if (st.menu) { st.menu = null; refresh(); return true; }
    if ((st.tool === 'route' && route.stop()) || (st.tool === 'signals' && sig.close())) { refresh(); return true; }
    if ((st.tool === 'template' && tpl.fixed) || (st.tool === 'terraform' && terra.tiles) || own()?.fixed) { clearPlan(); recompute(); return true; }
    if ((st.tool === 'draw' || st.tool === 'route') && (st.head || st.drawErr || route.start)) { clearPlan(); recompute(); return true; }
    if (st.steps.length) { st.steps = []; st.repeat = false; } else if (st.head) st.head = null; else if (st.tool) st.tool = null; else return false;
    recompute(); return true;
  }

  /** Bridge type: for the bridges in the ghost and the next ones. */
  function setType(t) {
    st.type = t; st.menu = null;
    st.steps = st.steps.map(s => (s.span === 'bridge' ? { ...s, type: t || null } : s));
    recompute();
  }

  function rotate(dir) { const again = st.repeat; unrepeat(); if (st.head?.ground && !st.steps.length) { st.head = { ...turnHead(st.head, dir), ground: true }; if (again) prefill(); recompute(); } }

  el.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    if (b.closest('.toolbar')) { if (extra()?.click(b)) { recompute(); if (extra() === tpl) tpl.bring(); } return; }
    if (b.dataset.mode) { st.mode = b.dataset.mode; if (draw.last) draw.plan(st.mode); else refresh(); return; }
    if (b.dataset.pref) { st.pref = b.dataset.pref; route.pref = st.pref; if (route.goal) route.search(st.pref); else refresh(); return; }
    if (b.dataset.tool) setTool(b.dataset.tool);
    else if (b.dataset.piece) addStep(b.dataset.piece);
    else if (b.dataset.menu) { st.menu = st.menu === b.dataset.menu ? null : b.dataset.menu; refresh(); }
    else if (b.dataset.grade !== undefined) { const g = b.dataset.grade; st.grade = st.grade === g && (g === '+' || g === '-') ? g + g : g; recompute(); }
    else if (b.dataset.type !== undefined) setType(b.dataset.type);
    else ({ build: doBuild, cancel, undo, back: () => { if (st.repeat) unrepeat(); else st.steps.pop(); recompute(); }, cross: () => { route.cross = !route.cross; if (route.goal) route.search(st.pref); else refresh(); }, join: () => { route.setJoin(!route.join); refresh(); }, profile: () => { st.showProfile = !st.showProfile; refresh(); }, rotL: () => rotate(-1), rotR: () => rotate(1) })[b.dataset.act]?.();
  });

  // ---- the map ----
  function tap(px, py) {
    const w = world(), cam = getCam(); if (!w || !cam) return;
    if (st.tool === 'demolish') { st.dragSeen.clear(); demolishAt(px, py, null); return; }
    if (st.tool === 'depot' && !line.kind) {
      const hit = ringAt(px, py) || pick(w.map, cam, px, py); if (!hit) return;       // a ring, or the end's tile itself
      const r = w.builder.depot(hit.x, hit.y);
      say(r.why ? `<b class="red">${B.placeWhy[r.why]}</b>` : B.depotBuilt);
      return;
    }
    if (st.tool === 'route') { route.pref = st.pref; if (route.tap(px, py)) refresh(); return; }
    if (extra()) { st.msg = ''; extra().tap(px, py); recompute(); if (extra() === tpl) tpl.bring(); return; }
    if (st.tool !== 'pieces') return;
    const ring = ringAt(px, py);
    if (ring) { st.head = ring; st.steps = []; prefill(); recompute(); return; }
    const hit = pick(w.map, cam, px, py); if (!hit) return;
    if (w.track.bitsAt(hit.x, hit.y)) st.head = lineHead(w, cam, hit, px, py);
    else st.head = { ...headOnGround(w.map, hit.x, hit.y, st.head?.h ?? 0), ground: true };
    st.steps = []; prefill(); recompute();
  }

  /** Demolish the tile under (px, py); group: the drag's key (one undo entry per drag), null for a tap. */
  function demolishAt(px, py, group) {
    const w = world(), hit = pick(w.map, getCam(), px, py); if (!hit) return;
    const k = hit.y * w.map.w + hit.x;
    if (st.dragSeen.has(k)) return;
    st.dragSeen.add(k);
    const info = w.builder.demolishInfo(hit.x, hit.y);
    const r = w.builder.demolish(hit.x, hit.y, group);
    if (info.stored) { say(T.storage.full); return; } if (info.station || info.depot) { say(info.station ? B.lifted.station(info.station) : B.lifted.depot); return; }
    if (info.lineside) { say(B.line.lifted[info.lineside]); return; }
    if (info.train) { say(B.underTrain); return; }
    if (r !== null) { st.dragRefund = (group !== null && group === st.dragGroup ? st.dragRefund : 0) + r; st.dragGroup = group; say(B.refunded(B.money(st.dragRefund))); }
  }

  return {
    el,
    tap,
    hover(px, py) {
      const w = world(), cam = getCam(), old = st.hover;
      st.hover = px === null || !w || !cam ? null : pick(w.map, cam, px, py);
      const o = own(); if ((o === stn || o === line) && !o.fixed) { o.hover(px, py); refresh(); }
      if (st.tool === 'route') route.hover(st.hover);
      if (st.tool === 'template' && tpl.hover(st.hover)) recompute();
      if (st.tool === 'demolish' && (old?.x !== st.hover?.x || old?.y !== st.hover?.y) && !st.dragging) { st.msg = ''; refresh(); }
    },
    toolDrag(px, py, phase, type = 'mouse') {
      if (st.tool === 'draw') {
        if (phase === 'start') { st.drawErr = null; return draw.start(px, py, st.mode); }
        if (phase === 'move') draw.move(px, py);
        else if (phase === 'end') draw.end(st.mode);
        else draw.cancel();
        return true;
      }
      if (st.tool === 'route') return route.dragAt(px, py, phase);
      if (own()) { st.msg = ''; const r = own().drag(px, py, phase); refresh(); return r; }
      if (st.tool !== 'demolish' || type !== 'mouse') return false;
      if (phase === 'cancel') { st.dragging = false; return true; }
      if (phase === 'start') { st.dragSeen.clear(); st.drag++; }
      st.dragging = phase !== 'end';
      if (phase !== 'end') demolishAt(px, py, st.drag);
      return true;
    },
    /** Keys while a build tool is on; true if the key was used (the camera must ignore it). */
    key(e, dry = false) {
      if (!world() || e.altKey) return false;
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if ('txrojli'.includes(k) && k.length === 1 && !e.ctrlKey && !e.metaKey) { if (!dry) setTool({ t: 'pieces', x: 'demolish', r: 'draw', o: 'route', j: 'template', l: 'terraform', i: 'signals' }[k]); return true; }
      if (!st.tool) return false;
      const act = {
        w: () => addStep('straight'), a: () => addStep(e.shiftKey ? 'tightLeft' : 'left'), d: () => addStep(e.shiftKey ? 'tightRight' : 'right'),
        q: () => rotate(-1), e: () => rotate(1), g: () => { st.grade = GRADES[(GRADES.indexOf(st.grade) + 1) % GRADES.length]; recompute(); },
        b: () => addStep('bridge'), u: () => addStep('tunnel'),
        v: () => { const ts = ['', ...typesFor(world().map)]; setType(ts[(ts.indexOf(st.type) + 1) % ts.length]); },
        Enter: doBuild, Backspace: () => { if (st.repeat) unrepeat(); else st.steps.pop(); recompute(); },
      }[k];
      if (k === 'z' && (e.ctrlKey || e.metaKey)) { if (!dry) undo(); return true; }
      const xa = extra() && !e.ctrlKey && !e.metaKey && { Enter: doBuild, ...(sig.picked && { Delete: () => sig.act('delete') }), ...(st.tool === 'template' && { q: () => tpl.turn(-1), e: () => tpl.turn(1) }) }[k];
      if (xa) { if (!dry) { xa(); recompute(); } return true; }
      if (!act || e.ctrlKey || e.metaKey || !(st.tool === 'pieces' && st.head)) return false;
      if (!dry) act();
      return true;
    },
    cancel,
    setTool, onStation(f) { stn.onStation = id => { while (cancel()); f(id); }; },
    get state() { return st; },
    get route() { return route; },
    /** The guided start (ui/guide.js): near(px, py) is its ring there, between(start, x, y) its waypoints, loop(px, py) the loop it proposes there, signal(px, py) the signal. */
    guided(near, between, loop, signal) { sig.near = signal; route.near = stn.near = near; route.between = between; tpl.near = loop; },
    /** Is something chosen that Build would put down? */
    get fixed() { return !!(st.tool === 'template' ? tpl : own())?.fixed; },
    terraResult: () => terra.result && { status: terra.result.status, why: terra.result.why, at: terra.result.at, tiles: terra.tiles?.length },
    /** Before the world view draws: hand it the ghost as track (full-size pixels only). */
    prepare(wv) {
      if (!wv) return;
      { const w = world(), now = w && `${w.seed} ${w.stages.at.size} ${!!w.real} ${w.stages.all} ${[...w.intro.fresh]}`; if (now !== st.open) { st.open = now; refresh(); } }      // a stage has opened, or another game
      if (st.tool === 'draw') draw.tick();
      const p = (planning() || st.tool === 'template') && st.plan?.pieces.length ? st.plan : null, status = st.check ? st.check.status : 'red';
      if (!p) { st.ghost = null; wv.setGhost(null); return; }
      if (st.ghost?.plan !== p || st.ghost.status !== status) {
        const spr = ghostSprite(world().track, p.pieces, status, p.spans.map(s => s.span));
        st.ghost = { plan: p, status, view: spr && { spr, xray: GHOST_XRAY[status] } };
      }
      wv.setGhost(st.ghost.view);
    },
    /** Draw the rings, the ghost and the head over the frame; also refresh after world changes. */
    draw(ctx) {
      const w = world(), cam = getCam();
      if (w !== st.world) { st.world = w; st.tool = null; clearPlan(); recompute(); }
      if (!w || !cam || cam.isMap || !st.tool) { st.rings = []; sig.menu.hide(); return; }
      if (st.check?.reasons?.some(r => r.code === 'train') && Math.abs(w.tick - (st.looked || 0)) >= 5) { st.looked = w.tick; recompute(); }      // green as soon as the train has gone
      drawTunnels(ctx, cam, [...w.track.spans.values()], '#ffffff');            // hidden track shows while building
      if (planning() && st.plan?.spans.length) drawTunnels(ctx, cam, st.plan.spans.map(q => q.span), STATUS_LINE[st.check ? st.check.status : 'red']);
      if (planning() || st.tool === 'template') {
        const ends = openEnds(w.track, w.graph);
        st.ringHeads = ends.map(({ x, y, side, h, z }) => ({ x, y, side, h, z }));
        st.rings = drawRings(ctx, cam, ends);
        // the ghost is in the world view's frame at every zoom; here only the marks of the reasons
        if (st.plan?.pieces.length) drawPlan(ctx, cam, [], st.check ? st.check.status : 'red', st.check?.reasons || [], w.map);
        if (st.tool === 'pieces') drawHead(ctx, cam, st.plan ? st.plan.head : st.head);
        else if (st.tool === 'draw') draw.drawLive(ctx);
        else if (st.tool === 'route') route.drawMarks(ctx);
      } else if (st.tool === 'depot' && !line.kind) {
        const ends = w.stations.depotEnds();
        st.ringHeads = ends.map(({ from: [x, y] }) => ({ x, y }));
        st.rings = drawRings(ctx, cam, ends);
      } else if (own()) own().draw(ctx);
      else if (st.hover && st.tool === 'demolish' && (w.track.bitsAt(st.hover.x, st.hover.y) || w.lineside.at(st.hover.x, st.hover.y))) {
        ctx.save(); ctx.strokeStyle = '#ff3b30'; ctx.lineWidth = Math.max(2, 2 * cam.vis);
        tileOutline(ctx, cam, st.hover.x, st.hover.y, 'rgba(230,60,50,0.3)', w.map); ctx.restore();
      }
    },
    refresh: recompute,
  };
}

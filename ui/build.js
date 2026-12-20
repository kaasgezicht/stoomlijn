// The build bar and its tools (PLAN §4.2, §4.3). Pieces: pick a start (a gold ring at a track
// end, a point on a line to branch from, or open ground), add pieces from the palette, see the
// ghost go green, amber or red with the price, then Build. Draw: draw a line (ui/draw.js), it
// becomes the same kind of plan, level or following the land. Profile: the plan's heights. Station: tap straight level track
// (length from the status line). Depot: tap the last tile of a line. Demolish: tap or drag over
// track (a station or depot goes first).
// Everything goes through world.builder, the one pipeline (sim/build/).
import { T } from './strings.js';
import { ICONS } from './icons.js';
import { planPieces, canPlace, tokensFor, openEnds, headLeaving, headOnGround, turnHead, tilePoints, PALETTE, GRADES } from '../sim/build/pieces.js';
import { BRIDGE_TYPES } from '../sim/build/bridges.js';
import { pick, drawPlan, drawRings, drawHead, tileOutline, toScreen, pointWorld, drawTunnels, STATUS_LINE } from '../render/ghost.js';
import { ghostSprite, GHOST_XRAY } from '../render/ghosttrack.js';
import { DrawTool } from './draw.js';
import { profileOf, drawProfile } from './profile.js';

const B = T.build, RING_PX = 18;

export function createBuild({ getWorld, getCam }) {
  const el = document.getElementById('build');
  const btn = (attrs, icon, label, tip, cls = '') => `<button ${attrs} title="${tip}" aria-label="${label}"${cls ? ` class="${cls}"` : ''}>${ICONS[icon]}${label && cls !== 'icon' ? `<small>${label}</small>` : ''}</button>`;
  const S = B.short, pieceKeys = ['tightLeft', 'left', 'straight', 'right', 'tightRight'];
  el.innerHTML = `
    <div class="profile" hidden><canvas></canvas></div>
    <div class="status"></div>
    <div class="drawbar" hidden>${['follow', 'level'].map(m => btn(`data-mode="${m}"`, m, B.modes[m], B.modeTips[m])).join('')}</div>
    <div class="palette" hidden>
      <div class="row">${pieceKeys.map(k => btn(`data-piece="${k}"`, k, B.pieces[k], B.pieceTips[k], 'icon')).join('')}</div>
      <div class="row">${['bridge', 'tunnel'].map(k => btn(`data-piece="${k}"`, k, S[k], B.pieceTips[k])).join('')}
        ${btn('data-menu="grade"', '', B.grades[''], B.gradeTip)}${btn('data-menu="type"', 'auto', B.types[''], B.typeTip)}
        ${btn('data-act="rotL"', 'rotL', S.turn, B.rotate)}${btn('data-act="rotR"', 'rotR', S.turn, B.rotate)}${btn('data-act="back"', 'back', S.back, B.back)}</div>
      <div class="pop" data-pop="grade" hidden>${GRADES.map(g => btn(`data-grade="${g}"`, g, B.grades[g], B.gradeTip)).join('')}</div>
      <div class="pop" data-pop="type" hidden>${['', ...BRIDGE_TYPES].map(t => btn(`data-type="${t}"`, t || 'auto', B.types[t], B.typeTip)).join('')}</div>
    </div>
    <div class="dock">${Object.keys(B.tools).map(k => btn(`data-tool="${k}"`, k, B.tools[k], B.toolTips[k])).join('')}
      ${btn('data-act="undo"', 'undo', B.undo, B.undoTip)}${btn('data-act="profile"', 'profile', B.profile, B.profileTip)}<span class="gap"></span>
      ${btn('data-act="cancel"', 'cancel', B.cancel, B.cancelTip)}${btn('data-act="build"', 'build', B.buildIt, B.buildTip, 'go')}</div>`;
  const $ = s => el.querySelector(s), $$ = s => [...el.querySelectorAll(s)];
  const st = { len: 4, tool: null, head: null, steps: [], last: null, repeat: false, grade: '', plan: null, check: null, hover: null, rings: [], msg: '', dragSeen: new Set(), drag: 0, type: '', menu: null, mode: 'follow', showProfile: false, drawErr: null };

  const world = () => getWorld(), track = () => world().track;
  const planning = () => st.tool === 'pieces' || st.tool === 'draw';
  const draw = new DrawTool({
    world, cam: getCam,
    startAt: (px, py) => { const r = ringAt(px, py); if (r) return r; const w = world(), hit = pick(w.map, getCam(), px, py); return hit && w.track.bitsAt(hit.x, hit.y) ? lineHead(w, getCam(), hit, px, py) : null; },
    onPlan: r => { st.msg = ''; st.head = r && !r.error ? r.head : null; st.steps = r && !r.error ? r.steps : []; st.drawErr = r?.error || null; recompute(); },
  });
  const ringAt = (px, py) => { const i = st.rings.findIndex(([x, y]) => Math.hypot(x - px, y - py) < RING_PX); return i >= 0 ? st.ringHeads[i] : null; };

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
    refresh();
  }

  function refresh() {
    el.hidden = !world();
    const w = world(), c = st.check, on = st.tool === 'pieces' && !!st.head, show = (q, v) => $$(q).forEach(b => { b.hidden = !v; });
    $$('[data-tool]').forEach(b => b.classList.toggle('on', b.dataset.tool === st.tool));
    $('.palette').hidden = !on;
    if (!on) st.menu = null;
    $$('[data-pop]').forEach(p => { p.hidden = p.dataset.pop !== st.menu; });
    $$('[data-menu]').forEach(b => b.classList.toggle('open', b.dataset.menu === st.menu));
    $$('[data-grade]').forEach(b => b.classList.toggle('on', b.dataset.grade === st.grade));
    $$('[data-type]').forEach(b => b.classList.toggle('on', b.dataset.type === st.type));
    $('[data-menu="grade"]').innerHTML = ICONS[st.grade] + `<small>${B.grades[st.grade]}</small>`;
    $('[data-menu="type"]').innerHTML = ICONS[st.type || 'auto'] + `<small>${B.types[st.type]}</small>`;
    // bridge and tunnel stay clickable: a click that can't be placed says why
    if (w && st.head) for (const b of $$('[data-piece]')) b.disabled = typeof PALETTE[b.dataset.piece] !== 'string' && !canPlace(w.track, st.head, st.steps, b.dataset.piece, st.grade);
    const turn = !!st.head?.ground && (!st.steps.length || st.repeat);
    show('[data-act="rotL"],[data-act="rotR"]', turn);
    show('[data-act="back"]', !turn);
    $('[data-act="back"]').disabled = !st.steps.length;
    show('[data-menu="type"]', st.type !== '' || st.steps.some(s => s.span === 'bridge'));
    $('.drawbar').hidden = st.tool !== 'draw';
    $$('[data-mode]').forEach(b => b.classList.toggle('on', b.dataset.mode === st.mode));
    show('[data-act="profile"]', planning());
    $('[data-act="profile"]').classList.toggle('on', st.showProfile);
    const prof = $('.profile'), pts = w && st.showProfile && planning() ? profileOf(w.track, st.head, st.plan) : [];
    prof.hidden = pts.length < 2;
    if (!prof.hidden) drawProfile(prof.firstChild, pts, c?.status || 'red');
    show('[data-act="cancel"], .gap', !!st.tool);
    const go = $('[data-act="build"]');
    go.hidden = !on && !(st.tool === 'draw' && st.head);
    go.disabled = !c || c.status === 'red';
    go.querySelector('small').textContent = c ? B.money(c.cost.total) : B.buildIt;
    go.title = c ? `${st.repeat ? B.repeatTip : B.buildTip}: ${costList(c)}` : B.buildTip;
    go.classList.toggle('again', st.repeat);
    $('[data-act="undo"]').disabled = !w?.builder.canUndo;
    $('.status').innerHTML = statusHtml();
  }

  const costList = c => ['track', 'joint', 'earth', 'clear', 'bridge', 'tunnel'].filter(k => c.cost[k]).map(k => `${B.cost[k]} ${B.money(c.cost[k])}`).join(' · ');

  function statusHtml() {
    if (st.msg) return st.msg;
    if (st.tool === 'station') return `${B.hintStation} ${[2, 3, 4, 6, 8].map(n => `<button data-len="${n}" class="len${n === st.len ? ' on' : ''}" title="${B.lenTip}">${n}</button>`).join('')}`;
    if (st.tool === 'depot') return B.hintDepot;
    if (st.tool === 'demolish') {
      const h = st.hover, w = world(), d = h && w ? w.builder.demolishInfo(h.x, h.y) : null;
      if (d?.station) return B.liftsStation(d.station);
      if (d?.depot) return B.liftsDepot;
      if (d?.train) return B.underTrain;
      return d?.pieces ? B.lifts(d.pieces, B.money(d.refund), d.span && B.spanInfo[d.span === 'tunnel' ? 'tunnel' : w.track.spanAt(h.x, h.y).type]) : B.hintDemolish;
    }
    if (!planning()) return '';
    if (st.drawErr) return `<b class="red">${B.reasons[st.drawErr] || st.drawErr}</b>`;
    if (!st.head) return st.tool === 'draw' ? B.hintDraw : B.hintPieces;
    const c = st.check;
    if (st.plan?.error) return `<b class="red">${B.reasons[st.plan.error] || B.reasons.turn}</b>`;
    if (!c) return B.hintHead;
    const cost = costList(c);
    const last = st.plan.spans[st.plan.spans.length - 1], span = last ? B.spanLen(B.spanInfo[last.span.type], last.span.n) + ' ' : '';
    const why = c.reasons.map(r => B.reasons[r.code] || r.code).filter((t, i, a) => a.indexOf(t) === i).join(' ');
    return `${st.repeat ? `<b>${B.repeat}</b> ` : ''}<b class="${c.status}">${B.status[c.status]}</b> ${span}${why} <span class="cost">${cost} · <b>${B.cost.total} ${B.money(c.cost.total)}</b></span>`;
  }

  function say(m) { st.msg = m; refresh(); setTimeout(() => { if (st.msg === m) { st.msg = ''; refresh(); } }, 4000); }

  function setTool(t) {
    st.tool = st.tool === t ? null : t;
    st.head = null; st.steps = []; st.repeat = false; st.msg = ''; st.drawErr = null; draw.forget();
    recompute();
  }

  function addStep(entry) {
    const w = world(); if (!w || !st.head) return;
    unrepeat();
    const step = tokensFor(entry, st.grade, st.type || null), r = planPieces(w.track, st.head, [...st.steps, step]);
    if (r.error) { say(`<b class="red">${B.reasons[r.error] || B.reasons.turn}</b>`); return; }
    st.steps.push(step);
    recompute(); follow();
  }

  /** Keep the end of the ghost on screen: pan when it nears the edge. */
  function follow() {
    const cam = getCam(), h = st.plan?.head; if (!cam || !h) return;
    const [x, y] = toScreen(cam, ...pointWorld(h.x, h.y, h.side, h.z));
    const mx = cam.W * 0.2, my = cam.H * 0.2;
    const dx = x < mx ? x - mx : x > cam.W - mx ? x - (cam.W - mx) : 0, dy = y < my ? y - my : y > cam.H - my ? y - (cam.H - my) : 0;
    if (dx || dy) cam.pan(dx, dy);
  }

  function doBuild() {
    const w = world(); if (!w || !st.check || st.check.status === 'red') return;
    const r = w.builder.build(st.plan.pieces, st.plan.spans);
    if (r.status === 'red') { recompute(); return; }
    if (st.tool === 'draw') { st.head = null; st.steps = []; draw.forget(); recompute(); say(B.built(B.money(r.cost.total))); return; }
    st.last = st.steps.map(x => (Array.isArray(x) ? [...x] : { ...x }));
    st.head = { ...st.plan.head }; st.steps = [];
    prefill(); recompute(); follow(); say(B.built(B.money(r.cost.total)));
  }

  function undo() {
    const w = world(); if (!w) return;
    const k = w.builder.undo();
    if (k === 'blocked') { say(`<b class="red">${B.reasons.train}</b>`); return; }
    st.steps = []; st.repeat = false; if (st.head && !st.head.ground) st.head = null;
    recompute(); say(k ? B.undone : B.nothingToUndo);
  }

  function cancel() {
    if (st.menu) { st.menu = null; refresh(); return true; }
    if (st.tool === 'draw' && (st.head || st.drawErr)) { st.head = null; st.steps = []; st.drawErr = null; draw.forget(); recompute(); return true; }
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
    if (b.dataset.len) { st.len = Number(b.dataset.len); refresh(); return; }
    if (b.dataset.mode) { st.mode = b.dataset.mode; if (draw.last) draw.plan(st.mode); else refresh(); return; }
    if (b.dataset.tool) setTool(b.dataset.tool);
    else if (b.dataset.piece) addStep(b.dataset.piece);
    else if (b.dataset.menu) { st.menu = st.menu === b.dataset.menu ? null : b.dataset.menu; refresh(); }
    else if (b.dataset.grade !== undefined) { st.grade = b.dataset.grade; st.menu = null; recompute(); }
    else if (b.dataset.type !== undefined) setType(b.dataset.type);
    else ({ build: doBuild, cancel, undo, back: () => { if (st.repeat) unrepeat(); else st.steps.pop(); recompute(); }, profile: () => { st.showProfile = !st.showProfile; refresh(); }, rotL: () => rotate(-1), rotR: () => rotate(1) })[b.dataset.act]?.();
  });

  // ---- the map ----
  function tap(px, py) {
    const w = world(), cam = getCam(); if (!w || !cam) return;
    if (st.tool === 'demolish') { st.dragSeen.clear(); demolishAt(px, py, null); return; }
    if (st.tool === 'station' || st.tool === 'depot') {
      const hit = pick(w.map, cam, px, py); if (!hit) return;
      const r = st.tool === 'station' ? w.stations.add(hit.x, hit.y, st.len) : w.stations.addDepot(hit.x, hit.y);
      say(r.why ? `<b class="red">${B.placeWhy[r.why]}</b>` : st.tool === 'station' ? B.stationBuilt(r.name) : B.depotBuilt);
      return;
    }
    if (st.tool !== 'pieces') return;
    const ring = ringAt(px, py);
    if (ring) { st.head = ring; st.steps = []; prefill(); recompute(); return; }
    const hit = pick(w.map, cam, px, py); if (!hit) return;
    if (w.track.bitsAt(hit.x, hit.y)) st.head = lineHead(w, cam, hit, px, py);
    else st.head = { ...headOnGround(w.map, hit.x, hit.y, st.head?.h ?? 0), ground: true };
    st.steps = []; prefill(); recompute();
  }

  /** On a line: a head at the tile's point nearest (px, py), leaving the tile (a branch). */
  function lineHead(w, cam, hit, px, py) {
    let best = null;
    for (const q of tilePoints(w.track, hit.x, hit.y)) {
      const [x, y] = toScreen(cam, ...pointWorld(hit.x, hit.y, q.s, w.track.sideZ(hit.x, hit.y, q.s)));
      const d = Math.hypot(x - px, y - py);
      if (!best || d < best.d) best = { d, q };
    }
    return headLeaving(w.track, hit.x, hit.y, best.q.p, best.q.s);
  }

  /** Demolish the tile under (px, py); group: the drag's key (one undo entry per drag), null for a tap. */
  function demolishAt(px, py, group) {
    const w = world(), hit = pick(w.map, getCam(), px, py); if (!hit) return;
    const k = hit.y * w.map.w + hit.x;
    if (st.dragSeen.has(k)) return;
    st.dragSeen.add(k);
    const info = w.builder.demolishInfo(hit.x, hit.y);
    const r = w.builder.demolish(hit.x, hit.y, group);
    if (info.station || info.depot) { say(info.station ? B.lifted.station(info.station) : B.lifted.depot); return; }
    if (info.train) { say(B.underTrain); return; }
    if (r !== null) { st.dragRefund = (group !== null && group === st.dragGroup ? st.dragRefund : 0) + r; st.dragGroup = group; say(B.refunded(B.money(st.dragRefund))); }
  }

  return {
    el,
    tap,
    hover(px, py) {
      const w = world(), cam = getCam(), old = st.hover;
      st.hover = px === null || !w || !cam ? null : pick(w.map, cam, px, py);
      if (st.tool === 'demolish' && (old?.x !== st.hover?.x || old?.y !== st.hover?.y) && !st.dragging) { st.msg = ''; refresh(); }
    },
    toolDrag(px, py, phase, type = 'mouse') {
      if (st.tool === 'draw') {
        if (phase === 'start') { st.drawErr = null; return draw.start(px, py); }
        if (phase === 'move') draw.move(px, py);
        else if (phase === 'end') draw.end(st.mode);
        else draw.cancel();
        return true;
      }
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
      if ((k === 't' || k === 'x' || k === 'r') && !e.ctrlKey && !e.metaKey) { if (!dry) setTool({ t: 'pieces', x: 'demolish', r: 'draw' }[k]); return true; }
      if (!st.tool) return false;
      const act = {
        w: () => addStep('straight'), a: () => addStep(e.shiftKey ? 'tightLeft' : 'left'), d: () => addStep(e.shiftKey ? 'tightRight' : 'right'),
        q: () => rotate(-1), e: () => rotate(1), g: () => { st.grade = GRADES[(GRADES.indexOf(st.grade) + 1) % GRADES.length]; recompute(); },
        b: () => addStep('bridge'), u: () => addStep('tunnel'),
        v: () => { const ts = ['', ...BRIDGE_TYPES]; setType(ts[(ts.indexOf(st.type) + 1) % ts.length]); },
        Enter: doBuild, Backspace: () => { if (st.repeat) unrepeat(); else st.steps.pop(); recompute(); },
      }[k];
      if (k === 'z' && (e.ctrlKey || e.metaKey)) { if (!dry) undo(); return true; }
      if (!act || e.ctrlKey || e.metaKey || !(st.tool === 'pieces' && st.head)) return false;
      if (!dry) act();
      return true;
    },
    cancel,
    setTool,
    get state() { return st; },
    /** Before the world view draws: hand it the ghost as track (full-size pixels only). */
    prepare(wv) {
      if (!wv) return;
      const p = planning() && st.plan?.pieces.length ? st.plan : null, status = st.check ? st.check.status : 'red';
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
      if (w !== st.world) { st.world = w; st.tool = null; st.head = null; st.steps = []; recompute(); }
      if (!w || !cam || cam.isMap || !st.tool) { st.rings = []; return; }
      drawTunnels(ctx, cam, [...w.track.spans.values()], '#ffffff');            // hidden track shows while building
      if (planning() && st.plan?.spans.length) drawTunnels(ctx, cam, st.plan.spans.map(q => q.span), STATUS_LINE[st.check ? st.check.status : 'red']);
      if (planning()) {
        const ends = openEnds(w.track, w.graph);
        st.ringHeads = ends.map(({ x, y, side, h, z }) => ({ x, y, side, h, z }));
        st.rings = drawRings(ctx, cam, ends);
        // the ghost is in the world view's frame at every zoom; here only the marks of the reasons
        if (st.plan?.pieces.length) drawPlan(ctx, cam, [], st.check ? st.check.status : 'red', st.check?.reasons || [], w.map);
        if (st.tool === 'pieces') drawHead(ctx, cam, st.plan ? st.plan.head : st.head);
        else draw.drawLive(ctx);
      } else if (st.hover && st.tool === 'demolish' && w.track.bitsAt(st.hover.x, st.hover.y)) {
        ctx.save(); ctx.strokeStyle = '#ff3b30'; ctx.lineWidth = Math.max(2, 2 * cam.vis);
        tileOutline(ctx, cam, st.hover.x, st.hover.y, 'rgba(230,60,50,0.3)', w.map); ctx.restore();
      }
    },
    refresh: recompute,
  };
}

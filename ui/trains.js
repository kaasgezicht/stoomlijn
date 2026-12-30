// The trains panel (D2), top right: the list of trains, a depot (buy a train: an engine and its
// coaches in the wagon editor, ui/consist.js), a train (speed, what it is doing, Stop/Go, Turn
// round, Follow, Whistle, Clone, Sell; Change wagons while it stands in a depot), a station
// (class, length, tracks, what it serves, Rename; its catchment is drawn while it is open, with handles
// at its ends: ui/stationends.js).
// FT1: prices in £ (red when the cash isn't there), passengers waiting at a station and riding a
// train, a train's running costs and profit.
// Goods, coal, iron and wear in these panels: ui/goods.js. A train's Route: ui/orders.js; while it is
// open, taps on stations add stops. A repair train's track: ui/repair.js; while that is open, drags
// over the world select track.
// Taps on the world with no build tool go here first: a signal, train, depot, station or village opens (ui/village.js, with the news).
import { T } from './strings.js';
import { ICONS } from './icons.js';
import { STOCK, MONEY } from '../sim/data.js';
import { isYard } from '../sim/rail/yardplan.js';
import { act, lackOf } from './shopparts.js';
import { stockArt } from './portrait.js';
import { placeHtml, yardHtml, goodsHtml, gauge, conditionHtml, overhaulHtml, ailState } from './goods.js';
import { stationGoing, trainGoing } from './going.js';
import { villageHtml, NewsWatch } from './village.js';
import { worksHtml } from './workspanel.js';
import { listHtml, riskHtml, Watch } from './trainlist.js';
import { createFinder } from './find.js';
import { runningOf } from '../sim/money.js';
import { seatsOf, crowdCap } from '../sim/rail/passengers.js';
import { keepStrip, consistClick } from './consist.js';
import { turnTick, turnDrags } from './turntable.js';
import { depotHtml, storeHtml, editHtml, officeHtml, storeClick, chooseLoco } from './store.js';
import { StationEnds, whyText } from './stationends.js';
import { StationTracks } from './stationtracks.js';
import { ordersHtml, ordersClick, routeState, roundOf, sharedWith, stationMid, stationNear, viaMid, trackNear } from './orders.js';
import { visitAll } from '../sim/rail/allstops.js';
import { repairHtml, repairState, wornUnder, wornHtml, RepairPick } from './repair.js';
import { canRepair, hasCrane } from '../sim/rail/repair.js';
import { signalHtml } from './signaltool.js';
import { bothWays } from '../sim/build/signalplan.js';
import { trackPanel, sendMender } from './trackpanel.js';
import { closeInfo } from './parts.js';
import { signalMark } from '../render/signals.js';
import { ratingHtml } from './rating.js';
import { labelAt } from '../render/stationlabels.js';
import { drawRoute } from '../render/routeline.js';
import { drawWear, piecesOnScreen } from '../render/wearline.js';
import { carsOf } from '../render/trains.js';
import { thingAt, FINGER, MOUSE } from './worldtap.js';
import { pick, toScreen } from '../render/ghost.js';
import { catchment } from '../sim/rail/stationnames.js';
import { NAME_MAX } from '../sim/rail/stations.js'; import { sizeOf } from '../sim/rail/lie.js';
import { createRoom } from './makeroom.js'; import { buyCoal } from './coal.js'; import { stopAt } from './fixes.js';
import { backHtml } from './facing.js';
import { storageHtml, storedHtml, storedState, chooserHtml, goToDepot, sendTo, drawChoices, choiceAt } from './storage.js';

/** ' · 12 getting off · 30 getting on' while a train stands at a platform. */
const doorsText = (w, tr) => { const e = w.passengers.exchange(tr.id); return e ? [e.off && T.rail.gettingOff(e.off), e.on && T.rail.gettingOn(e.on)].filter(Boolean).map(s => ` · ${s}`).join('') : ''; };

const R = T.rail, money = T.build.money;

/** Is it in trouble (an alert), or held at a red signal for a while? */
const jammed = (w, tr) => !tr.drive && (tr.atRed && tr.blocked > 300 || w.stuck.list.some(a => !['failed', 'nostops'].includes(a.kind) && (a.ids.includes(tr.id) || a.behind.includes(tr.id))));
export function createTrains({ getWorld, getCam, notice, alert = () => {}, goTo = () => {}, onBuilt = () => {}, onWhistle = () => {}, onDrive = () => {}, onGoals = () => {}, onMap = () => null, messages }) {
  const el = document.getElementById('trains');
  el.innerHTML = `<button class="toggle" data-act="list" title="${R.trainsTip}">${ICONS.trains}<small>${R.trains}</small><b class="badge" hidden>0</b></button><div class="panel" hidden></div>`;
  const panel = el.querySelector('.panel');
  const st = { mode: null, id: 0, loco: 'tank', ed: { loco: 'tank', wagons: ['coach', 'coach'], sel: -1 }, follow: 0, shown: '', sort: 'number', kind: 'all', tab: 'trains', down: false };
  turnDrags(panel);
  const TABS = ['list', 'find', 'news'], tabs = () => `<div class="tabs">${TABS.map(k => `<button data-tab="${k}" class="${k === st.mode ? 'on' : ''}">${T.lists[k]}</button>`).join('')}</div>`, withTabs = (title, rest) => `<h3>${title}</h3>${tabs()}${rest}`;
  const watch = new Watch(), newsWatch = new NewsWatch();
  const world = () => getWorld();
  const picker = new RepairPick(world, getCam, () => world()?.trains.get(st.id));

  const openStation = () => (st.mode === 'station' ? world()?.stations.list.get(st.id) || null : null);
  const ends = new StationEnds(world, getCam, openStation), tracks = new StationTracks(world, openStation);
  const planned = () => ends.plan || tracks.plan, unplan = () => { ends.forget(); tracks.forget(); };

  function stateOf(tr) {
    const w = world(); if (w.storage.has(tr)) return storedState(w, tr); if (tr.inside) return tr.inside > 0 ? T.storage.going2 : T.storage.coming;
    const rests = hasCrane(tr) && !tr.job.size && !tr.drive && tr.v < 0.1 && w.trains.inDepot(tr);      // at home until there is work
    if (tr.hold && !rests) return R.state.held;
    const ail = ailState(w, tr); if (ail) return ail;
    const rs = (!tr.depotRun && repairState(w, tr)) || routeState(w, tr), slow = tr.v > 0.1 && !tr.job.size && wornUnder(w, tr);
    if (slow && w.trains.speedKmh(tr) <= slow + 0.5) return T.repair.running(slow);
    if (rests) return T.repair.ready; if (hasCrane(tr) && !tr.drive && w.orders.idle(tr) && tr.v < 0.1) return T.repair.idle; if (rs) return rs;
    if (tr.wait > 0 && tr.turn) return R.state.turning;
    if (tr.wait > 0 && tr.station) return R.state.station(w.stations.list.get(tr.station)?.name ?? '');
    if (tr.behind && tr.v < 0.1) return (tr.atRed ? R.state.red : R.state.waiting)(w.trains.list.get(tr.behind)?.name ?? '');
    const tf = STOCK.locos[tr.loco].tenderFirst;
    return (tr.v < 0.1 ? R.state.starting : R.state.run) + (tr.flip && tf ? ` (${R.tenderFirst(tf)})` : '');
  }
  const consist = tr => [R.locos[tr.loco], ...tr.wagons.map(w => R.wagonShort[w])].join(' + ');

  function html() {
    const w = world(); if (!w) return '';
    if (st.mode === 'list') {
      return (listHtml(w, stateOf, st.sort) + wornHtml(w)).replace('</h3>', `</h3>${tabs()}`);
    }
    if (['depot', 'store', 'office', 'storage'].includes(st.mode) && !w.stations.depots.has(st.id)) { st.mode = null; return ''; }
    if (st.mode === 'depot') return depotHtml(w, st.id, stateOf);
    if (st.mode === 'storage') return storageHtml(w, st.id);
    if (st.mode === 'office') return officeHtml(w);
    if (st.mode === 'store') return storeHtml(w, st);
    if (st.mode === 'edit') {
      const tr = w.trains.get(st.id); if (!tr || !w.trains.inDepot(tr)) { st.mode = tr ? 'train' : null; return tr ? html() : ''; }
      return editHtml(w, st, tr);
    }
    if (st.mode === 'train') {
      const tr = w.trains.get(st.id); if (!tr) { st.mode = null; return ''; } if (w.storage.has(tr)) return storedHtml(w, tr, st.selling);
      const b = w.money.trains.get(tr.id), ly = w.money.trains.has(tr.id) && (b.last.income || b.last.costs) ? money(b.last.income - b.last.costs) : null;
      const inside = !!w.trains.inDepot(tr), home = tr.depotRun === 'stay', seats = seatsOf(tr.wagons), riding = w.passengers.inside(tr.id), crane = hasCrane(tr), rests = crane && !tr.job.size && !tr.depotRun && !inside, again = w.trains.cloneOf(tr), clone = w.trains.price(tr.loco, again), lack = lackOf(w, clone, w.trains.bill(tr.loco, again)), mend = canRepair(tr) ? act('repair', 'wrench', T.repair.button + (tr.job.size ? ` (${tr.job.size})` : ''), { cls: rests ? '' : 'go', tip: T.repair.tip }) : '', depot = act('toDepot', 'depot', home ? T.orders.depotOff : T.orders.depot, { cls: home ? 'on' : rests ? 'go' : '', tip: T.storage.goTip(riding), off: tr.inside > 0 });
      if (st.selling && !w.trains.sellable(tr)) st.selling = false;
      return `<h3>${R.train(tr.name)}</h3><div class="scene strip" title="${consist(tr)}">${[tr.loco, ...tr.wagons].map(k => stockArt(k)).join('')}</div>
        <p class="live state">${stateOf(tr)} · <b>${R.kmh(w.trains.speedKmh(tr))}</b></p>${w.orders.idle(tr) && !canRepair(tr) ? `<p class="warn"><small>${T.orders.none}</small></p>` : ''}${backHtml(w, tr)}
        <div class="gauges">${goodsHtml(w, tr)}${seats ? gauge(R.riders(riding, seats) + doorsText(w, tr), riding / seats) : ''}${conditionHtml(tr)}</div>
        <p><small>${R.running(money(runningOf(tr.loco, tr.wagons) * MONEY.paces[w.money.pace] * w.money.costs))} · ${R.profit(money(b ? b.year.income - b.year.costs : 0), ly)}</small></p>${trainGoing(w, tr)}
        <div class="acts wrap">${rests ? depot : ''}${crane ? mend : act('orders', 'route', T.orders.title + (tr.orders.length ? ` (${tr.orders.length})` : ''), { cls: 'go', tip: T.orders.tip })}${rests ? '' : depot}${crane ? '' : mend}
        ${act('drive', 'drive', jammed(w, tr) ? T.drive.out : T.drive.button, { tip: jammed(w, tr) ? T.drive.outTip : T.drive.tip, cls: tr.drive ? 'on' : 'go', off: tr.inside > 0 })}${tr.drive ? '' : act('hold', tr.hold ? 'play' : 'pause', tr.hold ? R.go : R.stop, { cls: tr.hold ? 'go' : '' }) + act('turn', 'round', R.turn, { tip: R.turnTip, off: tr.v > 0.05 })}${act('follow', 'eye', st.follow === tr.id ? R.unfollow : R.follow, { cls: st.follow === tr.id ? 'on' : '' })}${act('whistle', 'whistle', R.whistle)}${act('clone', 'clone', R.clone, { tip: lack || money(clone), dear: !!lack })}${inside ? (crane ? '' : act('change', 'seats', R.change, { tip: R.changeTip })) + act('sell', 'coin', R.sell) : w.trains.sellable(tr) ? act('sell', 'coin', R.sell, { tip: T.coal.sellHere }) : ''}${overhaulHtml(w, tr)}</div>
        ${st.selling ? `<div class="sure"><span>${R.confirmSell(money(w.trains.valueOf(tr)))}</span><button class="bad" data-act="sellYes">${R.sell}</button><button data-act="sellNo">${R.keep}</button></div>` : ''}`;
    }
    if (st.mode === 'toDepot') { const tr = w.trains.list.get(st.id); if (!tr) { st.mode = w.trains.get(st.id) ? 'train' : null; return html(); } return chooserHtml(w, tr); }
    if (st.mode === 'orders') { const tr = w.trains.get(st.id); if (!tr) { st.mode = null; return ''; } return ordersHtml(w, tr, st.via, riskHtml(w, tr)); }
    if (st.mode === 'repair') { const tr = w.trains.get(st.id); if (!tr) { st.mode = null; return ''; } return repairHtml(w, tr); }
    if (st.mode === 'track') { const q = trackPanel(w, st.id); if (!q) { st.mode = null; return ''; } st.look = q.look; return q.html; }
    if (st.mode === 'signal') { if (![...w.signals.list.values()].includes(st.id)) { st.mode = null; return ''; } return signalHtml(w, st.id); }
    if (st.mode === 'place') { const o = w.lineside.list.get(st.id); if (!o) { st.mode = null; return ''; } return placeHtml(w, o); }
    if (st.mode === 'news') return withTabs(T.lists.news, messages.html(w, st.kind));
    if (st.mode === 'find') return withTabs(T.lists.find, finder.html());
    if (st.mode === 'village') { const v = w.map.sites.villages.find(q => q.id === st.id); if (!v) { st.mode = null; return ''; } return villageHtml(w, v); }
    if (st.mode === 'works') { const i = w.map.sites.industries.find(q => q.id === st.id); if (!i) { st.mode = null; return ''; } return worksHtml(w, i); }
    if (st.mode === 'station') {
      const s = w.stations.list.get(st.id); if (!s) { st.mode = null; return ''; }
      const c = catchment(w, s), ind = s.ind >= 0 && w.map.sites.industries.find(i => i.id === s.ind);
      const serves = [...c.villages.map(v => v.name), ...(ind ? [ind.name || R.industry[ind.type]] : [])];
      const name = st.renaming ? `<form class="rename"><input name="n" maxlength="${NAME_MAX}" value="${s.name.replace(/"/g, '&quot;')}" aria-label="${R.rename}"><button class="go">${R.ok}</button></form>`
        : `<h3 class="sign">${s.name}</h3>`;
      if (isYard(s.cls)) return `${name}${yardHtml(w, s)}${ratingHtml(w, s, st.rated)}<div class="acts wrap">${act('rename', 'pen', R.rename)}</div>`;
      if (tracks.plan) return `${name}${tracks.html()}`;
      const length = ends.html(); if (ends.plan) return `${name}${length}`;                       // a new length: only that, so the station stays in view
      const rate = w.passengers.rateAt(s.id), n = w.passengers.standingAt(s.id);
      return `${name}<p>${R.stationInfo(T.build.classes[s.cls], sizeOf(s), s.tracks.length)}${serves.length ? ` ${R.serves(serves.join(', '))}` : ''}</p>
        <p class="live">${rate || n ? `${R.waiting(n, crowdCap(s))}${rate ? ` · ${R.perDay(rate)}` : ''}` : R.noPassengers}</p>${rate || n ? stationGoing(w, s) + ratingHtml(w, s, st.rated) : ''}${length}${tracks.growHtml()}
        <div class="acts wrap">${act('rename', 'pen', R.rename)}${tracks.buttons()}</div>`;
    }
    return '';
  }

  function show() {
    // the title and the × stay in view while the rest scrolls
    const h = st.mode ? html().replace(/^\s*(<h3[^]*?<\/h3>|<form[^]*?<\/form>)?/, (_, t = '') => `<header>${t}<button class="close" data-act="close" title="${R.close}">${ICONS.cancel}</button></header>`) : '';
    if (h !== st.shown && !(st.down && st.shown && h)) { const f = document.activeElement, key = panel.contains(f) && ['act', 'info'].find(k => f.dataset[k]), v = key && f.dataset[key]; keepStrip(panel, () => { panel.innerHTML = h; }); st.shown = h; if (key) panel.querySelector(`[data-${key}="${v}"]`)?.focus({ preventScroll: true }); turnTick(panel, performance.now()); }
    if (st.mode === 'find') finder.fill(panel);
    panel.classList.toggle('finding', st.mode === 'find'); panel.classList.toggle('shop', st.mode === 'store' || st.mode === 'edit');
    panel.hidden = !st.mode;
    el.querySelector('.toggle').classList.toggle('on', TABS.includes(st.mode));
    el.hidden = !world();
    const w = world(), n = w ? w.stuck.list.length : 0, b = el.querySelector('.badge'); if (b.textContent !== String(n)) b.textContent = n; b.hidden = !n;
  }
  const open = (mode, id = 0) => { closeInfo(); st.mode = mode; st.id = id; st.renaming = st.via = st.selling = false; unplan(); show(); if (mode === 'station') ends.reveal(panel); };
  panel.addEventListener('submit', e => {
    e.preventDefault();
    const w = world(); if (w) w.stations.rename(st.id, e.target.elements.n.value);
    st.renaming = false; show();
  });

  // a button pressed must still be there when it is let go: no fresh text in between
  el.addEventListener('pointerdown', () => { st.down = true; });
  // a tap on the world that opens a panel under the finger must not press what is there: only presses that began here count (detail 0: the keyboard)
  let mine = true; addEventListener('pointerdown', e => { mine = el.contains(e.target); }, true);
  for (const ev of ['pointerup', 'pointercancel']) addEventListener(ev, () => setTimeout(() => { st.down = false; }, 0));
  /** Show a tile, closer when zoomed far out. */
  const place = at => { st.follow = 0; if (innerWidth < 600 && TABS.includes(st.mode)) open(null); goTo(...at); const c = getCam(); if (c) room.see(c.W / 2, c.H / 2); };       // on a phone the list would hide it, and any panel lets it slide into sight
  const show1 = id => { const tr = world().trains.get(id), h = tr?.path.at(-1); if (h) place([h.x, h.y]); };

  /** What a button of an alert or its message does (ui/fixes.js). */
  function doFix(act, arg) {
    const w = world(), [id, more] = String(arg).split(',').map(Number), o = w?.trains.list.get(id); if (act === 'buycoal') { buyCoal(w, id, notice); return show(); } if (act === 'route') return open('orders', id); if (!o) return;
    if (act === 'driveout') { if (!o.drive) onDrive(o); } else if (act === 'todepot') { if (!more || !sendTo(w, o, more, notice)) sendAway(o, true); show(); } else { if (act === 'letgo') o.hold = false; else { stopAt(w, o, more); open('orders', id); } show(); }
  }
  el.addEventListener('click', e => {
    st.down = false; if (!mine && e.detail) return;
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    const w = world(); if (!w) return;
    if (b.dataset.goto) { return show1(Number(b.dataset.goto)); }
    if (b.dataset.place) return place(b.dataset.place.split(',').map(Number));
    if (b.dataset.tab && TABS.includes(b.dataset.tab)) return open(b.dataset.tab);
    if (b.dataset.kind) { st.kind = b.dataset.kind; return show(); }
    if (b.dataset.log) return messages.tap(Number(b.dataset.log));
    for (const k of ['route', 'buycoal', 'driveout', 'todepot', 'letgo', 'stopat']) if (b.dataset[k]) return doFix(k, b.dataset[k]);
    if (b.dataset.sort) { st.sort = b.dataset.sort; return show(); }
    if (b.dataset.storage) return open('storage', Number(b.dataset.storage));
    if (b.dataset.depot) { const o = w.trains.list.get(st.id); if (o && sendTo(w, o, Number(b.dataset.depot), notice)) open('train', o.id); return; }
    if (b.dataset.train) return open('train', Number(b.dataset.train));
    if (b.dataset.station) return open('station', Number(b.dataset.station));
    if (b.dataset.loco) { chooseLoco(st, b.dataset.loco); return show(); }
    if (consistClick(st.ed, b) || (tracks.plan && tracks.click(b))) return show();
    if ((['depot', 'store', 'office', 'storage'].includes(st.mode) || b.dataset.act?.startsWith('upgrade:')) && storeClick(w, st, b, notice)) return show();
    const tr = w.trains.get(st.id);
    if (st.mode === 'orders' && tr && ordersClick(w, tr, b)) return show();
    switch (b.dataset.act) {
      case 'bothSignal': { const p = bothWays(w, st.id); if (!p.why && !w.builder.signals(p.changes).why) onBuilt(); return show(); }
      case 'turnSignal': { const r = w.builder.turnSignal(st.id); if (r.signal) { st.id = r.signal; onBuilt(); } return show(); }
      case 'mendTrack': notice(sendMender(w, st.id)); return show();
      case 'orders': return open('orders', st.id);
      case 'repair': return open('repair', st.id);
      case 'repairClear': if (tr) w.repair.clear(tr); return show();
      case 'repairDone': case 'ordersDone': case 'toTrain': return open('train', st.id);
      case 'ordersClear': if (tr) w.orders.set(tr, []); return show();
      case 'allStops': { if (!tr) return; const r = visitAll(w, tr), O = T.orders; st.via = false; notice(r.n ? O.allDone(r.n, r.left) : r.left ? O.allNoWay : O.allNone); return show(); }
      case 'via': st.via = !st.via; return show();
      case 'viaStop': { const s = w.stations.list.get(st.via?.id); st.via = false; return s ? addStop(s) : show(); }
      case 'viaThrough': return st.via?.q && viaAt(st.via.q);
      case 'toDepot': return tr && sendAway(tr);
      case 'sendOut': if (tr) { if (!w.storage.send(tr)) notice(T.storage.sent(tr.name)); } return show();
      case 'keepIn': if (tr) w.storage.keep(tr); return show();
      case 'allStored': return tr && open('storage', tr.depot);
      case 'list': return st.mode === 'list' ? open(null) : open('list');
      case 'close': return open(null);
      case 'longer': unplan(); if (!ends.longer()) tracks.start('upgrade'); show(); return ends.reveal(panel);
      case 'endsMore': case 'endsLess': ends.step(b.dataset.act === 'endsMore' ? 1 : -1); return show();
      case 'endsOther': ends.other(); return show();
      case 'endsCancel': case 'tracksCancel': unplan(); return show();
      case 'addTrack': case 'upgrade': case 'joinTracks': case 'terminus': unplan(); tracks.start({ addTrack: 'tracks', joinTracks: 'join', terminus: 'terminus', upgrade: 'upgrade' }[b.dataset.act]); show(); return ends.reveal(panel);
      case 'tracksBuild': { const { what } = tracks, r = tracks.build(); notice(r.why ? whyText(r.why) : what === 'upgrade' ? T.stationTracks.upgraded(r.name, T.build.classes[r.cls]) : what === 'join' ? T.stationTracks.connected(r.name) : what === 'terminus' ? T.stationTracks[r.conc ? 'closed' : 'opened'](r.name) : T.stationTracks.done(r.name, r.tracks.length)); onBuilt(); show(); return ends.reveal(panel); }
      case 'endsBuild': { const r = ends.build(); notice(r.why ? whyText(r.why) : T.stationEnds.done(r.name, sizeOf(r))); onBuilt(); show(); return ends.reveal(panel); }
      case 'rating': st.rated = !st.rated; show(); return;
      case 'rename': st.renaming = true; show(); panel.querySelector('input')?.select(); return;
      case 'buy': {
        const r = w.trains.buy(st.id, st.loco, st.ed.wagons, true);
        if (r.why) return notice(R.why[r.why]);
        notice((STOCK.locos[st.loco].works ? T.repair.bought : R.boughtFirst)(r.name), 8000); return open('train', r.id);
      }
      case 'hold': if (tr) tr.hold = !tr.hold; return show();
      case 'turn': if (tr) w.trains.turnRound(tr.id); return show();
      case 'follow': st.follow = st.follow === st.id ? 0 : st.id; return show();
      case 'change': if (!tr) return; st.ed = { loco: tr.loco, wagons: [...tr.wagons], sel: -1 }; st.mode = 'edit'; return show();
      case 'editCancel': st.mode = 'train'; return show();
      case 'apply': {
        const r = w.trains.recompose(st.id, st.ed.wagons);
        if (r.why) return notice(R.why[r.why]);
        notice(R.changed(r.cost)); st.mode = 'train'; return show();
      }
      case 'gang': if (tr) tr.gang = !tr.gang; return show();
      case 'auto': if (tr) tr.auto = !tr.auto; return show();
      case 'overhaul': { if (!tr) return; const why = w.upkeep.overhaul(tr); notice(why ? R.why[why] : R.overhauled); return show(); }
      case 'drive': if (tr) onDrive(tr); return show();
      case 'whistle': if (tr) onWhistle(tr.id); return;
      case 'clone': { if (!tr) return; const r = w.trains.clone(tr.id, true); if (r.why) return notice(R.why[r.why]); notice(R.bought(r.name)); return open('train', r.id); }
      case 'sell': st.selling = true; show(); return panel.querySelector('.sure')?.scrollIntoView({ block: 'nearest' });
      case 'sellNo': st.selling = false; return show();
      case 'sellYes': { if (!tr) return; const p = money(w.trains.valueOf(tr)), at = w.storage.has(tr) && tr.depot; w.trains.sell(tr.id); if (st.follow === tr.id) st.follow = 0; notice(R.sold(p)); return at ? open('storage', at) : open(null); }
    }
  });

  /** Go to depot: at once, or with the list of depots to choose from. again: it was going to one already (from an alert). */
  function sendAway(tr, again = false) { if (goToDepot(world(), tr, notice, again) === 'choose') open('toDepot', tr.id); else if (st.id === tr.id && st.mode !== 'list') { st.mode = 'train'; show(); } else show(); }
  /** With that list open, a tap on a depot in the world or on the map chooses it. */
  function chosen(px, py) {
    const w = world(), tr = w.trains.list.get(st.id), cam = getCam(), c = tr && choiceAt(w, cam, tr, px, py, cam.W / (document.getElementById('game').clientWidth || cam.W) * FINGER); if (!c) return false;
    if (sendTo(w, tr, c.id, notice)) open('train', tr.id); return true;
  }

  const finder = createFinder({ getWorld: world, getCam, place: at => place(at), notice });
  /** With a train's Route open, a station tapped is its next stop. */
  function addStop(s) {
    const w = world(), tr = w.trains.get(st.id); if (!tr) return;
    notice(w.orders.add(tr, s.id) ? T.orders.added(tr.orders.length, s.name) : T.orders.full); show();
  }
  /** With "Via point" on, the track tapped is where it must go over next; in a station it asks first what is meant (PLAN §124.2). */
  function addVia(px, py) {
    const w = world(), q = trackNear(w, getCam(), px, py), s = q && w.stations.stationAt(q.x, q.y); if (s) { st.via = { id: s.id, q }; show(); panel.scrollTop = 0; return true; }
    viaAt(q); return true;
  }
  function viaAt(q) {
    const w = world(), tr = w.trains.get(st.id), ok = q && tr && w.orders.addVia(tr, q.x, q.y, q.p);
    notice(ok ? T.orders.viaAdded(tr.orders.length) : q ? T.orders.full : T.orders.viaNo); if (ok) st.via = false; show();
  }
  /** A tap on the map view: true if it added a stop or a via point, or opened a station. */
  function mapTap(px, py) { const w = world(); if (!w) return false; if (st.mode === 'toDepot') return chosen(px, py); if (st.mode === 'orders' && st.via) return addVia(px, py); const s = w.stations.list.get(onMap(px, py)); if (s) st.mode === 'orders' ? addStop(s) : open('station', s.id); return !!s; }
  /** The open Route, or the track's wear, over the world or the map. */
  function drawOrders(ctx) {
    if (st.mode === 'find') return finder.draw(ctx);
    if (st.mode === 'toDepot' && world()?.trains.list.has(st.id) && getCam()) return drawChoices(ctx, world(), getCam(), world().trains.list.get(st.id));
    if (st.mode === 'signal' && world() && getCam() && !getCam().isMap && st.id.kind) return signalMark(ctx, world(), getCam(), st.id, '#ffffff', true);
    if (st.mode === 'track' && world() && getCam() && st.look) return drawWear(ctx, world(), getCam(), piecesOnScreen(world(), getCam(), st.look.keys), st.id);
    if (st.mode === 'repair' && world() && getCam()) return drawWear(ctx, world(), getCam());
    const w = world(), cam = getCam(), tr = w && st.mode === 'orders' && w.trains.get(st.id); if (!tr || !cam) return;
    const at = new Map(); tr.orders.forEach((o, i) => { const k = o.via ? o.via.join() : o.id; at.set(k, [...(at.get(k) || []), i + 1]); });
    drawRoute(ctx, w, cam, roundOf(w, tr).edges, sharedWith(w, tr).edges, [...at].filter(([id]) => typeof id === 'string' || w.stations.list.has(id)).map(([id, ns]) => ({ at: typeof id === 'string' ? viaMid(w, id.split(',').map(Number)) : stationMid(w, w.stations.list.get(id)), n: ns.join(' · ') })));
  }

  /** A tap on the world with no build tool. Returns true if it was used. */
  function tap(px, py) {
    const w = world(), cam = getCam(); if (!w || !cam || cam.isMap) return false;
    if (st.mode === 'orders' && st.via) return addVia(px, py);
    if (st.mode === 'toDepot' && chosen(px, py)) return true;
    if (st.mode === 'orders') { const h = pick(w.map, cam, px, py), s = (h && w.stations.stationAt(h.x, h.y)) || labelAt(px, py) || stationNear(w, cam, px, py); if (s) { addStop(s); return true; } }
    const sign = st.mode !== 'toDepot' && labelAt(px, py); if (sign) { const p = cam.toWorld(px, py); open('station', sign.id); room.see(...cam.toScreen(...p)); return true; }
    const css = cam.W / (document.getElementById('game').clientWidth || cam.W), t = thingAt(w, cam, px, py, css * (matchMedia('(pointer: coarse)').matches ? FINGER : MOUSE)); if (!t) return false;
    if (t.kind === 'track' && (st.mode === 'orders' || st.mode === 'repair' || [...w.trains.list.values()].some(tr => tr.drive))) return false;       // choosing track or stops, or driving
    const p = cam.toWorld(px, py); open(t.kind, ['signal', 'track'].includes(t.kind) ? t.of : t.of.id); room.see(...cam.toScreen(...p));      // a station's ends have moved the map already (stationends.js)
    return true;
  }

  let lastLive = 0; const room = createRoom({ el: () => panel, getCam });
  return {
    el, tap, open, mapTap, drawOrders, ends, tracks,
    /** Escape: throw a planned length away, or close the panel. True if there was one. */
    cancel() { if (!planned()) { if (!st.mode) return false; open(null); return true; } unplan(); show(); return true; },
    /** A key's panel: open it, or close it if it is open. */
    toggle(mode) { open(st.mode === mode ? null : mode); if (st.mode === 'find' && matchMedia('(hover: hover)').matches) panel.querySelector('[data-find]')?.select(); },
    /** A drag over the world: true if it is a station end's, or selects track to repair. */
    toolDrag(px, py, phase) { if (st.mode === 'station') { if (tracks.plan) return false; const mine = ends.drag(px, py, phase); if (mine) show(); return mine; } if (st.mode !== 'repair' || !world()) return false; picker.drag(px, py, phase); show(); return true; },
    get state() { return st; },
    /** Per frame: keep the panel's live text fresh (4 times a second) and the camera on a followed train. */
    update(now, alpha) {
      const w = world(), cam = getCam();
      if (!w) { if (st.mode) open(null); el.hidden = true; return; }
      if (now - lastLive > 250) {
        lastLive = now; show();
        const n = watch.news(w); if (n && st.mode !== 'list') alert(n.text, () => (n.train ? open('train', n.train) : place(n.at)), false, n.buys, n.fix && { text: n.fix.text, act: () => doFix(n.fix.act, n.fix.arg) });
        const e = newsWatch.news(w); if (e && st.mode !== 'news') alert(e.text, () => (e.goal ? onGoals() : place(e.at)), true);
      }
      if (st.mode) turnTick(panel, performance.now());
      room.update(now); const tr = st.follow && w.trains.list.get(st.follow);
      if (st.follow && !tr) st.follow = 0;
      if (tr && cam && !cam.isMap) {
        const loco = carsOf(w, tr, (1 - alpha) * tr.lastMove).find(c => c.loco);
        const [ox, oy] = room.aside(cam); cam.x = loco.X - loco.Y - ox; cam.y = (loco.X + loco.Y) / 2 - loco.Z - oy; cam.stopGlide(); cam.clamp(); cam.moved = true;
      }
    },
    /** Follow a train (the one the player drives). */
    follow(id) { st.follow = id; },
    /** The player dragged the map: stop following. */
    stopFollow() { room.stop(); if (st.follow) { st.follow = 0; show(); } },
    get panelOf() { return ['train', 'orders', 'repair', 'toDepot'].includes(st.mode) ? st.id : null; },       // the train whose panel is open
    get selected() { return this.panelOf ?? (st.follow || null); },
    /** The station whose panel is open, or null. */
    get station() { return openStation(); }, /** Is a depot being chosen? Then only the depots have names. */
    get choosing() { return st.mode === 'toDepot'; }, get finding() { return st.mode === 'find' && finder.busy; },
  };
}

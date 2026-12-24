// ?view=parts: every part of the interface in every state on one page (docs/style.md "The interface"). A page for
// whoever makes the game, like ?view=gallery, so its labels are here and not in ui/strings.js.
import { ICONS } from './icons.js';

const STATES = [['Normal', ''], ['Pressed', 'class="held"'], ['Chosen', 'class="on"'], ['Off', 'disabled'], ['Too dear', 'class="dear" disabled']];
const row = (name, html) => `<section><h4>${name}</h4><div class="parts">${html}</div></section>`;
const plates = (cls, body) => STATES.map(([n, a]) => {
  const attr = a.includes('class="') ? a.replace('class="', `class="${cls} `) : `class="${cls}" ${a}`;
  return `<span class="part"><button ${attr}>${body(n)}</button><small>${n}</small></span>`;
}).join('');

export function openParts() {
  for (const id of ['build', 'trains', 'money', 'market', 'menu']) document.getElementById(id).hidden = true;
  const el = document.createElement('div');
  el.id = 'parts'; el.className = 'panel';
  el.innerHTML = `<h3>Parts of the interface</h3><button class="close" aria-label="Close">${ICONS.cancel}</button>
    ${row('Buttons', plates('', () => 'Buy £2,400'))}
    ${row('Go ahead', plates('go', () => 'Build it'))}
    ${row('The one that matters', plates('main', () => 'New game'))}
    ${row('Tools', `<span class="tools">${plates('tool', () => `${ICONS.station}<small>Station</small>`)}</span>`)}
    ${row('Warnings', '<button class="bad">Bill the £900</button><button class="caution">Worn track</button>')}
    ${row('Tabs', '<div class="tabs"><button class="on">Trains</button><button>Upgrades</button><button>Stores</button></div>')}
    ${row('Slider', '<input type="range" min="0" max="10" value="6"><input type="range" min="0" max="10" value="0">')}
    ${row('What folds', '<details class="fold" style="width:160px"><summary>Folded</summary></details><details class="fold" style="width:160px" open><summary>Open</summary><span>What was inside.</span></details>')}
    ${row('Switch', '<label class="sw"><input type="checkbox" checked>On</label><label class="sw"><input type="checkbox">Off</label>')}
    ${row('Fields', '<input value="The Flying Lamb" size="16"><select><option>Continent</option><option>Islands</option></select>')}
    ${row('Bars', [92, 55, 18].map((v, i) => `<span class="bar" style="width:110px"><i style="width:${v}%;background:${['#7dbd5a', '#ddb954', '#dd6450'][i]}"></i></span>`).join('') + '<progress max="100" value="60"></progress>')}
    ${row('Badge, signs', `<b class="badge">3</b><i class="ico good"></i><i class="ico warn"></i><i class="ico info"></i><i class="ico coin"></i><i class="ico lock"></i>`)}
    ${row('Frames', '<div class="tray">Tray</div><div class="sunk">Window</div><div class="sign">Sign</div>')}
    ${row('Paper, price tags', `<button class="card" style="width:120px"><b>To pick</b><small>Something to buy</small><span class="tag">£900</span></button><button class="card on" style="width:120px"><b>Picked</b><small>Gold and sunk</small><span class="tag">£900</span></button><span class="tag">£2,400</span><span class="tag dear">£9,000</span>`)}
    ${row('Lettering', '<b class="title">Oakhurst Junction</b><span>Pixel letters for titles, buttons and prices. Longer text like this stays in a plain font.</span>')}
    ${row(`Icons (${Object.keys(ICONS).length})`, `<div class="icons">${Object.entries(ICONS).map(([k, s]) => `<span title="${k}">${s}</span>`).join('')}</div>`)}`;
  document.body.append(el);
}

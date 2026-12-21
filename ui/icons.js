// Icons for the build bar: inline SVG (no files, no dependencies), drawn on a 24-unit grid in
// the button's text colour. Track pieces start at the bottom and point where the line goes.
const svg = (body, fill = false) => `<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" fill="${fill ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
const p = d => `<path d="${d}"/>`;
const ramp = pts => `<path d="M3 20H21" /><polygon points="${pts}" fill="currentColor" fill-opacity=".45"/>`;

export const ICONS = {
  // tools
  pieces: svg(p('M8 3L6 21M16 3l2 18M6.6 7h10.8M6.2 12h11.6M5.7 17h12.6')),
  demolish: svg(p('M14 4l6 6M12 6l6 6M15 9l-9.5 9.5a1.8 1.8 0 0 1-2.5-2.5L12.5 6.5') + p('M13 21h8')),
  draw: svg(p('M4 20c3-1 4-6 8-7s5-6 8-9') + p('M16 4l4 0 0 4')),
  level: svg(p('M3 15h18M6 15V9M18 15V9') + p('M3 20h18')),
  follow: svg(p('M3 18c4 0 5-8 9-8s5 8 9 8')),
  route: svg(p('M5 19c0-6 6-4 7-9s5-5 7-5') + '<circle cx="5" cy="19" r="2"/><circle cx="19" cy="5" r="2"/>'),
  cheapest: svg('<circle cx="12" cy="12" r="8"/>' + p('M14.5 9c-.6-1-1.6-1.5-2.8-1.5-1.6 0-2.7.9-2.7 2s1 1.7 2.8 2.1c1.9.4 2.9 1.1 2.9 2.4 0 1.2-1.2 2-2.9 2-1.3 0-2.4-.5-3-1.5M12 6v12')),
  direct: svg(p('M4 20L20 4') + p('M13 4h7v7')),
  tunnels: svg(p('M3 20h18M6 20v-6a6 6 0 0 1 12 0v6') + p('M3 20l6-14h6l6 14')),
  ground: svg(p('M3 19c3 0 3-4 6-4s3 4 6 4 3-6 6-6') + p('M3 9c3 0 4-4 7-4')),
  profile: svg(p('M3 20V4M3 20h18') + p('M5 16l4-6 4 3 6-7')),
  station: svg(p('M3 21h18M5 21V11h14v10M3 11l9-6 9 6M10 21v-5h4v5')),
  halt: svg(p('M3 21h18M6 21v-9M18 21v-9M4 12l8-4 8 4') + p('M10 6V3h6v3')),
  wood: svg(p('M3 20h18M5 20V6h14v14M5 6h14') + '<circle cx="9" cy="16" r="2"/><circle cx="15" cy="16" r="2"/>' + p('M12 6v6')),
  bulk: svg(p('M3 21h18M4 9h16l-3 7H7z') + '<circle cx="8" cy="18.5" r="1.6"/><circle cx="16" cy="18.5" r="1.6"/>' + p('M6 9c1-3 3-4 6-4s5 1 6 4')),
  separate: svg(p('M3 18h7M14 18h7M3 9h7M14 9h7') + p('M12 4v18')),
  depot: svg(p('M3 21V9l9-6 9 6v12') + p('M7 21v-8h10v8M7 17h10')),
  trains: svg(p('M6 3h9a3 3 0 0 1 3 3v9H6zM6 9h12M4 21l3-4M20 21l-3-4') + '<circle cx="9" cy="13" r="1" fill="currentColor"/><circle cx="15" cy="13" r="1" fill="currentColor"/>'),
  follow: svg(p('M12 3v4M12 17v4M3 12h4M17 12h4') + '<circle cx="12" cy="12" r="4"/>'),
  undo: svg(p('M9 14L4 9l5-5') + p('M4 9h10a6 6 0 0 1 0 12h-3')),
  // the market and the stores
  market: svg(p('M4 10v10h16V10M3 10l2-6h14l2 6') + p('M3 10c0 2 3 2 3 0 0 2 3 2 3 0 0 2 3 2 3 0 0 2 3 2 3 0 0 2 3 2 3 0 0 2 3 2 3 0') + p('M10 20v-5h4v5')),
  logs: svg('<circle cx="7.5" cy="16" r="4"/><circle cx="16.5" cy="16" r="4"/><circle cx="12" cy="8" r="4"/><circle cx="7.5" cy="16" r=".6"/><circle cx="16.5" cy="16" r=".6"/><circle cx="12" cy="8" r=".6"/>'),
  iron: svg(p('M2 19l2-6h6l2 6zM12 19l2-6h6l2 6zM7 11l2-6h6l2 6z')),
  coal: svg(p('M4 19l-1-5 4-4 3-5 5 1 3 5 3 3-1 5z') + p('M7 10l4 3 4-7M11 13l-1 6M11 13l7-2')),
  // pieces
  tightLeft: svg(p('M17 21v-7c0-4.5-3-7-8-7H5') + p('M8 3L4 7l4 4')),
  left: svg(p('M15 21v-6c0-4-3-6.5-9.5-9.5') + p('M10.5 5.5h-5v5')),
  straight: svg(p('M12 21V4') + p('M7 9l5-5 5 5')),
  right: svg(p('M9 21v-6c0-4 3-6.5 9.5-9.5') + p('M13.5 5.5h5v5')),
  tightRight: svg(p('M7 21v-7c0-4.5 3-7 8-7h4') + p('M16 3l4 4-4 4')),
  bridge: svg(p('M2 8h20M4 8v12M12 8v12M20 8v12') + p('M4 15a4 4 0 0 1 8 0M12 15a4 4 0 0 1 8 0')),
  tunnel: svg(p('M2 20c2-9 5-14 10-14s8 5 10 14') + '<path d="M8 20v-4a4 4 0 0 1 8 0v4z" fill="currentColor"/>'),
  // grades (level, up, steep up, down, steep down)
  '': svg(ramp('3,17 21,17 21,20 3,20')),
  '+': svg(ramp('3,20 21,13 21,20')),
  '++': svg(ramp('3,20 21,6 21,20')),
  '-': svg(ramp('3,13 21,20 3,20')),
  '--': svg(ramp('3,6 21,20 3,20')),
  // bridge types
  auto: svg(p('M2 10h20M5 10v10M19 10v10') + p('M12 2l1.2 2.6L16 5l-2.1 1.8.6 2.7L12 8.1 9.5 9.5l.6-2.7L8 5l2.8-.4z')),
  trestle: svg(p('M2 7h20M5 7v13M12 7v13M19 7v13M5 7l7 6.5L19 7M5 20l7-6.5 7 6.5')),
  girder: svg(p('M2 6h20M2 14h20M2 6v8M22 6v8M2 14l5-8 5 8 5-8 5 8M7 14v6M17 14v6')),
  viaduct: svg(p('M2 7h20M3 20v-7a3 3 0 0 1 6 0v7M9 20v-7a3 3 0 0 1 6 0v7M15 20v-7a3 3 0 0 1 6 0v7')),
  // actions
  rotL: svg(p('M4 12a8 8 0 1 0 2.5-5.8') + p('M4 3v5h5')),
  rotR: svg(p('M20 12a8 8 0 1 1-2.5-5.8') + p('M20 3v5h-5')),
  back: svg(p('M9 5h11v14H9l-6-7z') + p('M12 9l5 6M17 9l-5 6')),
  build: svg(p('M4 12.5l5 5L20 6.5')),
  cancel: svg(p('M6 6l12 12M18 6L6 18')),
  more: svg(p('M6 15l6-6 6 6')),
  // junction templates and terraform (C6)
  template: svg(p('M3 8h18M3 16h18M7 8l10 8')),
  terraform: svg(p('M2 20l6-9 4 5 3-3 7 7z') + p('M15 3v6M12 6l3-3 3 3')),
  crossover: svg(p('M3 8h18M3 16h18M8 8l8 8')),
  scissors: svg(p('M3 8h18M3 16h18M8 8l8 8M16 8l-8 8')),
  loop: svg(p('M2 15h20M5 15c2 0 2-6 5-6h4c3 0 3 6 5 6')),
  junction: svg(p('M2 6h20M2 11h20M7 6c5 0 7 4 10 14M12 11c3 0 4 3 6 9')),
  throat: svg(p('M2 10h20M2 14h20M10 10c3 0 4-5 8-5h4M10 14c3 0 4 5 8 5h4')),
  flying: svg(p('M2 15h20M2 19h20M4 15c4 0 5-11 10-11 3 0 4 3 5 5v13') + p('M12 5v10')),
  wye: svg(p('M2 5h20M6 5c4 0 6 3 6 8M18 5c-4 0-6 3-6 8v8')),
  flip: svg(p('M12 3v18M8 7L4 12l4 5M16 7l4 5-4 5')),
  raise: svg(p('M3 20h18M5 20l7-9 7 9') + p('M12 2v6M9 5l3-3 3 3')),
  lower: svg(p('M3 13h4l5 7 5-7h4') + p('M12 2v7M9 6l3 3 3-3')),
  tLevel: svg(p('M3 14h18M3 19h18') + p('M7 9h10M7 9l2-2M7 9l2 2M17 9l-2-2M17 9l-2 2')),
  smooth: svg(p('M3 18c4 0 5-8 9-8s5 8 9 8') + p('M3 13l3-3 3 3 3-3 3 3 3-3 3 3')),
  size1: svg('<rect x="9" y="9" width="6" height="6"/>'),
  size3: svg('<rect x="6" y="6" width="12" height="12"/>' + p('M10 6v12M14 6v12M6 10h12M6 14h12')),
  size5: svg('<rect x="3" y="3" width="18" height="18"/>' + p('M9 3v18M15 3v18M3 9h18M3 15h18')),
  area: svg('<rect x="4" y="5" width="16" height="14" stroke-dasharray="3 2.5"/>' + p('M15 15l5 5')),
};

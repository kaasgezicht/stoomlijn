// All text the player sees, in one place, so a Dutch version can follow.
export const T = {
  title: 'Stoomlijn',
  months: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  seasons: { spring: 'spring', summer: 'summer', autumn: 'autumn', winter: 'winter' },
  pause: 'Pause', play: 'Play',
  speedTip: s => (s === 0 ? 'Pause (Space)' : `${s}x speed (${s === 4 ? 3 : s})`),
  slowed: 'Too much to simulate: the game has slowed down',
  newVersion: 'A new version is available.',
  reload: 'Reload',
  crash: 'Something went wrong. Please press the bug button once it exists, or reload.',
  demo: 'Ashby & Mere Vale demo',
  zoomIn: 'Zoom in (+)', zoomOut: 'Zoom out (−)', mapView: 'Map view (M)', map: 'Map',
};

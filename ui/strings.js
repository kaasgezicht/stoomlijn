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
  demo: 'Ashby & Mere Vale demo',
  zoomIn: 'Zoom in (+)', zoomOut: 'Zoom out (−)', mapView: 'Map view (M)', map: 'Map',
  menu: 'Menu (Esc)',
  // menu
  resume: 'Resume', save: 'Save', saved: 'Saved.', continueGame: 'Continue', newGame: 'New game', loadGame: 'Load game',
  exportFile: 'Export save file', exported: 'Save file downloaded.', importFile: 'Import file',
  settings: 'Settings', back: 'Back', start: 'Start', making: 'Making the world…',
  mapSize: 'Map size', huge: '(huge)', seed: 'Seed', randomSeed: 'Random seed',
  delete: 'Delete', confirmDelete: 'Delete this save?', noSaves: 'No saves yet.',
  cantLoad: 'This save can\'t be loaded', cantList: 'The saves can\'t be read', somethingFailed: 'That didn\'t work',
  // world settings (new game)
  preset: 'Landscape', custom: 'Custom', shape: 'Map shape', cantMake: 'The world can\'t be made',
  presets: { continent: 'Continent', archipelago: 'Archipelago', alpine: 'Alpine', lowlands: 'Lowlands', lakes: 'Lake district', canyonlands: 'Canyonlands' },
  shapes: { continent: 'Continent with islands', islands: 'Islands', inland: 'Inland (land to the edges)' },
  sliders: { water: 'Water', mountains: 'Mountains', hills: 'Hills', rivers: 'Rivers', lakes: 'Lakes', canyons: 'Canyons', forests: 'Forests', villages: 'Villages', industries: 'Industries' },
  sliderEnds: { water: ['dry', 'wet'], mountains: ['few', 'many'], hills: ['flat', 'rough'], rivers: ['few', 'many'], lakes: ['few', 'many'], canyons: ['valleys', 'canyons'], forests: ['few', 'many'], villages: ['none', 'many'], industries: ['none', 'many'] },
  stages: { shape: 'Raising the land', water: 'Finding where the water goes', rivers: 'Drawing the rivers', valleys: 'Cutting valleys and canyons', ground: 'Laying the ground', sites: 'Founding villages and industries', done: 'Done' },
  oldGenerator: 'This save was made with an older world generator: the land may look different.',
  // settings
  autosave: 'Autosave', everyMin: m => `every ${m} min`, off: 'off',
  pauseHidden: 'Pause when the game is in the background', edgePan: 'Move the view at the screen edge (mouse)',
  debugInfo: 'Show technical info (F3)',
  // bugs and crashes
  reportBug: 'Report a bug', saveReport: 'Save bug report', reportSaved: 'Bug report downloaded: send that file along with your message.',
  bugText: 'This downloads one file with the game, the view, a picture of the screen and your note, so the exact moment can be loaded again.',
  bugPlaceholder: 'What happened? What did you expect?',
  crashTitle: 'Something went wrong.', crashText: 'You can save a bug report, reload, or try to keep playing.', keepGoing: 'Keep playing',
};

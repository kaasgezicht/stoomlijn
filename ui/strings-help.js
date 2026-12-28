// What the player reads in Find, the message log and "How to play" (PLAN §97): part of T (ui/strings.js).
export const HELP = {
  aboutTip: 'What is this?', newsMenu: 'News and messages',
  // the tabs of the panel top right
  lists: { list: 'Trains', find: 'Find', news: 'Messages', tip: 'Trains, find a place, messages' },
  find: {
    type: 'Name or kind', open: 'Find', openTip: 'Find a train, station or place (F)',
    groups: { all: 'All', trains: 'Trains', stations: 'Stations', villages: 'Villages', works: 'Works', own: 'My places' },
    kinds: { own: 'My place', works: 'Works' }, works: { sawmill: 'Sawmill', workshop: 'Wood workshop', coalmine: 'Coal mine', ironmine: 'Iron mine', factory: 'Factory' },
    near: v => `Near ${v}`, worksNear: (kind, v) => `${kind} near ${v}`, place: 'My place', keep: 'Save this place', nameIt: 'Name of this place', kept: n => `Saved: ${n}.`, notKept: 'Give the place a name first.',
    full: n => `${n} places saved: that is all that fit`, offMap: 'The middle of the view is outside the map.', drop: 'Forget this place', dropped: n => `Forgotten: ${n}.`,
    more: n => `Show ${n} more`, none: t => `Nothing found for “${t}”.`,
    empty: { all: 'Nothing here yet.', trains: 'No trains yet.', stations: 'No stations yet.', own: 'No places saved yet. Move the view to one and press Save this place.' },
  },
  messages: { kinds: { all: 'All', news: 'News', trouble: 'Trouble' }, times: n => `(${n} times)`, noTrouble: 'No trouble since you opened this game.' },
  music: {
    title: 'Music', play: 'Play', pause: 'Pause', next: 'Next', back: 'Back', shuffle: 'Mixed order', one: 'This piece again and again', bar: 'Place in the piece',
    silent: 'No music', press: 'Press play', allOff: 'No piece is ticked', noNetwork: 'Can\'t be reached: no network?', missing: 'can\'t be reached', muted: 'The sound is off or at 0: see Settings.', yours: 'Your own', inList: name => `Play ${name} in turn`, playThis: 'Play this now', up: 'Earlier in the list', down: 'Later in the list', remove: 'Take out',
    add: 'Add your own music', adding: 'Adding...', cantUse: names => `This device can't play: ${names}`,
    keep: mb => `Keep the music for playing offline (${mb} MB)`, kept: (n, of) => (n < of ? `${n} of ${of} pieces fetched` : `All ${of} pieces are on this device`), keepFailed: 'Not everything could be fetched. Turn this off and on to try again.',
    credits: 'Who made it', changed: 'Made equally loud and smaller for this game. Thank you!',
  },
  sounds: {
    title: 'Every sound by itself', how: 'Tap a name to hear it. 100% is how the game was made.', listen: 'Listen', off: 'Off', reset: 'As it was',
    groups: { trains: 'Trains', water: 'Water', weather: 'Weather', birds: 'Birds', farm: 'On the farm', people: 'People', works: 'Works', signals: 'Signals' },
    of: { engine: 'Engine', whistle: 'Whistle', wheels: 'Wheels', brakes: 'Brakes', mending: 'Track repairs', rivers: 'Rivers', lakes: 'Lakes', rain: 'Rain', wind: 'Wind', thunder: 'Thunder', beasts: 'Animals', tractors: 'Machines', talking: 'Talking', bells: 'Church bells', saws: 'Saws', furnace: 'Furnaces', cranes: 'Cranes, mines' },
  },
  help: {
    title: 'How to play', keysTitle: 'Keys',
    sections: [
      ['map', 'Looking around', ['Drag to move. Pinch, turn the mouse wheel or use + and − to zoom.', 'The map button shows the whole land; tap the map to go there.', 'Find, beside the list of trains, takes you to anything by name and saves places of your own.']],
      ['route', 'A first line', ['Route: tap where the line starts, then where it goes. Press the green button to build it.', 'Station: drag along straight track beside a village. Put one at both ends.', 'Depot: tap a gold circle where a line ends.']],
      ['trains', 'Trains', ['Tap the depot, then Store: choose an engine, add wagons and buy.', 'Tap a train for its panel. Route sets where it stops: tap the stations in turn, or choose All suitable stations. Without stops it stands still. Trains set the switches themselves.', 'Go to depot stores a train: it goes inside, off the line, and costs nothing. Storage in the depot\'s panel lists the trains in there and sends them out again.', 'A turning loop (Junctions) at both ends of a line keeps the engine in front: trains go round it by themselves.', 'Drive lets you take the controls yourself.']],
      ['signals', 'More than one train', ['Signals keep trains apart: only one train at a time between two signals. Red: something is in the way. Yellow: free, waiting for a train. Green: go.', 'On a single line, give trains a passing loop (Junctions) with a signal at both ends.', 'A red number on the Trains button means that trains are stuck or earn nothing. The list says why, with a button that helps.']],
      ['logs', 'Wood, iron and coal', ['Each opens in its turn. Wood: a station beside a sawmill and one beside a wood workshop, and a train with timber wagons to both.', 'Iron and coal: a station beside the mine and one beside a factory, and a train with hoppers. A factory with both pays more.', 'You are paid for what you bring, and it fills your stores: all of the wood, half of the iron and coal. Your stores tell you once when they run low.']],
      ['wrench', 'Upkeep', ['Trains burn coal and need water: their depot has both, and so do stations (not halts), water towers and coal stages.', 'The coal comes from your store. Buy it in the coal panel, or bring it from a coal mine to a factory. Without coal trains stop; you are told in time.', 'Track wears and slows trains. A repair engine mends it: buy one, open its Repair track and drag over the worn track. When all is mended it stands still: Go to depot sends it back.', 'Wood, iron and coal are in the bar at the top: tap one for more. The Market on the map buys and sells them.']],
      ['good', 'Growing', ['Good service makes villages grow. Signals, wood, iron and coal open one after another: Milestones (tap your money) shows what comes next. Tap a works to see what it needs.', 'You can\'t lose. Short of money? Borrow in the Money panel.']],
    ],
    keys: [
      ['Space', 'Pause or go on'], ['1 2 3', 'Speed 1×, 2×, 4×'], ['W A S D', 'Move (arrows too)'], ['+ −', 'Zoom'], ['M', 'Map'], ['F', 'Find'], ['N', 'Messages'], ['V', 'List of trains'], ['P', 'Money'], ['?', 'This page'],
      ['Esc', 'Put away, close, menu'], ['T R O', 'Track, Draw, Route'], ['J I L', 'Junctions, Signals, Land'], ['X', 'Demolish'], ['Enter', 'Build'], ['Ctrl Z', 'Undo'], ['W A D', 'Track: straight, left, right'], ['Q E', 'Turn it'], ['G', 'Track: slope'], ['B U', 'Track: bridge, tunnel'],
      ['W S', 'Driving: steam, brake'], ['A D', 'Driving: way at a switch'], ['R H', 'Driving: reverse, whistle'],
    ],
  },
};

// The words of trains stored in a depot and of choosing the depot to go to (PLAN §122). Part of T (strings.js).
const n1 = (n, one, more) => `${n} ${n === 1 ? one : more}`;
export const STORAGE_TEXT = {
  storage: {
    near: (v, n) => `Depot near ${v}${n ? ` (${n})` : ''}`, alone: n => `Depot ${n}`,
    lower: s => s.replace(/^Depot near/, 'the depot near').replace(/^Depot/, 'depot'),
    // the list of a depot
    button: n => `Storage (${n})`, tip: 'The trains that are stored in this depot', title: 'Storage',
    none: 'No trains are stored here. “Go to depot” in a train\'s panel brings it here: it goes inside, off the line, and costs nothing.',
    about: 'Stored trains cost nothing and don\'t wear. Tap one to send it out, change it or sell it.',
    stops: n => (n ? n1(n, 'stop', 'stops') : 'no stops'), condition: p => `condition ${p}%`,
    going2: 'Rolls into the depot', coming: 'Comes out of the depot',
    // a stored train
    state: 'Stored', where: s => `In ${s}`, out: 'Send out', outTip: 'It comes out by the door and goes on with its route', off: 'Don\'t send out', all: 'All trains stored here',
    waits: { noCoal: 'Waits to come out: no coal for its bunker', work: 'Comes out when the work on it is done', depotBusy: 'Waits to come out: a train is in the way', noRoom: 'Waits to come out: the track before the depot is too short for it' },
    noStops: 'It has no stops: once out, it stands still before the depot until you give it a Route.',
    sent: n => `Train ${n} comes out.`, section: n => `Stored (${n})`,
    // going to a depot
    choose: 'To which depot?', chooseHint: 'Tap a depot here, in the world or on the map.', back: 'Back', dist: km => `${km} by track`, here: 'It stands there', held: n => (n ? n1(n, 'train', 'trains') + ' stored' : 'nothing stored'), shed: 'engine shed', noWay: 'No way there now: a one-way signal, a train or too little room to turn',
    show: 'Show', showTip: 'Show this depot', going: (n, s) => `Train ${n} goes to ${s}.`, stored: (n, s) => `Train ${n} is in ${s} now. Storage in the depot's panel sends it out again.`, rolls: (n, s) => `Train ${n} goes into ${s}. Storage in the depot's panel sends it out again.`, offed: n => `Train ${n} doesn't go to a depot.`,
    noneHere: 'There is no depot on this line. Build one at an end of it with the Depot tool.', other: 'Another depot', to: s => `To ${s}`,
    goTip: n => `It goes into a depot, where it is stored off the line and costs nothing${n ? `. ${n1(n, 'person', 'people')} on board will get out there` : ''}`,
    lost: 'No way to its depot',
    gone: (n, s) => `Train ${n} can't get to ${s || 'the depot it was sent to: it is gone'}.`,
    full: 'Send out or sell the trains stored there first.', full1: n => `${n1(n, 'train is', 'trains are')} stored there: send out or sell first.`,
  },
};

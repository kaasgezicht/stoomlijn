// Texts of measuring the game's performance (ui/measure.js, PLAN §132.2).
const PART = { sim: 'the trains and villages being worked out', land: 'the land', track: 'the track', trees: 'the trees', buildings: 'the buildings', trains: 'the trains', light: 'the light', weather: 'the weather', map: 'the map',
  screen: 'putting the picture on the screen', panels: 'the buttons and panels', sound: 'the sound', arrive: 'new pieces of land, trees and buildings coming in', save: 'the game being saved', other: 'all kinds of small things', rest: 'the browser and the screen' };
const WHILE = { still: 'while the view stands still', slide: 'while you move over the land', zoom: 'while zooming', after: 'just after zooming' };
const at = z => (Array.isArray(z) ? `between ${z[0]}x and ${z[1]}x` : z === 'map' ? 'near the map' : `at ${z}x`);
export const PERF_TEXT = {
  title: 'Measure performance', start: 'Start measuring', stop: 'Stop', stopTip: 'Stop measuring', show: 'See the last measurement', again: 'Measure again',
  about: 'Find out why the picture jerks. Play on and do what makes it jerk, such as zooming in and out, then tap the red dot. You get one file to send.',
  gameFirst: 'Start or load a game first, then measure here.', running: 'Measuring now. Tap the red dot above the zoom buttons to stop.',
  little: 'Too short to say anything. Measure for at least ten seconds, and zoom in and out a few times.',
  /** v: verdict in core/perfread.js */
  verdict: v => (v.smooth ? `Smooth everywhere. Slowest ${WHILE[v.moves]} ${at(v.zoom)}: ${v.ms} ms a picture.`
    : `Slowest ${WHILE[v.moves]} ${at(v.zoom)}: ${v.ms} ms a picture${v.worst > v.ms * 1.25 ? `, ${v.worst} ms at the worst moments` : ''}, most of it ${PART[v.most]}.`),
  measure: 'A picture should take no more than about 16 ms; over 30 ms you see it jerk.',
  length: (time, n) => `${time} measured, ${n} pictures.`,
  inside: 'In the file: how long each picture took and what the time went to, how far you were zoomed in, the size of your screen, your browser, the game\'s settings and version, and the number of trains. Not in it: your name, or your game unless you tick it here.',
  never: 'Nothing is sent by itself. You choose where the file goes.',
  withSave: 'Put my saved game in the file too', share: 'Share the file', save: 'Save the file', saved: 'File ready: send it along with your message.', back: 'Back to the game',
};

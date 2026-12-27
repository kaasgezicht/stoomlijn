// The interface's icons: 16 x 16 pixel pictures in the world's colours (strokes: ui/pixelart.js), as inline SVG.
// Track pieces start at the bottom and point where the line goes. ICONS[name] is the markup, ART[name] the grid.
import { paint, rim, mirror, toSvg } from './pixelart.js';

const LAND = 'G F 1 15 1 10 5 7 9 11 12 8 15 10 15 15', POST = 'h R 7 13 8 2;w R 10 1 2 12', LINES = 's R 1 3 14 2;s R 1 11 14 2';
const DRAWN = {
  // tools
  pieces: 'o R 2 2 12 2;o R 2 6 12 2;o R 2 10 12 2;O R 2 13 12 1;s R 4 1 2 14;s R 10 1 2 14;w R 4 1 1 14;w R 10 1 1 14',
  demolish: 'o W 2 12 8 6;O L 3 14 10 7;i W 6 3 11 8;s L 6 3 12 9;s R 11 8 3 3;c R 8 13 6 2',
  draw: 's W 1 13 4 11 6 13 9 12;y W 7 8 11 4;b L 8 10 13 5;r W 12 2 13 3;c W 5 9 6 10;k R 5 11 1 1',
  level: `${LAND};s R 1 4 14 2;w R 1 4 14 1;o R 3 6 1 3;o R 12 6 1 3`,
  follow: `${LAND};s W 1 7 5 4 9 8 13 5;w L 1 7 5 4 9 8 14 5`,
  route: 'y W 3 11 3 8 6 7 9 7 11 5 11 3;r D 4 12 3;w R 3 11 2 2;r D 12 4 3;w R 11 3 2 2',
  cheapest: 'B D 8 8 7;b D 8 8 6;y D 7 7 4.5;B R 7 5 1 6;B R 8 4 2 1;B R 10 5 1 1;B R 5 8 4 1;B R 5 11 6 1',
  joining: 's R 1 11 14 2;y W 2 2 5 5 8 8 11 11',
  crossing: 'o W 1 13 13 1;s W 2 2 13 13;w L 2 2 13 13',
  direct: 'o R 1 12 4 3;y W 3 11 10 4;y F 14 1 14 9 6 1',
  tunnels: 'G F 1 15 5 5 8 2 11 5 15 15;g F 3 9 5 5 8 2 10 5 7 6;h D 8 11 4;h R 4 11 8 4;k D 8 11 2.6;k R 6 11 4 4',
  ground: 'G F 1 15 1 9 4 6 7 9 11 4 15 8 15 15;y L 1 8 4 5 7 8 11 3 14 6;g L 1 9 4 6 7 9 11 4 14 7',
  profile: 'c R 1 1 2 14;c R 1 13 14 2;y W 4 10 7 6 9 8 12 3',
  station: 'T R 2 7 12 7;t R 2 7 12 1;d F 0 8 3 3 13 3 16 8;i R 3 3 10 1;y R 3 9 2 3;y R 11 9 2 3;O R 6 9 4 5;w D 8 6 1.6;h R 1 14 14 1',
  halt: 'h R 1 12 14 3;c R 1 12 14 1;o R 3 6 10 6;O R 5 8 6 4;d F 1 7 3 3 13 3 15 7;r R 12 1 3 2',
  wood: 's R 1 2 14 2;w R 1 2 14 1;i R 1 4 2 11;i R 13 4 2 11;i R 7 4 2 3;o D 6 12 2.6;o D 11 12 2.6;o D 8.5 8.8 2;c R 5 11 2 2;c R 10 11 2 2',
  bulk: 'H F 3 7 5 3 8 2 11 3 13 7;h R 6 3 2 1;h R 9 4 2 1;T F 1 6 15 6 12 12 4 12;t R 2 6 12 1;s D 5 13 2;s D 11 13 2',
  separate: 'c R 1 3 5 3;c R 10 3 5 3;c R 1 10 5 3;c R 10 10 5 3;r R 7 1 2 3;r R 7 6 2 3;r R 7 11 2 3',
  depot: 'T R 2 6 12 9;t R 2 6 1 9;d F 0 7 8 1 16 7;i L 1 6 7 1;k R 4 8 8 7;i D 8 11.5 3;d D 8 11.5 2;y R 7 8 2 1',
  tower: 'R R 3 3 9 6;r R 4 3 2 6;d F 2 4 7.5 0 13 4;c R 3 5 9 1;o R 4 9 1 6;o R 10 9 1 6;O L 4 9 10 14;i R 12 6 3 1;u R 13 7 2 5',
  stage: 'H F 2 8 4 3 7 2 10 4 11 8;h R 5 4 2 1;o R 1 8 11 2;O R 2 10 1 5;O R 9 10 1 5;O L 2 10 9 14;s W 11 9 13 11;k R 13 13 2 2',
  trains: 'i R 6 1 4 3;d D 8 8 6;i C 8 8 6;b D 8 8 2;y R 7 3 2 2;R R 1 12 14 3;r R 1 12 14 1;s R 3 13 2 2;s R 11 13 2 2',
  undo: 'w W 4 5 9 5 12 7 12 10 9 12 5 12;w F 1 6 7 1 7 11',
  // the market and the stores
  market: 'O R 3 7 10 8;o R 2 10 12 3;r R 1 2 3 5;w R 4 2 3 5;r R 7 2 2 5;w R 9 2 3 5;r R 12 2 3 5;c R 4 9 2 1;g R 7 8 2 2;y R 10 9 2 1',
  logs: 'O D 4.5 11 3.6;O D 11.5 11 3.6;O D 8 5 3.6;o D 4.5 11 2.8;o D 11.5 11 2.8;o D 8 5 2.8;c D 4.5 11 1.4;c D 11.5 11 1.4;c D 8 5 1.4',
  iron: 'i F 1 14 3 9 6 9 8 14;i F 8 14 10 9 13 9 15 14;i F 4.5 8 6.5 3 9.5 3 11.5 8;w R 3 9 3 1;w R 10 9 3 1;w R 7 3 2 1;s R 3 10 4 1;s R 10 10 4 1;s R 6 4 4 1',
  coal: 'H F 1 12 3 5 7 2 13 3 15 9 12 14 4 14;d F 3 12 4 7 8 5 12 6 13 10 11 13;h R 5 4 3 1;h R 4 6 1 2;s R 9 7 2 1;i L 6 11 9 9 12 11',
  // pieces
  tightRight: 'w W 4 13 4 8 7 5 9 5;w F 15 6 9 1 9 11', right: 'w W 5 13 5 9 10 4;w F 14 1 14 9 6 1', straight: 'w R 7 6 2 9;w F 8 0 2 8 14 8',
  bridge: 's R 1 3 14 1;c R 1 4 14 1;h R 1 5 14 10;. R 2 9 5 6;. R 9 9 5 6;. R 3 8 3 1;. R 10 8 3 1',
  tunnel: 'G F 1 15 5 5 8 2 11 5 15 15;g F 3 9 5 5 8 2 10 5 7 6;h D 8 11 4;h R 4 11 8 4;k D 8 11 2.6;k R 6 11 4 4;s R 7 12 2 3',
  // grades (level, up, steep up; down is their mirror)
  '': 'G R 1 9 14 6;g R 1 9 14 1;s R 1 7 14 2', '+': 'G F 1 15 1 13 15 7 15 15;s W 1 11 13 6', '++': 'G F 1 15 1 14 15 3 15 15;s W 1 12 13 2',
  // bridge types
  auto: 's R 1 8 14 1;h R 1 9 14 2;h R 2 11 3 4;h R 11 11 3 4;y R 7 0 2 7;y R 5 2 6 3',
  trestle: 's R 1 2 14 1;o R 1 3 14 2;O L 3 5 8 14;O L 12 5 8 14;O L 8 5 3 14;O L 8 5 12 14;o R 2 5 2 10;o R 7 5 2 10;o R 12 5 2 10',
  girder: 's R 1 2 14 1;i R 1 3 14 1;i R 1 9 14 2;s L 1 9 4 3;s L 4 3 8 9;s L 8 9 11 3;s L 11 3 14 9;h R 2 11 3 4;h R 11 11 3 4',
  viaduct: 'c R 1 3 14 1;T R 1 4 14 11;t R 1 4 14 1;. R 2 9 5 6;. R 9 9 5 6;. R 3 8 3 1;. R 10 8 3 1',
  steel: 's F 1 9 3 4 6 2 10 2 13 4 15 9 13 9 11 5 9 4 7 4 5 5 3 9;s R 5 5 1 5;s R 8 4 1 6;s R 10 5 1 5;i R 0 9 16 2;h R 0 11 3 4;h R 13 11 3 4',
  // actions
  rotR: 'w C 8 8.5 6;. R 9 1 6 6;w F 8 0 14 4 8 8', back: 'c F 0 8 5 2 15 2 15 14 5 14;R W 7 5 11 9;R W 11 5 7 9',
  build: 'w W 1 8 5 12 13 3;w L 1 9 5 13 13 5', cancel: 'w W 2 2 12 12;w W 12 2 2 12', more: 'w F 8 3 1 12 15 12',
  menu: 'w R 2 2 12 3;w R 2 7 12 3;w R 2 12 12 2;c R 2 4 12 1;c R 2 9 12 1', pause: 'w R 3 2 4 12;w R 9 2 4 12;c R 6 2 1 12;c R 12 2 1 12',
  plus: 'w R 6 2 4 12;w R 2 6 12 4', minus: 'w R 2 6 12 4', map: 'g R 1 3 5 11;c R 6 2 4 11;g R 10 3 5 11;G R 5 3 1 11;C R 9 2 1 11;u L 1 6 4 8 8 6 14 9;r R 11 5 2 2;r L 11 11 13 11',
  // what a notice or a state says
  good: 'G D 8 8 7;g D 8 8 6;w W 4 7 7 10 11 5', warn: 'R F 8 0 0 15 16 15;r F 8 2 2 14 14 14;w R 7 6 2 4;w R 7 11 2 2', info: 'U D 8 8 7;u D 8 8 6;U R 7 3 2 2;U R 7 7 2 5',
  dear: 'B D 8 8 7;b D 8 8 6;B R 7 5 1 6;B R 8 4 2 1;B R 5 8 4 1;B R 5 11 6 1;r W 1 13 13 1', lock: 'C C 8 6 4;s C 8 6 4;B R 3 7 10 8;b R 3 7 10 7;y R 3 7 10 1;k R 7 9 2 4', coin: 'B D 8 8 7;b D 8 8 6;y D 7 7 4.5;B R 7 5 1 6;B R 8 4 2 1;B R 5 8 4 1;B R 5 11 6 1',
  clock: 'B D 8 8 7;w D 8 8 5.5;k R 7 4 2 5;k R 8 7 4 2',
  oneDir: 'w R 1 7 9 2;w F 9 3 15 8 9 13', twoDirs: 'w R 5 7 6 2;w F 6 3 0 8 6 13;w F 10 3 16 8 10 13', beside: 'w R 3 4 2 11;r R 2 1 4 4;y R 11 4 2 2;y R 11 8 2 2;y R 11 12 2 2;y R 10 1 4 2',
  // signals: one arm, two arms, one arm and a plate
  signals: `${POST};r R 1 2 9 3;w R 3 2 1 3`, sig_path: `${POST};r R 1 2 9 3;w R 3 2 1 3;y R 1 7 9 3;k R 3 7 1 3`, sig_oneway: `${POST};r R 1 2 9 3;w R 3 2 1 3;U D 10 9.5 3.6;w F 8 8 13 10 8 12`,
  every: 'h R 1 13 14 2;w R 4 3 1 10;w R 9 3 1 10;w R 14 3 1 10;r R 1 3 3 3;r R 6 3 3 3;r R 11 3 3 3', whole: 's R 1 7 14 2;r R 1 3 2 10;r R 13 3 2 10;y F 5 3 11 8 5 13',
  // junction templates and terraform (C6)
  crossover: `${LINES};y W 4 4 10 11`, scissors: `${LINES};y W 4 4 10 11;y W 10 4 4 11`, loop: 's R 1 11 14 2;y W 2 11 5 5 9 5 12 11', junction: 's R 1 2 14 2;s R 1 6 14 2;y W 3 6 7 7 10 10 11 13',
  throat: 's R 1 5 14 2;s R 1 9 14 2;y W 5 5 9 2 13 2;y W 5 9 9 12 13 12', flying: 's R 1 8 14 2;s R 1 12 14 2;h R 9 6 2 8;y W 1 8 5 3 10 3 12 5 12 13', wye: 's R 1 2 14 2;y W 2 3 7 8 7 13;y W 12 3 7 8',
  turnloop: 'y C 10 8 5.5;s R 0 7 5 2;y F 8 0 12 3.5 8 7', loop_small: 'y C 11 8 3.5;s R 1 7 7 2', loop_medium: 'y C 10.5 8 4.7;s R 1 7 5 2', loop_large: 'y C 9 8 6.5;s R 0 7 3 2',
  terraform: 'G F 0 15 5 7 8 11 11 8 16 15;g F 2 11 5 7 7 10;y R 10 3 2 5;y F 11 0 7 5 15 5',
  carLeft: 'w F 1 8 8 1 8 15;w R 7 6 8 4', bin: 'i R 3 5 10 10;s R 4 6 2 8;d R 7 6 2 8;d R 10 6 2 8;s R 1 3 14 2;s R 6 1 4 2', seats: 'r R 3 1 3 9;R R 3 9 10 3;r R 3 8 10 2;o R 3 12 2 3;o R 11 12 2 3',
  // what a train or station can do
  whistle: 'b R 6 6 4 8;y R 6 6 1 8;B R 5 5 6 1;b R 7 2 2 3;w L 12 3 14 2;w L 12 6 15 6;w L 12 9 14 10;w L 3 3 1 2;w L 3 6 0 6;w L 3 9 1 10', clone: 'U R 1 1 9 10;u R 2 2 7 8;U R 6 5 9 10;w R 7 6 7 8;U R 10 7 1 6;U R 8 9 5 1',
  wrench: 's W 4 11 10 5;s D 11.5 4.5 3.5;. R 11 0 2 5;s D 3.5 12.5 2.5;d R 3 12 1 1', pen: 'y W 4 11 11 4;r R 11 2 3 3;c R 2 12 2 2;d R 2 13 1 1', eye: 'w F 0 8 4 4 12 4 16 8 12 12 4 12;U D 8 8 3;k D 8 8 1.6', house: 'T F 0 8 8 1 16 8;c R 2 8 12 7;C R 2 14 12 1;O R 7 10 3 5;u R 3 9 2 2;u R 11 9 2 2',
  drive: 'b D 8 8 7.5;w D 8 8 5.8;d R 7 3 2 1;d R 3 7 1 2;d R 12 7 1 2;r W 7 8 10 5;k R 7 7 2 2', wayLeft: 's W 11 14 11 9 5 4;y F 1 1 9 1 1 9', wayAhead: 's W 7 14 7 6;y F 8 0 14 7 2 7', wayRight: 's W 4 14 4 9 10 4;y F 15 1 7 1 15 9',
  handBack: 'R R 1 6 9 5;r R 1 6 9 1;R R 7 2 5 9;u R 8 3 3 3;k R 2 3 2 3;d D 4 12.5 2;d D 9 12.5 2;y F 12 5 16 9 12 13', limit: 'r D 8 6.5 6;w D 8 6.5 4.2;k R 6 5 1 4;k R 9 5 1 4;O R 7 12 2 4', sigGo: 'O R 11 1 2 14;g D 6 6 4.5;w R 4 4 2 1', sigStop: 'O R 11 1 2 14;r D 6 6 4.5;w R 4 4 2 1',
  round: 'y C 8 8 6;. R 8 0 8 6;y F 7 0 13 3 7 7', buffer: 'r R 3 3 10 3;w R 5 3 2 3;w R 9 3 2 3;i R 3 6 2 8;i R 11 6 2 8;O R 1 14 14 1',
  // the menus
  pick: 'c F 3 6 13 6 8 11',  play: 'g F 3 1 14 8 3 15;w L 4 4 4 11', save: 'O R 2 1 12 14;R R 3 1 11 13;r R 3 1 2 13;c R 7 3 5 3;b R 12 5 2 2;b R 12 10 2 2;w R 4 14 10 1', load: 'O R 1 4 14 10;o R 1 3 6 2;c R 3 2 10 6;w R 3 2 10 1;o R 1 7 14 7;O R 6 9 4 2',
  world: 'U D 8 8 7;u D 8 8 6;G F 3 4 8 3 9 7 6 10 3 8;g F 3 4 8 3 8 6 4 7;G F 9 9 13 8 12 12 10 13', exportFile: 'O R 2 9 12 6;o R 2 9 12 1;y R 7 5 2 7;y F 8 0 3 6 13 6', importFile: 'O R 2 9 12 6;o R 2 9 12 1;y R 7 1 2 6;y F 3 6 13 6 8 12',
  install: 'd R 2 11 12 4;i R 2 11 12 1;s R 4 13 8 1;y R 7 1 2 6;y F 3 5 13 5 8 11',
  gear: 'i R 7 1 2 14;i R 1 7 14 2;i W 3 3 11 11;i W 11 3 3 11;s D 8 8 5;d D 8 8 2.2', bug: 'c R 2 1 11 14;w R 2 1 11 1;C R 4 4 7 1;C R 4 6 7 1;C R 4 8 4 1;r W 8 13 13 7;R L 8 14 9 12', dice: 'w R 2 2 12 12;c R 2 12 12 2;c R 12 2 2 12;k R 4 4 2 2;k R 10 4 2 2;k R 7 7 2 2;k R 4 10 2 2;k R 10 10 2 2',
  up: 'g F 8 2 14 10 2 10;g R 6 9 4 5', down: 'r F 8 14 14 6 2 6;r R 6 2 4 5', same: 'c R 2 5 12 2;c R 2 9 12 2',
  search: 'O W 10 10 13 13;s D 6.5 6.5 5.5;U D 6.5 6.5 3.7;w R 4 4 2 1;w R 4 5 1 1', flag: 'o R 3 1 2 14;r F 5 2 14 5 5 9;R F 5 6 10 7 5 9;i R 2 14 4 1', help: 'B D 8 8 7.5;w R 5 4 2 2;w R 6 3 4 2;w R 9 4 2 3;w R 8 7 2 1;w R 7 8 2 2;w R 7 11 2 2',
  goto: 'w C 8 8 5.5;w R 7 1 2 4;w R 7 11 2 4;w R 1 7 4 2;w R 11 7 4 2', flip: 'y R 7 1 2 14;w F 1 8 6 3 6 13;w F 15 8 10 3 10 13',
  raise: 'G F 1 15 8 7 15 15;y R 7 4 2 4;y F 8 0 3 5 13 5', lower: 'G F 1 15 1 8 4 8 8 13 12 8 15 8 15 15;y R 7 1 2 5;y F 8 11 3 5 13 5', tLevel: 'G R 1 10 14 5;g R 1 10 14 1;y R 4 5 8 2;y F 0 6 5 2 5 10;y F 16 6 11 2 11 10', smooth: 'G F 1 15 1 13 4 12 8 9 12 12 15 13 15 15;g W 1 12 4 11 7 8 10 11 13 12;c L 1 6 4 2 6 6 9 2 11 6 14 2',
  size1: 'w R 6 6 4 4', size3: 'w R 3 3 10 10;U R 6 3 1 10;U R 9 3 1 10;U R 3 6 10 1;U R 3 9 10 1', size5: 'w R 1 1 14 14;U R 3 1 1 14;U R 6 1 1 14;U R 9 1 1 14;U R 12 1 1 14;U R 1 3 14 1;U R 1 6 14 1;U R 1 9 14 1;U R 1 12 14 1',
  note: 'y R 6 2 8 3;y R 6 2 2 10;y R 12 2 2 8;y D 5 12 2.6;y D 11 10 2.6', next: 'w F 2 2 9 8 2 14;w R 10 2 3 12', back: 'w F 14 2 7 8 14 14;w R 3 2 3 12',
  shuffle: 'w W 1 4 5 4 9 12 12 12;y W 1 12 5 12 9 4 12 4;y F 11 1 15 4 11 7;w F 11 9 15 12 11 15', again: 'w W 2 8 2 3 13 3 13 11 9 11;y F 9 7 9 15 4 11',
  earlier: 'w F 8 3 14 11 2 11', later: 'w F 8 13 14 5 2 5',
  area: 'w R 1 2 3 2;w R 6 2 3 2;w R 11 2 3 2;w R 1 11 3 2;w R 6 11 3 2;w R 1 5 2 2;w R 1 8 2 2;w R 12 5 2 2;y W 9 7 13 11;y R 12 13 3 2',
};

export const ART = Object.fromEntries(Object.entries(DRAWN).map(([k, t]) => [k, rim(paint(t))]));
Object.assign(ART, { sig_block: ART.signals, template: ART.crossover, tightLeft: mirror(ART.tightRight), left: mirror(ART.right), carRight: mirror(ART.carLeft), rotL: mirror(ART.rotR), '-': mirror(ART['+']), '--': mirror(ART['++']) });
export const ICONS = Object.fromEntries(Object.entries(ART).map(([k, g]) => [k, toSvg(g, { attrs: ' aria-hidden="true" class="px"' })]));

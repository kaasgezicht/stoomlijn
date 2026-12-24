// The demo's animals (demo/ashby.html) as pixel sprites: sheep (standing, walking, grazing),
// rabbits (sitting, hopping) and a duck; and in the same way cows, deer and hens (PLAN §95). Rows of letters, one letter per pixel, '.' = empty.
// They face screen-right; the renderer mirrors them to face left.
const SHP = { o: '#3b302c', w: '#f6f2e8', g: '#d6cfc0', s: '#b8ae9c', k: '#2a2220', e: '#ffffff', p: '#e9a0a0' };
const RBP = { o: '#4a3426', b: '#b98b5f', l: '#e2c9a2', w: '#ffffff', k: '#1d1410', p: '#e8a3a3' };
const DKP = { o: '#4a4038', w: '#ffffff', g: '#d9d4ca', y: '#f2a93b', k: '#1a1410' };
const COWS = [{ o: '#3a1f18', b: '#8f4a2a', d: '#65331f', w: '#efe7d8', p: '#dda49b', h: '#d8caa8', k: '#1d1614' }, { o: '#141217', b: '#38343a', d: '#232026', w: '#ece6da', p: '#d79a92', h: '#d8caa8', k: '#0f0d10' }];
const DEP = { o: '#4a2d1c', b: '#a8713f', l: '#dcc297', w: '#f4ecdc', d: '#6b472e', k: '#1d1410', h: '#cbb48c' };
const HENS = [{ b: '#a8622c', d: '#6d3b1f', r: '#d23a30', y: '#e9a23c', k: '#1a1410' }, { b: '#f1ebdd', d: '#c4bbab', r: '#d23a30', y: '#e9a23c', k: '#1a1410' }];
const HEN = { stand: ['....r..', 'd...bky', 'dd.bbr.', '.bbbb..', '.dbbb..', '..y.y..'], walk: ['....r..', 'd...bky', 'dd.bbr.', '.bbbb..', '.dbbb..', '.y...y.'], peck: ['d......', 'dd.b...', '.bbbb..', '.dbbbr.', '..y.bby'] };
const body = ['....oooooo......', '..oowwwwwwoo.kp.', '.owwwwwwwwwwokkk', 'owwwwwwwwwwwkkek', 'owwwwwwwwwwwkkkk', 'ogwwwwwwwwgokkk.', '.oggwwwwwggo....', '..ossggggsso....'];

const CWB = [
  '................h..h.',
  '...ooooooooo...obbbo.',
  '.oobbbwwwbbboooobbkbo',
  'obbbbwwwwwbbbbbbbbwpp',
  'obbbbbwwwbbbbbbbbowpp',
  'obbbbbbbbbbbbbbbo.oo.',
  'obbbwwbbbbbwwbbo.....',
  'bodbwwwddbbwwddo.....',
  'b.oddoowppoodddo.....',
];
const CWG = [
  '...ooooooooo.........',
  '.oobbbwwwbbbooo......',
  'obbbbwwwwwbbbbbo.....',
  'obbbbbwwwbbbbbbbo....',
  'obbbbbbbbbbbbbbbbo...',
  'obbbwwbbbbbwwbbobbo..',
  'bodbwwwddbbwwddoobbh.',
  'b.oddoowppoodddo.obbh',
  '...bo.b...ob.bo.obkbo',
  '...bo.b...ob.bo..bwbo',
  '...wo.w...ow.wo..opp.',
  '...ko.k...ok.ko...o..',
];
const CWL = CWB.slice(0, 7).concat(['bodbwwwddbbwwddoo....', '.odddddwwwddddbbbko..', '..ookkoooookkoooo....']);
const LEGS = [['...bo.b...ob.bo......', '...bo.b...ob.bo......', '...wo.w...ow.wo......', '...ko.k...ok.ko......'], ['...bo.b...ob.bo......', '..bo...b.ob...bo.....', '..wo...w.ow...wo.....', '..ko...k.ok...ko.....']];
const DEERBODY = [
  '..........lobbl.',
  '.........oobkbo.',
  '..........obbbkk',
  '..........obboo.',
  '..oooooooobbo...',
  '.owbbbbbbbbbo...',
  'owwbblbbblbbo...',
  '.obbbbbbbbbbo...',
  '..obllllllbo....',
], ANTLERS = ['........h.h...h.h', '........hh.....hh', '.........h.....h.', '..........h...h..'].map(r => r.slice(1).padEnd(16, '.'));
const DEERLEGS = [['..ob.o..ob.o....', '..b..b..b..b....', '..d..d..d..d....', '..k..k..k..k....'], ['..ob.o..ob.o....', '..b...b.b...b...', '.d....dd....d...', '.k....kk....k...']];
const DEERLOW = ['..ooooooooo.....', '.owbbbbbbbboo...', 'owwbblbbblbbbo..', '.obbbbbbbbbobbo.', '..obllllllbo.bbo', '..ob.o..ob.o.obo', '..b..b..b..bloblh', '..d..d..d..d.bbkb', '..k..k..k..k.obb.', '..............k..'].map(r => r.slice(0, 16).padEnd(16, '.'));

export const ANIMAL_ART = {
  sheep: {
    pal: SHP,
    stand: [...body, '...k.k..k.k.....', '...k.k..k.k.....'],
    walk: [...body, '....k.k..k.k....', '...k...kk...k...'],
    graze: ['....oooooo......', '..oowwwwwwoo....', '.owwwwwwwwwwo...', 'owwwwwwwwwwwo...', 'owwwwwwwwwwwokk.', 'ogwwwwwwwwgokkkk', '.oggwwwwwggokekk', '..ossggggssokkkk', '...k.k..k.k.kk..', '...k.k..k.k.....'],
  },
  rabbit: {
    pal: RBP,
    sit: ['......oo...', '.....obpo..', '.....obpo..', '...oooobbo.', '..obbbbbkbo', '.owbbbbbbbo', '.owblllbbo.', '..obbbbbbo.', '...oo..oo..'],
    hop: ['.......oo..', '......obpo.', '.....obpo..', '...oooobbo.', '..obbbbbkbo', '.owbbbbbbbo', '.owblllbbo.', 'oobbbbbbo..', 'oo.....oo..'],
  },
  duck: {
    pal: DKP,
    swim: ['......ooo..', '.....owwwo.', '.....owwkyy', 'o....owwwo.', 'wo..owwwo..', 'owwwwwwwwo.', '.ogwwwwggo.', '..ooooooo..'],
    stand: ['......ooo..', '.....owwwo.', '.....owwkyy', 'o....owwwo.', 'wo..owwwo..', 'owwwwwwwwo.', '.ogwwwwggo.', '..ooooooo..', '....y.y....', '....yyyy...'],
    walk: ['......ooo..', '.....owwwo.', '.....owwkyy', 'o....owwwo.', 'wo..owwwo..', 'owwwwwwwwo.', '.ogwwwwggo.', '..ooooooo..', '...y...y...', '...yy..yy..'],
  },
  cow0: { pal: COWS[0], stand: [...CWB, ...LEGS[0]], walk: [...CWB, ...LEGS[1]], graze: CWG, lie: CWL },
  cow1: { pal: COWS[1], stand: [...CWB, ...LEGS[0]], walk: [...CWB, ...LEGS[1]], graze: CWG, lie: CWL },
  doe: { pal: DEP, stand: [...DEERBODY, ...DEERLEGS[0]], walk: [...DEERBODY, ...DEERLEGS[1]], graze: DEERLOW },
  stag: { pal: DEP, stand: [...ANTLERS, ...DEERBODY, ...DEERLEGS[0]], walk: [...ANTLERS, ...DEERBODY, ...DEERLEGS[1]], graze: DEERLOW },
  hen0: { pal: HENS[0], ...HEN },
  hen1: { pal: HENS[1], ...HEN },
};

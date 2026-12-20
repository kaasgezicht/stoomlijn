// The demo's animals (demo/ashby.html) as pixel sprites: sheep (standing, walking, grazing),
// rabbits (sitting, hopping) and a duck. Rows of letters, one letter per pixel, '.' = empty.
// They face screen-right; the renderer mirrors them to face left.
const SHP = { o: '#3b302c', w: '#f6f2e8', g: '#d6cfc0', s: '#b8ae9c', k: '#2a2220', e: '#ffffff', p: '#e9a0a0' };
const RBP = { o: '#4a3426', b: '#b98b5f', l: '#e2c9a2', w: '#ffffff', k: '#1d1410', p: '#e8a3a3' };
const DKP = { o: '#4a4038', w: '#ffffff', g: '#d9d4ca', y: '#f2a93b', k: '#1a1410' };
const body = ['....oooooo......', '..oowwwwwwoo.kp.', '.owwwwwwwwwwokkk', 'owwwwwwwwwwwkkek', 'owwwwwwwwwwwkkkk', 'ogwwwwwwwwgokkk.', '.oggwwwwwggo....', '..ossggggsso....'];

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
  },
};

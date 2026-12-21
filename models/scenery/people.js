// The demo's passengers (demo/ashby.html) as pixel art: a man in a coat and hat, a lady in a
// dress with a flowered hat; two frames each (standing, a step). Rows of letters, one per pixel,
// '.' = empty. Colours are picked per person from these lists (render/people.js).
export const PEOPLE_COLOURS = {
  coat: ['#26304a', '#1f1f24', '#4a3020', '#264a33', '#5a2430'],
  dress: ['#6a2f5e', '#9c2e33', '#2d6a6a', '#b08a2a', '#7a6aa8', '#3f5f9a'],
  hat: ['#1a1a1e', '#3a2a1e', '#5a4a3a'],
  flower: ['#f2cf4a', '#ec8fb0', '#ffffff'],
  trousers: ['#4a4a52', '#3a3026'],
  skin: '#f1c7a5', white: '#f3ede0',
};
const LADY = ['..hhf.', '.hhhh.', '..ss..', '.dlld.', 'sdddds', '..dd..', '.dddd.', 'ddddd.', 'dddddd', 'dddddd'];
const MAN = ['.hhh.', '.hhh.', 'hhhhh', '.sss.', 'ccwcc', 'ccccc', 'scccs', '.ccc.', '.t.t.', '.t.t.'];
export const PEOPLE_ART = {
  lady: { stand: LADY, step: [...LADY.slice(0, 9), '.ddddd'] },
  man: { stand: MAN, step: [...MAN.slice(0, 8), '.tt..', 't...t'] },
};

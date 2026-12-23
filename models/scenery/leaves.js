// Colours of leaves, bark, blossom and fruit (PLAN §81). Dark to light, shadows towards blue, lights towards yellow. Leaves by
// season: only `summer` is used so far; the seasons (L1b) add theirs here and pass the name to growing (models/scenery/plants.js).
import { C } from '../../render/voxel.js';

const ramp = (...a) => a.map(C);
export const LEAVES = { summer: {
  oak: ramp('#14271e', '#1d3a26', '#29512c', '#3b6b33', '#54873a', '#74a346', '#98bf5a'),
  beech: ramp('#10291f', '#173f29', '#205a31', '#317839', '#4b9742', '#6fb44f', '#9bd066'),
  birch: ramp('#1f3322', '#2e4c28', '#446830', '#61863a', '#82a346', '#a5bf58', '#c8d877'),
  golden: ramp('#2b361c', '#434c20', '#626a28', '#858a32', '#a8a842', '#c6c35a', '#e0da80'),
  poplar: ramp('#122b22', '#1b422b', '#295b32', '#3e773a', '#5a9345', '#7cad54', '#a2c76c'),
  willow: ramp('#24382c', '#355239', '#4c6e46', '#688a53', '#88a563', '#a9be79', '#cad798'),
  chestnut: ramp('#0e241a', '#143722', '#1d4e28', '#2b682f', '#418437', '#5f9f42', '#86ba54'),
  apple: ramp('#192f1f', '#264828', '#386330', '#4f7f39', '#6d9a46', '#8fb458', '#b2cc72'),
  thorn: ramp('#16291d', '#213f26', '#30592d', '#467435', '#60903f', '#80aa4e', '#a3c263'),
  pine: ramp('#0f2426', '#163633', '#204b40', '#2f634c', '#467c58', '#649666', '#88b07c'),
  spruce: ramp('#0a1d20', '#0f2d2b', '#174036', '#225540', '#336c4a', '#4b8456', '#6b9c67'),
  larch: ramp('#1b3324', '#294c2d', '#3b6836', '#548540', '#72a14d', '#95bb60', '#b9d37d'),
  bramble: ramp('#17241d', '#223827', '#31502f', '#456a37', '#5f8442', '#7d9d50', '#9db665'),
  gorse: ramp('#16271c', '#213c24', '#30532b', '#456c33', '#60863d', '#7f9f4b', '#a0b761'),
  fern: ramp('#1c3420', '#294d27', '#3b692e', '#548737', '#73a443', '#96bf55', '#badb70'),
  reed: ramp('#2c3a26', '#42542f', '#5d7039', '#7b8c46', '#9ba658', '#bbbf72', '#d8d694'),
} };
/** The leaves of a kind in a season; one the season has no colours for keeps its summer ones. */
export const leafRamp = (kind, season = 'summer') => LEAVES[season]?.[kind] || LEAVES.summer[kind];

export const BARK = {
  brown: ramp('#1e1511', '#30221a', '#463326', '#5e4633', '#785b42', '#947356'), grey: ramp('#24262a', '#383b3e', '#505352', '#6b6e69', '#888a82', '#a8a99f'),
  white: ramp('#4a4a52', '#77767a', '#a09f9d', '#c5c3bc', '#dedbd1', '#f1eee4'), red: ramp('#2e1812', '#4c281a', '#713e25', '#965634', '#b77246', '#d08f60'), dead: ramp('#2f2c2b', '#48433e', '#645d54', '#81796c', '#9f9686', '#bcb3a1'),
  wood: ramp('#6d4d2c', '#8c683d', '#ab8450', '#c79f66', '#ddb97f', '#ecd09c'),
};
export const DOTS = {
  white: ramp('#8f93a8', '#b5b8c6', '#d3d5da', '#e9e9e6', '#f8f6ee'), pink: ramp('#8a5470', '#b0748d', '#d097a8', '#e8bcc3', '#f7dcda'), apple: ramp('#5c1a1a', '#8b2822', '#b43c2b', '#d25b3a', '#e5835a'),
  yellow: ramp('#8a6b17', '#b08c1e', '#d0ac2a', '#e8c840', '#f7e06a'), berry: ramp('#241827', '#3a2239', '#57304d', '#784564', '#97627c'), tail: ramp('#2b1a12', '#432a1c', '#5e3d28', '#7b5437', '#98704e'),
};

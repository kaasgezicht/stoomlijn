// The shared palette: every material a model may use, with its colour ramp (dark -> light).
// Options: spec = specular threshold (shiny metal, glass), tex = per-voxel noise (brick, leaves, coal).
// Add materials here, never inline in a recipe, so all models stay in one style (docs/style.md).
import { makePalette } from '../render/voxel.js';

/** The same glass for windows that go dark at other hours (render/light.js): a colour's last bits, which nobody can see. */
const TAGS = { glassD: 0x10000, glassE: 0x1, glassL: 0x100 };
export const PALETTE = makePalette([
  ['green', ['#0f2a1c', '#1b4530', '#265f40', '#367a52', '#53996d']],
  ['brass', ['#4d3510', '#80601f', '#b38a33', '#ddb954', '#fbeaa2'], {spec: .9}],
  ['copper', ['#4a1f10', '#7a3519', '#a54f27', '#cc7340', '#efa874'], {spec: .9}],
  ['black', ['#0c0c0f', '#17171c', '#23232a', '#33333c', '#4a4a56']],
  ['soot', ['#0d0d12', '#18191f', '#22242b', '#2f323b', '#40444f', '#575c68', '#7b818d']],               // painted black steel, clean and shiny (the 01)
  ['ash', ['#23252b', '#3a3d45', '#535761', '#717681', '#969ba6']],
  ['band', ['#5a5e68', '#747984', '#8f949f', '#a9aeb8', '#c4c8d0']],                                    // the lighter band on its deflectors
  ['verm', ['#6a1012', '#9a1918', '#c4231d', '#e03f2e', '#f8705a']],                                // the bright red of German running gear
  ['iron', ['#1c1d22', '#30323a', '#4a4d58', '#6b6f7c', '#a3a8b5'], {spec: .93}],
  ['red', ['#3d0d0d', '#6a1717', '#962424', '#bb3a30', '#dd6450']],
  ['blue', ['#0d1930', '#182c50', '#264673', '#38629b', '#6590c4']],
  ['choc', ['#26140c', '#3f2218', '#583224', '#704431', '#8c5b45']],
  ['cream', ['#7f6f50', '#ab9a73', '#d2c299', '#eadfbb', '#fbf4dc']],
  ['roof', ['#2a2a2e', '#404045', '#57575d', '#717178', '#8e8e96']],
  ['glass', ['#121a28', '#1d2a42', '#2b4264', '#476a96', '#a9cbe8'], {spec: .88}],
  ['pane', ['#6f95b0', '#8fb3c9', '#b0cfe0', '#d0e6f0', '#f2fbff'], {spec: .97}],      // the train shed's glass, drawn see-through
  ['white', ['#8a8e96', '#b5b9c0', '#d8dbe0', '#eff1f3', '#ffffff']],
  // signals: arms and lit lamps
  ['sigred', ['#7a1410', '#a81e16', '#d02a1e', '#ea4030', '#ff6a52']],
  ['sigyellow', ['#8a6410', '#b88a18', '#e0b020', '#f4cc3c', '#ffe680']],
  ['siglit', ['#ff3a28', '#ff3a28', '#ff4a34', '#ff5a44', '#ff7a60']],
  ['siggreen', ['#1fd05a', '#1fd05a', '#2ce068', '#48f080', '#80ffa8']],
  ['lamp', ['#7a4a10', '#b8741a', '#e8a83a', '#ffd770', '#fff3c2']],
  ['dialV', ['#5b5750', '#77726a', '#96908a', '#b4ae9f', '#cfc8b7', '#e6dfcd', '#f8f2e2']],          // the face of a station's clock, lit after dark
  ['coal', ['#060608', '#101014', '#1b1b21', '#292931', '#44444e'], {tex: .6}],
  ['brick', ['#4c1d18', '#752c22', '#97402f', '#b4553d', '#cc7258'], {tex: .1}],
  ['brickB', ['#461a15', '#6c271e', '#8c392a', '#a84c37', '#c16650'], {tex: .1}],
  ['buff', ['#6e5a3a', '#9a8256', '#bca370', '#d6bf8c', '#e9d8aa'], {tex: .08}],
  ['buffB', ['#665336', '#8f784f', '#b09766', '#cbb381', '#e0cc9c'], {tex: .08}],
  ['stone', ['#766b58', '#a2957b', '#c9bc9e', '#e2d8bd', '#f6efdb']],
  ['slate', ['#1d222d', '#2f3746', '#434d60', '#5a667c', '#7a879d']],
  ['slateB', ['#1a1e28', '#2a313f', '#3d4658', '#525e73', '#707d93']],
  ['ridge', ['#4f1f12', '#7a321c', '#a34828', '#c4633a', '#de8656']],
  ['verdi', ['#1d4741', '#2c675d', '#3c8676', '#57a592', '#84c7b2']],
  ['canopy', ['#2c2f33', '#43474d', '#5b6067', '#767c84', '#959ba3']],
  ['canopyB', ['#282b2f', '#3d4146', '#54585f', '#6d737a', '#8b9198']],
  ['col', ['#13281a', '#1f3d28', '#2c5537', '#3d6f49', '#56905f']],
  ['colR', ['#3a0f10', '#5f1a1a', '#862726', '#a83a33', '#c95a4c']],
  ['wood', ['#2e1d12', '#4a301e', '#654329', '#82593a', '#a0744f'], {tex: .15}],
  ['trunk', ['#2a1a10', '#3f2817', '#57391f', '#6e4a2a', '#87603a'], {tex: .2}],
  ['leaf', ['#14331c', '#1e4b26', '#2a6430', '#3c823b', '#58a148', '#7dbd5a'], {tex: .5}],
  ['leafB', ['#1f3f18', '#2f5c21', '#44792b', '#5f9638', '#82b54f'], {tex: .45}],
  ['leafA', ['#3a3a14', '#5a5a1c', '#7f7a26', '#a39a33', '#c9bb4e'], {tex: .45}],
  ['pine', ['#0d261c', '#143726', '#1d4a31', '#29613d', '#3a7b4b'], {tex: .45}],
  ['flowerR', ['#5a1020', '#8a1d33', '#c22f4a', '#e8607a', '#ffa0b0'], {tex: .2}],
  ['flowerY', ['#6a4a08', '#a0780f', '#d4a51e', '#f0cb45', '#fde98a'], {tex: .2}],
  ['flowerW', ['#8a8478', '#b8b2a5', '#dcd7cb', '#f2eee4', '#ffffff'], {tex: .2}],
  ['rock', ['#3e3d3b', '#565450', '#716e68', '#8d8a82', '#aaa69c'], {tex: .3}],
  ['terra', ['#5a2414', '#83391f', '#a9512c', '#c96d40', '#e08d5c']],
  ['flag1', ['#5f5a50', '#7f796c', '#9e9786', '#bab29e', '#d3ccb7']],
  ['flag2', ['#58534a', '#767064', '#948d7d', '#b0a895', '#c9c2ad']],
  ['coping', ['#8a857a', '#b0aa9c', '#d2ccbc', '#ebe6d8', '#fbf8ef']],
  ['board', ['#0e1a33', '#16264a', '#203661', '#2c4878', '#3e5f94']],
  ['door', ['#10241a', '#1a3826', '#254c33', '#326242', '#457c56']],
  ['thatch', ['#4a3a1c', '#6e5726', '#927634', '#b39445', '#cfb35e'], {tex: .35}],
  ['timber', ['#2c2622', '#433a33', '#5b5047', '#73675b', '#8d8070'], {tex: .12}],
  ['rust', ['#3a1a10', '#5e2a17', '#80391e', '#a04d29', '#bf6a3c'], {tex: .15}],
  ['stream', ['#2f6f96', '#4a93ba', '#72b6d6', '#a2d6ea', '#dcf4fb']],                  // water from a tower's spout
  ['foam', ['#8fc0d4', '#b4dbe8', '#d3edf5', '#ebf8fc', '#ffffff']],
  ['ore', ['#2e140e', '#4d2015', '#6e2e1c', '#8e4027', '#ad5835'], {tex: .55}],
  ['spoil', ['#24211f', '#36322e', '#4a4540', '#5e5852', '#756e66'], {tex: .5}],
  ['hay', ['#5a4614', '#856a1e', '#ad8d2c', '#cfae42', '#e6cb66'], {tex: .4}],
  ['sawdust', ['#6a5532', '#8e7448', '#b0935f', '#ccb07a', '#e0c896'], {tex: .3}],
  ['steel', ['#4f545e', '#7d838f', '#a9afba', '#d0d5dd', '#f2f4f7'], {spec: .9}],
  ['fire', ['#c2410c', '#ea6a12', '#fb923c', '#fdc04a', '#fff3b0'], {tex: .4}],
  // the liveries of real engines: the Terrier's golden ochre with its olive edge (Stroudley called it improved engine green), claret frames; Great Northern green, its darker edge; lines
  ['ochre', ['#5c3209', '#8a4c10', '#b46a1b', '#d3882c', '#e9a548', '#f6c572']], ['olive', ['#12180d', '#1f2917', '#2e3b22', '#42522f', '#5b6d42']], ['claret', ['#2e0a10', '#4c121a', '#6d1d26', '#8e2d35', '#b04a4e']],
  ['gnr', ['#0d2412', '#17391c', '#235026', '#336a32', '#4a8542', '#6fa45c']], ['gnrD', ['#08160c', '#0e2513', '#16361c', '#214a26', '#325f35']], ['line', ['#6e6238', '#978754', '#bba96e', '#d6c68d', '#eadfb0']],
  ['lead2', ['#5c6067', '#74787d', '#8c8f91', '#a2a4a2', '#b7b7b0', '#cbc9c0']], ['bright', ['#3c414b', '#5b616d', '#7c838f', '#9ca3ae', '#bdc3cb']],
  // Bavarian green, bluer and deeper, its darker edge; garter blue
  // liveries of V8a (PLAN §73): Midland crimson lake, Great Western green, Caledonian blue, each with its darker edge
  ['lake', ['#23060a', '#3d0b11', '#5a1218', '#761b1f', '#8f2a28', '#ab4438']], ['lakeD', ['#160407', '#28080c', '#3b0c11', '#511417', '#6b2320']],
  ['brun', ['#0a1c12', '#112c1c', '#193f28', '#245538', '#356a4c', '#4e8566']], ['brunD', ['#060f0a', '#0a1a11', '#10271a', '#183725', '#275039']],
  ['grime', ['#0a0a0e', '#121318', '#1a1c22', '#24272e', '#31353d', '#434852', '#5a606b']],              // the 2-8-0's black, duller than `soot`
  ['cal', ['#0a1830', '#11284c', '#19396a', '#254f89', '#37659e', '#5583b4']], ['calD', ['#060e1e', '#0b1a33', '#102748', '#19365f', '#284c7c']],
  ['bav', ['#081612', '#0e241e', '#15352c', '#1f4a3d', '#316554', '#548a76']], ['bavD', ['#050f0c', '#091914', '#0f261f', '#18382e', '#264e41']], ['garter', ['#0a1730', '#0f264a', '#153969', '#1d4f87', '#2f6ba5', '#5790c2']], ['garterD', ['#060f20', '#0a1b36', '#0f2a4d', '#153a66', '#1f4d80']],
  // small things on painted black steel (models/locos/dr01.js): rivets, seams and pipes; the crew's faces and overalls
  ['rivet', ['#1b1c23', '#2b2d36', '#3b3e49', '#4e525e', '#646976', '#7f8592', '#9da3af']], ['skin', ['#6b3f2c', '#94593d', '#bb7852', '#d99a70', '#efbd95']], ['overall', ['#151b2e', '#222c47', '#324062', '#46577e', '#62749b']],
  // coaches and wagons (PLAN §74): chocolate, its dark mouldings, a mellow cream, gold lines, red window frames, white-leaded roofs
  ['chocV', ['#170c0b', '#291612', '#3d221a', '#523023', '#68402e', '#83553c']], ['chocD', ['#0e0808', '#1a0f0d', '#281813', '#38221b', '#4a2f25']], ['creamV', ['#6d5c50', '#948067', '#b9a582', '#d6c4a0', '#e8dab9', '#f4ebd2']], ['lineG', ['#6b4a1c', '#94702c', '#bc9540', '#dab65a', '#f0d584']],
  ['mahog', ['#30100f', '#521c17', '#772c20', '#983f2b', '#b4573a', '#cd7650']], ['mahogD', ['#200b0c', '#371412', '#51201a', '#6b2f24', '#854231']], ['roofW', ['#444653', '#5c5e69', '#76777c', '#8e8e8e', '#a3a19b', '#b5b1a7']], ['chocL', ['#221310', '#382019', '#523024', '#6a412f', '#84563f']], ['curtain', ['#10261f', '#1a3a2c', '#28513b', '#3a6a4c', '#558564']], ['roofD', ['#33353f', '#484a55', '#5e6068', '#747579', '#888888']],
  // wagon grey, red oxide on boards, painted steel, worn deck planks, the crane's yellow, bark and sawn wood
  ['wgrey', ['#20232c', '#333742', '#484d58', '#5f646e', '#777b82', '#929597']], ['wgreyD', ['#171920', '#262932', '#383c46', '#4b4f59', '#60646c']], ['oxide', ['#28120f', '#432019', '#612f23', '#7c4130', '#965540', '#b06f55']], ['oxideD', ['#1a0c0b', '#2e1612', '#44211a', '#5a2f24', '#714032']], ['oxideL', ['#31180f', '#50281c', '#6f3a29', '#8b4e39', '#a5644a', '#be8064']],
  ['steelg', ['#1b2230', '#2b3444', '#3e4959', '#54606f', '#6d7884', '#8a939b']], ['steelgD', ['#121722', '#1f2633', '#2f3846', '#424c5a', '#586370']], ['plank', ['#25201f', '#3a302c', '#52443b', '#6a594c', '#806e5d', '#96836f'], {tex: .1}], ['plankL', ['#2c2624', '#443934', '#5e4f45', '#776557', '#8d7a67', '#a3907b'], {tex: .1}], ['plankD', ['#161213', '#251f1e', '#362d29', '#483c35', '#5c4d43']],
  ['crane', ['#4a2c0c', '#744710', '#a06818', '#c58a24', '#dea93c', '#f0c869']], ['craneL', ['#5f3c10', '#8c5a17', '#b87d22', '#d9a035', '#ecc058']], ['bark', ['#21170f', '#362619', '#4d3724', '#654a32', '#7e6044', '#977859'], {tex: .1}], ['barkD', ['#150e0a', '#241810', '#352519', '#483424', '#5c4431']], ['barkL', ['#2f2217', '#483424', '#614834', '#7b5e46', '#94775b', '#ad9072'], {tex: .1}],
  ['cut', ['#5b3f28', '#83603c', '#aa8354', '#caa570', '#e0c290', '#f0dbb2']], ['cutD', ['#3f2a1a', '#61432a', '#85603d', '#a67e53', '#c09a6c']],
  // the rods of the running gear (models/locos/gear.js), less bright than `steel`: the connecting rod, coupling rods, valve gear
  ['rodS', ['#3d4150', '#5a606e', '#7c838f', '#9ea5af', '#c0c6cd', '#dee2e6']], ['rodC', ['#343845', '#4c5260', '#69707d', '#878e9a', '#a5acb6', '#c3c9d0']], ['rodV', ['#2b2e3a', '#3f4451', '#575d6b', '#717885', '#8d94a0', '#abb2bc']],
  ['spoke', ['#5c1611', '#8c241a', '#b83826', '#d95a40', '#f08466']],
  // the detailed style (PLAN §68): seven steps, shadows towards blue and violet, lights towards yellow
  ['wallR', ['#35141f', '#561d26', '#782c2b', '#964032', '#b2563e', '#ca7150', '#de946e']],          // red brick, and bricks fired darker and lighter
  ['wallRd', ['#2d121d', '#4a1a25', '#682629', '#83362f', '#9e4a39', '#b7634a', '#cd8566']],
  ['wallRl', ['#401a22', '#64262a', '#883830', '#a74e39', '#c26647', '#d8835c', '#e8a57e']],
  ['wallY', ['#4a3a42', '#6e5850', '#93795f', '#b39a72', '#cfb98a', '#e2d2a6', '#f2e8c6']],          // yellow stock brick
  ['wallYd', ['#413440', '#614d4b', '#836a57', '#a28866', '#bea67b', '#d4c096', '#e8dab4']],
  ['wallB', ['#1c1b2b', '#2a2b3e', '#3b3f53', '#515769', '#6b7281', '#8a909b', '#adb1b7']],          // blue engineering brick
  ['ashlar', ['#544a58', '#7a6e70', '#a19485', '#c3b79f', '#dcd2b8', '#eee7d0', '#fbf8e8']],          // dressed stone
  ['slateV', ['#1a1c2e', '#282d45', '#39425e', '#4e5976', '#66728e', '#8591a8', '#a9b3c3']],          // Welsh slate, two more shades of it
  ['slateVd', ['#17182a', '#22263c', '#313852', '#434c68', '#59637f', '#768199', '#98a2b4']],
  ['slateVp', ['#211b30', '#322b46', '#463f5e', '#5c5675', '#756f8b', '#918ca3', '#b1adbe']],
  ['crest', ['#46181c', '#6c2822', '#923c2a', '#b45536', '#cf7347', '#e39562', '#f2b987']],          // ridge tiles, pots
  ['paintW', ['#666a84', '#9297ab', '#bcc0cb', '#dddfe1', '#efefea', '#f9f7f0', '#fffdf6']],          // paint: white, green, maroon, blue
  ['paintG', ['#0b211f', '#12352d', '#1c4b3b', '#2a644c', '#407f60', '#63a07b', '#94c39b']],
  ['paintM', ['#250c1c', '#401424', '#5e1f2c', '#7d2f37', '#9b4746', '#b9665c', '#d58e7c']],
  ['paintB', ['#121a36', '#1b294f', '#283d6b', '#395587', '#5071a3', '#7494bf', '#a3bcd8']],
  ['castI', ['#13141f', '#1f212e', '#2e313f', '#424654', '#5b606d', '#7c818b', '#a4a8ad']],          // cast iron
  ['lead', ['#2a2d3e', '#3d4254', '#555b6c', '#707786', '#8e95a1', '#aeb4bb', '#d0d4d6']],
  ['blind', ['#5c4c54', '#857069', '#ad9780', '#cbb898', '#e0d2b2', '#f0e7cd', '#fcf7e6']],          // curtains and blinds
  ['flagV', ['#3d3a48', '#59555f', '#787373', '#979186', '#b3ac9c', '#ccc6b3', '#e3decb']],          // paving, and its darker flags
  ['flagVd', ['#363442', '#504c58', '#6d686a', '#8a857c', '#a69f90', '#c0b9a7', '#d9d3c0']],
  // houses and town (PLAN §75): rubble stone, whitewash, tarred boards, clay tiles, thatch, oak, copper gone green, stucco, dressed stone's joints
  ['rubble', ['#3f3a44', '#5c545a', '#7c7269', '#9a8e7c', '#b6a98f', '#cfc3a6', '#e5dbc0']], ['rubbleD', ['#363240', '#4f4850', '#6b625f', '#877b70', '#a19480', '#bbad94', '#d2c6aa']], ['rubbleL', ['#494450', '#696068', '#8b8176', '#ab9f8b', '#c6b99e', '#ddd1b5', '#f0e7ce']],
  ['lime', ['#5e5f78', '#878798', '#afaeb4', '#cfccc6', '#e6e1d3', '#f3eee0', '#fdfaee']], ['limeD', ['#54535f', '#79757a', '#9e988f', '#bdb5a2', '#d4cbb4', '#e4dcc5', '#f0ead6']],
  ['tar', ['#16151f', '#222029', '#302d34', '#413d41', '#55504f', '#6d6762', '#89827a']], ['tarD', ['#0f0f18', '#181720', '#232128', '#302d32', '#403c3e', '#524d4b', '#69635e']],
  ['tileV', ['#3a1a20', '#5a2724', '#7b372a', '#994a33', '#b36041', '#ca7b55', '#dd9b74']], ['tileVd', ['#2f151d', '#491f21', '#652c26', '#803c2c', '#994f38', '#b0674a', '#c58666']], ['tileVl', ['#452225', '#69312a', '#8d4531', '#ac5b3d', '#c4744e', '#d99267', '#e8b189']],
  ['thatchV', ['#4a3830', '#6b5238', '#8f7244', '#b09052', '#c9ab66', '#dcc382', '#ecdaa4']], ['thatchVd', ['#3e2f2c', '#594432', '#785e3b', '#977a47', '#b09258', '#c7ad70', '#dac58e']], ['thatchVl', ['#553f32', '#79603d', '#a0824c', '#c2a25e', '#d9bd76', '#e8d294', '#f4e6b6']],
  ['oak', ['#1c161c', '#2b2124', '#3d2f2c', '#523f37', '#6a5345', '#866b58', '#a48a73']], ['copperV', ['#15333a', '#1f4a4c', '#2f6560', '#478377', '#66a08d', '#8dbca5', '#b8d6be']], ['copperL', ['#1c3e43', '#295757', '#3d756d', '#579485', '#79b09c', '#a1cab3', '#c8e1cb']], ['leadL', ['#343748', '#4a4f60', '#646a79', '#808694', '#9ea4ad', '#bcc1c6', '#dadddf']],
  ['stucco', ['#5f5563', '#85797a', '#ab9f92', '#cabfa9', '#dfd6be', '#ece5cf', '#f8f4e2']], ['ashlarD', ['#494151', '#6b6065', '#90847a', '#b1a590', '#cabfa7', '#ddd5bf', '#eee9d8']], ['ochreV', ['#4b3440', '#6f4d4a', '#956c50', '#b68c5c', '#cfa970', '#e2c48c', '#f1dcae']],
  ['paintGo', ['#20282c', '#2d3b3a', '#3c5049', '#4e6759', '#647e6a', '#7f977f', '#9fb299']], ['paintGd', ['#192025', '#242f30', '#303f3b', '#3f5248', '#526757', '#6a7f69', '#889a83']], ['timberL', ['#3a3338', '#554b4a', '#72655d', '#8d7d70', '#a79684', '#c0b09a', '#d8cab3']],      // old green paint on boards, weathered oak
  ['soil', ['#251a20', '#362627', '#4a352f', '#5f463a', '#755a49', '#8d705c', '#a68a75']], ['cabbage', ['#1a3a34', '#265046', '#386a56', '#528667', '#74a37b', '#9abf95', '#c0d8b4']], ['straw', ['#4e3c2c', '#735a36', '#987b43', '#b99b53', '#d2b768', '#e4ce85', '#f2e3ab'], { tex: .3 }], ['gilt', ['#4a3320', '#77542a', '#a67b35', '#cda044', '#e6c15f', '#f5dc88', '#fdf0b8']],
  // works (PLAN §77): boards gone grey, timber in its shade, cliffs with veins of ore, trodden soil
  ['wboard', ['#29242c', '#3f383e', '#584f50', '#726763', '#8d8076', '#a99b8b', '#c5b8a4']], ['wboardD', ['#1f1b25', '#302a32', '#453d41', '#5a5150', '#726661', '#8b7f74', '#a59887']], ['timberD', ['#2a252c', '#3f383b', '#564c49', '#6e6156', '#867767', '#9e8e7b', '#b7a892']],
  ['cliff', ['#33303d', '#4b4650', '#656060', '#827b73', '#9f9685', '#bbb099', '#d5cab0']], ['cliffD', ['#2a2835', '#3e3a46', '#565153', '#706963', '#8b8273', '#a59b86', '#bfb49b']], ['cliffL', ['#3c3843', '#575155', '#746d69', '#938a7e', '#b1a792', '#cbc0a6', '#e2d8bf']],
  ['oreV', ['#30161c', '#502421', '#743626', '#96492d', '#b56038', '#cd7c4c', '#e09b69']], ['oreVd', ['#25121a', '#3f1c1d', '#5b2a22', '#783a27', '#944e31', '#ab6742', '#c28359']], ['soilD', ['#1c141a', '#2a1e20', '#3a2a26', '#4c382f', '#60493c', '#765d4c', '#8d7462']],
  ['hedge', ['#12261f', '#1b3a28', '#285230', '#3a6d38', '#548a42', '#76a751', '#9fc46a'], {tex: .3}],
]);
for (const [name, tag] of Object.entries(TAGS)) { const g = PALETTE.MAT[PALETTE.MI.glass]; PALETTE.MI[name] = PALETTE.MAT.length; PALETTE.MAT.push({ ...g, name, r: g.r.map(c => (c ^ tag) >>> 0) }); }

// Words about what a train is doing and why (PLAN §126). Part of T (strings.js).
export const TRAINS_TEXT = {
  facing: {
    loop: s => `It turns round in the loop near ${s}.`,
    front: s => `Its engine comes to the front again near ${s}.`,
    short: (s, len, train) => `The turning loop near ${s} is too short for it: ${len} m round, and the train is ${train} m long.`,
    oneWay: s => `It can't use the turning loop near ${s}: a one-way signal closes it.`,
    aside: s => `The turning loop near ${s} is not on its way.`,
    none: s => `There is no turning loop near ${s} for it.`,
    show: 'Show',
  },
  // what is wrong and what helps (PLAN §124.2), in the alerts and messages; who: 'Train 1'
  wrong: {
    unpaid: {
      waits: (n, o, why) => `Train ${n} waits for train ${o}, which ${why}. It has earned nothing for a month.`, red: n => `Train ${n} has waited at a red signal for a month and earns nothing.`,
      one: (n, s) => `Train ${n} calls at one station only: nobody can travel with it.${s ? ` It drives through ${s} without stopping.` : ''}`, oneGoods: (n, s) => `Train ${n} calls at one station only: its goods have nowhere to go.${s ? ` It drives through ${s} without stopping.` : ''}`,
      through: (n, s) => `Train ${n} drives through ${s} without stopping, and has earned nothing for a month.`, full: (n, s) => `Train ${n} has waited at ${s} for a month until it is full.`,
      people: n => `Nobody waits at the stations of train ${n}. It has earned nothing for a month.`, goods: n => `There are no goods at the stations of train ${n}. It has earned nothing for a month.`, other: n => `Train ${n} has earned nothing for a month.`,
    },
    shuttle: n => `Trains ${n} send each other back on the same track and get nowhere.`,
    backed: (n, o, s) => `Train ${n} backed up to let ${o ? `train ${o}` : 'another'} pass${s ? ` near ${s}` : ''}. If that happens often, add a track there.`,
    backs: (s, k) => `Trains keep backing up${s ? ` near ${s}` : ' here'}: ${k} times in the last three months. Another track to pass, or fewer trains, would help.`,
    depot: 'stands in a depot', moving: 'is in its way',
    stopAt: s => `Stop at ${s}`, go: n => `Go (${n})`, goTip: 'Let this train go on',
    poor: 'No money has come in for three months. Look what your trains earn.',
  },
  // a via point put on a station's track: what is meant?
  asks: { title: s => `That track is in ${s}. What should the train do?`, stop: s => `Stop at ${s}`, through: 'Only drive through' },
};

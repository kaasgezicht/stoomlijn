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
};

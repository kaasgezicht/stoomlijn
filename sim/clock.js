// Game time. The simulation steps at a fixed 10 Hz of game time; everything in
// sim/ counts in steps (ticks), never in real time.
//   1 step  = 0.1 game seconds (train physics use this)
//   1 day   = 300 steps  = 30 s at 1x
//   1 month = 10 days, 1 year = 12 months  = 1 hour at 1x
//   seasons = 3 months each, starting with spring in month 0, which is March (T.months): the year's number changes with the eleventh month, January

export const HZ = 10;
export const DT = 1 / HZ;                  // game seconds per step
/**
 * How many times faster trains live than the calendar (PLAN §63): they pull away, run and brake in PACE times the time, so a
 * line takes a PACE-th of it, while speeds stay honest km/h and the way to stop, in tiles, stays the same. What an engine and the
 * track use up goes by the train's running time, not the distance.
 */
export const PACE = 4;
export const RUN_DT = DT * PACE;           // seconds a train runs in a step
export const TICKS_PER_DAY = 300;
export const DAYS_PER_MONTH = 10;
export const MONTHS_PER_YEAR = 12;
export const TICKS_PER_MONTH = TICKS_PER_DAY * DAYS_PER_MONTH;
export const TICKS_PER_YEAR = TICKS_PER_MONTH * MONTHS_PER_YEAR;
export const START_YEAR = 1870;
export const JANUARY = 10;                 // its number, counted from March
export const SPEEDS = [0, 1, 2, 4];        // pause, 1x, 2x, 4x

const SEASONS = ['spring', 'summer', 'autumn', 'winter'];

/** Calendar date of a tick. Months and days count from 0; dayFrac is 0..1 through the day. */
export function dateOf(tick) {
  const year = Math.floor(tick / TICKS_PER_YEAR);
  let r = tick - year * TICKS_PER_YEAR;
  const month = Math.floor(r / TICKS_PER_MONTH);
  r -= month * TICKS_PER_MONTH;
  const day = Math.floor(r / TICKS_PER_DAY);
  const dayFrac = (r - day * TICKS_PER_DAY) / TICKS_PER_DAY;
  return {
    year: START_YEAR + year + (month >= JANUARY ? 1 : 0), month, day, dayFrac,
    hour: Math.floor(dayFrac * 24), minute: Math.floor((dayFrac * 1440) % 60),
    season: SEASONS[Math.floor(month / 3)],
  };
}

/** The hour of the light, 0..24 (PLAN §58): one day and night a month (5 minutes at 1x), since nights of a few seconds would flicker. A game starts at eight in the morning. */
export const lightHour = tick => (8 + tick / TICKS_PER_MONTH * 24) % 24;

/** Whole days since the start; handy for daily bookkeeping. */
export const dayIndex = tick => Math.floor(tick / TICKS_PER_DAY);
/** True on the first step of a new day. */
export const isNewDay = tick => tick > 0 && tick % TICKS_PER_DAY === 0;

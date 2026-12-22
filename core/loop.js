// Turns real frame time into fixed simulation steps.
// Game time runs at `speed` x real time; one step is 1/HZ game seconds, so at
// 4x the simulation does 40 steps per real second. Steps stop when a frame's
// time budget is used up: the game then slows down (and says so) instead of
// stuttering. `alpha` (0..1) is how far we are towards the next step, for
// smooth drawing between steps.
import { HZ } from '../sim/clock.js';

const EPS = 1e-9;

export class Loop {
  /**
   * @param {object} o
   * @param {() => void} o.step         runs one simulation step
   * @param {() => number} [o.now]      clock in ms (injectable for tests)
   * @param {number} [o.budgetMs]       max ms of stepping per frame
   * @param {number} [o.maxFrameDt]     longest real frame counted, in s (tab was hidden)
   */
  constructor({ step, now = () => performance.now(), budgetMs = 8, maxFrameDt = 0.25 }) {
    this.stepFn = step;
    this.now = now;
    this.budgetMs = budgetMs;
    this.maxFrameDt = maxFrameDt;
    this.speed = 1;
    this.acc = 0;          // pending steps (fractional)
    this.alpha = 0;
    this.slowed = false;   // true if the last frame ran out of budget
    this.behind = 0;       // seconds it has been falling behind, less the seconds it kept up since (0..2)
    this.totalSteps = 0;
  }

  setSpeed(s) {
    this.speed = s;
    if (s === 0) this.acc = Math.min(this.acc, 1 - EPS); // keep alpha, drop backlog
  }

  /** Worth telling the player: it keeps falling behind, not just one slow step. */
  get tooMuch() { return this.behind > 0.5; }

  /** Advance by one real frame of `realDt` seconds. Returns the number of steps run. */
  frame(realDt) {
    const dt = Math.min(Math.max(realDt, 0), this.maxFrameDt);
    this.acc += dt * this.speed * HZ;
    const t0 = this.now();
    let n = 0;
    this.slowed = false;
    while (this.acc >= 1 - EPS) {
      this.stepFn();
      this.acc -= 1;
      n++;
      if (this.acc >= 1 - EPS && this.now() - t0 > this.budgetMs) {
        this.acc -= Math.floor(this.acc);  // drop the backlog: the game slows down
        this.slowed = true;
        break;
      }
    }
    if (this.acc < 0) this.acc = 0;
    this.alpha = Math.min(this.acc, 1);
    this.behind = Math.max(0, Math.min(2, this.behind + (this.slowed ? dt : -dt / 2)));
    this.totalSteps += n;
    return n;
  }
}

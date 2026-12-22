// Boot scene: the page starts, the clock runs at the chosen speed, nothing errors.
export const query = '?seed=test&debug=1';

export async function run(page, { shot, expect }) {
  await page.waitForTimeout(800);
  const a = await page.evaluate(() => window.game.info());
  expect(a.tick > 0, `clock runs at 1x (tick ${a.tick})`);
  expect(a.version !== 'dev', 'index.html carries a version stamp');

  // 4x: about 40 steps per real second (over 4 s: one slow frame at an end is up to 10 steps)
  const rate = await page.evaluate(async () => {
    window.game.setSpeed(4);
    const t0 = window.game.world.tick, s = performance.now();
    await new Promise(r => setTimeout(r, 4000));
    return (window.game.world.tick - t0) / ((performance.now() - s) / 1000);
  });
  expect(rate > 34 && rate < 44, `4x runs ~40 steps/s (got ${rate.toFixed(1)})`);

  // pause stops the clock
  const paused = await page.evaluate(async () => {
    window.game.setSpeed(0);
    const t0 = window.game.world.tick;
    await new Promise(r => setTimeout(r, 400));
    return window.game.world.tick - t0;
  });
  expect(paused === 0, `pause stops the clock (moved ${paused})`);

  const crash = await page.$eval('#crash', el => el.hidden);
  expect(crash, 'no crash overlay');
  await page.evaluate(() => window.game.setSpeed(1));
  await page.waitForTimeout(300);
  await shot();
}

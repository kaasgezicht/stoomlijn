// The sound mix (PLAN §103) on a desk: the same panel with the mouse, a slider dragged and heard while it moves, one worked by keys, two groups open.
import { open } from './soundmix.js';
export const query = '?seed=wild&map=256&speed=1&hour=12&weather=rain';

export async function run(page, { shot, expect }) {
  page.setDefaultTimeout(20000); await page.evaluate(() => game.atlasReady); await page.mouse.click(640, 400); await page.waitForFunction(() => game.ambience.info().loops.includes('rain'), null, { timeout: 30000 });
  await open(page, l => l.click(), 2); await page.locator('#menu .mixer .fold > summary').nth(5).click();
  const at = await page.locator('[data-set="mix-rain"]').boundingBox(), y = at.y + at.height / 2, gain = () => page.evaluate(() => game.ambience.loops.get('rain')?.g.gain.value ?? 0);
  await page.waitForTimeout(1500); const before = await gain(); await page.mouse.move(at.x + at.width * 2 / 3, y); await page.mouse.down(); await page.mouse.move(at.x + at.width / 3, y, { steps: 6 }); await page.waitForTimeout(2500);
  const mid = await gain(); expect(mid < before * 0.5 && mid > 0, `heard while it is dragged (${before} -> ${mid})`); await page.mouse.move(at.x, y, { steps: 4 }); await page.mouse.up(); await page.waitForFunction(() => !game.ambience.loops.has('rain'));
  await page.locator('[data-set="mix-saws"]').focus(); await page.keyboard.press('ArrowRight'); expect(await page.evaluate(() => game.settings['mix-saws']) === 110, 'by keys'); await shot();
}

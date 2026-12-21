// Runs the world generator in a worker, so the page stays responsive and can show
// progress. The result is the same map the generator gives on the main thread.
import { TileMap } from '../sim/map.js';
import { stampedInit } from '../workers/load.js';

/**
 * @param {number} size  @param {string} seed  @param {object} gen generator settings
 * @param {(f: number, stage: string) => void} [onProgress]  0..1 and the stage name
 * @param {AbortSignal} [signal] stops the worker; the promise then rejects
 * @returns {Promise<TileMap>}
 */
export function makeMap(size, seed, gen, onProgress = () => {}, signal = null) {
  return new Promise((resolve, reject) => {
    const init = stampedInit('./sim/gen/index.js');
    const w = new Worker(new URL(init.map['./workers/gen.worker.js'] || './workers/gen.worker.js', init.base), { type: 'module' });
    const end = () => { w.terminate(); signal?.removeEventListener('abort', stop); };
    const stop = () => { end(); reject(new DOMException('stopped', 'AbortError')); };
    if (signal?.aborted) return stop();
    signal?.addEventListener('abort', stop);
    w.onmessage = e => {
      const d = e.data;
      if (d.progress !== undefined) onProgress(d.progress, d.stage);
      else if (d.error) { end(); reject(new Error(d.error)); }
      else if (d.done) {
        end();
        const m = TileMap.fromArrays(size, size, d.heights, d.ground, d.flags);
        m.setSites(d.objects, d.sites);
        m.genInfo = d.info;
        resolve(m);
      }
    };
    w.onerror = e => { end(); reject(new Error(e.message || 'the world generator stopped')); };
    w.postMessage({ init, size, seed, gen });
  });
}

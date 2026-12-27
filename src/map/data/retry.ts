/** Waits between the tries: a server that is starting or busy usually answers within half a minute */
const WAITS_MS = [2_000, 5_000, 10_000];
/** For the requests tried again: give up on one that hangs (milliseconds) */
export const TRY_TIMEOUT_MS = 15_000;

function wait(ms: number, stop: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (stop.aborted) { reject(stop.reason); return; }
    const onStop = () => { clearTimeout(timer); reject(stop.reason); };
    const timer = setTimeout(() => { stop.removeEventListener('abort', onStop); resolve(); }, ms);
    stop.addEventListener('abort', onStop, { once: true });
  });
}

/** Loads something, trying again a few times; `stop` ends it when the answer is no longer needed */
export async function withRetries<T>(load: (signal: AbortSignal) => Promise<T>, stop: AbortSignal, waits = WAITS_MS): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await load(stop);
    } catch (err) {
      if (stop.aborted || attempt >= waits.length) throw err;
      await wait(waits[attempt], stop);
    }
  }
}

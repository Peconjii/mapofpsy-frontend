import { describe, expect, it, vi } from 'vitest';
import { withRetries } from './retry';

describe('withRetries', () => {
  it('gives the answer once a later try works', async () => {
    const load = vi.fn().mockRejectedValueOnce(new Error('busy')).mockRejectedValueOnce(new Error('busy')).mockResolvedValue('events');
    await expect(withRetries(load, new AbortController().signal, [1, 1])).resolves.toBe('events');
    expect(load).toHaveBeenCalledTimes(3);
  });

  it('gives up after the last try, so the page can offer "Try again"', async () => {
    const load = vi.fn().mockRejectedValue(new Error('down'));
    await expect(withRetries(load, new AbortController().signal, [1, 1])).rejects.toThrow('down');
    expect(load).toHaveBeenCalledTimes(3);
  });

  it('stops when the answer is no longer needed', async () => {
    const stop = new AbortController();
    const load = vi.fn().mockRejectedValue(new Error('busy'));
    const result = withRetries(load, stop.signal, [60_000]);
    setTimeout(() => stop.abort(new Error('left')), 5);
    await expect(result).rejects.toThrow('left');
    expect(load).toHaveBeenCalledTimes(1);
  });
});

import { it, expect, vi } from 'vitest';
import { embed, MODEL } from '../src/embeddings';
it('uses real sentence-model binding contract and bounds the public text input', async () => {
  const run = vi.fn().mockResolvedValue({ data: [[1, 0, 0]], shape: [1, 3] });
  const vector = await embed({ EMBEDDINGS_ENABLED: 'true', AI: { run } }, 'a'.repeat(7000));
  expect(vector).toEqual([1, 0, 0]);
  expect(run).toHaveBeenCalledWith(MODEL, { text: ['a'.repeat(6000)] });
});
it('does not call remote inference when disabled or unavailable', async () => {
  const run = vi.fn();
  expect(await embed({ EMBEDDINGS_ENABLED: 'false', AI: { run } }, 'query')).toBeUndefined();
  expect(await embed({ EMBEDDINGS_ENABLED: 'true' }, 'query')).toBeUndefined();
  expect(run).not.toHaveBeenCalled();
});
it('propagates model failures to the explicit API fallback boundary', async () => {
  const run = vi.fn().mockRejectedValue(new Error('unavailable'));
  await expect(embed({ EMBEDDINGS_ENABLED: 'true', AI: { run } }, 'query')).rejects.toThrow(
    'unavailable',
  );
});

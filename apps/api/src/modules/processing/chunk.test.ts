import { beforeAll, describe, expect, it } from 'vitest';
import { chunkPages } from './chunk';
import { type Embedder, loadEmbedder, maxTokens } from './embedder';

let embedder: Embedder;
beforeAll(async () => {
  embedder = await loadEmbedder();
}, 120_000);

/** `count` numbered words, so tests can see which words landed where. */
function words(count: number, prefix = 'word') {
  return Array.from({ length: count }, (_, i) => `${prefix}${i + 1}`).join(' ');
}

describe('chunkPages', () => {
  it('cuts a long page into overlapping Chunks that keep its page number', () => {
    const chunks = chunkPages([words(700), '', 'Short closing page.'], embedder.countTokens);

    const firstPage = chunks.filter((c) => c.page === 1);
    expect(firstPage.length).toBeGreaterThan(1);
    expect(firstPage[0]?.text.startsWith('word1 ')).toBe(true);
    expect(firstPage.at(-1)?.text.endsWith(' word700')).toBe(true);
    // Neighbouring Chunks share a few words, so no sentence is lost at a cut.
    const [a, b] = firstPage;
    const lastWordOfA = a?.text.split(' ').at(-1);
    expect(b?.text.split(' ')).toContain(lastWordOfA);

    expect(chunks.some((c) => c.page === 2)).toBe(false);
    expect(chunks.at(-1)).toMatchObject({ page: 3, text: 'Short closing page.' });
  });

  it('keeps every Chunk within the model input, even for text dense in tokens', () => {
    const dense = Array.from({ length: 400 }, (_, i) => `Ω${i}xq-93/ζ${i}`).join(' ');

    const chunks = chunkPages([dense, words(300)], embedder.countTokens);

    for (const chunk of chunks) {
      expect(embedder.countTokens(chunk.text)).toBeLessThanOrEqual(maxTokens);
      expect(chunk.tokenCount).toBe(embedder.countTokens(chunk.text));
    }
    expect(chunks.filter((c) => c.page === 1).length).toBeGreaterThan(2);
  });

  it('cuts text without spaces, such as Japanese, into Chunks within the model input', () => {
    // The tokenizer reads each CJK character as a token, so this one "word" is over 512.
    const japanese = '契約書の内容を確認してください。'.repeat(60);

    const chunks = chunkPages([japanese], embedder.countTokens);

    expect(chunks.length).toBeGreaterThan(1);
    for (const chunk of chunks) {
      expect(embedder.countTokens(chunk.text)).toBeLessThanOrEqual(maxTokens);
    }
    expect(chunks.map((c) => c.text).join('')).toContain(japanese.slice(0, 200));
  });

  it('makes no Chunks from pages without words', () => {
    expect(chunkPages(['', '  \n ', ''], embedder.countTokens)).toEqual([]);
  });
});

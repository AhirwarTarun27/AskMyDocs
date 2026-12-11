import { maxTokens } from './embedder';

// docs/plan.md defaults: about 250 to 300 words, a small overlap, always under the model input.
const targetWords = 275;
const overlapWords = 30;

export interface PageChunk {
  /** 1-based page number. */
  page: number;
  text: string;
  tokenCount: number;
}

/**
 * Cuts each page's text into Chunks of about `targetWords` words that never cross a page,
 * so every Chunk has exactly one page number. Neighbours overlap by a few words, and a Chunk
 * is shortened until the model can read all of it.
 */
export function chunkPages(pages: string[], countTokens: (text: string) => number): PageChunk[] {
  return pages.flatMap((text, i) => chunkPage(text, i + 1, countTokens));
}

function chunkPage(text: string, page: number, countTokens: (text: string) => number) {
  const words = text.split(/\s+/).filter(Boolean);
  const chunks: PageChunk[] = [];
  let start = 0;
  while (start < words.length) {
    let end = Math.min(start + targetWords, words.length);
    let chunkText = words.slice(start, end).join(' ');
    let tokenCount = countTokens(chunkText);
    while (tokenCount > maxTokens && end - start > 1) {
      // Shrink in proportion to the overshoot, with a margin so it rarely takes two tries.
      end = start + Math.max(1, Math.floor(((end - start) * maxTokens * 0.9) / tokenCount));
      chunkText = words.slice(start, end).join(' ');
      tokenCount = countTokens(chunkText);
    }
    if (tokenCount > maxTokens) {
      // One "word" the model cannot read whole, e.g. text without spaces: cut it into parts.
      words.splice(start, 1, ...splitWord(chunkText, tokenCount));
      continue;
    }
    chunks.push({ page, text: chunkText, tokenCount });
    if (end === words.length) break;
    start = Math.max(end - overlapWords, start + 1);
  }
  return chunks;
}

/** Cuts a word into parts that should each fit the model, sized by its token count. */
function splitWord(word: string, tokenCount: number) {
  const chars = Array.from(word);
  const size = Math.max(1, Math.floor((chars.length * maxTokens * 0.9) / tokenCount));
  const parts: string[] = [];
  for (let i = 0; i < chars.length; i += size) parts.push(chars.slice(i, i + size).join(''));
  return parts;
}

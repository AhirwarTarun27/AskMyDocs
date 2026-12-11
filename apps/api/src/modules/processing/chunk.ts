import { maxTokens } from './embedder';

// docs/plan.md defaults: about 250 to 300 words, a small overlap, always under the model input.
const targetWords = 275;
const overlapWords = 30;
// The tokenizer adds [CLS] and [SEP] to every text it encodes.
const specialTokens = 2;

export interface PageChunk {
  /** 1-based page number. */
  page: number;
  text: string;
  tokenCount: number;
}

interface Word {
  text: string;
  /** Tokens of this word alone, without the special tokens. */
  tokens: number;
}

/**
 * Cuts each page's text into Chunks of about `targetWords` words that never cross a page,
 * so every Chunk has exactly one page number. Neighbours overlap by a few words, and no
 * Chunk holds more tokens than the model reads.
 */
export function chunkPages(pages: string[], countTokens: (text: string) => number): PageChunk[] {
  return pages.flatMap((text, i) => chunkPage(text, i + 1, countTokens));
}

function chunkPage(text: string, page: number, countTokens: (text: string) => number) {
  // The tokenizer splits on spaces before anything else, so a text's tokens are the sum
  // of its words' tokens: each word is counted once (docs/research/transformers-bge-small.md).
  const words = text
    .split(/\s+/)
    .filter(Boolean)
    .flatMap((word) => fitWord(word, countTokens));
  const chunks: PageChunk[] = [];
  let start = 0;
  while (start < words.length) {
    let end = start;
    let tokens = specialTokens;
    while (end < words.length && end - start < targetWords) {
      const next = words[end]!.tokens;
      if (tokens + next > maxTokens) break;
      tokens += next;
      end++;
    }
    const chunkText = words
      .slice(start, end)
      .map((w) => w.text)
      .join(' ');
    chunks.push({ page, text: chunkText, tokenCount: tokens });
    if (end === words.length) break;
    start = Math.max(end - overlapWords, start + 1);
  }
  return chunks;
}

/**
 * The word with its token count, cut in halves until each part fits the model: text
 * without spaces, such as Japanese, can be one "word" of hundreds of tokens.
 */
function fitWord(word: string, countTokens: (text: string) => number): Word[] {
  const tokens = countTokens(word) - specialTokens;
  if (tokens + specialTokens <= maxTokens) return [{ text: word, tokens }];
  const chars = Array.from(word);
  const half = Math.ceil(chars.length / 2);
  return [
    ...fitWord(chars.slice(0, half).join(''), countTokens),
    ...fitWord(chars.slice(half).join(''), countTokens),
  ];
}

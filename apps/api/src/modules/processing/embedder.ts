import { pipeline } from '@huggingface/transformers';

// ADR 0003 and docs/research/transformers-bge-small.md: CLS pooling as the model's authors
// specify, 8-bit weights for CPU hosts. Changing any part changes every Embedding.
const modelId = 'Xenova/bge-small-en-v1.5';

/** Recorded on each Version, so a later change can find what needs reprocessing. */
export const embeddingModel = `${modelId}:q8:cls`;

/** The model's input limit in tokens, [CLS] and [SEP] included. */
export const maxTokens = 512;

export interface Embedder {
  /** Tokens the model sees for this text, special tokens included. */
  countTokens(text: string): number;
  /** One normalized 384-number Embedding per text. */
  embed(texts: string[]): Promise<number[][]>;
}

let loading: Promise<Embedder> | undefined;

/** Loads the tokenizer and model once per process (the first call downloads them); a failed load is retried on the next call. */
export function loadEmbedder(): Promise<Embedder> {
  loading ??= load().catch((err: unknown) => {
    loading = undefined;
    throw err;
  });
  return loading;
}

async function load(): Promise<Embedder> {
  const extractor = await pipeline('feature-extraction', modelId, { dtype: 'q8' });
  return {
    // The pipeline's own tokenizer: the one that decides what the model sees.
    countTokens: (text) => extractor.tokenizer.encode(text).length,
    embed: async (texts) => {
      const output = await extractor(texts, { pooling: 'cls', normalize: true });
      return output.tolist() as number[][];
    },
  };
}

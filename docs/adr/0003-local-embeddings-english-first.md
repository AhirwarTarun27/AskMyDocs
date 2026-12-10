# Embeddings run locally with an English-first model

Embeddings are computed inside our own Node processes with transformers.js and bge-small-en-v1.5 (384 dimensions, 512-token input limit). It costs nothing, has no rate limit, and no third party sees document text in order to embed it. The alternative was a multilingual model (multilingual-e5-small), which supports about 100 languages but uses more memory and is likely weaker on English.

## Consequences

- Processing is CPU-bound and slow on free hosts; ADR 0010 measures it.
- Chunks must stay under 512 tokens or the model silently drops the rest.
- Each Version records the embedding model it was processed with, so a later model change can find what needs reprocessing.
- Retrieval for non-English documents is weaker; the README says so.
- Fallback if local embedding does not fit the host: Cloudflare Workers AI serves the same model on a free daily allowance, at the cost of sending Chunk text to Cloudflare.

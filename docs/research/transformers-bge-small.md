# transformers.js with bge-small-en-v1.5

- **Checked:** 2026-12-11, against `@huggingface/transformers` 4.3.2 (npm `latest`), model `Xenova/bge-small-en-v1.5`.
- **Sources:** transformers.js README, `docs/source/tutorials/node.md`, `src/pipelines/feature-extraction.js`, `src/utils/dtypes.js`, `src/tokenization_utils.js`, `src/env.js`; model cards for `BAAI/bge-small-en-v1.5` and `Xenova/bge-small-en-v1.5` on Hugging Face; npm registry.

## Findings

- **Package.** `@huggingface/transformers` (not the old `@xenova/transformers`). Runs ONNX models in Node through `onnxruntime-node`; it also pulls `sharp` for images.
- **Pipeline.** `const extractor = await pipeline('feature-extraction', 'Xenova/bge-small-en-v1.5', { dtype })`, then `await extractor(texts, { pooling, normalize: true })` returns a Tensor; `.tolist()` gives `number[][]`. Load the pipeline once per process and reuse it.
- **Model.** 384 dimensions, 512-token maximum input, 33.4M parameters (BAAI card).
- **Pooling: use `cls`.** The BAAI card (the model's authors) takes the first token ([CLS]) as the sentence embedding and L2-normalizes it. The Xenova card's example uses `mean`, which is not how the model was trained. The pipeline supports `pooling: 'cls'`.
- **Query prefix.** For retrieval queries the model's instruction is `Represent this sentence for searching relevant passages: `. For v1.5 it is optional (BAAI FAQ); passages never get it. Questions get it, Chunks do not (decided in #6; measured below, it changes little).
- **dtype.** On the default CPU device the default is `fp32` (`model.onnx`, 133 MB). `dtype: 'q8'` loads `model_quantized.onnx` (34 MB), with less memory and faster CPU inference, at a small quality cost.
- **Truncation.** The pipeline tokenizes with `truncation: true` and the tokenizer's `model_max_length`, so text past 512 tokens is cut silently (ADR 0003). The chunker must count tokens with the same tokenizer instead of relying on word counts.
- **Tokenizer.** `AutoTokenizer.from_pretrained('Xenova/bge-small-en-v1.5')`; `tokenizer.encode(text)` returns token ids including [CLS] (101) and [SEP]; `tokenizer.model_max_length` is 512. Verified 2026-12-11.
- **Counts add up.** The tokenizer splits on whitespace before WordPiece, so a text's token count is the sum of its words' counts (each without [CLS] and [SEP]) plus 2. Verified 2026-12-11 on punctuation, URLs, accents and Japanese; counting 50,000 words one at a time takes about 0.35 s.
- **Model files.** Downloaded from the Hugging Face Hub on first use and cached in `node_modules/@huggingface/transformers/.cache/` unless `env.cacheDir` is set. `env.allowRemoteModels = false` forbids downloads (load from `env.localModelPath` only).

## Gotchas

- Text without spaces (Japanese, Chinese, long runs joined by punctuation) can be one "word" over 512 tokens: the tokenizer reads each CJK character as a token. Verified 2026-12-11 with 960 Japanese characters in one Chunk; the chunker now cuts such a word into parts.
- npm 11 skips `onnxruntime-node`'s postinstall (allowScripts). Harmless on Windows: the CPU runtime ships in the package, and embedding with `q8` + `cls` worked without it (about 180 MB RSS for tokenizer plus model). Also verified in the `node:24-slim` worker image, embedding with networking off (2026-12-11).
- The first run downloads the model. The worker image downloads it at build time (`Dockerfile`, `worker` target), so a fresh container never fetches from the Hub.
- `onnxruntime-node` ships native binaries for every platform (about 290 MB in `node_modules`), so every image built from the shared install stage grows by that much. Slim it before hosting (ADR 0010).
- Changing pooling, dtype or model changes every vector. The Version records the model it was embedded with (ADR 0003); record dtype and pooling in that name too, e.g. `Xenova/bge-small-en-v1.5:q8:cls`.

## Relevance threshold (measured 2026-12-11, #6)

Cosine similarity of a Question to its best passage, q8 model with CLS pooling, over four short passages (lease, warranty, photosynthesis):

| Question | Without prefix | With prefix |
|---|---|---|
| Answerable (5) | 0.716 to 0.835 | 0.711 to 0.810 |
| Off-topic (4) | 0.381 to 0.471 | 0.371 to 0.462 |
| On-topic, not answered ("Can my landlord keep a pet?") | 0.636 | 0.613 |

Live check, same day: a terse Question with one rare keyword ("Is limescale covered?") scored 0.535 against the page that answers it ("Does the warranty cover limescale?": 0.703), so 0.6 refused an answerable Question.

Default threshold 0.5 (`RELEVANCE_THRESHOLD`). The threshold only decides whether Groq is called; the citation check decides what is shown. A Question that passes the threshold but has no answer still ends as the Not-Found Answer, so err low: a missed answer is worse than a wasted call. Clearly off-topic Questions (0.37 to 0.47) still never reach Groq. Retune with the Evaluation Set (phase 2).

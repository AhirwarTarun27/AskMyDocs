# Groq writes Answers through our own pipeline; our code verifies every Citation

Answers come from a free-tier Groq model: the strongest production model on Groq's live list, with a second model as backup when the first is rate-limited. A free model can name a source that does not say what it claims, and "a wrong answer is worse than no answer". So the model must quote the exact sentence it relied on for each claim, and our code shows a Citation only when that quote appears word-for-word (after whitespace normalization) in the cited Chunk. When Retrieval finds nothing above the relevance threshold, the model is not called; when no Citation verifies, the user gets the Not-Found Answer.

The whole pipeline (Processing, Retrieval, prompting, the citation check) is our own code on top of the Groq SDK, Drizzle and transformers.js. The brief asks us to build the product ourselves, and these rules must be explainable and testable. Official starters (`create-next-app`, a plain Express setup, shadcn/ui components) are scaffolding, so they are allowed.

## Considered Options

- Claude's Citations API, which checks quoted spans server-side: paid (ADR 0002).
- Trusting model-written `[1]` markers: nothing checks them.
- A RAG framework (LangChain, LlamaIndex) or a "chat with your docs" starter: faster to wire up, but it hides the steps these rules live in, and the brief rules out ready-made products.

## Consequences

- A Verified Citation proves the quoted text exists in the Document, not that the Answer reasons correctly from it. Listed as a risk.
- Groq's free limits (third-party figures: about 8,000 tokens a minute and 200,000 a day per model) cap each Question at about 5 Chunks and make per-User rate limits necessary.
- Document text is untrusted: it is passed as delimited data, the model has no tools, and Answers render as text or markdown with HTML disabled.
- Groq keeps no inference data by default but may log requests for up to 30 days for abuse checks; Zero Data Retention is switched on in the Groq console.

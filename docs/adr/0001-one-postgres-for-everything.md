# One Postgres database holds everything, vectors included

Users, sessions, Documents, Versions, Chunks, Embeddings (pgvector), Chat History and the processing job queue all live in one Postgres database. Owner scoping, Version swaps and deletes each become a single transaction with foreign-key cascades, so nothing can be left behind in a second store. Those are the three behaviors the brief's users care most about.

## Considered Options

- A dedicated vector database (Pinecone, Qdrant, Cloudflare Vectorize): a second store to keep in sync on every Version swap and every delete.
- Object storage for files (S3, R2): not needed, because files are not kept (ADR 0007).

## Consequences

- pgvector's performance and free-tier Postgres storage (about 1 GB on Neon) cap the scale. Enough for a first version.

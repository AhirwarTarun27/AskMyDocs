# Drizzle with pgvector

- **Checked:** 2026-12-10, against drizzle-orm 0.45.4, drizzle-kit 0.31.11, pg 8.23.1, Docker image `pgvector/pgvector:pg17` (pgvector 1.0.0).
- **Sources:** Drizzle docs (guides/vector-similarity-search, pg/extensions), pgvector README and configuration docs, npm registry, Docker Hub tags.

## Findings

- **Versions.** drizzle-orm's stable line is 0.45; the 1.0 line is still beta on npm. Use stable. Driver: `pg` (node-postgres).
- **Column.** `vector('embedding', { dimensions: 384 })` from `drizzle-orm/pg-core` (384 is bge-small-en-v1.5, ADR 0003).
- **Index.** HNSW with cosine distance: `index('...').using('hnsw', table.embedding.op('vector_cosine_ops'))`, in the table's extra-config callback, which returns an array.
- **Query.** `cosineDistance(column, queryVector)` from `drizzle-orm`; similarity is `1 - distance`. Order by distance ascending (or similarity descending) and `limit`.
- **Extension.** Drizzle does not create the `vector` extension. Put `CREATE EXTENSION IF NOT EXISTS vector;` in a custom migration (`drizzle-kit generate --custom`) that runs before the first table using `vector`.
- **Docker image.** `pgvector/pgvector` publishes `pg15` to `pg19` tags; `pg17` carries pgvector 1.0.0.

## Gotchas

- **Filtered search can return fewer rows than `LIMIT`.** Retrieval filters by owner and Ready Latest Version, and an HNSW scan visits a limited number of tuples. pgvector 1.0 turns on iterative scans by default (`hnsw.iterative_scan = strict_order`); before 1.0 you must `SET` it yourself. If results still come up short, raise `hnsw.max_scan_tuples` or `hnsw.scan_mem_multiplier`, scoped with `SET LOCAL` inside a transaction.
- **The hosted database may run an older pgvector.** Check the host's pgvector version at deploy (Phase 2). If it is below 1.0, set `hnsw.iterative_scan` explicitly.
- **Identical vectors break HNSW test data.** Hundreds of copies of one Embedding left a row unreachable, so a search returned nothing even with iterative scans on. Give test copies a tiny random offset (`modules/ask/ask.test.ts`).
- **NULL and zero vectors are not indexed** (zero vectors only for cosine distance). Every stored Chunk must have its Embedding.
- **Postgres major version.** Use the same major version locally and on the host. `pg17` is chosen as the version most free hosts support; confirm when picking the host.

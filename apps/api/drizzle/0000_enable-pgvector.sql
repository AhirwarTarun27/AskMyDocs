-- Drizzle does not create extensions; Embeddings need pgvector before any table uses the vector type.
CREATE EXTENSION IF NOT EXISTS vector;

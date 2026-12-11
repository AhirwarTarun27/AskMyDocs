import { sql } from 'drizzle-orm';
import {
  bigint,
  check,
  customType,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  unique,
  vector,
} from 'drizzle-orm/pg-core';
import { user } from './auth-schema';

export * from './auth-schema';

const bytea = customType<{ data: Buffer }>({ dataType: () => 'bytea' });

export const versionStatuses = ['queued', 'processing', 'ready', 'failed'] as const;
export type VersionStatus = (typeof versionStatuses)[number];

/** A Document a User uploaded, across all its Versions. */
export const document = pgTable(
  'document',
  {
    id: bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('document_user_id_idx').on(table.userId)],
);

/** One uploaded file of a Document. The newest Version is the Latest Version. */
export const version = pgTable(
  'version',
  {
    id: bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
    documentId: bigint('document_id', { mode: 'number' })
      .notNull()
      .references(() => document.id, { onDelete: 'cascade' }),
    status: text('status', { enum: versionStatuses }).notNull().default('queued'),
    failureReason: text('failure_reason'),
    fileName: text('file_name').notNull(),
    sizeBytes: integer('size_bytes').notNull(),
    pageCount: integer('page_count').notNull(),
    embeddingModel: text('embedding_model'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    index('version_document_id_idx').on(table.documentId),
    check(
      'version_status_check',
      sql.raw(`${table.status.name} in (${versionStatuses.map((s) => `'${s}'`).join(', ')})`),
    ),
  ],
);

/** A Version's uploaded bytes, held only until Processing ends (ADR 0007). */
export const versionFile = pgTable('version_file', {
  versionId: bigint('version_id', { mode: 'number' })
    .primaryKey()
    .references(() => version.id, { onDelete: 'cascade' }),
  bytes: bytea('bytes').notNull(),
});

/** A passage of a Version's text from one page, with its Embedding. */
export const chunk = pgTable(
  'chunk',
  {
    id: bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
    versionId: bigint('version_id', { mode: 'number' })
      .notNull()
      .references(() => version.id, { onDelete: 'cascade' }),
    position: integer('position').notNull(),
    page: integer('page').notNull(),
    text: text('text').notNull(),
    tokenCount: integer('token_count').notNull(),
    embedding: vector('embedding', { dimensions: 384 }).notNull(),
  },
  (table) => [
    // Leads with version_id, so it also serves the foreign key.
    unique('chunk_version_id_position_unique').on(table.versionId, table.position),
    index('chunk_embedding_idx').using('hnsw', table.embedding.op('vector_cosine_ops')),
  ],
);

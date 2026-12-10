# ChatWithDocs

People upload their own documents and ask questions answered only from them, with checked citations.

## Documents

**Document**:
Something a User uploaded and refers to by name, across all its Versions. The unit a User lists, updates and deletes.
_Avoid_: file, upload, source

**Version**:
One uploaded file of a Document. Every Document has at least one; the newest is its Latest Version.
_Avoid_: revision, copy

**Latest Version**:
The most recently uploaded Version of a Document. The only Version allowed to answer, and only once Ready.
_Avoid_: current version, active version

**Version Status**:
Where a Version is in Processing: Queued, Processing, Ready or Failed.
_Avoid_: state

**Updating**:
A Document whose Latest Version is not Ready yet while an earlier Version was. It answers nothing until the Latest Version is Ready.

**Processing**:
Turning an uploaded Version into Chunks and Embeddings.
_Avoid_: ingestion, indexing

**Chunk**:
A passage of a Version's text, small enough to embed, that keeps its page number and section heading. A table stays in one Chunk unless it must be split by rows.
_Avoid_: segment, passage, node

**Embedding**:
The vector that represents a Chunk's meaning, used to find Chunks related to a Question.
_Avoid_: vector (in prose)

## Asking

**Question**:
What a User asks, in plain language.
_Avoid_: query, prompt

**Retrieval**:
Finding the Chunks most relevant to a Question, among the Ready Latest Versions the User owns.
_Avoid_: search, lookup

**Answer**:
The reply to a Question, written only from retrieved Chunks.
_Avoid_: response, completion

**Citation**:
The link from part of an Answer to the Chunk it relied on, carrying an exact quote from that Chunk. Verified when the quote appears word-for-word in the Chunk; only Verified Citations are shown.
_Avoid_: source, reference

**Not-Found Answer**:
The reply when Retrieval finds nothing relevant enough or no Citation verifies. It says the Documents do not contain the answer.
_Avoid_: fallback, refusal

**Tombstone**:
What an Answer becomes when a Document it cited is deleted: the Question stays, the Answer text and Citations are removed.
_Avoid_: redacted answer

**Chat History**:
A User's saved Questions and Answers.

## People

**User**:
A person with an account. Owns Documents and Chat History, and is the only one who can see anything derived from them.
_Avoid_: account, customer, tenant

## Quality

**Evaluation Set**:
Questions with known answers, including some whose answer is in no Document, used to measure Retrieval and Answers.
_Avoid_: golden set, benchmark

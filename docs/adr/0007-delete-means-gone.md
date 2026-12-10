# Delete means gone, and uploaded files are not kept

An uploaded file's bytes are held in Postgres only until its Version finishes Processing; then they are deleted and only the extracted text, Chunks and Embeddings remain. Less data held means less to leak and less to delete, and it fits free Postgres storage.

Deleting a Document deletes, in one transaction, its Versions, Chunks, Embeddings and any file bytes still held. Citations pointing into it are deleted, and the Answers that used them become Tombstones: the Question stays, the Answer text goes, because an Answer can repeat the deleted content in its own words. Deleting an account cascades to everything the User owns. Logs hold only ids, counts and timings, so they never need purging.

## Considered Options

- Keeping originals in object storage: enables download and an in-page PDF viewer, but adds a second store to delete from.
- Deleting the whole Chat History entry: loses the user's record of what they asked.
- Keeping the Answer and removing only its Citations: leaks the deleted Document's content.

## Consequences

- No "download original" and no in-page PDF viewer; Citations show the quote and page number instead. Reprocessing a Version needs a new upload.
- Outside our control, and listed in the README risks: Groq may keep request logs for up to 30 days unless Zero Data Retention is on, and the hosted database's backups keep data until they expire.

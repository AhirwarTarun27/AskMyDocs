# Only a Document's Latest Version answers

A Document has one or more Versions. Only the Latest Version may answer, and only once it is Ready. While a new Version is Processing, the Document is Updating and answers nothing, rather than answering from the old Version: the user who uploaded it already considers the old one wrong. When the new Version becomes Ready, the previous Version's Chunks and Embeddings are deleted in the same transaction as the swap. If the new Version fails, the user sees why and can retry or go back to the previous Version.

A file uploaded with the same name as an existing Document prompts "Is this a new version of X?", and a file identical to one already uploaded (same content hash) is rejected as a duplicate, so a user cannot end up with two Documents answering from different versions by accident.

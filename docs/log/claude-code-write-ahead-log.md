# claude-code-write-ahead-log (#385)

- New topic 60, Write-Ahead Log, after Isolation Levels (94 topics). Topics after it move down one number.
- The figure keeps memory, the log on disk and the table on disk apart. The reader can cut the power at any step, with the log on, with a checkpoint, or with the log off, and recovery is worked out from what is on disk.
- Atomicity, Concurrency, Isolation Levels and Replication each gained one link to it. The first three now say the chapter has four topics on transactions.

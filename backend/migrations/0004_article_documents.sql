CREATE TABLE article_documents (
 content_id TEXT PRIMARY KEY REFERENCES videos(id) ON DELETE CASCADE,
 body TEXT NOT NULL,
 truncated INTEGER NOT NULL DEFAULT 0 CHECK(truncated IN (0,1))
);

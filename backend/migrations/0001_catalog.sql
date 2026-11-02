PRAGMA foreign_keys = ON;
CREATE TABLE creators (id TEXT PRIMARY KEY, provider TEXT NOT NULL, name TEXT NOT NULL, subscribers INTEGER CHECK(subscribers >= 0), refreshed_at TEXT NOT NULL);
CREATE TABLE videos (
 id TEXT PRIMARY KEY, provider TEXT NOT NULL, external_id TEXT NOT NULL, url TEXT NOT NULL,
 title TEXT NOT NULL, description TEXT NOT NULL DEFAULT '', creator_id TEXT NOT NULL REFERENCES creators(id),
 thumbnail TEXT, published_at TEXT, duration INTEGER CHECK(duration >= 0), depth REAL CHECK(depth BETWEEN 0 AND 1),
 format TEXT, summary TEXT, estimates TEXT NOT NULL DEFAULT '[]', prerequisites TEXT NOT NULL DEFAULT '[]',
 fetched_at TEXT NOT NULL, UNIQUE(provider,external_id)
);
CREATE INDEX videos_creator ON videos(creator_id);
CREATE INDEX videos_published ON videos(published_at);
CREATE TABLE topics (id TEXT PRIMARY KEY, name TEXT NOT NULL UNIQUE);
CREATE TABLE video_topics (video_id TEXT NOT NULL REFERENCES videos(id) ON DELETE CASCADE, topic_id TEXT NOT NULL REFERENCES topics(id), PRIMARY KEY(video_id,topic_id));
CREATE INDEX video_topics_topic ON video_topics(topic_id,video_id);
CREATE TABLE provenance (video_id TEXT NOT NULL REFERENCES videos(id) ON DELETE CASCADE, source TEXT NOT NULL, url TEXT NOT NULL, observed_at TEXT NOT NULL, PRIMARY KEY(video_id,source,url));
CREATE TABLE community_endorsements (video_id TEXT NOT NULL REFERENCES videos(id) ON DELETE CASCADE, source TEXT NOT NULL, url TEXT NOT NULL, points INTEGER, observed_at TEXT NOT NULL, PRIMARY KEY(video_id,url));
CREATE TABLE concepts (id TEXT PRIMARY KEY, name TEXT NOT NULL, description TEXT NOT NULL, provenance TEXT NOT NULL, confidence REAL NOT NULL CHECK(confidence BETWEEN 0 AND 1));
CREATE TABLE concept_relationships (source_id TEXT NOT NULL REFERENCES concepts(id), target_id TEXT NOT NULL REFERENCES concepts(id), kind TEXT NOT NULL CHECK(kind IN ('prerequisite','related')), provenance TEXT NOT NULL, confidence REAL NOT NULL, PRIMARY KEY(source_id,target_id,kind));
CREATE TABLE video_concepts (video_id TEXT NOT NULL REFERENCES videos(id) ON DELETE CASCADE, concept_id TEXT NOT NULL REFERENCES concepts(id), PRIMARY KEY(video_id,concept_id));
CREATE TABLE embeddings (video_id TEXT PRIMARY KEY REFERENCES videos(id) ON DELETE CASCADE, model TEXT NOT NULL, vector TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE enrichment_jobs (id TEXT PRIMARY KEY, video_id TEXT NOT NULL REFERENCES videos(id) ON DELETE CASCADE, status TEXT NOT NULL DEFAULT 'pending', attempts INTEGER NOT NULL DEFAULT 0, error TEXT, updated_at TEXT NOT NULL);
CREATE INDEX jobs_pending ON enrichment_jobs(status,attempts);
CREATE TABLE recommendation_explanations (id TEXT PRIMARY KEY, algorithm_version TEXT NOT NULL, payload TEXT NOT NULL, created_at TEXT NOT NULL);
CREATE TABLE ingestion_runs (id TEXT PRIMARY KEY, source TEXT NOT NULL, status TEXT NOT NULL, imported INTEGER NOT NULL DEFAULT 0, error TEXT, started_at TEXT NOT NULL, completed_at TEXT);
CREATE TABLE source_cache (cache_key TEXT PRIMARY KEY, payload TEXT NOT NULL, expires_at INTEGER NOT NULL);
CREATE VIRTUAL TABLE video_search USING fts5(video_id UNINDEXED,title,description);
CREATE TRIGGER video_insert AFTER INSERT ON videos BEGIN INSERT INTO video_search(video_id,title,description) VALUES(new.id,new.title,new.description); END;
CREATE TRIGGER video_update AFTER UPDATE ON videos BEGIN DELETE FROM video_search WHERE video_id=old.id; INSERT INTO video_search(video_id,title,description) VALUES(new.id,new.title,new.description); END;
CREATE TRIGGER video_delete AFTER DELETE ON videos BEGIN DELETE FROM video_search WHERE video_id=old.id; END;

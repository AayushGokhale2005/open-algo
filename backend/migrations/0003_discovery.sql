ALTER TABLE videos ADD COLUMN content_kind TEXT NOT NULL DEFAULT 'video' CHECK(content_kind IN ('video','article','course','paper','repository','podcast'));
ALTER TABLE videos ADD COLUMN source_label TEXT;
CREATE INDEX content_kind_source ON videos(content_kind,provider);
CREATE TABLE discovery_refreshes (
 source_key TEXT PRIMARY KEY,
 status TEXT NOT NULL DEFAULT 'idle',
 lease_until INTEGER NOT NULL DEFAULT 0,
 next_refresh_at INTEGER NOT NULL DEFAULT 0,
 completed_at TEXT,
 error TEXT,
 imported INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE catalog_state (id INTEGER PRIMARY KEY CHECK(id=1),revision INTEGER NOT NULL DEFAULT 0);
INSERT INTO catalog_state VALUES(1,0);
CREATE TRIGGER catalog_revision_insert AFTER INSERT ON videos BEGIN UPDATE catalog_state SET revision=revision+1 WHERE id=1; END;
CREATE TRIGGER catalog_revision_update AFTER UPDATE ON videos BEGIN UPDATE catalog_state SET revision=revision+1 WHERE id=1; END;
CREATE TRIGGER catalog_revision_delete AFTER DELETE ON videos BEGIN UPDATE catalog_state SET revision=revision+1 WHERE id=1; END;

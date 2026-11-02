CREATE TABLE youtube_search_budget (day TEXT PRIMARY KEY,calls INTEGER NOT NULL DEFAULT 0);
CREATE TABLE youtube_search_pages (source_key TEXT PRIMARY KEY,next_page TEXT,page_count INTEGER NOT NULL DEFAULT 0);

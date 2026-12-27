-- English captions of YouTube videos opened in Dev English.
-- YouTube gives none to the deployed site, so the app on the learner's machine stores them here for it.

CREATE TABLE IF NOT EXISTS dev_english_transcripts (
  video_id TEXT PRIMARY KEY CHECK (video_id ~ '^[A-Za-z0-9_-]{11}$'),
  title TEXT NOT NULL DEFAULT '',
  author TEXT NOT NULL DEFAULT '',
  duration INTEGER NOT NULL DEFAULT 0,
  source TEXT NOT NULL CHECK (source IN ('manual', 'auto')),
  lines JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- No policies on purpose: only the server, which uses the service role key, reads and writes this table.
ALTER TABLE dev_english_transcripts ENABLE ROW LEVEL SECURITY;

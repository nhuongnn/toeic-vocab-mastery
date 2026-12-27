-- What the daily caption job did with each video, so it neither repeats hopeless videos nor exceeds its daily share.
CREATE TABLE IF NOT EXISTS dev_english_caption_jobs (
  video_id TEXT PRIMARY KEY CHECK (video_id ~ '^[A-Za-z0-9_-]{11}$'),
  status TEXT NOT NULL CHECK (status IN ('running', 'done', 'failed', 'skipped')),
  attempts INTEGER NOT NULL DEFAULT 1,
  -- Length of the video when AI wrote the captions, 0 when YouTube gave them.
  ai_seconds INTEGER NOT NULL DEFAULT 0,
  reason TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- No policies on purpose: only the server, which uses the service role key, reads and writes this table.
ALTER TABLE dev_english_caption_jobs ENABLE ROW LEVEL SECURITY;

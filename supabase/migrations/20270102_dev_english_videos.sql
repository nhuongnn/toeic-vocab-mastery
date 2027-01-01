-- Videos of the YouTube channels in Dev English, kept whenever the list of a channel is read, and shared by all learners.
-- YouTube only lists the newest 15 or so of a channel. Those that leave its list stay here.

CREATE TABLE IF NOT EXISTS dev_english_videos (
  video_id TEXT PRIMARY KEY CHECK (video_id ~ '^[A-Za-z0-9_-]{11}$'),
  channel_id TEXT NOT NULL CHECK (channel_id ~ '^UC[A-Za-z0-9_-]{22}$'),
  url TEXT GENERATED ALWAYS AS ('https://www.youtube.com/watch?v=' || video_id) STORED,
  title TEXT NOT NULL,
  author TEXT NOT NULL DEFAULT '',
  published_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS dev_english_videos_listed ON dev_english_videos (channel_id, published_at DESC, video_id);

-- No policies on purpose: only the server, which uses the service role key, reads and writes this table.
ALTER TABLE dev_english_videos ENABLE ROW LEVEL SECURITY;

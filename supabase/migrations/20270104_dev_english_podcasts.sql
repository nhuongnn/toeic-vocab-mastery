-- Captions of podcast episodes in Dev English, written by Whisper when a learner asks for them, and shared by all.
-- An episode is written down a few minutes at a time, so a row can hold its first part only.

CREATE TABLE IF NOT EXISTS dev_english_podcast_transcripts (
  -- "<show>/<episode>", see src/lib/dev-english/podcast/episodes.ts.
  episode_id TEXT PRIMARY KEY CHECK (episode_id ~ '^[a-z]+/[A-Za-z0-9-]{1,81}$'),
  title TEXT NOT NULL,
  show TEXT NOT NULL,
  audio_url TEXT NOT NULL,
  duration INTEGER NOT NULL DEFAULT 0,
  lines JSONB NOT NULL DEFAULT '[]',
  -- Where the next part starts in the sound file, in bytes and in seconds.
  next_byte BIGINT NOT NULL DEFAULT 0,
  next_time DOUBLE PRECISION NOT NULL DEFAULT 0,
  done BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- No policies on purpose: only the server, which uses the service role key, reads and writes this table.
ALTER TABLE dev_english_podcast_transcripts ENABLE ROW LEVEL SECURITY;

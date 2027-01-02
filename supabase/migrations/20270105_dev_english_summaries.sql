-- Summaries of videos and podcast episodes in Dev English, written by AI when a learner asks, and shared by all.

CREATE TABLE IF NOT EXISTS dev_english_summaries (
  -- YouTube id, or "<show>/<episode>" for a podcast.
  source_id TEXT NOT NULL CHECK (length(source_id) <= 120),
  -- Times of the part, such as "65.3-130.25", or "whole". A row of its own for each, so two learners never undo each other.
  part TEXT NOT NULL CHECK (part ~ '^(whole|[0-9.]+-[0-9.]+)$' AND length(part) <= 60),
  en TEXT NOT NULL,
  vi TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (source_id, part)
);

-- No policies on purpose: only the server, which uses the service role key, reads and writes this table.
ALTER TABLE dev_english_summaries ENABLE ROW LEVEL SECURITY;

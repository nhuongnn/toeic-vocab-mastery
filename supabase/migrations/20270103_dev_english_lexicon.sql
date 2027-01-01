-- The English that comes back often in the videos and blog articles of Dev English, kept up to date by an hourly job
-- (src/lib/dev-english/lexicon/job.ts) and shared by all learners.

-- What was found in each video and article.
CREATE TABLE IF NOT EXISTS dev_english_lexicon_sources (
  -- "video:<YouTube id>" or "blog:<address>".
  source_id TEXT PRIMARY KEY CHECK (length(source_id) <= 2100),
  kind TEXT NOT NULL CHECK (kind IN ('video', 'blog')),
  title TEXT NOT NULL DEFAULT '',
  author TEXT NOT NULL DEFAULT '',
  url TEXT NOT NULL,
  blog_id TEXT NOT NULL DEFAULT '',
  published_at TIMESTAMPTZ,
  -- Which version of the list was looked for.
  list_version TEXT NOT NULL DEFAULT '',
  -- From the id of an entry to how often it occurs, and to one sentence. Articles keep only a few sentences.
  counts JSONB NOT NULL DEFAULT '{}',
  examples JSONB NOT NULL DEFAULT '{}',
  -- Failed readings since the last good one.
  tries INTEGER NOT NULL DEFAULT 0,
  -- Of the last good reading. Empty when there was none.
  scanned_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Entries added to the starting list, which is in src/data/dev-english/lexicon.ts.
CREATE TABLE IF NOT EXISTS dev_english_lexicon_entries (
  id TEXT PRIMARY KEY CHECK (id ~ '^[a-z0-9-]{1,120}$'),
  kind TEXT NOT NULL CHECK (kind IN ('word', 'phrase', 'pattern', 'grammar')),
  title TEXT NOT NULL,
  meaning_vi TEXT NOT NULL,
  use_vi TEXT NOT NULL,
  -- Regex source that finds it.
  match TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- One row for each day on which AI was asked for new entries, with what it was offered, so that nothing is offered twice.
CREATE TABLE IF NOT EXISTS dev_english_lexicon_runs (
  day DATE PRIMARY KEY,
  offered JSONB NOT NULL DEFAULT '[]',
  added INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- No policies on purpose: only the server, which uses the service role key, reads and writes these tables.
ALTER TABLE dev_english_lexicon_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE dev_english_lexicon_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE dev_english_lexicon_runs ENABLE ROW LEVEL SECURITY;

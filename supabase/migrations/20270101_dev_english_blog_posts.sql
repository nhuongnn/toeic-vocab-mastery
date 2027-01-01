-- Posts of the engineering blogs, kept whenever a list is read from a blog, and shared by all learners.
-- The original text is not kept: only its address and what the AI wrote, added when a learner first asks for it.

CREATE TABLE IF NOT EXISTS dev_english_blog_posts (
  -- Where the list was read from: see src/data/dev-english/blogs.ts. Part of the key, so that one
  -- blog cannot change the posts of another.
  blog_id TEXT NOT NULL CHECK (length(blog_id) <= 1000),
  url TEXT NOT NULL CHECK (length(url) <= 2000),
  title TEXT NOT NULL,
  excerpt TEXT NOT NULL DEFAULT '',
  published_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  -- Posts without a date are listed by when they were first seen.
  listed_at TIMESTAMPTZ GENERATED ALWAYS AS (COALESCE(published_at, created_at)) STORED,
  -- The order of the blocks. Text is only a SHA-256 hash here. Code and image addresses are kept, as they are not translated.
  outline JSONB,
  -- From the hash of a text to its Vietnamese.
  translation JSONB,
  summary JSONB,
  study JSONB,
  PRIMARY KEY (blog_id, url)
);

CREATE INDEX IF NOT EXISTS dev_english_blog_posts_listed ON dev_english_blog_posts (blog_id, listed_at DESC, url);

-- No policies on purpose: only the server, which uses the service role key, reads and writes this table.
ALTER TABLE dev_english_blog_posts ENABLE ROW LEVEL SECURITY;

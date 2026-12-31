-- Blog articles that signed-in learners chose to keep, with the translation, summary, study list and talk with AI.
-- `id` is the address of the article, or "pasted:…" for a pasted one without an address.

CREATE TABLE IF NOT EXISTS dev_english_articles (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  id TEXT NOT NULL CHECK (length(id) <= 2000),
  -- For the list, so that it does not have to load whole articles.
  blog_id TEXT NOT NULL DEFAULT '',
  title TEXT NOT NULL,
  site TEXT NOT NULL DEFAULT '',
  saved_at TIMESTAMPTZ NOT NULL,
  data JSONB NOT NULL,
  PRIMARY KEY (user_id, id)
);

ALTER TABLE dev_english_articles ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'dev_english_articles' AND policyname = 'Learners manage their own saved articles') THEN
    CREATE POLICY "Learners manage their own saved articles" ON dev_english_articles
      FOR ALL TO authenticated USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id);
  END IF;
END $$;

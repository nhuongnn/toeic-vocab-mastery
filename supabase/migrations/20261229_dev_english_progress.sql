-- Dev English progress of signed-in learners, one row each.
-- `revision` lets a device notice that another one saved in between, so neither overwrites the other.

CREATE TABLE IF NOT EXISTS dev_english_progress (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  data JSONB NOT NULL,
  revision INTEGER NOT NULL DEFAULT 1,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE dev_english_progress ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'dev_english_progress' AND policyname = 'Learners read their own dev progress') THEN
    CREATE POLICY "Learners read their own dev progress" ON dev_english_progress
      FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'dev_english_progress' AND policyname = 'Learners add their own dev progress') THEN
    CREATE POLICY "Learners add their own dev progress" ON dev_english_progress
      FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = user_id);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'dev_english_progress' AND policyname = 'Learners change their own dev progress') THEN
    CREATE POLICY "Learners change their own dev progress" ON dev_english_progress
      FOR UPDATE TO authenticated USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id);
  END IF;
END $$;

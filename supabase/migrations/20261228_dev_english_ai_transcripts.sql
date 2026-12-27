-- Captions written by Gemini, for videos whose captions YouTube does not give to the deployed site.
ALTER TABLE dev_english_transcripts DROP CONSTRAINT IF EXISTS dev_english_transcripts_source_check;
ALTER TABLE dev_english_transcripts
  ADD CONSTRAINT dev_english_transcripts_source_check CHECK (source IN ('manual', 'auto', 'ai'));

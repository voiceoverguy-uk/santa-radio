-- Additive release migration: retain existing contacts, invitations and ballots.
ALTER TABLE christmas_contenders_entries
  ADD COLUMN IF NOT EXISTS reminder_state text NOT NULL DEFAULT 'ready' CHECK (reminder_state IN ('ready','sending','sent','unknown')),
  ADD COLUMN IF NOT EXISTS reminder_sent_at timestamptz,
  ADD COLUMN IF NOT EXISTS reminder_attempt_id uuid,
  ADD COLUMN IF NOT EXISTS reminder_count integer NOT NULL DEFAULT 0 CHECK (reminder_count >= 0);

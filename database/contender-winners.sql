-- Preserve the decision even if the original listing is later retired.
CREATE TABLE IF NOT EXISTS christmas_contenders_winners (
  competition text NOT NULL,
  entry_id text NOT NULL,
  artist text NOT NULL,
  title text NOT NULL,
  confirmed_votes integer NOT NULL CHECK (confirmed_votes >= 0),
  selected_at timestamptz NOT NULL DEFAULT now(),
  withdrawn_at timestamptz,
  PRIMARY KEY (competition, entry_id)
);

ALTER TABLE christmas_contenders_winners
  ADD COLUMN IF NOT EXISTS email_state text NOT NULL DEFAULT 'unsent'
    CHECK (email_state IN ('unsent','sending','sent','failed','unknown')),
  ADD COLUMN IF NOT EXISTS email_sent_at timestamptz,
  ADD COLUMN IF NOT EXISTS email_message_id text;

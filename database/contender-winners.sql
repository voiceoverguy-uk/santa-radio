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

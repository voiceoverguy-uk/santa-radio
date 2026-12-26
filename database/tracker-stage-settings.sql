-- Run once against Santa Radio's production Neon database before enabling the editor.
-- One shared, versioned schedule for all years; delivery window is immutable in code.
CREATE TABLE IF NOT EXISTS santa_tracker_stage_settings (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton = true),
  settings jsonb NOT NULL DEFAULT '{}'::jsonb,
  revision bigint NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO santa_tracker_stage_settings (singleton, settings)
VALUES (true, '{}'::jsonb) ON CONFLICT (singleton) DO NOTHING;

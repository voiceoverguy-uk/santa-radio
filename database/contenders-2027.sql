-- Preserve every 2026 row and never overwrite dates subsequently set by staff.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM christmas_contenders_settings WHERE competition='christmas-contenders-2027') THEN
    ALTER TABLE christmas_contenders_settings
      DROP CONSTRAINT IF EXISTS christmas_contenders_settings_competition_check;
    ALTER TABLE christmas_contenders_settings
      ADD CONSTRAINT christmas_contenders_settings_competition_check
      CHECK (competition IN ('christmas-contenders-2026','christmas-contenders-2027'));
    INSERT INTO christmas_contenders_settings (competition,settings)
    VALUES ('christmas-contenders-2027',
      '{"opensAt":"2027-09-30T23:00:00.000Z","closesAt":null,"availability":"scheduled","submissionCutoff":null,"demoAvailability":"closed","repeatDemo":false}'::jsonb)
    ON CONFLICT (competition) DO NOTHING;
  END IF;
END $$;

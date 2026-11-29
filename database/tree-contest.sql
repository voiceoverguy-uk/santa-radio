BEGIN;
CREATE TABLE IF NOT EXISTS tree_contest_settings (
 competition text PRIMARY KEY, settings jsonb NOT NULL
);
INSERT INTO tree_contest_settings VALUES ('tree-mendous-2026', '{"availability":"closed","opensAt":"2026-12-01T00:00:00Z","closesAt":"2026-12-23T20:00:00Z","submissionsOpen":false,"submissionCutoff":"2026-12-23T18:00:00Z","winnerId":null}') ON CONFLICT DO NOTHING;
CREATE TABLE IF NOT EXISTS tree_contest_entries (
 competition text NOT NULL REFERENCES tree_contest_settings(competition),
 id text NOT NULL, mode text NOT NULL DEFAULT 'live' CHECK(mode='live'),
 artist text NOT NULL CHECK(length(artist) BETWEEN 1 AND 80),
 title text NOT NULL CHECK(length(title) BETWEEN 1 AND 100),
 email text NOT NULL, artwork text NOT NULL, location text NOT NULL DEFAULT '' CHECK(length(location)<=100),
 email_verified boolean NOT NULL DEFAULT false, email_code_hash text, email_code_expires timestamptz,
 email_code_attempts integer NOT NULL DEFAULT 0 CHECK(email_code_attempts BETWEEN 0 AND 5),
 approved boolean NOT NULL DEFAULT false, rejected boolean NOT NULL DEFAULT false,
 created_at timestamptz NOT NULL DEFAULT now(),
 consent_version text NOT NULL DEFAULT 'trees-only-2026-v1',
 CHECK(NOT approved OR email_verified),
 PRIMARY KEY(competition,mode,id), UNIQUE(competition,id)
);
CREATE TABLE IF NOT EXISTS tree_contest_ballots (
 id uuid PRIMARY KEY, competition text NOT NULL, mode text NOT NULL DEFAULT 'live',
 voter_key text NOT NULL CHECK(length(voter_key)=64), entry_id text NOT NULL,
 state text NOT NULL CHECK(state IN ('confirmed','invalidated')),
 expires_at timestamptz NOT NULL, confirmed_at timestamptz,
 UNIQUE(competition,mode,voter_key),
 FOREIGN KEY(competition,mode,entry_id) REFERENCES tree_contest_entries(competition,mode,id)
);
CREATE TABLE IF NOT EXISTS tree_contest_verifications (
 id uuid PRIMARY KEY, competition text NOT NULL, voter_key text NOT NULL CHECK(length(voter_key)=64),
 entry_id text NOT NULL, mode text NOT NULL DEFAULT 'live' CHECK(mode='live'),
 code_hash text NOT NULL CHECK(length(code_hash)=64), expires_at timestamptz NOT NULL,
 attempts integer NOT NULL DEFAULT 0 CHECK(attempts BETWEEN 0 AND 5),
 FOREIGN KEY(competition,mode,entry_id) REFERENCES tree_contest_entries(competition,mode,id)
);
CREATE INDEX IF NOT EXISTS tree_contest_verification_expiry ON tree_contest_verifications(expires_at);
CREATE TABLE IF NOT EXISTS tree_contest_consents (
 competition text NOT NULL, voter_key text NOT NULL, source text NOT NULL, wording text NOT NULL,
 consented_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(competition,voter_key)
);
COMMIT;

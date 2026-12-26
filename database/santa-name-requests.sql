-- Additive schema applied by scripts/migrate-name-requests.mjs during production builds.
CREATE TABLE IF NOT EXISTS santa_name_requests (
  request_key text PRIMARY KEY, name text NOT NULL,
  request_count integer NOT NULL DEFAULT 1,
  first_requested_at timestamptz NOT NULL, last_requested_at timestamptz NOT NULL
);
ALTER TABLE santa_name_requests ADD COLUMN IF NOT EXISTS recorded_at timestamptz;
CREATE TABLE IF NOT EXISTS santa_name_request_submissions (
  visitor_key text NOT NULL, request_key text NOT NULL, expires_at timestamptz NOT NULL,
  PRIMARY KEY(visitor_key, request_key)
);
CREATE TABLE IF NOT EXISTS santa_name_request_limits (
  bucket_key text PRIMARY KEY, attempts integer NOT NULL DEFAULT 1, expires_at timestamptz NOT NULL
);
CREATE TABLE IF NOT EXISTS santa_name_request_history (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  request_key text NOT NULL REFERENCES santa_name_requests(request_key),
  name text NOT NULL, request_count integer NOT NULL,
  first_requested_at timestamptz NOT NULL, last_requested_at timestamptz NOT NULL,
  recorded_at timestamptz NOT NULL
);
CREATE TABLE IF NOT EXISTS santa_name_recording_suggestions (
  request_key text NOT NULL REFERENCES santa_name_requests(request_key),
  recording_id text NOT NULL, recorded_name text NOT NULL, recording_file text NOT NULL,
  request_count integer NOT NULL DEFAULT 1 CHECK (request_count > 0),
  PRIMARY KEY (request_key, recording_id)
);
ALTER TABLE santa_name_request_history
  ADD COLUMN IF NOT EXISTS recording_suggestions jsonb NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE santa_name_requests ADD COLUMN IF NOT EXISTS dismissed_at timestamptz;
CREATE TABLE IF NOT EXISTS santa_name_request_notifications (
  request_key text NOT NULL REFERENCES santa_name_requests(request_key),
  recipient_key text NOT NULL, contact text, source text NOT NULL,
  state text NOT NULL DEFAULT 'waiting', attempts integer NOT NULL DEFAULT 0,
  next_attempt_at timestamptz NOT NULL DEFAULT now(), sent_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(request_key,recipient_key)
);

-- Apply before deploying the rejection notification worker.
ALTER TABLE santa_name_request_notifications ADD COLUMN IF NOT EXISTS notification_kind text NOT NULL DEFAULT 'available' CHECK (notification_kind IN ('available','rejected'));

-- A fixed batch of twenty private, single-recipient friends vouchers.
CREATE TABLE IF NOT EXISTS public.santa_friend_vouchers (
  slot integer PRIMARY KEY CHECK (slot BETWEEN 1 AND 20),
  code text NOT NULL UNIQUE,
  redeemed_at timestamptz,
  claimant_sha256 char(64),
  CHECK ((redeemed_at IS NULL) = (claimant_sha256 IS NULL))
);

CREATE TABLE IF NOT EXISTS santa_name_pronunciations (
  request_key text NOT NULL REFERENCES santa_name_requests(request_key),
  note text NOT NULL CHECK (char_length(note) BETWEEN 1 AND 120),
  PRIMARY KEY(request_key,note)
);
ALTER TABLE santa_name_request_history ADD COLUMN IF NOT EXISTS pronunciation_notes jsonb NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE santa_name_request_history ADD COLUMN IF NOT EXISTS deleted_at timestamptz;
CREATE TABLE IF NOT EXISTS santa_hidden_recordings (name_key text PRIMARY KEY, hidden_at timestamptz NOT NULL DEFAULT now());

CREATE TABLE IF NOT EXISTS santa_dashboard_todos (
  id uuid PRIMARY KEY, title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 300),
  created_at timestamptz NOT NULL DEFAULT now(), completed_at timestamptz
);

-- The short-lived notification owns the recipient key. History keeps only
-- aggregate outcomes, which survive normal 90-day notification cleanup.
ALTER TABLE santa_name_request_notifications ADD COLUMN IF NOT EXISTS completion_id bigint;
ALTER TABLE santa_name_request_notifications ADD COLUMN IF NOT EXISTS matched_creation boolean NOT NULL DEFAULT false;
ALTER TABLE santa_name_request_history ADD COLUMN IF NOT EXISTS returning_requesters integer NOT NULL DEFAULT 0;
ALTER TABLE santa_name_request_history ADD COLUMN IF NOT EXISTS first_creation_at timestamptz;
CREATE INDEX IF NOT EXISTS santa_name_completion_lookup ON santa_name_request_history(request_key,recorded_at,id);
CREATE INDEX IF NOT EXISTS santa_name_notification_completion ON santa_name_request_notifications(completion_id);

-- Existing recipients can still return after rollout. Never infer a creation
-- from the anonymous name totals or attach a recipient to a later reopening.
UPDATE santa_name_request_notifications n SET completion_id=(
  SELECT h.id FROM santa_name_request_history h
  WHERE h.request_key=n.request_key AND h.recorded_at>=n.created_at
  ORDER BY h.recorded_at,h.id LIMIT 1
) WHERE n.completion_id IS NULL AND n.notification_kind='available' AND n.state<>'waiting';

-- Creation type comes from the successful renderer, not the request source.
ALTER TABLE santa_name_request_notifications ADD COLUMN IF NOT EXISTS matched_free boolean NOT NULL DEFAULT false;
ALTER TABLE santa_name_request_notifications ADD COLUMN IF NOT EXISTS matched_paid boolean NOT NULL DEFAULT false;
ALTER TABLE santa_name_request_history ADD COLUMN IF NOT EXISTS free_requesters integer NOT NULL DEFAULT 0;
ALTER TABLE santa_name_request_history ADD COLUMN IF NOT EXISTS paid_requesters integer NOT NULL DEFAULT 0;

-- One site-wide setting. Redeployments preserve the owner's choice.
CREATE TABLE IF NOT EXISTS santa_name_request_settings (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  mode text NOT NULL DEFAULT 'auto' CHECK (mode IN ('auto', 'on', 'paid', 'off'))
);
INSERT INTO santa_name_request_settings DEFAULT VALUES ON CONFLICT DO NOTHING;

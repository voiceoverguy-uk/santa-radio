CREATE TABLE IF NOT EXISTS santa_studio_discounts (
  id text PRIMARY KEY,
  title text NOT NULL,
  code text NOT NULL CHECK (code ~ '^[A-Z0-9]{3,30}$'),
  percent integer NOT NULL CHECK (percent BETWEEN 1 AND 90),
  starts timestamptz NOT NULL,
  ends timestamptz NOT NULL CHECK (ends > starts),
  promotion text,
  cancelled boolean NOT NULL DEFAULT false,
  failed boolean NOT NULL DEFAULT false,
  EXCLUDE USING gist (tstzrange(starts, ends, '[)') WITH &&) WHERE (NOT cancelled)
);
-- Stable IDs keep reruns from reinstating cancelled offers.
INSERT INTO santa_studio_discounts (id,title,code,percent,starts,ends,promotion) VALUES
 ('eve-2026','Christmas Eve','NICELIST10',10,'2026-12-24 00:00Z','2026-12-25 00:00Z','promo_1UpzRs8OzIo5fGDTdrJmUiAE'),
 ('bf-2027','Black Friday','HALFPRICE',50,'2027-11-25 09:00Z','2027-11-30 00:00Z',NULL)
ON CONFLICT (id) DO NOTHING;

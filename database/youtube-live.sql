CREATE TABLE IF NOT EXISTS santa_youtube_state (
 video_id text PRIMARY KEY, chat_id text, page_token text,
 next_poll_at timestamptz NOT NULL DEFAULT now(), stats_at timestamptz,
 synced_at timestamptz, stats jsonb, notice text
);
CREATE TABLE IF NOT EXISTS santa_youtube_messages (
 id text PRIMARY KEY, video_id text NOT NULL, author text NOT NULL,
 author_id text, message text NOT NULL, published_at timestamptz NOT NULL,
 status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','dismissed','removed')),
 display_text text, reviewed_at timestamptz, revision integer NOT NULL DEFAULT 0,
 captured_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS santa_youtube_queue ON santa_youtube_messages(video_id,status,published_at DESC,id);
CREATE TABLE IF NOT EXISTS santa_youtube_adverts(id text PRIMARY KEY,title text NOT NULL,image bytea NOT NULL,width integer NOT NULL,height integer NOT NULL,created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS santa_youtube_ad_control(id integer PRIMARY KEY CHECK(id=1),advert_id text NOT NULL,command_id text NOT NULL,expires_at timestamptz NOT NULL);
CREATE TABLE IF NOT EXISTS santa_youtube_ad_settings(id integer PRIMARY KEY CHECK(id=1),automatic boolean NOT NULL DEFAULT true,interval_minutes integer NOT NULL DEFAULT 4 CHECK(interval_minutes IN (1,2,3,4,5,10,15)));
CREATE TABLE IF NOT EXISTS santa_youtube_ad_preferences(advert_id text PRIMARY KEY,enabled boolean NOT NULL DEFAULT true);
ALTER TABLE santa_youtube_ad_preferences ADD COLUMN IF NOT EXISTS duration_seconds integer NOT NULL DEFAULT 10 CHECK(duration_seconds IN (5,10,15,20,30,45,60));
ALTER TABLE santa_youtube_messages ADD COLUMN IF NOT EXISTS ai_suggestion jsonb;
ALTER TABLE santa_youtube_messages ADD COLUMN IF NOT EXISTS ai_claim_until timestamptz;
CREATE TABLE IF NOT EXISTS santa_youtube_ai_settings(id integer PRIMARY KEY CHECK(id=1),enabled boolean NOT NULL DEFAULT true);
CREATE TABLE IF NOT EXISTS santa_youtube_ai_budget(day date PRIMARY KEY,calls integer NOT NULL);
CREATE TABLE IF NOT EXISTS santa_youtube_choice_settings (
 id integer PRIMARY KEY CHECK(id=1), automatic boolean NOT NULL DEFAULT false,
 interval_minutes integer NOT NULL DEFAULT 15 CHECK(interval_minutes IN(10,15,20,30,60)),
 enabled_ids jsonb NOT NULL DEFAULT '["tree","drink","treat","snow","film","decorations"]',next_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS santa_youtube_choice_rounds (
 id text PRIMARY KEY,video_id text NOT NULL,question_id text NOT NULL,question text NOT NULL,
 options jsonb NOT NULL,started_at timestamptz NOT NULL,closes_at timestamptz NOT NULL,reveal_at timestamptz NOT NULL,
 cancelled boolean NOT NULL DEFAULT false,result jsonb
);
CREATE INDEX IF NOT EXISTS santa_youtube_choice_recent ON santa_youtube_choice_rounds(video_id,started_at DESC);
CREATE TABLE IF NOT EXISTS santa_youtube_choice_votes (
 round_id text REFERENCES santa_youtube_choice_rounds(id) ON DELETE CASCADE,
 author_id text NOT NULL,message_id text REFERENCES santa_youtube_messages(id) ON DELETE CASCADE,
 option_index integer NOT NULL CHECK(option_index IN(0,1)),PRIMARY KEY(round_id,author_id)
);
ALTER TABLE santa_youtube_messages ADD COLUMN IF NOT EXISTS choice_round_id text;
ALTER TABLE santa_youtube_choice_rounds ADD COLUMN IF NOT EXISTS kind text NOT NULL DEFAULT 'choice';
ALTER TABLE santa_youtube_choice_rounds ADD COLUMN IF NOT EXISTS correct_index integer;
ALTER TABLE santa_youtube_choice_rounds ADD COLUMN IF NOT EXISTS source_message_id text;
CREATE TABLE IF NOT EXISTS santa_youtube_activity_replies (
 id text PRIMARY KEY REFERENCES santa_youtube_messages(id) ON DELETE CASCADE,
 round_id text NOT NULL REFERENCES santa_youtube_choice_rounds(id) ON DELETE CASCADE,
 author_id text NOT NULL,original_text text NOT NULL,display_text text,
 status text NOT NULL DEFAULT 'pending' CHECK(status IN('pending','approved','dismissed')),
 UNIQUE(round_id,author_id)
);
ALTER TABLE santa_youtube_choice_settings ADD COLUMN IF NOT EXISTS active_round_id text;

CREATE TABLE IF NOT EXISTS santa_youtube_effects (
 kind text PRIMARY KEY CHECK(kind IN ('runner','sleigh','promo','subscribe')),
 enabled boolean NOT NULL DEFAULT true,
 interval_minutes integer NOT NULL CHECK(interval_minutes BETWEEN 1 AND 120),
 anchor_at timestamptz NOT NULL DEFAULT now(),
 command_id text, command_at timestamptz
);
INSERT INTO santa_youtube_effects(kind,interval_minutes) VALUES ('runner',5),('sleigh',15),('promo',25),('subscribe',3) ON CONFLICT DO NOTHING;

ALTER TABLE santa_youtube_choice_settings ADD COLUMN IF NOT EXISTS overlay_reload_id text;

ALTER TABLE santa_youtube_effects ADD COLUMN IF NOT EXISTS command_variant text;

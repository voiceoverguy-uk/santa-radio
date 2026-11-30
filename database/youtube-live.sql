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

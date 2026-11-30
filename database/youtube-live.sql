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

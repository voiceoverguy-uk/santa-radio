CREATE TABLE IF NOT EXISTS public.santa_music_songs (
  id integer GENERATED ALWAYS AS IDENTITY (START WITH 10000) PRIMARY KEY,
  revision integer NOT NULL DEFAULT 1,
  details jsonb NOT NULL,
  recording_key text NOT NULL UNIQUE,
  artwork_hash text REFERENCES public.santa_catalogue_artwork_images(hash),
  published boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON public.santa_music_songs FROM PUBLIC;

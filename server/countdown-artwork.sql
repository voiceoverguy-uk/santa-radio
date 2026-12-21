CREATE TABLE IF NOT EXISTS public.santa_countdown_artwork (
  day smallint PRIMARY KEY CHECK (day BETWEEN 18 AND 25),
  hash text NOT NULL REFERENCES public.santa_catalogue_artwork_images(hash)
);
REVOKE ALL ON public.santa_countdown_artwork FROM PUBLIC;

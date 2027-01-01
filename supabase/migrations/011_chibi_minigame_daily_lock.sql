ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS minigame_last_played_date DATE;

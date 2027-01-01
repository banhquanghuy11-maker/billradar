ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS avatar_config JSONB NOT NULL DEFAULT
    '{"gender":"boy","skinTone":"medium","hairStyle":"short","hairColor":"black","outfit":"tee","hat":"none","accessory":"none","mood":"auto"}'::JSONB,
  ADD COLUMN IF NOT EXISTS unlocked_avatar_items TEXT[] NOT NULL DEFAULT '{}';

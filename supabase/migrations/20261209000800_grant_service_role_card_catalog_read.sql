-- Allow trusted Edge Functions using the service role to read the public card catalog
-- and player-owned card unlocks. This does not grant browser roles any additional access.
GRANT SELECT ON TABLE public.card_info TO service_role;
GRANT SELECT ON TABLE public.card_unlocks TO service_role;

-- FFA seat-color validation is performed in the authenticated lobby RPCs.
-- No private.valid_match_seat_colors helper exists in the migration history,
-- so do not attempt to grant privileges on a function that is not installed.
GRANT USAGE ON SCHEMA private TO service_role;

-- Standard Duel rows require an empty JSON object for seat colors, not an array.
ALTER TABLE public.matches ALTER COLUMN seat_colors SET DEFAULT '{}'::jsonb;

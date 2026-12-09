-- Allow trusted Edge Functions using the service role to read the public card catalog
-- and player-owned card unlocks. This does not grant browser roles any additional access.
GRANT SELECT ON TABLE public.card_info TO service_role;
GRANT SELECT ON TABLE public.card_unlocks TO service_role;

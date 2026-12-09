-- Allow trusted Edge Functions using the service role to read the public card catalog
-- and player-owned card unlocks. This does not grant browser roles any additional access.
GRANT SELECT ON TABLE public.card_info TO service_role;
GRANT SELECT ON TABLE public.card_unlocks TO service_role;

-- The private helper is used by trusted backend validation. Remove the default PUBLIC
-- execute privilege and allow only the service role to call it directly.
REVOKE ALL ON FUNCTION private.valid_match_seat_colors(jsonb, text, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.valid_match_seat_colors(jsonb, text, integer) TO service_role;

-- Allow trusted Edge Functions using the service role to read the public card catalog.
-- This does not grant browser roles any additional access.
GRANT SELECT ON TABLE public.card_info TO service_role;

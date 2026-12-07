-- ==========================================================================
-- Update 18: Notiz zu jedem Zählerstand (freiwillig)
--
-- Einmalig im Supabase "SQL Editor" komplett ausführen. Kann gefahrlos mehrfach laufen.
-- (Ist auch am Ende von schema.sql enthalten.)
-- ==========================================================================

alter table public.readings add column if not exists note text not null default '';

notify pgrst, 'reload schema';

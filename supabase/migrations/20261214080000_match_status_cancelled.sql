-- Migration: new match status for shifts cancelled after acceptance (mobile iteration 11, part 1 of 2)
-- A new enum value cannot be used in the same transaction that adds it, so it has its own migration file.
alter type public.match_status add value if not exists 'cancelled';

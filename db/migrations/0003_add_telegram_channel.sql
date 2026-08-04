-- Add Telegram as a fourth channel. Telegram's Bot API needs no OAuth and
-- no app-review wait (unlike Google Business Profile / Meta), so it's the
-- cheapest channel to eventually take live — see AGENTS.md Step 3.
--
-- ALTER TYPE ... ADD VALUE must run in its own transaction/migration,
-- separate from any statement that uses the new value.
alter type public.channel add value 'telegram';

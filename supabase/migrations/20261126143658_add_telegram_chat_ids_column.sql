/*
# Add telegram_chat_ids column to notification_settings

## Changes

1. New column
- `telegram_chat_ids` (text, nullable) — stores one or more Telegram chat IDs
  as a comma-separated list (e.g. "123456789,987654321"). This allows sending
  alerts to multiple recipients. The existing per-profile `telegram_chat_id`
  column on `profiles` remains for backward compatibility, but the admin
  Telegram settings tab now uses this central list instead.

2. Security
- No policy changes needed. The existing UPDATE policy
  `authenticated_update_notification_settings` already covers all columns.
*/

ALTER TABLE notification_settings
  ADD COLUMN IF NOT EXISTS telegram_chat_ids text;

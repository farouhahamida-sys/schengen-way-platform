/*
# Add UPDATE policy on notification_settings

1. Security changes
- Adds an UPDATE policy on `notification_settings` so authenticated users (admins)
  can save Telegram bot token, enable/disable toggle, and other notification fields.
- Previously only a SELECT policy existed, meaning saves silently failed with a
  42501 permission denied error.
- The table contains shared/global settings (single row), so all authenticated
  users can update it. In practice only admins reach the UI; RLS still applies.
*/

ALTER TABLE notification_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "authenticated_update_notification_settings" ON notification_settings;
CREATE POLICY "authenticated_update_notification_settings"
ON notification_settings FOR UPDATE
TO authenticated
USING (true)
WITH CHECK (true);

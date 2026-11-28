/*
# Set up pg_cron job for automatic monitoring

## Overview
Creates a cron job that calls the monitoring-bot edge function's
/tick endpoint every 2 minutes. The edge function checks if the bot
is running and only processes checks if it is.

## Changes
- Creates a SQL function that makes an HTTP POST to the edge function
- Schedules it with pg_cron every 2 minutes

## Security
- The monitoring-bot function has verify_jwt = false so the cron job
  can call it with the anon key
- The /tick endpoint only runs checks if bot status is 'running'
- Start/stop still require admin authentication
*/

-- Create a helper function that calls the edge function
CREATE OR REPLACE FUNCTION public.trigger_monitoring_tick()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_request_id bigint;
BEGIN
  -- Call the edge function tick endpoint
  -- The function checks bot state internally and only runs if 'running'
  SELECT net.http_post(
    url := 'https://kjpkvmnnbtvmbylbvuut.supabase.co/functions/v1/monitoring-bot/tick',
    headers := jsonb_build_object(
      'Content-Type', 'application/json'
    ),
    body := '{}'::jsonb
  ) INTO v_request_id;
END;
$$;

-- Schedule the tick every 2 minutes
SELECT cron.schedule(
  'monitoring-bot-tick',
  '*/2 * * * *',
  $$SELECT public.trigger_monitoring_tick();$$
);

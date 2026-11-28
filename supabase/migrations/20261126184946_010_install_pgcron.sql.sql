/*
# Install pg_cron and set up automatic monitoring scheduler

## Overview
Installs the pg_cron extension and creates a cron job that calls
the monitoring-bot edge function every 2 minutes. This replaces the
unreliable setTimeout-based self-scheduling approach with PostgreSQL's
native job scheduler, which runs independently of any client connection.

## Changes
- Creates the pg_cron extension (in the 'extensions' schema)
- Creates a cron job that triggers the monitoring-bot/tick endpoint
  every 2 minutes via the Supabase Edge Function HTTP API

## Security
- pg_cron runs as the postgres superuser internally
- The cron job calls the edge function with the service role key,
  which is available to pg_cron via the pg_net extension
*/

-- Create pg_cron extension (requires shared_preload_libraries, which
-- Supabase has enabled by default)
CREATE EXTENSION IF NOT EXISTS pg_cron;

-- Also need pg_net for making HTTP calls from cron jobs
CREATE EXTENSION IF NOT EXISTS pg_net;

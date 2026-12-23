-- Three production fixes (2026-12-22).

-- The index builds below block writes to raw_spots for a few seconds; give up rather than queue
-- behind a long transaction with that lock pending.
select set_config('lock_timeout', '10s', true);

-- 1. A contest day (1.8 to 8 million RBN rows) does not roll up within the cron session's
-- 2-minute statement_timeout, and the cancelled run rolls back whole, so the oldest such day
-- blocks every later one until retention drops its RBN rows. The job raises its own timeout.
-- pg_cron sends the two statements together and Postgres starts the timer per statement.
select cron.schedule(
  'rollup-callsign-days',
  '25 * * * *',
  $$ set statement_timeout = '45min'; select count(*) from public.backfill_callsign_rollups(2); $$
);

-- 2. archive_pending_slices asks for a source's first spot_time. Under a generic plan a source
-- with no rows (logged) walked the whole spot_time index looking for one and timed out, so every
-- archive-spots run answered 500.
create index raw_spots_source_spot_time_idx on raw_spots (source, spot_time);
drop index raw_spots_source_idx;

-- 3. Nothing reads aprs_packets by source_call except an operator by hand, and the index cost
-- about 400 MB for each day kept. Dropping the parent's index drops every partition's.
drop index aprs_packets_source_call_time_idx;

CREATE INDEX links_owner_created_idx ON links (owner_id, created_at DESC, code DESC);

DO $$
BEGIN
  EXECUTE format('ALTER DATABASE %I SET statement_timeout = %L', current_database(), '5s');
END $$;
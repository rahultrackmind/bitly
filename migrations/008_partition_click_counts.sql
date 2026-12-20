ALTER TABLE click_counts RENAME TO click_counts_old;
ALTER TABLE click_counts_old RENAME CONSTRAINT click_counts_pkey TO click_counts_old_pkey;
CREATE TABLE click_counts (
  code    text COLLATE "C" NOT NULL,
  minute  timestamptz NOT NULL,
  clicks  integer NOT NULL CHECK (clicks > 0),
  PRIMARY KEY (code, minute)
) PARTITION BY RANGE (minute);

CREATE TABLE click_counts_default PARTITION OF click_counts DEFAULT;
CREATE OR REPLACE FUNCTION ensure_click_partitions(months_ahead int) RETURNS void
LANGUAGE plpgsql AS $$
DECLARE
  first_month timestamptz := date_trunc('month', now(), 'UTC') - interval '1 month';
  start_at timestamptz;
BEGIN
  FOR i IN 0 .. months_ahead + 1 LOOP
    start_at := first_month + make_interval(months => i);
    EXECUTE format(
      'CREATE TABLE IF NOT EXISTS %I PARTITION OF click_counts FOR VALUES FROM (%L) TO (%L)',
      'click_counts_' || to_char(start_at AT TIME ZONE 'UTC', 'YYYY_MM'),
      start_at,
      start_at + interval '1 month'
    );
  END LOOP;
END $$;

SELECT ensure_click_partitions(3);
INSERT INTO click_counts (code, minute, clicks)
SELECT code, minute, clicks FROM click_counts_old;

DROP TABLE click_counts_old;
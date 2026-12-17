CREATE TABLE click_counts (
  code    text COLLATE "C" NOT NULL,
  minute  timestamptz NOT NULL,
  clicks  integer NOT NULL CHECK (clicks > 0),
  PRIMARY KEY (code, minute)
);
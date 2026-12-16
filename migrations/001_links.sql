CREATE TABLE links (
  code        text COLLATE "C" PRIMARY KEY
              CHECK (code ~ '^[0-9A-Za-z_-]{3,32}$'),
  long_url    text NOT NULL CHECK (length(long_url) <= 2048),
  owner_id    uuid,
  created_at  timestamptz NOT NULL DEFAULT now(),
  expires_at  timestamptz,
  disabled_at timestamptz
);
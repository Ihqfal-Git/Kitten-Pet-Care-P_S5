USE kitten_pet_care;

CREATE TABLE IF NOT EXISTS auth_rate_limit_buckets (
  bucket_key CHAR(64) NOT NULL PRIMARY KEY,
  request_count INT UNSIGNED NOT NULL,
  reset_at_ms BIGINT UNSIGNED NOT NULL,
  INDEX idx_auth_rate_limit_reset (reset_at_ms)
) ENGINE=InnoDB;

-- Additive migration: existing accounts remain unverified and keep access.
ALTER TABLE users ADD COLUMN email_verified_at TIMESTAMP;
ALTER TABLE users ADD COLUMN session_version BIGINT NOT NULL DEFAULT 0;

CREATE TABLE account_tokens (
    id VARCHAR(80) PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    purpose VARCHAR(20) NOT NULL,
    token_hash VARCHAR(64) NOT NULL UNIQUE,
    expires_at TIMESTAMP NOT NULL,
    issued_at TIMESTAMP NOT NULL,
    consumed_at TIMESTAMP,
    window_started_at TIMESTAMP NOT NULL,
    request_count INTEGER NOT NULL,
    CONSTRAINT uk_account_token_user_purpose UNIQUE (user_id, purpose)
);

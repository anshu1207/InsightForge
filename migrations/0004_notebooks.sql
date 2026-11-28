CREATE TABLE IF NOT EXISTS notebooks (
 id BIGSERIAL PRIMARY KEY,
 user_id TEXT NOT NULL,
 dataset_id BIGINT REFERENCES datasets(id) ON DELETE CASCADE,
 name TEXT NOT NULL,
 code TEXT NOT NULL DEFAULT '',
 created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_notebooks_owner_updated ON notebooks(user_id,updated_at DESC);
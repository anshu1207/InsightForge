ALTER TABLE datasets ADD COLUMN IF NOT EXISTS raw_storage_key TEXT;
ALTER TABLE datasets ADD COLUMN IF NOT EXISTS file_bytes BIGINT NOT NULL DEFAULT 0;
CREATE TABLE IF NOT EXISTS dataset_rows (
 id BIGSERIAL PRIMARY KEY,
 dataset_id BIGINT NOT NULL REFERENCES datasets(id) ON DELETE CASCADE,
 row_index INTEGER NOT NULL,
 values_json JSONB NOT NULL,
 created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 UNIQUE(dataset_id,row_index)
);
CREATE INDEX IF NOT EXISTS idx_dataset_rows_dataset_index ON dataset_rows(dataset_id,row_index);
CREATE TABLE IF NOT EXISTS dataset_files (
 id BIGSERIAL PRIMARY KEY,
 dataset_id BIGINT NOT NULL REFERENCES datasets(id) ON DELETE CASCADE,
 user_id TEXT NOT NULL,
 storage_key TEXT NOT NULL UNIQUE,
 file_name TEXT NOT NULL,
 content_type TEXT NOT NULL,
 file_bytes BIGINT NOT NULL,
 created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_dataset_files_owner ON dataset_files(user_id,dataset_id);
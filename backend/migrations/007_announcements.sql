ALTER TABLE journals ADD COLUMN notified_at timestamptz;
ALTER TABLE articles ADD COLUMN notified_at timestamptz;

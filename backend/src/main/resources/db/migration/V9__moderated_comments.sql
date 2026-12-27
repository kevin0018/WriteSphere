CREATE TABLE work_comments (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    work_id uuid NOT NULL REFERENCES works(id) ON DELETE CASCADE,
    author_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    body varchar(2000) NOT NULL CHECK (length(trim(body)) > 0),
    created_at timestamptz NOT NULL DEFAULT now(),
    removed_at timestamptz,
    hidden_at timestamptz,
    UNIQUE (work_id, id)
);

CREATE INDEX visible_comments ON work_comments (work_id, created_at DESC, id DESC)
    WHERE removed_at IS NULL AND hidden_at IS NULL;

ALTER TABLE reports ADD COLUMN comment_id uuid,
    ADD FOREIGN KEY (work_id, comment_id) REFERENCES work_comments(work_id, id);

DROP INDEX reports_open_per_reader;
CREATE UNIQUE INDEX reports_open_per_reader ON reports (work_id, reporter_id)
    WHERE decision IS NULL AND comment_id IS NULL;
CREATE UNIQUE INDEX comment_reports_open_per_reader ON reports (comment_id, reporter_id)
    WHERE decision IS NULL AND comment_id IS NOT NULL;

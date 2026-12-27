CREATE TABLE author_follows (
    reader_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    author_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    followed_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (reader_id, author_id),
    CHECK (reader_id <> author_id)
);

CREATE INDEX followers_by_author ON author_follows (author_id, reader_id);

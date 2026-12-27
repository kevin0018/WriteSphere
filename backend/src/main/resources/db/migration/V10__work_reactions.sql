CREATE TABLE work_reactions (
    account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    work_id uuid NOT NULL REFERENCES works(id) ON DELETE CASCADE,
    kind varchar(12) NOT NULL CHECK (kind IN ('LIKE', 'REPOST')),
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (account_id, kind, work_id)
);

CREATE INDEX recent_reactions ON work_reactions (account_id, kind, created_at DESC, work_id DESC);

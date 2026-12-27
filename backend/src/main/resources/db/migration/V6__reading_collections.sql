CREATE TABLE reading_collections (
    id uuid PRIMARY KEY,
    owner_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    name varchar(80) NOT NULL CHECK (length(trim(name)) > 0),
    shared boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX collections_by_owner ON reading_collections (owner_id, created_at DESC, id DESC);

CREATE TABLE collection_items (
    collection_id uuid NOT NULL REFERENCES reading_collections(id) ON DELETE CASCADE,
    work_id uuid NOT NULL REFERENCES works(id) ON DELETE CASCADE,
    added_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (collection_id, work_id)
);

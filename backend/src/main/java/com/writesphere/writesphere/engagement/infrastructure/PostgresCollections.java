package com.writesphere.writesphere.engagement.infrastructure;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import com.writesphere.writesphere.engagement.application.ReadingCollections;
import com.writesphere.writesphere.engagement.application.ReadingCollections.Curator;
import com.writesphere.writesphere.engagement.application.ReadingCollections.Entry;
import com.writesphere.writesphere.post.application.PublishedWorks;
import com.writesphere.writesphere.post.infrastructure.PostgresPublishedWorks;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class PostgresCollections implements ReadingCollections.Store {
    private final JdbcClient jdbc;

    public PostgresCollections(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public List<Entry> list(UUID owner) {
        return jdbc.sql("""
                SELECT id, name, shared FROM reading_collections
                WHERE owner_id = ? ORDER BY created_at DESC, id DESC
                """).param(owner).query(Entry.class).list();
    }

    public void insert(UUID owner, Entry entry) {
        jdbc.sql("INSERT INTO reading_collections (id, owner_id, name) VALUES (?, ?, ?)")
                .params(entry.id(), owner, entry.name()).update();
    }

    public boolean update(UUID owner, Entry entry) {
        return jdbc.sql("UPDATE reading_collections SET name = ?, shared = ? WHERE id = ? AND owner_id = ?")
                .params(entry.name(), entry.shared(), entry.id(), owner).update() == 1;
    }

    public boolean delete(UUID owner, UUID id) {
        return jdbc.sql("DELETE FROM reading_collections WHERE id = ? AND owner_id = ?")
                .params(id, owner).update() == 1;
    }

    public Optional<Curator> findShared(UUID id) {
        return jdbc.sql("""
                SELECT c.id, c.name, c.owner_id, a.pen_name FROM reading_collections c
                JOIN accounts a ON a.id = c.owner_id WHERE c.id = ? AND c.shared FOR SHARE OF c
                """).param(id).query(Curator.class).optional();
    }

    public boolean lockOwned(UUID owner, UUID id) {
        return jdbc.sql("SELECT id FROM reading_collections WHERE id = ? AND owner_id = ? FOR SHARE")
                .params(id, owner).query(UUID.class).optional().isPresent();
    }

    public List<PublishedWorks.Summary> works(UUID id) {
        return jdbc.sql("""
                SELECT w.id, w.author_id, w.pen_name, w.genre, w.title, left(w.body, 201) AS excerpt, w.published_at
                FROM collection_items i JOIN published_works w ON w.id = i.work_id
                WHERE i.collection_id = ? ORDER BY i.added_at DESC, i.work_id DESC
                """).param(id).query(PostgresPublishedWorks::summary).list();
    }

    public boolean addPublished(UUID id, UUID work) {
        return jdbc.sql("""
                WITH visible AS (SELECT id FROM works WHERE id = ? AND state = 'PUBLISHED' FOR SHARE),
                added AS (
                    INSERT INTO collection_items (collection_id, work_id)
                    SELECT ?, id FROM visible ON CONFLICT DO NOTHING
                )
                SELECT EXISTS (SELECT 1 FROM visible)
                """).params(work, id).query(Boolean.class).single();
    }

    public void remove(UUID id, UUID work) {
        jdbc.sql("DELETE FROM collection_items WHERE collection_id = ? AND work_id = ?").params(id, work).update();
    }
}

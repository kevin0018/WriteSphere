package com.writesphere.writesphere.social.infrastructure;

import java.util.List;
import java.util.UUID;

import com.writesphere.writesphere.post.application.PublishedWorks;
import com.writesphere.writesphere.post.infrastructure.PostgresPublishedWorks;
import com.writesphere.writesphere.social.application.Following;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class PostgresFollowing implements Following.Store {
    private final JdbcClient jdbc;

    public PostgresFollowing(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public List<Following.Author> authors(UUID reader) {
        return jdbc.sql("""
                SELECT a.id, a.pen_name FROM author_follows f JOIN accounts a ON a.id = f.author_id
                WHERE f.reader_id = ? ORDER BY f.followed_at DESC, a.id DESC
                """).param(reader).query(Following.Author.class).list();
    }

    public List<PublishedWorks.Summary> latest(UUID reader) {
        return jdbc.sql("""
                SELECT w.id, w.author_id, w.pen_name, w.genre, w.title, left(w.body, 201) AS excerpt, w.published_at
                FROM author_follows f JOIN published_works w ON w.author_id = f.author_id
                WHERE f.reader_id = ? ORDER BY w.published_at DESC, w.id DESC LIMIT 12
                """).param(reader).query(PostgresPublishedWorks::summary).list();
    }

    public boolean contains(UUID reader, UUID author) {
        return jdbc.sql("SELECT EXISTS (SELECT 1 FROM author_follows WHERE reader_id = ? AND author_id = ?)")
                .params(reader, author).query(Boolean.class).single();
    }

    public boolean add(UUID reader, UUID author) {
        return jdbc.sql("""
                WITH target AS (SELECT id FROM accounts WHERE id = ?),
                added AS (
                    INSERT INTO author_follows (reader_id, author_id)
                    SELECT ?, id FROM target ON CONFLICT DO NOTHING
                )
                SELECT EXISTS (SELECT 1 FROM target)
                """).params(author, reader).query(Boolean.class).single();
    }

    public void remove(UUID reader, UUID author) {
        jdbc.sql("DELETE FROM author_follows WHERE reader_id = ? AND author_id = ?").params(reader, author).update();
    }
}

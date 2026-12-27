package com.writesphere.writesphere.engagement.infrastructure;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

import com.writesphere.writesphere.engagement.application.Comments;
import com.writesphere.writesphere.engagement.application.Comments.Comment;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class PostgresComments implements Comments.Store {
    private final JdbcClient jdbc;

    public PostgresComments(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public boolean lockPublished(UUID work) {
        return jdbc.sql("SELECT id FROM works WHERE id = ? AND state = 'PUBLISHED' FOR SHARE")
                .param(work).query(UUID.class).optional().isPresent();
    }

    public List<Comment> list(UUID work) {
        return jdbc.sql("""
                SELECT c.id, c.author_id, a.pen_name, c.body, c.created_at
                FROM work_comments c JOIN accounts a ON a.id = c.author_id
                WHERE c.work_id = ? AND c.hidden_at IS NULL AND c.removed_at IS NULL
                ORDER BY c.created_at DESC, c.id DESC
                """).param(work).query((row, index) -> new Comment(row.getObject("id", UUID.class),
                row.getObject("author_id", UUID.class), row.getString("pen_name"), row.getString("body"),
                row.getObject("created_at", OffsetDateTime.class).toInstant())).list();
    }

    public Comment post(UUID work, UUID author, String penName, String body) {
        return jdbc.sql("""
                INSERT INTO work_comments (work_id, author_id, body) VALUES (?, ?, ?)
                RETURNING id, created_at
                """).params(work, author, body).query((row, index) -> new Comment(
                row.getObject("id", UUID.class), author, penName, body,
                row.getObject("created_at", OffsetDateTime.class).toInstant())).single();
    }

    public boolean remove(UUID work, UUID author, UUID id) {
        return jdbc.sql("""
                UPDATE work_comments SET removed_at = now()
                WHERE work_id = ? AND author_id = ? AND id = ? AND hidden_at IS NULL AND removed_at IS NULL
                """).params(work, author, id).update() == 1;
    }
}

package com.writesphere.writesphere.engagement.infrastructure;

import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

import com.writesphere.writesphere.shared.application.ApplicationProblem;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

@Repository
@Transactional
public class PostgresComments {
    public record Comment(UUID id, UUID authorId, String penName, String body, Instant createdAt) {}

    private final JdbcClient jdbc;

    public PostgresComments(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    private void requirePublished(UUID work) {
        jdbc.sql("SELECT id FROM works WHERE id = ? AND state = 'PUBLISHED' FOR SHARE")
                .param(work).query(UUID.class).optional().orElseThrow(() ->
                        new ApplicationProblem(ApplicationProblem.Kind.NOT_FOUND, "work_not_found"));
    }

    public List<Comment> list(UUID work) {
        requirePublished(work);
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
        requirePublished(work);
        return jdbc.sql("""
                INSERT INTO work_comments (work_id, author_id, body) VALUES (?, ?, ?)
                RETURNING id, created_at
                """).params(work, author, body).query((row, index) -> new Comment(
                row.getObject("id", UUID.class), author, penName, body,
                row.getObject("created_at", OffsetDateTime.class).toInstant())).single();
    }

    public void remove(UUID work, UUID author, UUID id) {
        requirePublished(work);
        int changed = jdbc.sql("""
                UPDATE work_comments SET removed_at = now()
                WHERE work_id = ? AND author_id = ? AND id = ? AND hidden_at IS NULL AND removed_at IS NULL
                """).params(work, author, id).update();
        if (changed == 0) throw new ApplicationProblem(ApplicationProblem.Kind.NOT_FOUND, "comment_not_found");
    }
}

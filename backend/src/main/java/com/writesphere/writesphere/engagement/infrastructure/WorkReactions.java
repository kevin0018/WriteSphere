package com.writesphere.writesphere.engagement.infrastructure;

import java.util.List;
import java.util.UUID;

import com.writesphere.writesphere.post.application.PublishedWorks;
import com.writesphere.writesphere.post.infrastructure.PostgresPublishedWorks;
import com.writesphere.writesphere.shared.application.ApplicationProblem;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class WorkReactions {
    public enum Kind { LIKE, REPOST }
    public record ReactionStatus(boolean active) {}

    private final JdbcClient jdbc;

    public WorkReactions(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public List<PublishedWorks.Summary> list(Kind kind, UUID account) {
        return jdbc.sql("""
                SELECT w.id, w.author_id, w.pen_name, w.genre, w.title, left(w.body, 201) AS excerpt, w.published_at
                FROM work_reactions r JOIN published_works w ON w.id = r.work_id
                WHERE r.account_id = ? AND r.kind = ? ORDER BY r.created_at DESC, r.work_id DESC
                """).params(account, kind.name()).query(PostgresPublishedWorks::summary).list();
    }

    public ReactionStatus status(Kind kind, UUID account, UUID work) {
        return jdbc.sql("""
                SELECT EXISTS (
                    SELECT 1 FROM work_reactions r WHERE r.account_id = ? AND r.kind = ? AND r.work_id = w.id
                ) AS active FROM published_works w WHERE w.id = ?
                """).params(account, kind.name(), work).query(ReactionStatus.class).optional()
                .orElseThrow(WorkReactions::missing);
    }

    public void add(Kind kind, UUID account, UUID work) {
        boolean visible = jdbc.sql("""
                WITH visible AS (SELECT id FROM works WHERE id = ? AND state = 'PUBLISHED' FOR SHARE),
                added AS (
                    INSERT INTO work_reactions (account_id, kind, work_id)
                    SELECT ?, ?, id FROM visible ON CONFLICT DO NOTHING
                )
                SELECT EXISTS (SELECT 1 FROM visible)
                """).params(work, account, kind.name()).query(Boolean.class).single();
        if (!visible) throw missing();
    }

    public void remove(Kind kind, UUID account, UUID work) {
        jdbc.sql("DELETE FROM work_reactions WHERE account_id = ? AND kind = ? AND work_id = ?")
                .params(account, kind.name(), work).update();
    }

    private static ApplicationProblem missing() {
        return new ApplicationProblem(ApplicationProblem.Kind.NOT_FOUND, "work_not_found");
    }
}

package com.writesphere.writesphere.notification.infrastructure;

import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

import com.writesphere.writesphere.post.application.WorkCommands;
import com.writesphere.writesphere.shared.application.ApplicationProblem;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class PublicationNotifications implements WorkCommands.Publications {
    public record Notice(UUID id, UUID workId, String title, UUID authorId, String penName,
                         Instant publishedAt, boolean read) {}

    private final JdbcClient jdbc;

    public PublicationNotifications(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public void firstPublished(UUID authorId, UUID workId) {
        jdbc.sql("""
                INSERT INTO publication_notifications (recipient_id, work_id)
                SELECT reader_id, ? FROM author_follows WHERE author_id = ?
                ON CONFLICT (recipient_id, work_id) DO NOTHING
                """).params(workId, authorId).update();
    }

    public List<Notice> list(UUID recipient) {
        return jdbc.sql("""
                SELECT n.id, n.work_id, w.title, w.author_id, w.pen_name, w.published_at, n.read_at IS NOT NULL AS seen
                FROM publication_notifications n JOIN published_works w ON w.id = n.work_id
                WHERE n.recipient_id = ? ORDER BY w.published_at DESC, w.id DESC
                """).param(recipient).query((row, index) -> new Notice(
                row.getObject("id", UUID.class), row.getObject("work_id", UUID.class), row.getString("title"),
                row.getObject("author_id", UUID.class), row.getString("pen_name"),
                row.getObject("published_at", OffsetDateTime.class).toInstant(), row.getBoolean("seen"))).list();
    }

    public void markRead(UUID recipient, UUID id) {
        int changed = jdbc.sql("""
                UPDATE publication_notifications n SET read_at = coalesce(n.read_at, now())
                FROM published_works w WHERE n.work_id = w.id AND n.recipient_id = ? AND n.id = ?
                """).params(recipient, id).update();
        if (changed == 0) throw new ApplicationProblem(ApplicationProblem.Kind.NOT_FOUND, "notification_not_found");
    }
}

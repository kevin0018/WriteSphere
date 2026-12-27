package com.writesphere.writesphere.notification.infrastructure;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

import com.writesphere.writesphere.notification.application.PublicationNotifications;
import com.writesphere.writesphere.notification.application.PublicationNotifications.Notice;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class PostgresNotifications implements PublicationNotifications.Store {
    private final JdbcClient jdbc;

    public PostgresNotifications(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public void notifyFollowers(UUID authorId, UUID workId) {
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

    public boolean markRead(UUID recipient, UUID id) {
        return jdbc.sql("""
                UPDATE publication_notifications n SET read_at = coalesce(n.read_at, now())
                FROM published_works w WHERE n.work_id = w.id AND n.recipient_id = ? AND n.id = ?
                """).params(recipient, id).update() == 1;
    }
}

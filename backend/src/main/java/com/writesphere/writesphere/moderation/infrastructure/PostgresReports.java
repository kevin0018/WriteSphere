package com.writesphere.writesphere.moderation.infrastructure;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import com.writesphere.writesphere.moderation.application.ModerationCommands;
import com.writesphere.writesphere.moderation.application.ModerationQueries;
import com.writesphere.writesphere.moderation.domain.Report;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class PostgresReports implements ModerationCommands.Reports, ModerationQueries.ReadModel {
    private final JdbcClient jdbc;

    public PostgresReports(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public boolean insertForVisibleTarget(Report report) {
        return jdbc.sql("""
                WITH visible AS (
                    SELECT id FROM works WHERE id = :work AND state = 'PUBLISHED' AND (
                        CAST(:comment AS uuid) IS NULL OR EXISTS (
                            SELECT 1 FROM work_comments WHERE work_id = :work AND id = :comment
                            AND removed_at IS NULL AND hidden_at IS NULL FOR SHARE
                        )
                    ) FOR SHARE
                ),
                filed AS (
                    INSERT INTO reports (id, work_id, comment_id, reporter_id, reason, created_at)
                    SELECT :id, id, :comment, :reporter, :reason, :created FROM visible
                    ON CONFLICT DO NOTHING
                )
                SELECT EXISTS (SELECT 1 FROM visible)
                """).param("work", report.workId()).param("id", report.id()).param("reporter", report.reporterId())
                .param("comment", report.commentId()).param("reason", report.reason())
                .param("created", report.createdAt().atOffset(ZoneOffset.UTC))
                .query(Boolean.class).single();
    }

    @Override
    public Optional<Report> lock(UUID id) {
        return jdbc.sql("SELECT * FROM reports WHERE id = ? FOR UPDATE").param(id).query((row, index) ->
                new Report(id, row.getObject("work_id", UUID.class), row.getObject("comment_id", UUID.class),
                        row.getObject("reporter_id", UUID.class),
                        row.getString("reason"), instant(row, "created_at"), decision(row),
                        instant(row, "resolved_at"), row.getObject("moderator_id", UUID.class))).optional();
    }

    @Override
    public void hideComment(UUID commentId, Instant now) {
        jdbc.sql("UPDATE work_comments SET hidden_at = ? WHERE id = ? AND hidden_at IS NULL")
                .params(now.atOffset(ZoneOffset.UTC), commentId).update();
    }

    @Override
    public void update(Report report) {
        jdbc.sql("UPDATE reports SET decision = ?, resolved_at = ?, moderator_id = ? WHERE id = ?")
                .params(report.decision().name(), report.resolvedAt().atOffset(ZoneOffset.UTC),
                        report.moderatorId(), report.id()).update();
    }

    @Override
    public List<ModerationQueries.Summary> list(boolean resolved) {
        String condition = resolved ? "r.decision IS NOT NULL" : "r.decision IS NULL";
        String order = resolved ? "r.resolved_at DESC, r.id DESC LIMIT 100" : "r.created_at, r.id";
        return jdbc.sql("""
                SELECT r.*, w.title, a.pen_name, c.body AS comment_body FROM reports r
                JOIN works w ON w.id = r.work_id
                LEFT JOIN work_comments c ON c.id = r.comment_id
                JOIN accounts a ON a.id = coalesce(c.author_id, w.author_id)
                WHERE (r.comment_id IS NULL OR (w.state = 'PUBLISHED' AND c.removed_at IS NULL)) AND
                """ + condition + " ORDER BY " + order).query((row, index) -> new ModerationQueries.Summary(
                row.getObject("id", UUID.class), row.getObject("work_id", UUID.class),
                row.getString("title"), row.getString("pen_name"), row.getString("reason"),
                instant(row, "created_at"), decision(row), instant(row, "resolved_at"),
                row.getObject("comment_id", UUID.class), row.getString("comment_body"))).list();
    }

    private static Instant instant(ResultSet row, String column) throws SQLException {
        var value = row.getObject(column, OffsetDateTime.class);
        return value == null ? null : value.toInstant();
    }

    private static Report.Decision decision(ResultSet row) throws SQLException {
        String value = row.getString("decision");
        return value == null ? null : Report.Decision.valueOf(value);
    }
}

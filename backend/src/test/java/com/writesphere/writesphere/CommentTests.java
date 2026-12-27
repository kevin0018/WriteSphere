package com.writesphere.writesphere;

import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class CommentTests extends ApiJourney {
    private static final String QUEUE = "/api/moderation/reports";
    private static final Map<String, String> REASON = Map.of("reason", "Revisar el texto");

    @Test
    void publicTextCanOnlyBeRemovedByItsWriterAndRequiresAVisibleWork() throws Exception {
        var reader = member("reader");
        var author = member("author");
        var guest = new Client();
        String work = published("author");
        String path = "/api/works/" + work + "/comments";
        String link = "/api/public/works/" + work + "/comments";
        var body = Map.of("body", "<b>Hola</b>\n¿Otra ola?");
        guest.change("POST", path, body, 401);
        reader.change("POST", path, Map.of("body", "  "), 400);
        reader.change("POST", path, Map.of("body", "a".repeat(2001)), 400);
        reader.change("POST", path, Map.of("body", "a\0b"), 400);
        var comment = reader.change("POST", path, body, 201);
        String id = comment.get("id").asText();
        String item = path + "/" + id;
        assertThat(guest.get(link, 200).get(0).get("body").asText()).isEqualTo(body.get("body"));
        assertThat(comment.toString()).doesNotContain("@example.org");
        author.change("DELETE", item, null, 404);
        guest.change("DELETE", item, null, 401);
        reader.change("DELETE", "/api/works/" + published("author") + "/comments/" + id, null, 404);
        reader.change("DELETE", item, null, 204);
        assertThat(ids(guest.get(link, 200))).isEmpty();
        author.change("POST", item + "/reports", REASON, 404);
        String another = path + "/" + reader.change("POST", path, body, 201).get("id").asText();
        for (String state : new String[]{"DRAFT", "HIDDEN"}) {
            state(work, state);
            guest.get(link, 404);
            reader.change("POST", path, body, 404);
            reader.change("DELETE", another, null, 404);
            author.change("POST", another + "/reports", REASON, 404);
        }
    }

    @Test
    void commentReportsAreDeduplicatedAndHidingLeavesTheParentWorkIntact() throws Exception {
        var reader = member("reader");
        var author = member("author");
        var guest = new Client();
        var moderator = register("moderator");
        jdbc.sql("UPDATE accounts SET role = 'MODERATOR' WHERE email = ?").param(email("moderator")).update();
        moderator.login(email("moderator"));
        String work = published("author");
        String path = "/api/works/" + work + "/comments";
        String link = "/api/public/works/" + work;
        String id = reader.change("POST", path, Map.of("body", "Mi comentario"), 201).get("id").asText();
        String report = path + "/" + id + "/reports";
        guest.change("POST", report, REASON, 401);
        author.change("POST", "/api/works/" + published("author") + "/comments/" + id + "/reports", REASON, 404);
        concurrently(() -> author.change("POST", report, REASON, 204));
        String first = reportIdFor(moderator.get(QUEUE, 200), work);
        author.change("POST", QUEUE + "/" + first + "/resolve", Map.of("decision", "HIDE"), 403);
        moderator.change("POST", QUEUE + "/" + first + "/resolve", Map.of("decision", "DISMISS"), 204);
        assertThat(ids(guest.get(link + "/comments", 200))).containsExactly(id);
        author.change("POST", report, REASON, 204);
        String second = reportIdFor(moderator.get(QUEUE, 200), work);
        author.change("POST", "/api/works/" + work + "/reports", REASON, 204);
        var pending = moderator.get(QUEUE, 200);
        assertThat(pending.toString()).contains("Mi comentario", id);
        assertThat(jdbc.sql("SELECT count(*) FROM reports WHERE work_id = ? AND decision IS NULL")
                .param(UUID.fromString(work)).query(Integer.class).single()).isEqualTo(2);
        String resolve = QUEUE + "/" + second + "/resolve";
        moderator.change("POST", resolve, Map.of("decision", "HIDE"), 204);
        moderator.change("POST", resolve, Map.of("decision", "DISMISS"), 409);
        guest.get(link, 200);
        assertThat(ids(guest.get(link + "/comments", 200))).isEmpty();
        author.change("POST", report, REASON, 404);
        assertThat(ids(moderator.get(QUEUE + "?resolved=true", 200))).contains(second);
    }
}

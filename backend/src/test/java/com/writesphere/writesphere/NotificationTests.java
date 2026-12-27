package com.writesphere.writesphere;

import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.Map;
import java.util.concurrent.ConcurrentLinkedQueue;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class NotificationTests extends ApiJourney {
    private static final String INBOX = "/api/notifications";

    @Test
    void racingPublishRequestsCommitOnePublicationAndOneDelivery() throws Exception {
        var author = member("author");
        var follower = member("reader");
        var unrelated = member("other");
        follower.change("PUT", "/api/following/" + accountId("author"), null, 204);
        unrelated.change("PUT", "/api/following/" + accountId("reader"), null, 204);
        var work = author.change("POST", "/api/editor/works", Map.of("genre", "POEM"), 201);
        String editor = "/api/editor/works/" + work.get("id").asText();
        var draft = author.change("PUT", editor, revision(0, "Olas", "Texto"), 200);
        var csrf = author.get("/api/csrf", 200);
        var request = author.request(editor + "/publish")
                .header(csrf.get("header").asText(), csrf.get("token").asText())
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(json.writeValueAsString(Map.of("version", version(draft)))))
                .build();
        var statuses = new ConcurrentLinkedQueue<Integer>();
        concurrently(() -> statuses.add(author.http.send(request, HttpResponse.BodyHandlers.discarding()).statusCode()));
        assertThat(statuses).containsExactlyInAnyOrder(200, 409);
        assertThat(ids(follower.get(INBOX, 200))).hasSize(1);
        assertThat(ids(unrelated.get(INBOX, 200))).isEmpty();
    }

    @Test
    void firstPublicationOnlyNotifiesCurrentFollowersAndProtectsEachReceipt() throws Exception {
        var author = member("author");
        var first = member("first");
        var second = member("second");
        var late = member("late");
        var guest = new Client();
        guest.get(INBOX, 401);
        String follow = "/api/following/" + accountId("author");
        first.change("PUT", follow, null, 204);
        second.change("PUT", follow, null, 204);
        late.change("PUT", follow, null, 204);
        late.change("DELETE", follow, null, 204);
        String work = author.change("POST", "/api/editor/works", Map.of("genre", "POEM"), 201).get("id").asText();
        String path = "/api/editor/works/" + work;
        author.change("POST", path + "/publish", Map.of("version", 0), 400);
        var draft = author.change("PUT", path, revision(0, "Mar", "Una ola"), 200);
        assertThat(ids(first.get(INBOX, 200))).isEmpty();
        var published = author.change("POST", path + "/publish", Map.of("version", version(draft)), 200);
        author.change("POST", path + "/publish", Map.of("version", version(draft)), 409);
        var inbox = first.get(INBOX, 200);
        assertThat(inbox.size()).isOne();
        assertThat(inbox.get(0).get("workId").asText()).isEqualTo(work);
        assertThat(ids(second.get(INBOX, 200))).hasSize(1);
        assertThat(ids(author.get(INBOX, 200))).isEmpty();
        assertThat(ids(late.get(INBOX, 200))).isEmpty();
        String id = inbox.get(0).get("id").asText();
        String receipt = INBOX + "/" + id + "/read";
        second.change("PUT", receipt, null, 404);
        assertThat(first.get(INBOX, 200).get(0).get("read").asBoolean()).isFalse();
        concurrently(() -> first.change("PUT", receipt, null, 204));
        late.change("PUT", follow, null, 204);
        var edit = author.change("PUT", path, revision(version(published), "Río", "Otra ola"), 200);
        var retry = author.change("POST", path + "/publish", Map.of("version", version(edit)), 200);
        assertThat(ids(first.get(INBOX, 200))).containsExactly(id);
        assertThat(first.get(INBOX, 200).get(0).get("title").asText()).isEqualTo("Río");
        assertThat(ids(late.get(INBOX, 200))).isEmpty();
        var withdrawn = author.change("POST", path + "/withdraw", Map.of("version", version(retry)), 200);
        assertThat(ids(first.get(INBOX, 200))).isEmpty();
        first.change("PUT", receipt, null, 404);
        author.change("POST", path + "/publish", Map.of("version", version(withdrawn)), 200);
        assertThat(ids(late.get(INBOX, 200))).isEmpty();
        assertThat(ids(first.get(INBOX, 200))).containsExactly(id);
        assertThat(first.get(INBOX, 200).get(0).get("read").asBoolean()).isTrue();
        assertThat(second.get(INBOX, 200).get(0).get("read").asBoolean()).isFalse();
        state(work, "HIDDEN");
        first.change("PUT", receipt, null, 404);
        assertThat(ids(second.get(INBOX, 200))).isEmpty();
    }
}

package com.writesphere.writesphere;

import java.util.UUID;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class FollowingTests extends ApiJourney {
    @Test
    void followsArePrivateIdempotentAndScopedToTheSession() throws Exception {
        var reader = member("reader");
        var author = member("author");
        var guest = new Client();
        String id = accountId("author").toString();
        String path = "/api/following/" + id;
        String feed = "/api/following/latest";
        String work = published("author");
        published("reader");
        guest.get("/api/following", 401);
        guest.get(feed, 401);
        guest.get(path, 401);
        guest.change("PUT", path, null, 401);
        author.change("PUT", path, null, 400);
        reader.change("PUT", "/api/following/" + UUID.randomUUID(), null, 404);
        concurrently(() -> reader.change("PUT", path, null, 204));
        assertThat(reader.get(path, 200).get("active").asBoolean()).isTrue();
        assertThat(ids(reader.get("/api/following", 200))).containsExactly(id);
        assertThat(ids(author.get("/api/following", 200))).isEmpty();
        assertThat(ids(author.get(feed, 200))).isEmpty();
        assertThat(ids(reader.get(feed, 200))).containsExactly(work);
        assertThat(guest.get("/api/public/authors/" + id, 200).toString()).doesNotContain("follower", "reader");
        state(work, "DRAFT");
        assertThat(ids(reader.get(feed, 200))).isEmpty();
        state(work, "HIDDEN");
        assertThat(ids(reader.get(feed, 200))).isEmpty();
        published("author");
        concurrently(() -> reader.change("DELETE", path, null, 204));
        assertThat(reader.get(path, 200).get("active").asBoolean()).isFalse();
        assertThat(ids(reader.get(feed, 200))).isEmpty();
    }
}

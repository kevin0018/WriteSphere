package com.writesphere.writesphere;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class LikeTests extends ApiJourney {
    @Test
    void likingIsIdempotentPrivateAndSeparateFromBookmarks() throws Exception {
        var reader = member("reader");
        var author = member("author");
        String work = published("author");
        String path = "/api/likes/" + work;
        var guest = new Client();
        guest.get("/api/likes", 401);
        guest.change("PUT", path, null, 401);
        concurrently(() -> reader.change("PUT", path, null, 204));
        assertThat(reader.get(path, 200).get("active").asBoolean()).isTrue();
        assertThat(ids(reader.get("/api/likes", 200))).containsExactly(work);
        assertThat(ids(reader.get("/api/bookshelf", 200))).isEmpty();
        author.change("DELETE", path, null, 204);
        assertThat(author.get(path, 200).get("active").asBoolean()).isFalse();
        assertThat(reader.get(path, 200).get("active").asBoolean()).isTrue();
        concurrently(() -> reader.change("DELETE", path, null, 204));
        assertThat(ids(reader.get("/api/likes", 200))).isEmpty();
        reader.change("PUT", path, null, 204);
        for (String state : new String[]{"DRAFT", "HIDDEN"}) {
            state(work, state);
            assertThat(ids(reader.get("/api/likes", 200))).isEmpty();
            reader.get(path, 404);
            reader.change("PUT", path, null, 404);
        }
        reader.change("DELETE", path, null, 204);
    }
}

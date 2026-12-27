package com.writesphere.writesphere;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class RepostTests extends ApiJourney {
    @Test
    void sharingIsIndependentRevocableAndPreservesAuthorship() throws Exception {
        var reader = member("reader");
        var author = member("author");
        var guest = new Client();
        String work = published("author");
        String path = "/api/reposts/" + work;
        String link = "/api/public/authors/" + accountId("reader") + "/reposts";
        guest.get("/api/reposts", 401);
        guest.change("PUT", path, null, 401);
        reader.change("PUT", "/api/likes/" + work, null, 204);
        assertThat(ids(guest.get(link, 200))).isEmpty();
        concurrently(() -> reader.change("PUT", path, null, 204));
        assertThat(ids(reader.get("/api/reposts", 200).get("works"))).containsExactly(work);
        assertThat(reader.get(path, 200).get("active").asBoolean()).isTrue();
        author.change("DELETE", path, null, 204);
        assertThat(author.get(path, 200).get("active").asBoolean()).isFalse();
        var shared = guest.get(link, 200);
        assertThat(ids(shared)).containsExactly(work);
        assertThat(shared.get(0).get("authorId").asText()).isEqualTo(accountId("author").toString());
        assertThat(ids(reader.get("/api/bookshelf", 200))).isEmpty();
        concurrently(() -> reader.change("DELETE", path, null, 204));
        assertThat(ids(guest.get(link, 200))).isEmpty();
        assertThat(ids(reader.get("/api/likes", 200))).containsExactly(work);
        reader.change("PUT", path, null, 204);
        for (String state : new String[]{"DRAFT", "HIDDEN"}) {
            state(work, state);
            assertThat(ids(guest.get(link, 200))).isEmpty();
            assertThat(ids(reader.get("/api/reposts", 200).get("works"))).isEmpty();
            reader.get(path, 404);
            reader.change("PUT", path, null, 404);
        }
        reader.change("DELETE", path, null, 204);
    }
}

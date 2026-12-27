package com.writesphere.writesphere;

import java.util.Map;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class CollectionTests extends ApiJourney {
    @Test
    void sharingIsExplicitRevocableAndIndependentOfBookmarks() throws Exception {
        var owner = member("owner");
        var other = member("other");
        var guest = new Client();
        String selected = published("other");
        String privateWork = published("other");
        owner.change("PUT", "/api/bookshelf/" + privateWork, null, 204);
        guest.get("/api/collections", 401);
        owner.change("POST", "/api/collections", Map.of("name", " "), 400);
        var created = owner.change("POST", "/api/collections", Map.of("name", "Azul"), 201);
        String id = created.get("id").asText();
        String path = "/api/collections/" + id;
        String link = "/api/public/collections/" + id;
        String item = path + "/works/" + selected;
        var share = Map.of("name", "Mar", "shared", true);
        assertThat(ids(owner.get("/api/collections", 200))).containsExactly(id);
        assertThat(ids(other.get("/api/collections", 200))).isEmpty();
        guest.get(link, 404);
        other.get(path + "/works", 404);
        other.change("PUT", path, share, 404);
        other.change("PUT", item, null, 404);
        other.change("DELETE", path, null, 404);
        concurrently(() -> owner.change("PUT", item, null, 204));
        other.change("DELETE", item, null, 404);
        assertThat(ids(owner.get(path + "/works", 200))).containsExactly(selected);
        owner.change("PUT", path, share, 204);
        var selection = guest.get(link, 200);
        assertThat(ids(selection.get("works"))).containsExactly(selected);
        assertThat(selection.toString()).doesNotContain(privateWork, "@example.org");
        owner.change("PUT", path, Map.of("name", "Mar abierto", "shared", true), 204);
        assertThat(guest.get(link, 200).get("name").asText()).isEqualTo("Mar abierto");
        owner.change("PUT", path, Map.of("name", "Mar", "shared", false), 204);
        guest.get(link, 404);
        owner.change("PUT", path, share, 204);
        owner.change("DELETE", item, null, 204);
        assertThat(ids(guest.get(link, 200).get("works"))).isEmpty();
        owner.change("PUT", item, null, 204);
        for (String state : new String[]{"DRAFT", "HIDDEN"}) {
            state(selected, state);
            assertThat(ids(guest.get(link, 200).get("works"))).isEmpty();
            assertThat(ids(owner.get(path + "/works", 200))).isEmpty();
            owner.change("PUT", item, null, 404);
        }
        owner.change("DELETE", path, null, 204);
        guest.get(link, 404);
        assertThat(ids(owner.get("/api/bookshelf", 200))).containsExactly(privateWork);
    }
}

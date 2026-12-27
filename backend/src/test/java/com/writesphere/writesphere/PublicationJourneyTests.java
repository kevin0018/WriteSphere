package com.writesphere.writesphere;

import java.net.URLEncoder;
import java.net.http.HttpRequest;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class PublicationJourneyTests extends ApiJourney {
    @Test
    void documentationRequiresExplicitOptIn() throws Exception {
        var anonymous = new Client();
        var signedIn = member("docs");
        for (String path : List.of("/swagger-ui.html", "/swagger-ui/index.html", "/v3/api-docs",
                "/v3/api-docs.yaml", "/v3/api-docs/swagger-config")) {
            anonymous.send(anonymous.request(path).GET(), 401);
            signedIn.send(signedIn.request(path).GET(), 404);
        }
    }

    @Test
    void passkeyEnrollmentRequiresTheAccountPasswordAndLoginOptionsRequireCsrf() throws Exception {
        String path = "/api/session/passkeys";
        var anonymous = new Client();
        anonymous.send(anonymous.request(path + "/login/options").POST(HttpRequest.BodyPublishers.noBody()), 403);
        var challenge = anonymous.change("POST", path + "/login/options", null, 200);
        assertThat(challenge.get("challenge").asText()).isNotBlank();
        assertThat(challenge.get("userVerification").asText()).isEqualTo("required");
        assertThat(challenge.get("allowCredentials").size()).isZero();
        anonymous.change("POST", path + "/register/options", Map.of("password", PASSWORD), 401);

        var author = member("author");
        author.change("POST", path + "/register/options", Map.of("password", "wrong-password"), 401);
        var options = author.change("POST", path + "/register/options", Map.of("password", PASSWORD), 200);
        assertThat(options.get("user").get("name").asText()).isEqualTo(email("author"));
        assertThat(options.get("authenticatorSelection").get("userVerification").asText()).isEqualTo("required");
        assertThat(author.get(path, 200).size()).isZero();
    }

    @Test
    void withdrawImmediatelyRemovesTheWorkFromEveryPublicReadAndThePrivateBookshelf() throws Exception {
        var author = member("author");
        var reader = member("reader");
        var anonymous = new Client();
        var draft = author.change("POST", "/api/editor/works", Map.of("genre", "POEM"), 201);
        String id = draft.get("id").asText();
        String editor = "/api/editor/works/" + id;
        String publicLink = "/api/public/works/" + id;
        String bookmark = "/api/bookshelf/" + id;
        reader.get(editor, 404);
        anonymous.get(publicLink, 404);
        author.change("POST", editor + "/publish", Map.of("version", 0), 400);

        String body = "Verso largo\n\nÚltimo verso\n";
        var revised = author.change("PUT", editor, revision(0, "Primer título", body), 200);
        author.change("PUT", editor, revision(0, "Copia antigua", body), 409);
        var published = author.change("POST", editor + "/publish", Map.of("version", version(revised)), 200);
        var detail = anonymous.get(publicLink, 200);
        assertThat(detail.get("body").asText()).isEqualTo(body);
        assertThat(detail.toString()).doesNotContain("@example.org", "password");
        Instant firstPublication = Instant.parse(detail.get("publishedAt").asText());
        String profile = "/api/public/authors/" + detail.get("authorId").asText();

        var corrected = author.change("PUT", editor, revision(version(published), "Otro título", body), 200);
        assertThat(Instant.parse(anonymous.get(publicLink, 200).get("publishedAt").asText()))
                .isEqualTo(firstPublication);

        reader.change("PUT", bookmark, null, 204);
        reader.change("PUT", bookmark, null, 204);
        assertThat(ids(reader.get("/api/bookshelf", 200))).containsExactly(id);
        assertThat(ids(author.get("/api/bookshelf", 200))).isEmpty();
        anonymous.get("/api/bookshelf", 401);
        reader.change("DELETE", bookmark, null, 204);
        reader.change("DELETE", bookmark, null, 204);
        assertThat(ids(reader.get("/api/bookshelf", 200))).isEmpty();
        reader.change("PUT", bookmark, null, 204);

        author.change("POST", editor + "/withdraw", Map.of("version", version(corrected)), 200);
        anonymous.get(publicLink, 404);
        assertThat(ids(anonymous.get(searchPath("Otro título"), 200).get("items"))).doesNotContain(id);
        assertThat(ids(anonymous.get("/api/public/works?genre=POEM", 200).get("items"))).doesNotContain(id);
        assertThat(ids(anonymous.get(profile, 200).get("works").get("items"))).isEmpty();
        assertThat(ids(reader.get("/api/bookshelf", 200))).isEmpty();
        reader.change("PUT", bookmark, null, 404);
    }

    @Test
    void moderatorCanDismissAndHideWithAnAuditTrailAndTheAuthorCannotRepublish() throws Exception {
        var author = member("author");
        var reader = member("reader");
        var moderator = register("moderator");
        jdbc.sql("UPDATE accounts SET role = 'MODERATOR' WHERE email = ?").param(email("moderator")).update();
        moderator.login(email("moderator"));
        String id = author.change("POST", "/api/editor/works", Map.of("genre", "POEM"), 201).get("id").asText();
        String editor = "/api/editor/works/" + id;
        var revised = author.change("PUT", editor, revision(0, "La obra reportada", "Su texto"), 200);
        author.change("POST", editor + "/publish", Map.of("version", version(revised)), 200);
        String publicLink = "/api/public/works/" + id;
        String report = "/api/works/" + id + "/reports";
        String queue = "/api/moderation/reports";

        reader.get(queue, 403);
        reader.change("POST", report, Map.of("reason", " "), 400);
        reader.change("POST", report, Map.of("reason", "Primer motivo"), 204);
        reader.change("POST", report, Map.of("reason", "Primer motivo"), 204);
        String first = reportIdFor(moderator.get(queue, 200), id);
        reader.change("POST", queue + "/" + first + "/resolve", Map.of("decision", "HIDE"), 403);
        moderator.change("POST", queue + "/" + first + "/resolve", Map.of("decision", "DISMISS"), 204);
        reader.get(publicLink, 200);
        reader.change("POST", report, Map.of("reason", "Segundo motivo"), 204);
        String second = reportIdFor(moderator.get(queue, 200), id);
        reader.change("PUT", "/api/bookshelf/" + id, null, 204);
        moderator.change("POST", queue + "/" + second + "/resolve", Map.of("decision", "HIDE"), 204);

        reader.get(publicLink, 404);
        assertThat(ids(reader.get("/api/bookshelf", 200))).isEmpty();
        var hidden = author.get(editor, 200);
        assertThat(hidden.get("state").asText()).isEqualTo("HIDDEN");
        author.change("POST", editor + "/publish", Map.of("version", version(hidden)), 409);
        author.change("POST", editor + "/withdraw", Map.of("version", version(hidden)), 409);
        moderator.change("POST", queue + "/" + second + "/resolve", Map.of("decision", "DISMISS"), 409);

        var resolution = jdbc.sql("SELECT decision, resolved_at, moderator_id FROM reports WHERE id = ?")
                .param(UUID.fromString(second)).query().singleRow();
        assertThat(resolution.get("decision")).isEqualTo("HIDE");
        assertThat(resolution.get("resolved_at")).isNotNull();
        assertThat(resolution.get("moderator_id")).isNotNull();
    }

    @Test
    void profileCursorIsStableWhenPublicationsShareTheSameTimestamp() throws Exception {
        member("author");
        UUID author = jdbc.sql("SELECT id FROM accounts WHERE email = ?")
                .param(email("author")).query(UUID.class).single();
        OffsetDateTime sameTime = OffsetDateTime.parse("2026-11-22T12:00:00Z");
        for (int index = 1; index <= 13; index++) {
            jdbc.sql("""
                    INSERT INTO works (id, author_id, genre, title, body, state, version, created_at, updated_at, published_at)
                    VALUES (?, ?, 'POEM', 'Título', 'Verso', 'PUBLISHED', 0, ?, ?, ?)
                    """).params(UUID.nameUUIDFromBytes((fixture + index).getBytes(StandardCharsets.UTF_8)),
                    author, sameTime, sameTime, sameTime).update();
        }
        var anonymous = new Client();
        String profile = "/api/public/authors/" + author;
        var first = anonymous.get(profile, 200).get("works");
        var next = first.get("next");
        var last = anonymous.get(profile + "?before=" + next.get("publishedAt").asText()
                + "&beforeId=" + next.get("id").asText(), 200).get("works");
        assertThat(first.get("items").size()).isEqualTo(12);
        assertThat(last.get("items").size()).isEqualTo(1);
        assertThat(ids(first.get("items"))).doesNotContainAnyElementsOf(ids(last.get("items")));
        assertThat(last.get("next").isNull()).isTrue();
    }

    @Test
    void publicSearchMatchesLiteralTitlesAndPenNamesOfPublishedWorks() throws Exception {
        register("author");
        UUID author = jdbc.sql("SELECT id FROM accounts WHERE email = ?")
                .param(email("author")).query(UUID.class).single();
        jdbc.sql("UPDATE accounts SET pen_name = ? WHERE id = ?").params("ÍÑigo " + fixture, author).update();
        var sameTime = OffsetDateTime.parse("2026-11-22T12:00:00Z");
        String poem = insertWork(author, "POEM", "Canción " + fixture + " 100%_real", "PUBLISHED", sameTime);
        String microfiction = insertWork(author, "MICROFICTION", "Crónica " + fixture, "PUBLISHED", sameTime);
        insertWork(author, "POEM", "Canción " + fixture + " 100x-real", "DRAFT", sameTime);
        insertWork(author, "POEM", "Canción " + fixture + " 100%_real", "HIDDEN", sameTime);
        String other = insertWork(author, "POEM", "Canción " + fixture + " 100x-real", "PUBLISHED", sameTime);

        var anonymous = new Client();
        assertThat(ids(anonymous.get(searchPath("  CANCIO\u0301N " + fixture + "  "), 200).get("items")))
                .containsExactlyInAnyOrder(poem, other);
        assertThat(ids(anonymous.get(searchPath("100%_real"), 200).get("items"))).contains(poem).doesNotContain(other);
        assertThat(ids(anonymous.get(searchPath("iÑigo " + fixture), 200).get("items")))
                .containsExactlyInAnyOrder(poem, microfiction, other);
        assertThat(ids(anonymous.get(searchPath("inigo " + fixture), 200).get("items"))).isEmpty();
        assertThat(ids(anonymous.get(searchPath(fixture) + "&genre=MICROFICTION", 200).get("items")))
                .containsExactly(microfiction);
        var invalid = anonymous.get(searchPath("a".repeat(161)), 400);
        assertThat(invalid.get("code").asText()).isEqualTo("invalid_search");
    }

    @Test
    void searchRetainsItsGenreAndTermAcrossCursorPages() throws Exception {
        register("author");
        UUID author = jdbc.sql("SELECT id FROM accounts WHERE email = ?")
                .param(email("author")).query(UUID.class).single();
        var sameTime = OffsetDateTime.parse("2026-11-22T12:00:00Z");
        String title = "Cuaderno " + fixture;
        for (int index = 0; index < 13; index++) {
            insertWork(author, "POEM", title, "PUBLISHED", sameTime);
        }
        insertWork(author, "MICROFICTION", title, "PUBLISHED", sameTime);
        insertWork(author, "POEM", "Otro", "PUBLISHED", sameTime);

        var anonymous = new Client();
        String path = searchPath(title) + "&genre=POEM";
        var first = anonymous.get(path, 200);
        var next = first.get("next");
        var last = anonymous.get(path + "&before=" + next.get("publishedAt").asText()
                + "&beforeId=" + next.get("id").asText(), 200);
        assertThat(first.get("items").size()).isEqualTo(12);
        assertThat(last.get("items").size()).isEqualTo(1);
        assertThat(ids(first.get("items"))).doesNotContainAnyElementsOf(ids(last.get("items")));
        assertThat(last.get("items").get(0).get("genre").asText()).isEqualTo("POEM");
        assertThat(last.get("items").get(0).get("title").asText()).isEqualTo(title);
        assertThat(last.get("next").isNull()).isTrue();
    }

    private static String searchPath(String q) {
        return "/api/public/works?q=" + URLEncoder.encode(q, StandardCharsets.UTF_8);
    }
}

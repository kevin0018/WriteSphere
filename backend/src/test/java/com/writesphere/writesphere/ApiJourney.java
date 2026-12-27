package com.writesphere.writesphere;

import java.net.CookieManager;
import java.net.CookiePolicy;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.Executors;
import java.util.stream.StreamSupport;

import org.junit.jupiter.api.AfterEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.simple.JdbcClient;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
abstract class ApiJourney {
    static final String PASSWORD = "long-test-passphrase";
    final String fixture = "test-" + UUID.randomUUID().toString().substring(0, 12);
    @LocalServerPort int port;
    @Autowired JdbcClient jdbc;
    @Autowired JsonMapper json;

    @AfterEach
    void removeFixtures() {
        String emailPattern = fixture + "-%@example.org";
        jdbc.sql("""
                DELETE FROM reports WHERE work_id IN (
                    SELECT w.id FROM works w JOIN accounts a ON a.id = w.author_id WHERE a.email LIKE ?
                )
                """).param(emailPattern).update();
        jdbc.sql("""
                DELETE FROM bookmarks WHERE work_id IN (
                    SELECT w.id FROM works w JOIN accounts a ON a.id = w.author_id WHERE a.email LIKE ?
                )
                """).param(emailPattern).update();
        jdbc.sql("DELETE FROM works WHERE author_id IN (SELECT id FROM accounts WHERE email LIKE ?)")
                .param(emailPattern).update();
        jdbc.sql("DELETE FROM accounts WHERE email LIKE ?").param(emailPattern).update();
    }

    String insertWork(UUID author, String genre, String title, String state, OffsetDateTime time) {
        UUID id = UUID.randomUUID();
        jdbc.sql("""
                INSERT INTO works (id, author_id, genre, title, body, state, version, created_at, updated_at, published_at)
                VALUES (?, ?, ?, ?, 'Verso', ?, 0, ?, ?, ?)
                """).params(id, author, genre, title, state, time, time, time).update();
        return id.toString();
    }

    Client member(String role) throws Exception {
        var client = register(role);
        client.login(email(role));
        return client;
    }

    Client register(String role) throws Exception {
        var client = new Client();
        client.change("POST", "/api/accounts", Map.of("email", email(role), "penName", fixture + "-" + role,
                "password", PASSWORD, "role", "MODERATOR"), 201);
        return client;
    }

    String email(String role) {
        return fixture + "-" + role + "@example.org";
    }

    static long version(JsonNode work) {
        return work.get("version").asLong();
    }

    static Map<String, Object> revision(long version, String title, String body) {
        return Map.of("genre", "POEM", "version", version, "title", title, "body", body);
    }

    static List<String> ids(JsonNode array) {
        return StreamSupport.stream(array.spliterator(), false).map(item -> item.get("id").asText()).toList();
    }

    static String reportIdFor(JsonNode array, String workId) {
        var matches = StreamSupport.stream(array.spliterator(), false)
                .filter(item -> item.get("workId").asText().equals(workId)).toList();
        assertThat(matches).hasSize(1);
        return matches.getFirst().get("id").asText();
    }

    UUID accountId(String role) {
        return jdbc.sql("SELECT id FROM accounts WHERE email = ?").param(email(role)).query(UUID.class).single();
    }

    String published(String role) {
        return insertWork(accountId(role), "POEM", "Verso " + UUID.randomUUID(), "PUBLISHED", OffsetDateTime.now());
    }

    void state(String work, String state) {
        jdbc.sql("UPDATE works SET state = ? WHERE id = ?").params(state, UUID.fromString(work)).update();
    }

    static void concurrently(Callable<?> action) throws Exception {
        var barrier = new CyclicBarrier(2);
        Callable<?> startTogether = () -> {
            barrier.await();
            return action.call();
        };
        try (var pool = Executors.newFixedThreadPool(2)) {
            var first = pool.submit(startTogether);
            var second = pool.submit(startTogether);
            first.get();
            second.get();
        }
    }

    final class Client {
        final HttpClient http = HttpClient.newBuilder()
                .cookieHandler(new CookieManager(null, CookiePolicy.ACCEPT_ALL)).build();

        JsonNode get(String path, int status) throws Exception {
            return send(request(path).GET(), status);
        }

        JsonNode change(String method, String path, Map<String, ?> data, int status) throws Exception {
            var csrf = get("/api/csrf", 200);
            var builder = request(path).header(csrf.get("header").asText(), csrf.get("token").asText());
            if (data == null) return send(builder.method(method, HttpRequest.BodyPublishers.noBody()), status);
            return send(builder.header("Content-Type", "application/json")
                    .method(method, HttpRequest.BodyPublishers.ofString(json.writeValueAsString(data))), status);
        }

        void login(String email) throws Exception {
            var csrf = get("/api/csrf", 200);
            send(request("/api/session/login").header(csrf.get("header").asText(), csrf.get("token").asText())
                    .header("Content-Type", "application/x-www-form-urlencoded")
                    .POST(HttpRequest.BodyPublishers.ofString("email=" + email + "&password=" + PASSWORD)), 204);
        }

        HttpRequest.Builder request(String path) {
            return HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path));
        }

        JsonNode send(HttpRequest.Builder request, int status) throws Exception {
            var response = http.send(request.build(), HttpResponse.BodyHandlers.ofString());
            assertThat(response.statusCode()).as("%s returned %s", request.build().uri(), response.body())
                    .isEqualTo(status);
            return response.body().isBlank() ? null : json.readTree(response.body());
        }
    }
}

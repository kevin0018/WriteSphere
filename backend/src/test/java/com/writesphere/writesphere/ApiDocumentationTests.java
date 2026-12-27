package com.writesphere.writesphere;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = "writesphere.api-docs.enabled=true")
class ApiDocumentationTests {
    @LocalServerPort int port;
    @Autowired JsonMapper json;
    private final HttpClient http = HttpClient.newHttpClient();

    @Test
    void exposesSwaggerUiAndCurrentApiWithCorrectSecurityRequirements() throws Exception {
        var entry = get("/swagger-ui.html");
        assertThat(entry.statusCode()).isEqualTo(302);
        assertThat(entry.headers().firstValue("location")).hasValue("/swagger-ui/index.html");
        assertThat(get("/swagger-ui/index.html").body()).contains("Swagger UI");
        assertThat(get("/swagger-ui/swagger-initializer.js").statusCode()).isEqualTo(200);
        assertThat(get("/v3/api-docs.yaml").statusCode()).isEqualTo(200);
        assertThat(get("/v3/api-docs/swagger-config").statusCode()).isEqualTo(200);

        var docs = get("/v3/api-docs");
        assertThat(docs.statusCode()).isEqualTo(200);
        JsonNode schema = json.readTree(docs.body());
        assertThat(schema.path("openapi").asText()).startsWith("3.");
        assertThat(schema.at("/components/securitySchemes/sessionCookie/in").asText()).isEqualTo("cookie");
        assertThat(schema.at("/components/securitySchemes/csrfToken/name").asText()).isEqualTo("X-CSRF-TOKEN");
        var paths = schema.path("paths");
        assertThat(paths.propertyNames()).contains(
                "/api/accounts", "/api/csrf", "/api/session", "/api/session/login", "/api/session/logout",
                "/api/session/passkeys/login/options", "/api/session/passkeys/login",
                "/api/session/passkeys/register/options", "/api/session/passkeys/register",
                "/api/session/passkeys", "/api/session/passkeys/{id}",
                "/api/public/works", "/api/public/works/{id}", "/api/public/authors/{id}",
                "/api/editor/works", "/api/editor/works/{id}", "/api/editor/works/{id}/publish",
                "/api/editor/works/{id}/withdraw", "/api/bookshelf", "/api/bookshelf/{id}",
                "/api/collections", "/api/collections/{id}", "/api/collections/{id}/works",
                "/api/collections/{id}/works/{work}", "/api/public/collections/{id}",
                "/api/following", "/api/following/latest", "/api/following/{id}",
                "/api/notifications", "/api/notifications/{id}/read",
                "/api/public/works/{work}/comments", "/api/works/{work}/comments", "/api/works/{work}/comments/{id}",
                "/api/works/{id}/comments/{comment}/reports", "/api/likes", "/api/likes/{id}",
                "/api/reposts", "/api/reposts/{id}", "/api/public/authors/{id}/reposts",
                "/api/works/{id}/reports", "/api/moderation/reports", "/api/moderation/reports/{id}/resolve");
        assertThat(paths.path("/api/public/works").at("/get/security").isMissingNode()).isTrue();
        assertThat(paths.path("/api/csrf").at("/get/parameters").isMissingNode()).isTrue();
        assertThat(paths.path("/api/session/login").at("/post/security/0").propertyNames())
                .containsExactly("csrfToken");
        assertThat(paths.path("/api/editor/works").at("/post/security/0").propertyNames())
                .containsExactlyInAnyOrder("csrfToken", "sessionCookie");
        assertThat(paths.path("/api/moderation/reports").at("/get/responses/403/description").asText())
                .contains("Moderator");
        assertThat(paths.path("/api/public/works").at("/get/responses/200/content/application~1json/example/items/0/title").asText())
                .isEqualTo("Frente al mar");
        assertThat(paths.path("/api/accounts").at("/post/requestBody/content/application~1json/example/penName").asText())
                .isEqualTo("Seaside Reader");
        assertThat(paths.path("/api/public/works").at("/get/responses/400/content/application~1json/example/code").asText())
                .isEqualTo("invalid_cursor");
        assertThat(paths.path("/api/public/works/{id}").at("/get/responses/404/content/application~1json/example/code").asText())
                .isEqualTo("work_not_found");
        assertThat(paths.path("/api/editor/works/{id}").at("/put/responses/409/content/application~1json/example/code").asText())
                .isEqualTo("work_conflict");

        // Enabling documentation must not make any new API call anonymously writable.
        assertThat(get("/api/editor/works").statusCode()).isEqualTo(401);
        assertThat(get("/api/moderation/reports").statusCode()).isEqualTo(401);
        for (String path : List.of("/api/accounts", "/api/session/login",
                "/api/session/passkeys/login/options", "/v3/api-docs")) {
            assertThat(http.send(request(path).POST(HttpRequest.BodyPublishers.noBody()).build(),
                    HttpResponse.BodyHandlers.discarding()).statusCode()).isEqualTo(403);
        }
    }

    private HttpResponse<String> get(String path) throws Exception {
        return http.send(request(path).build(), HttpResponse.BodyHandlers.ofString());
    }

    private HttpRequest.Builder request(String path) {
        return HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path));
    }
}

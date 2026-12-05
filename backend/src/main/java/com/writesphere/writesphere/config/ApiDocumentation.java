package com.writesphere.writesphere.config;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.Operation;
import io.swagger.v3.oas.models.PathItem;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.media.Content;
import io.swagger.v3.oas.models.media.MediaType;
import io.swagger.v3.oas.models.media.ObjectSchema;
import io.swagger.v3.oas.models.media.Schema;
import io.swagger.v3.oas.models.media.StringSchema;
import io.swagger.v3.oas.models.parameters.RequestBody;
import io.swagger.v3.oas.models.responses.ApiResponse;
import io.swagger.v3.oas.models.responses.ApiResponses;
import io.swagger.v3.oas.models.security.SecurityRequirement;
import io.swagger.v3.oas.models.security.SecurityScheme;
import io.swagger.v3.oas.models.servers.Server;
import org.springdoc.core.customizers.OpenApiCustomizer;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration(proxyBeanMethods = false)
@ConditionalOnProperty(name = "writesphere.api-docs.enabled", havingValue = "true")
class ApiDocumentation {
    private static final String SESSION = "sessionCookie";
    private static final String CSRF = "csrfToken";
    private static final String JSON = "application/json";
    private static final String EXAMPLE_PASSWORD = "example-only-password";
    private static final Set<String> ANONYMOUS_WRITES = Set.of("/api/accounts", "/api/session/login", "/api/session/logout",
            PasskeyLogin.OPTIONS, PasskeyLogin.VERIFY);

    @Bean
    OpenAPI writeSphereOpenApi() {
        return new OpenAPI()
                .info(new Info().title("WriteSphere API").version("1")
                        .description("""
                                Create and publish poems or microfiction, discover public works, and manage a private bookshelf.
                                For writes, fetch GET /api/csrf in the same browser session and use its token in
                                the X-CSRF-TOKEN header. Fetch a fresh token after signing in or out.
                                The browser manages the HttpOnly JSESSIONID cookie; do not enter it into Swagger UI.
                                """))
                .servers(List.of(new Server().url("/")))
                .components(new Components()
                        .addSecuritySchemes(SESSION, new SecurityScheme().type(SecurityScheme.Type.APIKEY)
                                .in(SecurityScheme.In.COOKIE).name("JSESSIONID")
                                .description("Issued by WriteSphere; sent automatically by a same-origin browser."))
                        .addSecuritySchemes(CSRF, new SecurityScheme().type(SecurityScheme.Type.APIKEY)
                                .in(SecurityScheme.In.HEADER).name("X-CSRF-TOKEN")
                                .description("Current token returned by GET /api/csrf for this session.")));
    }

    @Bean
    OpenApiCustomizer writeSphereOperations() {
        return api -> {
            // These four requests are handled by Spring Security filters, not MVC controllers.
            var login = operation("passwordLogin", "Sign in with email and password", "204", "Signed in");
            login.requestBody(body("application/x-www-form-urlencoded", new ObjectSchema()
                    .addProperty("email", new StringSchema().format("email"))
                    .addProperty("password", new StringSchema().format("password"))
                    .required(List.of("email", "password")),
                    Map.of("email", "reader@example.org", "password", EXAMPLE_PASSWORD)));
            login.getResponses().addApiResponse("401", new ApiResponse().description("Invalid credentials"));
            api.path("/api/session/login", new PathItem().post(login));
            api.path("/api/session/logout", new PathItem()
                    .post(operation("sessionLogout", "Sign out", "204", "Session ended")));

            var options = operation("passkeyLoginOptions", "Get a passkey authentication challenge", "200",
                    "WebAuthn request options");
            options.description("Keep the session cookie and give the options to the browser WebAuthn API.");
            options.getResponses().get("200").content(new Content().addMediaType(JSON, new MediaType()
                    .schema(new ObjectSchema().description("PublicKeyCredentialRequestOptionsJSON"))
                    .example(Map.of("challenge", "ZXhhbXBsZS1jaGFsbGVuZ2U", "rpId", "localhost",
                            "allowCredentials", List.of(), "userVerification", "required"))));
            api.path(PasskeyLogin.OPTIONS, new PathItem().post(options));

            var verify = operation("passkeyLoginVerify", "Sign in with a passkey assertion", "204", "Signed in");
            verify.requestBody(new RequestBody().required(true)
                    .description("A fresh PublicKeyCredential.toJSON() result from navigator.credentials.get, "
                            + "using the challenge in the same session. A static example cannot authenticate.")
                    .content(new Content().addMediaType(JSON, new MediaType().schema(new ObjectSchema()
                            .addProperty("id", new StringSchema())
                            .addProperty("rawId", new StringSchema())
                            .addProperty("type", new StringSchema().example("public-key"))
                            .addProperty("response", new ObjectSchema()
                                    .description("AuthenticatorAssertionResponseJSON"))
                            .addProperty("clientExtensionResults", new ObjectSchema())
                            .required(List.of("id", "rawId", "type", "response"))))));
            verify.getResponses().addApiResponse("401", new ApiResponse().description("Invalid assertion"));
            api.path(PasskeyLogin.VERIFY, new PathItem().post(verify));

            api.getPaths().forEach((path, item) -> item.readOperationsMap().forEach((method, operation) ->
                    describeSecurity(path, method, operation)));
            requestExample(api.getPaths().get("/api/accounts").getPost(),
                    Map.of("email", "reader@example.org", "penName", "Seaside Reader", "password", EXAMPLE_PASSWORD));
            requestExample(api.getPaths().get("/api/editor/works").getPost(), Map.of("genre", "POEM"));
            var page = new LinkedHashMap<String, Object>();
            page.put("items", List.of(Map.of("id", "46fdfed1-0b2f-4d4a-9ffb-8275146595b6",
                    "authorId", "640facfe-3286-4d54-bd9d-3d9660db6b02", "penName", "Seaside Reader",
                    "genre", "POEM", "title", "Frente al mar", "excerpt", "Frente al mar, otra orilla.",
                    "publishedAt", "2026-01-01T10:00:00Z")));
            page.put("next", null);
            responseExample(api.getPaths().get("/api/public/works").getGet().getResponses().get("200"), page);
            responseExample(api.getPaths().get("/api/csrf").getGet().getResponses().get("200"),
                    Map.of("header", "X-CSRF-TOKEN", "token", "<session-specific-token>"));
            var feed = api.getPaths().get("/api/public/works").getGet();
            feed.getParameters().stream().filter(parameter -> "q".equals(parameter.getName())).findFirst()
                    .ifPresent(parameter -> parameter.example("mar").description(
                            "Case- and accent-insensitive title or pen-name search (up to 160 characters)."));
            problem(feed, "400", "Invalid search or cursor", "invalid_cursor");
            problem(api.getPaths().get("/api/public/works/{id}").getGet(), "404",
                    "No published work has this ID", "work_not_found");
            var editorWork = api.getPaths().get("/api/editor/works/{id}");
            problem(editorWork.getGet(), "404", "Work does not exist or is not owned by this account", "work_not_found");
            for (var write : List.of(editorWork.getPut(),
                    api.getPaths().get("/api/editor/works/{id}/publish").getPost(),
                    api.getPaths().get("/api/editor/works/{id}/withdraw").getPost())) {
                problem(write, "404", "Work does not exist or is not owned by this account", "work_not_found");
                problem(write, "409", "Stale work version or a state conflict", "work_conflict");
            }
        };
    }

    private static void describeSecurity(String path, PathItem.HttpMethod method, Operation operation) {
        boolean write = !(method == PathItem.HttpMethod.GET || method == PathItem.HttpMethod.HEAD);
        boolean publicRead = !write && (path.startsWith("/api/public/")
                || path.equals("/api/csrf") || path.equals("/api/session"));
        boolean session = !publicRead && !(write && ANONYMOUS_WRITES.contains(path));
        var requirement = new SecurityRequirement();
        if (session) {
            requirement.addList(SESSION);
            operation.getResponses().putIfAbsent("401", new ApiResponse().description("Authentication required"));
        }
        if (write) requirement.addList(CSRF);
        boolean moderator = path.startsWith("/api/moderation/");
        if (write || moderator) {
            String forbidden = moderator ? (write ? "Moderator role or valid CSRF token required"
                    : "Moderator role required") : "Missing or invalid CSRF token";
            operation.getResponses().putIfAbsent("403", new ApiResponse().description(forbidden));
        }
        if (!requirement.isEmpty()) operation.setSecurity(List.of(requirement));
    }

    private static Operation operation(String id, String summary, String status, String description) {
        return new Operation().operationId(id).summary(summary).addTagsItem("Session")
                .responses(new ApiResponses().addApiResponse(status, new ApiResponse().description(description)));
    }

    private static RequestBody body(String mediaType, Schema<?> schema, Object example) {
        return new RequestBody().required(true)
                .content(new Content().addMediaType(mediaType, new MediaType().schema(schema).example(example)));
    }

    private static void problem(Operation operation, String status, String description, String exampleCode) {
        operation.getResponses().addApiResponse(status, new ApiResponse().description(description)
                .content(new Content().addMediaType(JSON, new MediaType()
                        .schema(new ObjectSchema().addProperty("code", new StringSchema()))
                        .example(Map.of("code", exampleCode)))));
    }

    private static void requestExample(Operation operation, Object example) {
        jsonMedia(operation.getRequestBody().getContent()).example(example);
    }

    private static void responseExample(ApiResponse response, Object example) {
        jsonMedia(response.getContent()).example(example);
    }

    private static MediaType jsonMedia(Content content) {
        var media = content.get(JSON);
        if (media == null) {
            media = content.remove("*/*");
            if (media == null) media = new MediaType();
            content.addMediaType(JSON, media);
        }
        return media;
    }
}

# WriteSphere API

WriteSphere generates an OpenAPI document from its Spring MVC controllers, with
additional documentation for the login, logout and passkey requests handled by
Spring Security. The documentation and Swagger UI are off by default.

## Start the local API reference

From the repository root, start the development database:

```sh
docker compose up -d --wait db
cd backend
WRITESPHERE_API_DOCS_ENABLED=true ./mvnw spring-boot:run
```

On Windows PowerShell, use `$env:WRITESPHERE_API_DOCS_ENABLED = "true"` and
`.\mvnw.cmd spring-boot:run` after changing into `backend`. See the main
[README](../README.md) for the JDK, Docker and database requirements.

- [Swagger UI](http://127.0.0.1:8080/swagger-ui.html)
- [OpenAPI JSON](http://127.0.0.1:8080/v3/api-docs)
- [OpenAPI YAML](http://127.0.0.1:8080/v3/api-docs.yaml)

Use these URLs on the backend development port, not the Angular dev server or
SSR proxy. Keep the opt-in disabled on public instances.

## Try a request

Start with `GET /api/public/works?genre=POEM&q=mar` in Swagger UI. This request is
anonymous. Its result has an `items` array and a `next` cursor (or `null`). The
following command is equivalent:

```sh
curl -fsS 'http://127.0.0.1:8080/api/public/works?genre=POEM&q=mar'
```

Example response for a database with matching data:

```json
{
  "items": [
    {
      "id": "46fdfed1-0b2f-4d4a-9ffb-8275146595b6",
      "authorId": "640facfe-3286-4d54-bd9d-3d9660db6b02",
      "penName": "Seaside Reader",
      "genre": "POEM",
      "title": "Frente al mar",
      "excerpt": "Frente al mar, otra orilla.",
      "publishedAt": "2026-01-01T10:00:00Z"
    }
  ],
  "next": null
}
```

For the next page, send `next.publishedAt` as `before` and `next.id` as
`beforeId`, together with the same filters. Both cursor parameters are required
when paginating.

## Sessions and authenticated requests

The API uses a server-side session with an HttpOnly `JSESSIONID` cookie, not a
bearer token. Registration does not sign you in. For every write, first call
`GET /api/csrf` in the same session and send its token as `X-CSRF-TOKEN`.
Read it again after signing in or out, because authentication changes the token.

In Swagger UI:

1. Execute **GET /api/csrf** and copy the returned `token`.
2. Click **Authorize** and paste it into `csrfToken`. Do not fill the
   `sessionCookie` field: the same-origin browser already manages that cookie.
3. Create a test account with **POST /api/accounts** if you don't have one.
4. Sign in with **POST /api/session/login** (email and password form fields).
   Expect **204**. Fetch a fresh CSRF token as in steps 1–2 before another write.
5. Execute **POST /api/editor/works** with `{"genre":"POEM"}`. Expect **201**
   and a private draft. Keep its `id` and `version` if you want to edit it.

You can also use a cookie jar outside the browser. The example uses curl, jq
and a disposable account in your local database:

```sh
base=http://127.0.0.1:8080
cookies=$(mktemp)
csrf() { curl -fsS -b "$cookies" -c "$cookies" "$base/api/csrf" | jq -r .token; }

token=$(csrf)
curl -fsS -b "$cookies" -c "$cookies" -H "X-CSRF-TOKEN: $token" \
  -H 'Content-Type: application/json' \
  -d '{"email":"reader@example.org","penName":"Seaside Reader","password":"example-only-password"}' \
  "$base/api/accounts"

token=$(csrf)
curl -fsS -b "$cookies" -c "$cookies" -H "X-CSRF-TOKEN: $token" \
  --data-urlencode 'email=reader@example.org' \
  --data-urlencode 'password=example-only-password' "$base/api/session/login"

token=$(csrf)
curl -fsS -b "$cookies" -c "$cookies" -H "X-CSRF-TOKEN: $token" \
  -H 'Content-Type: application/json' -d '{"genre":"POEM"}' "$base/api/editor/works"
rm -f -- "$cookies"
```

Passkey enrollment and sign-in use a fresh WebAuthn challenge and the browser's
`navigator.credentials` API. A sample assertion cannot be replayed from
Swagger UI; use WriteSphere's account UI to exercise the full ceremony.

The API returns `401` when authentication is required. A missing or invalid
CSRF token typically returns `403`; moderation also requires the moderator
role. Domain errors can include a JSON code, such as
`{"code":"work_conflict"}` for a stale draft version. Withdrawn or hidden works
are not exposed through the public work endpoints.

## Reading collections

All private operations use the current session. Writes require CSRF and return
204 unless specified. IDs are UUIDs. Missing resources and other owners'
collections return 404.

- `GET /api/collections` lists the owner's entries (`id`, `name`, `shared`).
  `POST` with `{"name":"Mar"}` creates a private entry (201, 1–80 characters).
- `PUT /api/collections/{id}` takes `{"name":"Mar","shared":true}`.
  Setting `shared` to false revokes access. `DELETE` removes the collection.
- `GET /api/collections/{id}/works` returns the owner's visible work summaries.
  `PUT` or `DELETE` on `/api/collections/{id}/works/{work}` adds a published
  work or removes a selection idempotently. Bookmarks are separate.
- `GET /api/public/collections/{id}` powers the stable `/colecciones/{id}` URL.
  Only shared collections return 200 with `id`, `name`, `ownerId`, `penName`
  and published `works` in reverse addition order. Rename preserves the URL.

## Following authors

- `GET /api/following` lists the signed-in reader's authors (`id`, `penName`).
  `GET /api/following/latest` shows their 12 most recent published works,
  ordered by publication time and UUID descending. Unfollowing removes the
  author's works from this view. Neither list nor counts are public.
- `GET /api/following/{authorId}` returns `{"active":true}` or false.
  Idempotent `PUT` and `DELETE` return 204. Following yourself returns 400
  (`self_follow`), following an unknown account returns 404.

## Publication notifications

`GET /api/notifications` returns the current recipient's notices newest first
(`id`, `workId`, `title`, `authorId`, `penName`, `publishedAt`, `read`).
`PUT /api/notifications/{id}/read` idempotently marks one as read (204).
Other recipients' notices and unavailable works return 404 on writes and
are omitted from the list.

First publication inserts one row per current follower in the publishing
transaction. Edits, repeated publication and republishing after withdrawal
never deliver again. Unfollowing stops future deliveries. Old notices retain
their read state and only surface while the work is published. There are no
email or push deliveries.

## Comments and moderation

- `GET /api/public/works/{work}/comments` returns plain text comments newest
  first (`id`, `authorId`, `penName`, `body`, `createdAt`).
  `POST /api/works/{work}/comments` with `{"body":"Otra ola"}` returns the new
  comment (201, nonblank, up to 2,000 characters). Only its writer can
  `DELETE /api/works/{work}/comments/{id}` (204). Unavailable works and
  inaccessible comments return 404. Deletion removes the text from view.
- `POST /api/works/{work}/comments/{id}/reports` accepts the same reason as
  work reports (204). Only one pending report per reader per target is kept.
  The moderator queue includes `commentId` and `commentBody` for comments.
  The existing resolve endpoint accepts DISMISS or HIDE. Hiding a comment
  leaves the parent work intact. Resolved reports retain the audit history.

## Likes

`GET /api/likes` lists the signed-in reader's liked, currently published work
summaries, newest like first. `GET /api/likes/{workId}` returns
`{"active":true}` or false. `PUT` adds a like and `DELETE` removes it
(idempotent, 204, no body). GET status and PUT return 404 for unavailable
works. DELETE always returns 204. Likes are private and independent of saves.

## Reposts

`GET /api/reposts/{workId}` returns the current reader's `active` flag.
`PUT` shares the original work on the reader's public profile. `DELETE`
revokes that share. Both are idempotent (204). Status and PUT require a
published work (404 otherwise). DELETE also works after withdrawal.

`GET /api/reposts` returns the current reader's `accountId` and `works`.
`GET /api/public/authors/{id}/reposts` returns only the published summaries,
newest share first. Original authorship and links are retained. A repost
does not publish a copy, send a notification, like or bookmark the work.

# WriteSphere

WriteSphere is a web app for writing, publishing, and reading poems and
flash fiction in Spanish. It includes an autosaving editor with version
checks, a private bookshelf, password and passkey sign-in, and report
moderation.

Browse **Descubrir** or select **Siguiendo** for the 12 latest publications
by authors you follow. Open a work to read and comment, then return to the
same item in the filtered list. From the feed or the full text, you can
follow the author, like the work, save it privately or repost it with the
original byline.

Open **Guardados** for your bookshelf and **Mi perfil → Avisos de publicación**
for new publication notices. **Colecciones** lets you organize selections
and share them with a stable link. Collections start private and remain
separate from bookmarks.

## Quick start with Docker

Install Git and Docker with the Compose v2 plugin, then run:

```sh
git clone https://github.com/kevin0018/WriteSphere.git
cd WriteSphere
docker compose up --build -d --wait
```

Open [localhost:4000](http://localhost:4000). The first build can take a few
minutes. Use `docker compose logs -f` to watch startup and
`docker compose down` to stop the stack. PostgreSQL data stays in the
`postgres` volume unless you remove it explicitly.

## Develop from source

You need JDK 25, Node.js 26.13.1 (see [`frontend/.nvmrc`](frontend/.nvmrc)),
pnpm 11.25.0, and a PostgreSQL 18 instance. The Maven Wrapper downloads Maven
3.9.11, so you do not need a separate Maven installation. The commands below
use Docker Compose only for the database; stop the full Docker stack first
if you already started it.

From the repository root, start PostgreSQL and the API:

```sh
docker compose up -d --wait db
cd backend
./mvnw spring-boot:run
```

On Windows PowerShell, run `.\mvnw.cmd spring-boot:run` in place of
`./mvnw spring-boot:run`. The API listens on port 8080, and Flyway applies
migrations on startup. To use your own PostgreSQL database instead of the
Compose service, set `WRITESPHERE_DB_URL` (a JDBC URL),
`WRITESPHERE_DB_USER`, and `WRITESPHERE_DB_PASSWORD` before starting the API.

In a second terminal at the repository root, start Angular:

```sh
cd frontend
pnpm install --frozen-lockfile
pnpm start
```

Open [localhost:4200](http://localhost:4200) for live reload. To test
server-side rendering (SSR), keep the API running and use the following
commands in `frontend/` instead:

```sh
pnpm build
pnpm serve:ssr:frontend
```

Open [localhost:4000](http://localhost:4000) for the SSR build. Use
`localhost` rather than an IP address when testing passkeys, because the
default WebAuthn configuration is tied to that hostname.

## Architecture

| Component | Implementation |
| --- | --- |
| [Frontend](frontend/) | Angular 22, TypeScript, Tailwind CSS, and Spartan NG. Public reading pages use SSR. |
| [Backend](backend/) | REST API built with Spring Boot 4, Java 25, and Spring Security. |
| [Persistence](database/database-schema.md) | PostgreSQL 18, Flyway migrations, and repositories backed by JPA or JDBC. |

## Project guides

- [Contributing and running tests](CONTRIBUTING.md)
- [OpenAPI and interactive API documentation](docs/api.md)
- [CI and browser smoke test](docs/ci.md)
- [Operations and production configuration](docs/operations.md)

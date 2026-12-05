# Contributing to WriteSphere

## Choose a change

1. Check the [open issues](https://github.com/kevin0018/WriteSphere/issues)
   and linked pull requests before starting, so two contributors do not pick
   up the same work.
2. Follow the [local setup](README.md#develop-from-source), then create a branch
   from the latest `main`.

   ```sh
   git switch main
   git pull --ff-only
   git switch -c feature/short-description
   ```

3. Keep changes scoped to one issue where practical. Update tests and
   documentation with any behavior change. Project documentation and pull
   requests should be in English; keep user-facing copy in Spanish.

## Run checks before opening a PR

Run the following backend commands from the repository root. Start the
database service (or configure your own disposable development database)
before running Maven; the integration tests need PostgreSQL, but do not
require the API to be running in a separate process.

```sh
docker compose up -d --wait db
cd backend
./mvnw verify
```

On Windows PowerShell, use `.\mvnw.cmd verify` in `backend/`.

In a terminal at the repository root, run the frontend checks:

```sh
cd frontend
pnpm install --frozen-lockfile
pnpm test --watch=false
pnpm build
```

For changes to public rendering or the publication flow, also run the
[Chromium smoke test](docs/ci.md). The browser test creates a test account and
work, so run it against a disposable local stack only.

GitHub Actions runs the backend, frontend, and Chromium checks on pull
requests and on pushes to `main`. See [CI](docs/ci.md) for what each check does.

## Open the pull request

Push your branch and open a PR targeting `main`. State what changed, link
related issues, and include the commands or CI checks you ran. Use
`Closes #<number>` only for issues the PR fully resolves. For visible UI
changes, include a screenshot or brief reproduction steps when useful.

Do not commit local credentials, database data, or generated build output.
Keep existing Flyway migrations unchanged once applied; add a new migration
for changes to the database schema.

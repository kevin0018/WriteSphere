# WriteSphere data model

This page describes the PostgreSQL schema used by the running application.
[Flyway migrations](../backend/src/main/resources/db/migration/) are the
source of truth for table definitions, constraints, and indexes. Hibernate
validates that schema at startup; it does not create or alter it.

## Tables and read model

| Migration | Relation | Keys, constraints, and purpose |
| --- | --- | --- |
| [V1](../backend/src/main/resources/db/migration/V1__create_accounts_and_works.sql), [V5](../backend/src/main/resources/db/migration/V5__default_new_accounts_to_member.sql) | `accounts` | UUID primary key. Unique email and normalized pen-name key; the display pen name preserves the submitted spelling. Stores a password hash and a role (`MEMBER` or `MODERATOR`). New accounts default to `MEMBER`. |
| [V1](../backend/src/main/resources/db/migration/V1__create_accounts_and_works.sql) | `works` | UUID primary key and one author via `author_id → accounts.id`. Stores genre (`POEM` or `MICROFICTION`), title, body, state (`DRAFT`, `PUBLISHED`, or `HIDDEN`), version, and timestamps. A published row must have a publication timestamp. |
| [V1](../backend/src/main/resources/db/migration/V1__create_accounts_and_works.sql) | `published_works` (view) | Joins works to their author's display pen name and includes only `PUBLISHED` rows. It contains no account emails or password hashes. Feed and author-page cursors use publication time and work ID. |
| [V2](../backend/src/main/resources/db/migration/V2__create_bookshelf.sql) | `bookmarks` | Composite primary key (`account_id`, `work_id`), with foreign keys to accounts and works, plus `saved_at`. Each account can save a work at most once. |
| [V3](../backend/src/main/resources/db/migration/V3__create_reports.sql) | `reports` | UUID primary key. References a work, a reporter, and optionally the deciding moderator. At most one open report per work and reporter. A resolved report must record the decision (`DISMISS` or `HIDE`), resolution time, and moderator together. |
| [V4](../backend/src/main/resources/db/migration/V4__create_passkeys.sql) | `user_entities`, `user_credentials` | WebAuthn user entities link to an account by email. Each credential has its own credential ID and links to a user entity. The credential table stores public keys, counters, metadata, and labels, not authenticator private keys. |

The primary timeline index covers published works by publication timestamp
and ID. The editor uses a separate author/update-time index. Bookmarks have a
per-account recency index, and pending reports have their own queue index.

## Persistence by use case

Application services use ports and domain records rather than exposing database
rows over HTTP. The adapters use the same PostgreSQL database for commands and
read models.

| Area | Persistence adapter and boundary |
| --- | --- |
| Accounts | `PostgresAccountStore` implements `AccountStore` using JDBC. Registration normalizes the email and pen-name key; public profiles expose the pen name, not the email. |
| Drafts and publication | `JpaWorkStore` maps the `Work` domain record to the JPA `WorkRow` entity. Its `@Version` column supports optimistic locking; editor commands also check the supplied version and author. `PostgresEditorQueries` reads only the signed-in author's works. |
| Public reading | `PostgresPublishedWorks` reads from `published_works` for the feed, work detail, and author pages. The feed applies genre and title/pen-name filters before pagination. |
| Private bookshelf | `PostgresBookmarks` uses JDBC for writes and reads. An idempotent insert checks the published view, and reads join that view so withdrawn or hidden works are excluded without deleting their bookmark rows. |
| Moderation | `PostgresReports` uses JDBC to file reports and lock them for resolution. The moderation transaction changes the report and, when needed, hides the work via `WorkStore`. The author cannot publish a hidden work again. |
| Passkeys | Spring Security's JDBC repositories manage WebAuthn user entities and credentials. Foreign keys keep those rows associated with the account. |

Edits and withdrawal keep the work ID and first publication timestamp. A
withdrawn work moves back to `DRAFT`, and moderation can move it to `HIDDEN`.
Both states are immediately excluded from the published view after the
transaction commits. For production database roles and grants, see the
[operations guide](../docs/operations.md) and
[post-migration grants](production/afterMigrate.sql).

## Implemented MVP versus the original design

The [MVP scope](../MVP.md) covers accounts and sessions, private drafts,
publication and public reading, a private bookshelf, and work reports. The
corresponding database adapters and HTTP routes exist. The original drawing
is useful as design history, not as a schema or endpoint contract.
In particular, its `UserPost` idea became private bookmarks; comments,
following, notifications, and public collections have separate follow-up
issues. Likes and reposts are not part of this implemented MVP.

[View the original conceptual diagram](Project%20WriteSphere.png).

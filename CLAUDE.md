# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A Redmine plugin that imports Toggl time entries into Redmine. The `7.x` branch targets Redmine 7.0;
the Docker dev env runs Redmine 7.0 on Ruby 4.0 and Rails 8.1. `6.x` and `5.x` are the Redmine 6.1
and 5.1 lines. It is not a standalone Rails app: it only runs when mounted at
`plugins/toggl2redmine` inside a Redmine install, which the Docker setup does for you.

## Dev environment and commands

Everything runs inside Docker containers via `rake` tasks on the host (see `Rakefile`):

```bash
docker compose up            # first time; Ctrl+C once WEBrick is listening on :3000
docker compose start
rake provision               # bundle install + seed data
rake info                    # URLs and demo logins (admin/admin, jsmith/jsmith)
```

Optional `.env` (gitignored, see `.env.example`; `rake provision:toggl` prompts for it): with
`TOGGL_API_TOKEN` set, `rake db:seed` (dev only, `.docker/redmine/seeds.rb`) saves the token on
`jsmith` and creates sample Toggl entries for today in a Toggl workspace named `Toggl2Redmine`,
tagged `t2r-sample`; reseeding deletes and recreates only tagged entries. The seed also moves
fixture time entries to today (Toggl v9 only serves roughly the last 3 months). Recreate the
redmine container after changing `.env` (`provision:toggl` does this automatically).

Testing and linting:

```bash
rake reset RAILS_ENV=test    # prepare/reset the test DB (needed before Ruby tests)
rake test                    # Ruby + browser + JS tests
rake test_ruby               # Ruby unit + integration tests (not browser tests)
rake test_ruby TYPE=units    # or TYPE=integration (redmine:plugins:test:<type>)
rake test_ruby TEST=test/unit/models/toggl_service_test.rb   # single file, path relative to plugin root
rake test_system             # browser tests (test/system), via the selenium container
rake test_system TEST=test/system/toggl_import_test.rb   # single browser test file
rake test_javascript         # mocha in the node container
rake lint                    # rubocop + eslint
rake watch                   # esbuild --watch: rebuild the JS bundle on TS change
rake ssh                     # shell in the redmine container (SERVICE=node for node)
```

`rake reset` deletes the container's generated `db/schema.rb` first: since Rails 8, `db:migrate` loads
that file into an empty database, and it includes the plugin's tables but not the plugin's migration
versions, so `redmine:plugins:migrate` would fail with "Table 'toggl_mappings' already exists".

Single Ruby test by name: `rake ssh RAILS_ENV=test`, then
`rake test TEST=plugins/toggl2redmine/test/... TESTOPTS="-n /pattern/"`.

CI (`.github/workflows/validation.yml`, on pushes to `*.x` branches and on pull requests) has two
jobs. `check_ruby` checks out Redmine `7.0-stable`, installs its gems on Ruby 4.0 with MySQL 8, then lints with Redmine's own
Rubocop (same command as `rake lint`) and runs `redmine:plugins:test`; tests still run if linting
fails. Rubocop targets Ruby 3.2, the oldest Ruby Redmine 7.0 supports. `check_javascript` runs ESLint and
mocha from `assets.src/` on Node 22.
Rubocop config is `.rubocop.yml` (max line length 120, most Metrics cops disabled).

## Architecture

### Backend (Ruby, Redmine plugin)

- `init.rb` registers the plugin, adds the "Toggl" application menu item, and includes
  `Toggl2Redmine::TimeEntryPatch` into Redmine's `TimeEntry` (adds
  `has_many :toggl_mappings, dependent: :destroy`).
  - Do **not** wrap `init.rb` in `Rails.configuration.to_prepare`: Redmine (5.1+)
    `PluginLoader` already runs every plugin's `init.rb` inside `to_prepare` (and again on each
    code reload). A nested `to_prepare` never runs at boot, so the plugin silently fails to register
    (no menu, no translations, `redmine:plugins:migrate` says "Plugin toggl2redmine was not found").
  - `lib/` is autoloaded by Zeitwerk, so file paths must match constants
    (`lib/toggl_2_redmine/time_entry_patch.rb` → `Toggl2Redmine::TimeEntryPatch`). Apply patches
    from `init.rb` by constant (`TimeEntry.include ...`), not with `require`, so they are re-applied
    after reloads. Verify with `rails zeitwerk:check` inside the redmine container.
- The user's Toggl token lives in a Redmine **user custom field named "Toggl API Token"**, created
  by migrations. `T2rBaseController#validate_user` looks it up by name and redirects to
  `/my/account` if missing; all plugin controllers inherit from it.
- Controllers expose a small JSON API consumed by the frontend (`config/routes.rb`):
  - `t2r_import#index` renders the single page; `t2r_import#import` creates one Redmine
    `TimeEntry` plus one `TogglMapping` per Toggl ID inside a DB transaction.
  - `t2r_toggl#read_time_entries` / `read_workspaces` proxy Toggl via `TogglService`.
  - `t2r_redmine#read_time_entries` returns the user's existing Redmine entries.
- Models in `app/models/` are mostly plain `ActiveModel` objects, not tables:
  - `TogglService` – the interface: `load_time_entries` / `load_workspaces` validate, filter by
    workspace and parse into `TogglTimeEntry` / `TogglWorkspace`. Subclasses only implement the raw
    `fetch_time_entries` / `fetch_workspaces` (hashes shaped like Toggl v9). `TogglService::Error`
    is shared. `TogglApiService` is the real one (`Net::HTTP`, Toggl Track API v9, basic auth with
    the token); controllers get it from `T2rBaseController#toggl_service`.
  - `TogglTimeEntry` – parses the Toggl description (`#123 comment` or `Tracker #123 comment`) into
    `issue_id` and `comments`; without an issue ID, the whole description becomes the comment (the
    entry is then invalid, but recognizable). Status is `running` (negative duration), `imported`
    (has a mapping), or `pending`.
  - `TogglTimeEntryGroup` – groups entries by `key` = `issue_id:downcased comments:status`, which is
    how many Toggl entries collapse into one Redmine entry.
  - `TogglMapping` – the only plugin-owned table (`toggl_mappings`): Toggl ID → Redmine time entry.
    Uniqueness of `toggl_id` is what prevents duplicate imports.

### Frontend (TypeScript)

- Source is in `assets.src/javascripts/` (`t2r.ts` entry + `t2r/*` modules). `npm run compile`
  type-checks with `tsc --noEmit` and bundles with esbuild into a single
  `assets/javascripts/t2r.js`, which **is committed** and loaded as an ES module from
  `app/views/t2r_import/index.html.erb`. After changing TS, recompile and commit the bundle.
- Redmine 6+ serves plugin assets through Propshaft straight from the plugin's `assets/` dir, under
  digested names (`t2r-<digest>.js`). Undigested paths 404, which is why the JS must be one bundle
  (relative `import`s between files would break). There is no asset copying step anymore.
- The view injects globals the TS relies on: `T2R_REDMINE_API_KEY`, `T2R_TRANSLATIONS`,
  `T2R_BUTTON_ACTIONS`. Frontend strings come from `config/locales/*.yml` keys passed via
  `T2rImportController#translation_hash`, so new user-facing JS strings need a locale key there.
- CSS is edited directly in `assets/stylesheets/t2r.css` (no source build).
- JS tests: mocha + chai + jsdom, `assets.src/javascripts/test/**/*.test.ts`.

### Tests

Ruby tests use `T2r::TestCase` / `T2r::IntegrationTest` from `test/test_helper.rb`, which point
fixtures at the plugin's `test/fixtures/` (including Redmine core tables). No test hits the real
Toggl API: `TogglApiService` tests mock `Net::HTTP` with canned bodies from
`test/fixtures/toggl/*.json`; controller tests stub `TogglService` methods with Mocha
(`expects(:load_time_entries).with(...)`) to check the arguments. For realistic data, use
`TogglFakeService` (`test/support/`), which returns data built in the test with
`TogglFakeService.time_entry(...)` / `.workspace(...)`, plugged in with
`use_toggl_service(fake)`.

Browser tests (`test/system/`) inherit `T2r::SystemTestCase` (`test/application_system_test_case.rb`),
built on Redmine's `ApplicationSystemTestCase` (Capybara + Selenium). They drive Chromium in a pinned
`selenium/standalone-chromium` container (compose service locally, job service in CI) via Redmine's
`SELENIUM_REMOTE_URL` / `CAPYBARA_*` env vars, never the CI runner's own Chrome (its newer versions
break Capybara's session reset). The browser hits a test server in the same process, so `use_toggl_service`
works for them too. Redmine's plain `redmine:plugins:test` includes `test/system`, so run units,
integration and system as separate tasks. Gotchas: a Toggl row's fields stay disabled until its
checkbox is ticked, and activity dropdowns load asynchronously (see `select_for_import`). The base class
clears cookies and local storage at the **start** of each test (via Redmine's static
`/404.html`): cleaning up at the end loses a race with the page's in-flight requests, which can set
the session cookie again and leave the next test logged in.

## Translations

Locales: `en`, `es`, `fr`, `ja` in `config/locales/`. Keep keys in sync across all four.

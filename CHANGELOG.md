# Changelog

## [Unreleased]

## 0.3.0

### Breaking changes

- Starting with 0.3.0, flomo-web requires Node.js 22.12.0 or newer. Older runtimes exit with status 1 and an upgrade message on stderr, including in scripts. Upgrade Node.js or keep using `flomo-web-cli@0.2`.

### Sync and cache

- Use `sync --resume` after `max_pages` on the same account. Full pages with missing or repeated cursors fail without replacing the previous cache, including cycles across resumptions. A short page ends the sync.
- Numeric strings in seconds or milliseconds now yield ISO dates. Missing update times and invalid dates stay empty. Run `flomo-web sync` once to refresh existing timestamps. Older partial caches remain readable but require a fresh sync before resuming. Older clients cannot read partial caches with cursor history. Start a fresh sync if downgrading.

### Maintenance

- Upgrade Commander to 15 and Vitest to 5.

## 0.2.1

### Deprecated

- Node.js 20 reached end-of-life in April 2026. 0.3.0 will require Node.js 22.12 or newer; interactive runs on older versions print an upgrade notice (scripts and `--json` output are unaffected).

### Maintenance

- Update commander to 14.0.3 (the newest major that supports Node.js 20), dotenv to 18, and zod to 4. `.env` is loaded quietly, since dotenv 17+ otherwise prints a status line to stderr. Memo Caches and user config written by 0.2.0 still load.
- Run CI on Node.js 20.19, 22, and 24, and update GitHub Actions to `actions/checkout` and `actions/setup-node` v7.
- Dependabot holds updates that require Node.js 22.12 (`vitest` 5, `commander` 15) until 0.3.0, and ignores `@types/node` and `actions/ai-inference` majors.

## 0.2.0

- Interpret zoneless flomo date strings (`YYYY-MM-DD HH:mm:ss`) in the configured timezone instead of the host timezone, fixing shifted `createdAt`/`updatedAt` and sync cursors that could skip memos on hosts outside that timezone. Run `flomo-web sync` once to rewrite a Memo Cache created before this fix.
- Return a generic message for unexpected (`UNKNOWN`) errors from the shared core `toPublicError`, replacing the separate CLI and `random` fallbacks.
- Align the shared flomo core with flomo-web-mcp 0.2.0.
- Rework the README: npm install first with a quick start, a full environment variable table, and sections shared verbatim with flomo-web-mcp (guarded by a fingerprint test).
- Check dependency advisories in a separate daily and on-change `Dependency audit` workflow instead of `npm run verify`, add Dependabot security and grouped version updates, and gate `npm publish` on `npm run audit:prod`.
- Refresh the development dependency lockfile to clear new moderate npm audit findings in `vitest` and `esbuild`.

## 0.1.6

- Write user configuration and the memo cache through atomic private-file replacement.
- Preserve the previous local state and clean temporary files when a write fails.
- Centralize private-file permission hardening and document local-state terminology.
- Refresh the development dependency lockfile to pass the release security audit.

## 0.1.5

- Preserve memo line breaks and richer text layout when parsing flomo HTML content.
- Prefer full memo content over flattened summaries.
- Repair cached memo text from stored HTML when cached content was previously flattened.

## 0.1.4

- Add `flomo-web random` to refresh memos by default and show one random memo.
- Support `random --no-sync`, `--tag`, `--exclude-tag`, and JSON refresh metadata.
- Document the random memo workflow in Chinese and English READMEs.

## 0.1.3

- Fix `flomo-web sync` for image-only and attachment-only memos with empty text content.
- Preserve parsed memo file metadata in sync results and the local cache.
- Refresh the lockfile so CI's moderate-or-higher npm audit gate passes.

## 0.1.2

- Fix `flomo-web --version` to read the package version instead of using a stale hardcoded value.

## 0.1.1

- Restore source, tests, and TypeScript project files for GitHub development.
- Add GitHub CI, contribution guide, security policy, and issue/PR templates.
- Add npm repository metadata and a repeatable full verification script.
- Add automated npm publishing through GitHub Actions Trusted Publishing.
- Fix human-readable memo timestamps to honor the configured timezone.
- Fix cross-platform CI test failures on Ubuntu runners.

## 0.1.0

- Add independent `flomo-web` CLI package.
- Add list, search, sync, get, create, and config commands.
- Add human output by default and `--json` for automation.
- Add persistent sync cache for all-notes search and get.

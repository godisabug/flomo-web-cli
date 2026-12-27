# Contributing

This project is a third-party CLI for flomo Web. It is not affiliated with flomo.

## Local Setup

```bash
npm install
npm run build
npm run verify
```

Use Node.js 22.12.0 or newer.

## Development Workflow

- Keep runtime changes in `src/` and tests in `tests/`.
- Run `npm run verify` before opening a pull request.
- Do not commit `.env`, tokens, cookies, memo cache files, or raw flomo responses.
- Keep README examples aligned with the implemented CLI commands.
- README sections between `<!-- shared: ... -->` and `<!-- /shared -->` are identical in flomo-web-cli and flomo-web-mcp (both `README.md` and `README.en.md`). Change them in both repositories and update the fingerprints in `tests/readmeShared.test.ts`.
- Prefer small pull requests with a clear problem statement and verification notes.

## Pull request checks

Every PR update and push to `master` runs `npm run verify` in UTC on Node.js 22.12.0, 22, 24 and 26. Node.js 24 also checks the package contents and workflow files. It reruns the tests in Asia/Shanghai. Node.js 26 reruns them in America/New_York to cover a host with daylight saving time. New PR updates supersede older CI runs for that PR. Manual reruns and default-branch runs stay independent.

## Bug report summaries

The issue workflow reads the current bug form. It can name known CLI commands and request missing sections using fixed text. It skips short complete reports, other issue types and duplicate comments. No issue text is sent to a model or copied into a comment. Run `npm test -- tests/issueSummary.test.mjs` to exercise the handler locally.

## Dependency Security

- `npm run verify` checks the code only. Dependency advisories are published continuously, so they are checked separately and never block unrelated changes.
- `.github/workflows/audit.yml` runs `npm run audit:prod` and `npm run audit:all` daily and on changes to package metadata, the lockfile, npm configuration or the audit workflow. Both reports run even if the first one finds an advisory.
- Dependabot opens pull requests for vulnerable dependencies (security updates) and grouped weekly version updates. Review and merge them instead of running `npm audit fix` by hand.
- `prepublishOnly` runs `npm run audit:prod`, so a release cannot be published while a runtime dependency has a moderate or higher advisory.

## Package Boundary

The GitHub repository contains source, tests, and maintenance files. The npm package is intentionally limited by `package.json#files` to runtime files and user-facing docs.

## Release Publishing

Pushing a `v*` tag starts [publish.yml](.github/workflows/publish.yml). The tagged commit must be on `master`. A read-only job checks the package name and exact version tag, confirms the version is unpublished, runs `npm run verify` and explicitly runs `npm run prepublishOnly` for the production dependency audit. A registry error stops the release.

The publishing job alone has an OIDC token. It downloads the verified tarball by artifact ID and uses npm Trusted Publishing with lifecycle scripts disabled. The same packaging check runs in CI on Node.js 24.

Before the first automated release, configure npm Trusted Publishing for this package:

- Package: `flomo-web-cli`
- Repository: `godisabug/flomo-web-cli`
- Workflow: `publish.yml`

To publish a new version:

```bash
npm version patch
git push origin master --follow-tags
```

Use `minor` or `major` instead of `patch` when the release scope requires it.

# Repository Tooling

This repository is built from
[`github-repository-template`](https://github.com/WhiteWoodTech/github-repository-template): Bun, Husky and
lint-staged, markdownlint and yamllint, gitmoji commits checked by commitlint, semantic-release, GitHub settings
as code, Renovate and Dependabot. This page gathers the commands, the git hooks and the configuration files. Git and commit
conventions are in [`CONVENTIONS.md`](CONVENTIONS.md#git-conventions), the version bump table in
[`TECHNICAL_GUIDE.md`](TECHNICAL_GUIDE.md#release-releaseconfigjs) and the npm publishing procedure in
[`DEPLOY.md`](DEPLOY.md#publishing-the-hashquiz-package).

## Commits

```bash
bun run commit        # Interactive gitmoji commit
bun run lint:commit   # Validate the last commit message
```

Accepted formats:

- **Gitmoji**: `✨ Add new feature`
- **Conventional**: `feat(scope): Add new feature`

## Linting

```bash
bun run lint          # Lint markdown and YAML
bun run lint:md       # Lint markdown only
bun run lint:md:fix   # Auto-fix markdown
bun run lint:yaml     # Lint YAML files
```

## Release

```bash
bun run release:dry   # Preview the next version and notes locally
bun run sync:develop  # Rebase develop onto main after a release, push with lease
bun run changelog     # Regenerate CHANGELOG.md entries
```

`main` publishes stable versions (npm `latest`), a manual run of the release workflow on `develop` publishes
`-beta.N` prereleases (npm `beta`). `develop` requires a linear history.

## Git Hooks

Hooks are configured by Husky (`bun install` runs `prepare`):

- **pre-commit**: lint-staged runs `markdownlint --fix` on staged Markdown and `yamllint` on staged YAML
- **commit-msg**: commitlint validates the commit message format

## Configuration Files

| File | Purpose |
|------|---------|
| `.github/settings.yml` | GitHub settings: branches, merge rules, labels, protection |
| `renovate.json` | Renovate dependency updates |
| `.github/dependabot.yml` | Dependabot dependency updates |
| `.gitmoji.json` | Gitmoji-cli settings |
| `release.config.js` | Semantic-release config |
| `commitlint.config.js` | Commit message validation |
| `.markdownlint.json`, `.markdownlintignore` | Markdown linting rules |
| `.yamllint.yml` | YAML linting rules |
| `.editorconfig` | Editor settings |

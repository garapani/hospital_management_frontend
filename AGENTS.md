<!-- nx configuration start-->
<!-- Leave the start & end comments to automatically receive updates. -->

# General Guidelines for working with Nx

- For navigating/exploring the workspace, invoke the `nx-workspace` skill first - it has patterns for querying projects, targets, and dependencies
- When running tasks (for example build, lint, test, e2e, etc.), always prefer running the task through `nx` (i.e. `nx run`, `nx run-many`, `nx affected`) instead of using the underlying tooling directly
- Prefix nx commands with the workspace's package manager (e.g., `pnpm nx build`, `npm exec nx test`) - avoids using globally installed CLI
- You have access to the Nx MCP server and its tools, use them to help the user
- For Nx plugin best practices, check `node_modules/@nx/<plugin>/PLUGIN.md`. Not all plugins have this file - proceed without it if unavailable.
- NEVER guess CLI flags - always check nx_docs or `--help` first when unsure

## Scaffolding & Generators

- For scaffolding tasks (creating apps, libs, project structure, setup), ALWAYS invoke the `nx-generate` skill FIRST before exploring or calling MCP tools

## When to use nx_docs

- USE for: advanced config options, unfamiliar flags, migration guides, plugin configuration, edge cases
- DON'T USE for: basic generator syntax (`nx g @nx/react:app`), standard commands, things you already know
- The `nx-generate` skill handles generator discovery internally - don't call nx_docs just to look up generator syntax

<!-- nx configuration end-->

## Scope and read order

This workspace is the Angular `staff-console` app. It is an independent git repository: run git,
pnpm, and Nx commands from `frontend/`. The root charter `../AGENTS.md` defines roles, decision
rights, and shared agent rules; `CLAUDE.md` holds the frontend engineering conventions. Before
changing a feature, read `CLAUDE.md` and the relevant sections of `docs/Architecture.md` and
`docs/Module-Reference.md`.

The Nx block above is generated guidance. If your harness does not expose the named Nx skills or the
Nx MCP server, use the CLI instead: `pnpm exec nx ...` and `pnpm exec nx --help` from this directory.

## Agent rules

- Use the pinned pnpm and Nx targets (`pnpm exec nx ...`), not a global CLI. Check scripts, targets,
  or `--help` before guessing flags; prefer `nx run` / `nx run-many` for affected projects.
- For code or config changes, run focused tests while iterating, then the relevant CI gates (see
  `.github/workflows/ci.yml`): `nx sync --check`, format check, `run-many -t lint test typecheck`, and
  `nx run staff-console:build` for build-affecting changes. Docs-only edits need no CI run or wait.
  Report exact commands and results.
- Keep HTTP shape in per-domain `*-api.service.ts`. New or changed API calls must use
  `this.apiClient` (not `this.api`) so the backend OpenAPI contract check can see them; legacy
  `this.api` services are a known scanner blind spot. Match paths and fields to the backend Swagger.
- Permission checks are UI-only; the backend enforces. Use permission constants from `libs/auth`,
  protect routes with `permissionGuard`, hide unavailable actions, and keep read-only users free of
  write controls and programmatic write paths. Never invent permission strings.
- Every `.subscribe()` needs an `error` handler that resets loading/submitting state. Build query
  params conditionally (never pass `undefined` values). Read route params via
  `ActivatedRoute.paramMap`; reuse existing PrimeNG/Tailwind theme classes and screen patterns.
- Respect pinned dependencies (Angular/PrimeNG 21.x) and existing shared-library boundaries; do not
  bump past v21 without rechecking PrimeNG's license-manager dependency. Do not edit backend or root
  files from this repo; route cross-repo changes through the task owner.
- Keep diffs reviewable — no unrelated reformatting. Commit only explicit paths from this repo with
  conventional messages, no AI attribution, no amend, on `main`.

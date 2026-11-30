---
description: "Browse features and read their specification documents in the selected DSH Workspace."
kind: "package-bundle"
---

# SDD workbench

English | [中文](README.zh.md)

The workbench adds a read-only panel to DSH Web. It lists features from the selected workspace’s `mai-specs/` directory, shows their documents, and copies stage commands for use in a conversation. The bundle includes its built client and supports the DSH `^0.2.3-alpha.2` Web profile.

## Open the workbench

1. Start DSH Web and follow the login URL printed by `pnpm dsh web`.
2. Open **Plugins → Add plugin**, choose the local `plugins/sdd-workbench` directory and enable the bundle.
3. Select the workspace containing your `mai-specs/`. To view the bundled example, select this repository.
4. Open **SDD workbench** in the sidebar. Select a feature to see its brief, requirements, design, test plan and reviews. A missing document displays its expected path.

A local installation links to this checkout. The agent can also invoke `plugin_manager` with `install_bundle` and the absolute plugin directory.

## Read documents and copy a command

The workbench displays the title, phase, profile, priority, owner and summary from each `BRIEF.md`. The document indicators show which files exist. Consult the review document for its verdict.

Select a stage and click **Copy command** to place the command on the clipboard. Paste it into the conversation when ready. **Refresh** reloads the list and current document. It updates an automatic suggestion when artifacts change and preserves a stage you chose yourself. The suggestion is the first missing artifact's stage; without a code review it is implementation, and with one it is a follow-up code review.

Both the document tabs and relative links use the effective paths from `FEATURE_LAYOUT.json`. A `#heading` link scrolls to that heading. A link that names neither a heading nor a registered document shows a notice. An invalid layout produces a warning and uses the complete default path table.

## Host API

The authenticated owner can call these GET routes relative to the DSH Web application root.

- `sdd-workbench/features?workspaceId=<id>` returns feature summaries, document presence and the effective relative path for each document key.
- `sdd-workbench/doc?workspaceId=<id>&feature=<name>&doc=<key>` returns the document content, relative path, modification time and byte count.

The Host resolves the Workspace ID through its registry. An unknown ID returns 404. The reader accepts regular files within the selected workspace and rejects symbolic links. On a case-insensitive volume, a layout path that differs from the stored name only by case is accepted. Layout, brief and document reads share the `maxDocBytes` limit from the plugin config, 1 MiB by default; the value must be a positive integer. The list omits features with a missing, linked or oversized brief. A feature whose files fail to read is listed by name in `unreadable`, and the workbench shows a warning instead of failing the list. A direct request for an oversized document returns 413.

## Development and verification

`index.js` registers the Host routes and `lib/sdd.js` reads the files. When changing the client, rebuild the committed `client.js` from `src/client/`.

```sh
cd plugins/sdd-workbench
npm install
node build-client.mjs
node --test tests/*.test.mjs
```

From the repository root, `pnpm run test:sdd-workbench` runs the same tests, and the CI static gates run it on every change.

The browser regression covers workspace switching, a Web deployment under a path prefix, custom document links, refreshing stage commands, localization and dark theme contrast. [Browser test](../../apps/web/tests/sdd-workbench.e2e.ts)

The feature records describe the scope and acceptance criteria. [Brief](../../mai-specs/999-sdd-workbench/BRIEF.md) · [Requirements](../../mai-specs/999-sdd-workbench/spec/PRD.md) · [Design](../../mai-specs/999-sdd-workbench/design/TECH_DESIGN.md) · [Design review](../../mai-specs/999-sdd-workbench/review/design_review.md) · [Test plan](../../mai-specs/999-sdd-workbench/test/TEST_PLAN.md) · [Code review](../../mai-specs/999-sdd-workbench/review/code_review.md) · [Acceptance](../../mai-specs/999-sdd-workbench/test/ACCEPTANCE.md)

This plugin uses the repository’s MIT license.

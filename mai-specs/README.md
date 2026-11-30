# SDD specifications and requirements workspace

English | [中文](README.zh.md)

The my-ai-infra tools maintain feature specifications and their development, test and acceptance records in `mai-specs/`. Project initialization or sync writes this guide, the roadmap and `_templates/`. Running `my-create-feature` on its own creates the workspace and the initial feature files, using the packaged layout when the project has none.

Each requirement has an `NNN-<slug>/` directory. The feature initializer allocates IDs downward from 999, wraps after 000 and skips IDs used by directories or the index. Names and IDs omit the Feature- prefix. A feature starts with `BRIEF.md` and `context/_INDEX.md`. Its inputs, risks and complexity determine which requirements, design, review, test and implementation stages to run. An individual skill covers its own stage. A test plan may precede implementation. Closure requires current passing evidence for the agreed conditions.

The `my-create-feature` initializer owns the feature skeleton, the brief under `template/feature/`, and the initial roadmap. The project can customize the requirements, design and test plan skeletons under `_templates/`. Existing copies of older brief templates are retained as user files and are excluded from new initialization.

## Artifact paths

Feature initialization creates BRIEF.md and context/_INDEX.md. Later stages use their packaged layouts unless the project provides FEATURE_LAYOUT.json. Each stage creates the parent directories for its registered artifacts when writing them. The initialFiles field lists the initial files. Create supporting directories such as spec/diagrams when needed. To customize paths, copy my-create-feature/template/FEATURE_LAYOUT.json into this directory and edit the path fields under artifacts. Keep initialFiles consistent with the initializer template. Reinstallation preserves the existing layout.

Initialization and sync use packaged defaults when no project layout exists. If custom rules, existing files and registered paths conflict, preserve the files and ask the user to choose. The installed my-create-feature/scripts/validate-feature.mjs accepts --feature and an optional --artifact ID. It requires the initial files and any artifact explicitly requested. Later stages may still have no directories, and existing files alone do not establish completion. The validator reports old empty directories and placeholders. If the skill is unavailable, check the paths against the same layout.

## Profile and index

The brief’s Profile field records the feature’s specification level. The installed my-create-feature references/FEATURE_PROFILES.json supplies the default (standard) when the field is missing. The simple and standard levels share the NNN-slug naming scheme and ID pool. Stage selection is independent. A new roadmap uses five columns for requirement, title, profile, priority and notes. An existing four-column roadmap keeps its format and records `规格：simple；` or `规格：standard；` at the start of the note. A profile change preserves the feature directory. Resolve an out-of-date roadmap from the brief.

New simple PRDs and designs use the project’s `_templates/simple/PRD.tmpl.md` or `TECH_DESIGN.tmpl.md`, then the owning skill’s packaged simple template if the project template is absent. Explicit selections take precedence. Report an invalid project override. Maintain existing documents incrementally. Overriding one artifact does not change the feature’s default level. Both levels share artifact paths. When there is no PRD, the design records the requirements and acceptance criteria. A later PRD preserves the criteria IDs and updates references.

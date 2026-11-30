# SDD workbench

Browse the selected workspace’s features and read their specification documents. Choose a workspace in DSH Web, open **SDD workbench** in the sidebar and select a feature.

The workbench opens its brief first. Use the tabs or a relative document link to open requirements, design, test plans and reviews. A missing document shows the path expected by the project. The indicators show which files exist. Review decisions are in the review documents.

Choose a stage and click **Copy command** to copy its `/my-*` command. Paste it into the conversation when you want to run it. Refreshing updates the current document and the suggested stage while preserving a manual selection.

The workbench reads regular files under the registered workspace’s `mai-specs/`. It uses the paths in `FEATURE_LAYOUT.json` or the complete default layout. Each file is limited to the configured `maxDocBytes`, 1 MiB by default. Only the authenticated owner can use the read routes.

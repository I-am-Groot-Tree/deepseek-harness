# Client build reproducibility

- DSH: `0.2.3-alpha.2` (`engines.dsh = ^0.2.3-alpha.2`).
- Toolchain used for the verification build: Node `v24.22.3`, npm `11.19.1`, pnpm `11.28.5`.
- Client build dependencies are pinned by `package-lock.json`: esbuild `0.25.12`, marked `15.0.12`, dompurify `3.5.0`.
- Host source: `index.js` + `lib/sdd.js`; no build step.
- The browser half is built from `src/client/` and `locale/`:

```sh
cd plugins/sdd-workbench
npm ci
node build-client.mjs
```

The committed `client.js` is the runtime artifact. A clean clone with the lockfile reproduces:

- size: `177091` bytes
- SHA-256: `7553d54c8a37c79c9c7b8f23f67e175697a8adb006d66e8ce4d0eb55679c9db8`

Tests:

```sh
node --test tests/*.test.mjs
```

The keyless browser regression command and evidence are recorded in
[`mai-specs/999-sdd-workbench/test/ACCEPTANCE.md`](../../mai-specs/999-sdd-workbench/test/ACCEPTANCE.md).

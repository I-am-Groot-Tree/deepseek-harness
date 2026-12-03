# 代码评审：SDD 工作台

> 评审对象：`plugins/sdd-workbench/` | 需求：[PRD](../spec/PRD.md) | 设计：[技术方案](../design/TECH_DESIGN.md) | 评审人：I-am-Groot-Tree（AI 辅助） | 日期：2026-11-27

## 结论

**通过（2026-12-03 keyless 浏览器回归通过）**。Host 读取、路径安全、鉴权、文档缺失处理和 Client 注册已通过自动化或运行时证据；keyless 浏览器回归已覆盖列表、标签、复制、刷新、空/错误态。未发现阻断核心功能的问题。

## 评审范围

- Host：`index.js`、`lib/sdd.js`。
- Client：`src/client/*.cjs`、构建产物 `client.js`、`build-client.mjs`。
- 插件元数据：`package.json`、`cordis.patch.yml`、`locale/*.json`、`icon.svg`、`docs/DETAIL.md`。
- 测试：`tests/sdd.test.mjs`、`tests/routes.test.mjs`。
- SDD 文档：PRD、技术设计、设计评审、测试计划。

## 发现与处理

| ID | 级别 | 发现 | 证据/影响 | 处理 | 状态 |
|---|---|---|---|---|---|
| CR-01 | P1 | 首次构建把 `.js`/`.jsx` 源码当 ESM，`module.exports` 被警告为全局变量，可能导致 `require` 返回空对象 | `esbuild` 输出 5 条 `commonjs-variable-in-esm` 警告 | 客户端源码统一改为 `.cjs`，构建脚本入口改为 `index.cjs`；重新构建无警告 | 已修复 |
| CR-02 | P1 | 文档读取曾依赖调用方路径时存在穿越风险 | `readFeatureDoc` 只接受固定文档键；`feature` 名必须匹配 `^\d{3}-[a-z0-9][a-z0-9-]*$`；`resolve` + `realpath` 双重 containment；`lstat` 拒绝符号链接 | 代码审查 + TC-07 单测（非法键、非法 Feature 名、符号链接、逃逸布局） | 已修复 |
| CR-03 | P1 | 路由若匿名可读，会泄露工作区文档 | 两个路由均 `auth: 'required'` 且显式检查 `peer.principal.kind === 'owner'` | 单测覆盖 owner/guest；真实 `curl` 返回 401，证明鉴权生效 | 已修复 |
| CR-04 | P2 | Markdown 原始 HTML 直接渲染可能执行脚本 | Client 用 `marked` 渲染后经 `DOMPurify.sanitize`；外部链接新窗口打开 | 代码审查；本地文档仍按不可信输入处理 | 已修复 |
| CR-05 | P2 | 快速切换 Feature/标签时旧请求可能覆盖新状态 | Client 每次请求使用 `AbortController`，卸载/切换时取消；错误/加载/缺失状态分别渲染 | 代码审查；keyless e2e 覆盖切换与刷新 | 已修复 |
| CR-06 | P2 | 缺失文档若直接请求会返回 500 | `readFeatureDoc` 对 ENOENT 返回 404 `doc-not-generated`；Client 在 `docs[key] === false` 时直接显示“尚未生成”且不发请求 | 单测 TC-03/TC-06 | 已修复 |
| CR-07 | P2 | 项目 `FEATURE_LAYOUT.json` 损坏会静默使用错误路径 | `loadLayout` 校验 version/artifacts/path，失败回退默认并在列表返回 `layoutWarning` | 单测 TC-07；页面显示 warning | 已修复 |
| CR-08 | P3 | Client 包体积 190,997 字节 | `marked` + `DOMPurify` 打入包内；React 保持 external，不复制宿主包 | 可接受；插件本地加载，无网络请求 | 接受 |
| CR-09 | P3 | `devDependencies` 只用于构建，运行时不需要 | `files` 只发布 Host/Client/元数据；`node_modules` 被 `.gitignore` 排除；`client.js` 随仓库提交 | 代码审查 | 接受 |
| CR-10 | P2 | 无法从工具侧确认浏览器内渲染效果 | `cordis_inspect` 能确认 slot 注册，但看不到像素结果 | keyless e2e 覆盖列表、标签、复制、刷新、空/错误态；日志与截图见 [ACCEPTANCE](../test/ACCEPTANCE.md) | 已通过 |

## 验证证据（2026-11-27 首次验收，历史）

- `node --test tests/*.test.mjs`：首次验收 17 项通过；2026-11-30 复验 29 项通过，0 失败。
- `node build-client.mjs`：生成 190,997 字节 `client.js`，无 CJS/ESM 警告。
- 首次验收时真实工作区扫描：`listFeatures(repoRoot)` 1.49ms，解析出 `999-sdd-workbench`，`BRIEF` 存在，`codeReview` 缺失；当前已生成代码评审，见 2026-11-30 复验。
- 安装：`plugin_manager install_bundle` → `application: applied`，bundle `@local/dsh-sdd-workbench@0.1.0`。
- Slot 注册：`sidebar.panellist` 含 `sdd-workbench`（order 30，active），`main` 含 key `sdd-workbench`（active）。
- 鉴权：未认证 `curl /sdd-workbench/features` → `401 Unauthorized`；owner/guest 行为由路由单测覆盖。
- 只读：工作台代码不调用写入 API；测试使用临时目录；仓库 `git status` 仅包含本次交付文件。

## 2026-11-30 交付复验（历史，代码提交 42ce9cc8）

- `plugins/sdd-workbench/lib/sdd.js` 已纳入版本控制；干净克隆的 `node --test tests/*.test.mjs` 29 项通过，`index.js` 导入成功，没有 `ERR_MODULE_NOT_FOUND`。
- 干净克隆扫描返回 `999-sdd-workbench`，六类文档均存在（含 `review/code_review.md`）；11-27 的“codeReview 缺失”是首次验收快照。
- 浏览器回归见 [e2e](../../../apps/web/tests/sdd-workbench.e2e.ts)；验收记录见 [ACCEPTANCE](../test/ACCEPTANCE.md)。

## 2026-12-03 浏览器回归

- 命令：`SDD_EVIDENCE_DIR=mai-specs/999-sdd-workbench/test/evidence node_modules/.bin/vitest run --config vitest.web.config.ts apps/web/tests/sdd-workbench.e2e.ts --reporter=verbose`
- 结果：1 test passed / `EXIT=0`；日志 [browser-e2e-21bd172.log](../test/evidence/browser-e2e-21bd172.log)；截图 [Feature](../test/evidence/sdd-workbench-feature.png)、[Empty](../test/evidence/sdd-workbench-empty.png)、[503 Error](../test/evidence/sdd-workbench-error.png)、[Recovered](../test/evidence/sdd-workbench-recovered.png)。
- 首次尝试因本机缺少 Playwright headless shell 失败，安装后同一测试通过；失败日志作为 attempt 记录保留。
- 客户端 `client.js` 177091 bytes / SHA-256 `7553d54c8a37c79c9c7b8f23f67e175697a8adb006d66e8ce4d0eb55679c9db8`；构建复现见 [BUILD.md](../../../plugins/sdd-workbench/BUILD.md)。

## 残余风险

- 2026-11-27 的“浏览器待目视”已由 2026-12-03 keyless e2e 关闭；证据见 [ACCEPTANCE](../test/ACCEPTANCE.md)。其余风险（产物存在 vs 评审、单工作区、CLI 目标）保留。
- 产物存在与真实评审状态可能不一致；UI 已明确提示，完整状态机列为后续 Feature。
- 当前工作区限定；多项目用户需要切换工作区。
- `mai` CLI 0.0.15 的默认装配目标是 Codex；DSH 原生 SDD 技能位于 `.dsh/skills/`，不参与插件运行时。插件本身不依赖 `mai` CLI。

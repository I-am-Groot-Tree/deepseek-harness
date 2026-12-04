# 代码评审：SDD 工作台

> 评审对象：`plugins/sdd-workbench/` | 需求：[PRD](../spec/PRD.md) | 设计：[技术方案](../design/TECH_DESIGN.md) | 评审人：I-am-Groot-Tree（AI 辅助） | 日期：2026-11-27（首次），2026-12-03（复评）

## 当前结论（2026-12-03 复评）

**建议合并。** 复评提出的 CR-21 至 CR-25 均已修复并复验（见“复评发现”的状态列）。插件功能与安全边界没有阻断问题：29 项 Node 测试通过，客户端可按锁定依赖复现同一 `client.js`，keyless 浏览器回归修复首轮超时后连续 5 次通过，`pnpm run test:docs` 全部通过。

首次复评时的结论为“有条件合并”，条件是 CR-21 文档门禁通过与 CR-22 浏览器回归稳定；两项条件均已关闭。

### 复评范围与基线

- 比较对象：上次评审所在的提交 `docs(sdd-workbench): pair the setup guides and record browser acceptance` 至当前 `feat/sdd-workbench` 头提交 `docs(sdd-workbench): document browser e2e prerequisites`，共 8 个提交；工作区无未提交改动。
- 代码：`plugins/sdd-workbench/`（Host、Client、测试、`BUILD.md`、`package-lock.json`）、`apps/web/tests/sdd-workbench.e2e.ts`、`scripts/run-gates.ts`、`scripts/baseline-inventory.ts`、`package.json`、`.gitignore`。
- 文档：根 README 双语、`mai-specs/999-sdd-workbench/` 的 BRIEF、PRD、设计评审、测试计划、验收结果及证据目录、`mai-specs/ROADMAP.md`。

### 复评独立执行的检查

| 检查 | 命令 | 结果 |
|---|---|---|
| Node 测试 | `node --test plugins/sdd-workbench/tests/<file>.test.mjs`（逐文件） | 29 通过 / 0 失败：`sdd` 17、`routes` 8、`anchors` 2、`stage` 2 |
| 客户端复现 | 核对 `node_modules` 版本与 `package-lock.json`，再 `node build-client.mjs` | esbuild 0.25.12、marked 15.0.12、dompurify 3.5.0 与锁文件一致；重建后 177091 bytes，SHA-256 `7553d54c8a37c79c9c7b8f23f67e175697a8adb006d66e8ce4d0eb55679c9db8`，与提交内容相同（本机 Node v26.7.0） |
| 浏览器回归 | `SDD_EVIDENCE_DIR=<临时目录> node_modules/.bin/vitest run --config vitest.web.config.ts apps/web/tests/sdd-workbench.e2e.ts` | 第 1 次 `EXIT=1`（`selectWorkspace` 中 `row.hover()` 等待 30s 超时）；第 2、3 次 `EXIT=0` |
| 文档门禁 | `pnpm run test:docs` | 修复前 19 通过 / 2 失败（translation pairing、repository references）；修复后见下方复验 |
| 截图核对 | 查看 `test/evidence/sdd-workbench-empty.png` | 页面左上角的 Host 构建标记指向“track the host document reader”提交的 dirty 构建，早于本次评审范围；插件代码从当前目录加载 |

复评首次发现问题时的 3 次浏览器运行日志保存在评审者本机临时目录，没有提交；修复后的 5 次运行日志与截图已提交到 [证据目录](../test/evidence/)。

### 复评发现

| ID | 级别 | 位置 | 发现与触发条件 | 影响 | 归因 | 是否阻断 | 最小修复与复验 | 状态 |
|---|---|---|---|---|---|---|---|---|
| CR-21 | P1 | `README.md:21`、`README.zh.md:21`；`test/ACCEPTANCE.md:14-15,24,26-27,34,36`；`test/TEST_PLAN.md:146,150,159,165` | 根 README 双语段落修改后没有重录 `README.i18n.yaml`；验收、测试计划和证据文件名写入了提交 ID，被 `verify-repository-references` 拒绝（docs/AGENTS.md 要求用标签或 PR 编号指代历史版本） | `pnpm run test:docs` 与 CI doc-sync 失败 | 新增：说明 fork CI 的提交与验收收尾提交 | 是 | 重录 `README.i18n.yaml`；验证基线改用标签（如 `sdd-workbench-v0.1.0-verified`）或 PR 编号，证据文件名去掉提交 ID；复验 `pnpm run test:docs` 全部通过 | 已修复：删除根 README 提示后双语记录一致；验收、测试计划与本文件改用提交标题指代版本，证据文件改为日期命名；`verify-repository-references` 与 `pnpm run test:docs` 通过 |
| CR-22 | P2 | `apps/web/tests/sdd-workbench.e2e.ts:18` | 冷启动首轮运行时，`selectWorkspace` 点击工作区行后 `row.hover()` 找不到同名 `treeitem`，30s 超时；后两轮通过 | 浏览器回归 1/3 失败，提交的单次通过日志不能证明稳定 | 新增测试，原因未定位 | 否（不影响插件行为），但“稳定通过”的结论待验证 | 按 `dsh-ci-test-reliability` 排查展开后行名变化或首轮加载时序，改为等待稳定状态；连续 5 次运行无失败 | 已修复：测试按工作区标题文字定位所在 `treeitem`（与其他 Web 回归一致）；重建 Host 后连续 5 次 `EXIT=0`，日志见 [证据目录](../test/evidence/) |
| CR-23 | P2 | `test/ACCEPTANCE.md:27`；`test/TEST_PLAN.md:159`；本文件原“2026-12-03 浏览器回归”节 | 证据标注的代码基线是“说明 fork CI”的提交，但生成截图的 `SDD_EVIDENCE_DIR` 代码在其后的“capture keyless browser evidence”提交才加入；截图中的 Host 构建标记是更早的 dirty 构建 | 读者无法从记录复现同一次运行；基线描述与实际不符 | 新增 | 否 | 把基线写为包含截图代码的提交（以标签或 PR 指代），并分别记录插件代码版本与 Host 构建版本；Host 先 `pnpm run build` 后重跑 | 已修复：证据与测试修复同在一个提交中；验收记录分别写明插件代码版本与 Host 构建来源；运行前已 `pnpm run build:artifacts` |
| CR-24 | P2 | `test/ACCEPTANCE.md:37` | “29 项（21 项 Host/路由 + 8 项 anchor/stage）”与实际不符，实际为 25 项 Host/路由（`sdd` 17 + `routes` 8）+ 4 项 anchor/stage | 证据数字不可核对 | 新增 | 否 | 改为 25 + 4 | 已修复：验收与测试计划改为 25 + 4，并按文件列出 |
| CR-25 | P2 | `README.md:21`、`README.zh.md:21` | 根 README 重新写入 fork 与分支说明以及固定的“29 tests”，与上次已修复的 CR-18 相同；测试数量变化后会过时 | 违反当前状态文档规则；数字会漂移 | 新增，重现已修复问题 | 否 | 删除该提示或移到插件 README，去掉分支与数量；与 CR-21 一起重录双语记录 | 已修复：根 README 双语提示已删除，keyless 与 real-API 的区分保留在验收结果中 |

### 已关闭项复核

- 上一轮 `/code-review` 的 10 项发现已修复，记录为 CR-11 至 CR-20（见下节），本次复核测试与代码仍成立。
- 评审方指出的“PRD 待评审、BRIEF draft、CR-10 与残余风险仍写待目视”已由验收收尾提交更新：PRD 状态为已评审，BRIEF Phase 为 done，CR-10 与残余风险标为已关闭。这些状态更新的依据受 CR-21 至 CR-24 影响，修正后才与证据一致。
- 构建工具与依赖版本已记录在 [BUILD.md](../../../plugins/sdd-workbench/BUILD.md)，复评核实可复现。

### 上一轮 `/code-review` 发现（2026-11-30，均已修复）

| ID | 原级别 | 发现 | 修复与复验 |
|---|---|---|---|
| CR-11 | 重要 | 根 `.gitignore` 的 `.dsh/` 未锚定，忽略快照工作区 `.dsh/` | 改为 `/.dsh/`；`git check-ignore` 不再命中快照路径 |
| CR-12 | 重要 | 插件单测不在 CI 中运行 | 新增 `test:sdd-workbench` 并接入 CI 静态门禁与 check-all |
| CR-13 | 重要 | 不区分大小写的卷上，仅大小写不同的路径被当作符号链接拒绝 | `checkLocation` 逐级 `lstat` 后放行；新测试在旧代码上失败、新代码上通过 |
| CR-14 | 重要 | 阶段推荐在产物齐全后回到完整流程 | 产物齐全时推荐 `my-review-code`；`tests/stage.test.mjs` |
| CR-15 | 重要 | 单个 Feature 读取错误导致整个列表 500 | 失败 Feature 列入 `unreadable` 并在界面提示；新测试在旧代码上失败 |
| CR-16 | 建议 | 刷新时文档区闪成加载中 | 已有数据时保留内容 |
| CR-17 | 建议 | 非文档相对链接与 `#` 锚点无响应 | 标题生成带前缀的锚点 ID，未知链接显示提示；`tests/anchors.test.mjs` |
| CR-18 | 建议 | 根 README 描述 fork 与分支 | 改为当前状态描述（后被 CR-25 重新引入） |
| CR-19 | 建议 | 1 MiB 上限硬编码 | 新增经校验的 `maxDocBytes` 配置，默认 1 MiB |
| CR-20 | 建议 | 客户端源码为 CommonJS | 改为 ESM `.js`，生成的 `client.js` 仍导出 `inject`、`apply`；CR-01 的 `.cjs` 处理已被取代 |

## 首次评审结论（2026-11-27，历史）

**通过（2026-12-03 keyless 浏览器回归通过）**。Host 读取、路径安全、鉴权、文档缺失处理和 Client 注册已通过自动化或运行时证据；keyless 浏览器回归已覆盖列表、标签、复制、刷新、空/错误态。未发现阻断核心功能的问题。

## 首次评审范围（历史）

- Host：`index.js`、`lib/sdd.js`。
- Client：`src/client/*.cjs`（已由 CR-20 改为 ESM `.js`）、构建产物 `client.js`、`build-client.mjs`。
- 插件元数据：`package.json`、`cordis.patch.yml`、`locale/*.json`、`icon.svg`、`docs/DETAIL.md`。
- 测试：`tests/sdd.test.mjs`、`tests/routes.test.mjs`。
- SDD 文档：PRD、技术设计、设计评审、测试计划。

## 首次评审发现与处理（历史）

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

## 2026-11-30 交付复验（历史，提交 `ci: run the SDD workbench plugin tests in the static gates`）

- `plugins/sdd-workbench/lib/sdd.js` 已纳入版本控制；干净克隆的 `node --test tests/*.test.mjs` 29 项通过，`index.js` 导入成功，没有 `ERR_MODULE_NOT_FOUND`。
- 干净克隆扫描返回 `999-sdd-workbench`，六类文档均存在（含 `review/code_review.md`）；11-27 的“codeReview 缺失”是首次验收快照。
- 浏览器回归见 [e2e](../../../apps/web/tests/sdd-workbench.e2e.ts)；验收记录见 [ACCEPTANCE](../test/ACCEPTANCE.md)。

## 2026-12-03 浏览器回归（验收收尾记录，历史）

- 命令：`SDD_EVIDENCE_DIR=mai-specs/999-sdd-workbench/test/evidence node_modules/.bin/vitest run --config vitest.web.config.ts apps/web/tests/sdd-workbench.e2e.ts --reporter=verbose`
- 结果：1 test passed / `EXIT=0`；日志与截图见 [证据目录](../test/evidence/)。基线与 Host 构建版本的记录问题见 CR-23。
- 首次尝试因本机缺少 Playwright headless shell 失败，安装后同一测试通过；失败日志作为 attempt 记录保留。
- 客户端 `client.js` 177091 bytes / SHA-256 `7553d54c8a37c79c9c7b8f23f67e175697a8adb006d66e8ce4d0eb55679c9db8`；构建复现见 [BUILD.md](../../../plugins/sdd-workbench/BUILD.md)。

## 残余风险

- 2026-11-27 的“浏览器待目视”已由 2026-12-03 keyless e2e 关闭；证据见 [ACCEPTANCE](../test/ACCEPTANCE.md)。其余风险（产物存在 vs 评审、单工作区、CLI 目标）保留。
- 产物存在与真实评审状态可能不一致；UI 已明确提示，完整状态机列为后续 Feature。
- 当前工作区限定；多项目用户需要切换工作区。
- `mai` CLI 0.0.15 的默认装配目标是 Codex；DSH 原生 SDD 技能位于 `.dsh/skills/`，不参与插件运行时。插件本身不依赖 `mai` CLI。

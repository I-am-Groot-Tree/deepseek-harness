# 验收结果：SDD 工作台

> Feature：999-sdd-workbench | 验收日期：2026-12-03（首次 2026-11-27） | 验收人：I-am-Groot-Tree（AI 辅助） | 依据：[PRD](../spec/PRD.md) / [测试计划](TEST_PLAN.md)

## 2026-12-03 当前结论

**通过。** 29 项 Node 测试通过；keyless 浏览器回归在修复首轮超时后连续 5 次通过。AC-01 至 AC-08 均有当前证据。上游 real-API e2e 需要 `DEEPSEEK_API_KEY_EXTERNAL`，fork 未配置；它与本插件的 keyless 回归分开报告，不计入本结论。

| AC | 当前状态 | 当前证据 |
|---|---|---|
| AC-01 侧栏入口与主面板 | 通过 | keyless e2e 点击侧栏 “SDD workbench” 打开面板；[Feature 截图](evidence/sdd-workbench-feature.png)；slot 注册见 11-30 记录 |
| AC-02 Feature 列表 | 通过 | e2e 选择工作区并展示 `001 · Example`；[Feature 截图](evidence/sdd-workbench-feature.png)；Host 单元测试 |
| AC-03 文档标签与缺失状态 | 通过 | e2e 点击 PRD 链接、Technical design、缺失路径；[Feature 截图](evidence/sdd-workbench-feature.png)；单元测试 |
| AC-04 复制阶段命令 | 通过 | e2e 复制 `/my-review-code 001-example` 并读取剪贴板；[第 5 次运行日志](evidence/2026-12-03-run5.log) |
| AC-05 刷新 | 通过 | e2e 刷新后显示更新后的设计，阶段选择保留；[第 5 次运行日志](evidence/2026-12-03-run5.log) |
| AC-06 空/错误状态 | 通过 | e2e 空工作区、503 错误、重试恢复；[Empty](evidence/sdd-workbench-empty.png)、[503](evidence/sdd-workbench-error.png)、[Recovered](evidence/sdd-workbench-recovered.png) |
| AC-07 只读与路径安全 | 通过 | 29 项 Node 测试覆盖非法键/Feature 名/符号链接/布局逃逸/超大文档；owner/GET 路由测试 |
| AC-08 性能与兼容 | 通过 | `application: applied`；`engines.dsh ^0.2.3-alpha.2`；干净克隆 29 项通过 |

### 浏览器回归证据

- 命令：`SDD_EVIDENCE_DIR=mai-specs/999-sdd-workbench/test/evidence node_modules/.bin/vitest run --config vitest.web.config.ts apps/web/tests/sdd-workbench.e2e.ts --reporter=verbose`，在仓库根目录连续运行 5 次。
- 前置：根目录 `pnpm install`、`pnpm run build:artifacts`；首次运行 `apps/web/node_modules/.bin/playwright install chromium-headless-shell`。
- 结果：5 次均 1 test passed / `EXIT=0`，单次测试耗时 2.8–4.3s；日志 [run1](evidence/2026-12-03-run1.log)、[run2](evidence/2026-12-03-run2.log)、[run3](evidence/2026-12-03-run3.log)、[run4](evidence/2026-12-03-run4.log)、[run5](evidence/2026-12-03-run5.log)。
- 截图（第 5 次运行）：[Feature](evidence/sdd-workbench-feature.png)、[Empty](evidence/sdd-workbench-empty.png)、[503 Error](evidence/sdd-workbench-error.png)、[Recovered](evidence/sdd-workbench-recovered.png)。
- 版本：证据与首轮超时修复在同一提交 `test(sdd-workbench): locate workspace rows by title and refresh browser evidence` 中提交。插件代码自提交 `fix(sdd-workbench): address review findings` 后未变；Host 在运行前用 `pnpm run build:artifacts` 从父提交 `docs(sdd-workbench): document browser e2e prerequisites` 加该测试修复重建，截图左上角构建标记因此带 `dirty`。
- 客户端 `client.js` 177091 bytes / SHA-256 `7553d54c8a37c79c9c7b8f23f67e175697a8adb006d66e8ce4d0eb55679c9db8`。

### 首轮超时（已修复）

代码评审复评时浏览器回归 3 次失败 1 次：`selectWorkspace` 点击工作区行后，行的可访问名称会并入其下的会话行文字，按名称定位的 `row.hover()` 在冷启动时等待 30s 超时。测试改为按工作区标题文字定位所在 `treeitem`，与其他 Web 回归一致；修复后连续 5 次通过。

更早的 2026-12-03 记录保留为历史：[单次通过日志](evidence/2026-12-03-initial-pass.log)运行在加入截图代码之前的提交上、Host 为更早的 dirty 构建；[缺少浏览器的失败日志](evidence/2026-12-03-initial-missing-browser.log)与插件无关。

### 构建复现

- Node `v24.22.3`，npm `11.19.1`，pnpm `11.28.5`；DSH `0.2.3-alpha.2`。代码评审复评在 Node `v26.7.0` 上重建得到同一摘要。
- `package-lock.json` 锁定 esbuild `0.25.12`、marked `15.0.12`、dompurify `3.5.0`；`cd plugins/sdd-workbench && npm ci && node build-client.mjs` 复现同一 `client.js`。详见 [BUILD.md](../../../plugins/sdd-workbench/BUILD.md)。

## 2026-11-30 交付复验（历史，提交 `ci: run the SDD workbench plugin tests in the static gates`）

- 从 fork 的 `feat/sdd-workbench`（提交 `ci: run the SDD workbench plugin tests in the static gates`）干净克隆后，`plugins/sdd-workbench/lib/sdd.js` 已被跟踪；`git check-ignore --no-index` 命中插件内 `!/lib/sdd.js` 精确例外，没有被根 `lib/` 规则吞掉。`index.js` 导入成功，没有 `ERR_MODULE_NOT_FOUND`。
- `node --test tests/*.test.mjs`：29 项通过（25 项 Host/路由：`sdd` 17 + `routes` 8；4 项 anchor/stage），0 失败；覆盖工作区 ID、读取上限、符号链接、布局回退、锚点和阶段建议。
- 干净克隆中 `listFeatures(<clone>, { maxDocBytes: 1048576 })` 返回 `999-sdd-workbench`，六类文档均存在（含代码评审）。
- Chromium 在带路径前缀的真实 DSH Web profile 中选取两个工作区，分别显示项目文档和空状态。自定义 PRD 链接、缺失路径、刷新已有文档、自动推荐与手动阶段选择均通过。
- 切换中英文后，工作台标题和操作文案随之更新。明暗两种主题下复制按钮的对比度均达到 4.5∶1，复制命令与所选阶段一致。[浏览器回归](../../../apps/web/tests/sdd-workbench.e2e.ts)

## 2026-11-27 首次验收（历史）

**核心链路通过，浏览器交互待目视确认。**

已通过：插件安装与启用、侧栏/主面板 slot 注册、真实工作区 Feature 扫描、BRIEF 元数据解析、PRD 读取、文档键与路径安全、owner 鉴权、缺失文档 404、单元测试 17 项。

待目视：在浏览器中打开「SDD 工作台」后的列表渲染、标签切换、复制命令、刷新、空/错误状态。工具侧能确认 slot 已注册，但看不到像素结果；这些项不影响已通过的读取与注册链路。

## 2026-11-27 逐项结果（历史）

| AC | 结果 | 实际观察与证据 |
|---|---|---|
| AC-01 侧栏入口与主面板 | 通过（注册） | `cordis_inspect`：`sidebar.panellist` 含 `sdd-workbench`（order 30，active）；`main` 含 key `sdd-workbench`（active） |
| AC-02 Feature 列表 | 通过（数据） | 真实扫描 `mai-specs/` 1.49ms，解析 `999-sdd-workbench`、标题 `SDD 工作台`、Phase `draft`、Profile `standard`、P1；页面渲染待目视 |
| AC-03 文档标签与缺失状态 | 通过（数据） | 单测覆盖六类文档存在/缺失；真实读取 `spec/PRD.md` 11,209 字节；缺失 `codeReview` 返回 404；页面切换待目视 |
| AC-04 复制阶段命令 | 待目视 | 代码路径使用 Clipboard API + `execCommand` 降级；需在页面点击后在输入框粘贴确认 |
| AC-05 刷新 | 待目视 | 代码重新请求 features 并重载当前文档；需在页面点击确认 |
| AC-06 空/错误状态 | 部分通过 | 单测覆盖无 `mai-specs/` 的空列表；错误态代码路径已审查；页面视觉待确认 |
| AC-07 只读与路径安全 | 通过 | 单测覆盖未知文档键、非法 Feature 名、符号链接、布局逃逸、超大文档；未认证 `curl` 返回 401；路由单测覆盖 owner/guest/405；插件不调用写入 API |
| AC-08 性能与兼容 | 通过 | 真实扫描 1.49ms（远低于 2s）；`engines.dsh ^0.2.3-alpha.2`；安装结果 `application: applied` |

## 2026-11-27 实际执行命令（历史）

```sh
# Host 与路由测试
cd plugins/sdd-workbench && node --test tests/*.test.mjs
# 17 pass / 0 fail

# 真实工作区扫描（打印 Feature 与 PRD 首行）
node --input-type=module -e "import { listFeatures, readFeatureDoc } from './lib/sdd.js'; ..."
# 1.49ms；999-sdd-workbench；PRD 11,209 字节

# Client 构建
node build-client.mjs
# client.js written (190997 bytes)

# 安装插件
# plugin_manager install_bundle target=.../plugins/sdd-workbench
# application: applied

# 鉴权
curl -i http://127.0.0.1:3080/sdd-workbench/features
# HTTP/1.1 401 Unauthorized（未认证，符合 owner-only 设计）
```

## 首次验收时的待验项（历史，已关闭）

1. 浏览器交互目视：已由 2026-12-03 keyless e2e 关闭，证据见上。
2. 多项目注册、会话启动、验收结论结构化存储、文档编辑：本版本明确不做，列为后续 Feature。
3. 产物存在不等同于评审通过：当前只做提示，完整状态机需要后续状态文件与手动门设计。

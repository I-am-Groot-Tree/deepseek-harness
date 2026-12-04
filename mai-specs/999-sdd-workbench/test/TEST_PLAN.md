# 测试计划：SDD 工作台

> Feature：999-sdd-workbench | 需求来源：[PRD](../spec/PRD.md) | 设计：[技术方案](../design/TECH_DESIGN.md) | 版本：v0 | 日期：2026-11-27

## 1. 范围与依据

验证 PRD 的 AC-01 至 AC-08：侧栏入口、Feature 列表、文档标签与缺失状态、复制命令、刷新、空/错误状态、只读与路径安全、性能与兼容。测试对象是 `plugins/sdd-workbench/` 插件与当前工作区 `mai-specs/999-sdd-workbench/`。

## 2. 已有覆盖

- Host 单元测试：`plugins/sdd-workbench/tests/sdd.test.mjs`（扫描、解析、路径安全、缺失文档、超大文档）。
- 安装与槽位：`plugin_manager` 安装结果；`cordis_inspect` 查询 `sidebar.panellist` 与 `main`。
- 页面：人工在 DSH Web 操作，记录截图或文字观察。

## 3. 待验业务用例

### TC-01：侧栏入口与主面板

- 关联需求：AC-01 / FR-01
- 前提与数据：插件已安装并在 Web profile 启用；DSH Web 已启动
- 操作步骤：
  1. 打开 DSH Web。
  2. 查看左侧栏是否出现「SDD 工作台」。
  3. 点击该入口。
- 预期结果：侧栏出现入口；主区域显示工作台页面（标题、列表或空状态）。
- 验证方式与证据：`cordis_inspect` 的 slot 注册结果；人工目视。
- 清理：无。

### TC-02：Feature 列表

- 关联需求：AC-02 / FR-02、FR-04
- 前提与数据：`mai-specs/999-sdd-workbench/BRIEF.md` 存在
- 操作步骤：
  1. 打开工作台。
  2. 观察列表首行。
- 预期结果：显示 `999 SDD 工作台`，并显示 Profile、Phase、优先级、一句话描述和产物圆点。
- 验证方式与证据：Host 单元测试输出；页面人工目视。

### TC-03：文档标签与缺失状态

- 关联需求：AC-03 / FR-03
- 前提与数据：选中 `999-sdd-workbench`；PRD/设计/评审/测试计划文件存在
- 操作步骤：
  1. 依次点击 BRIEF、PRD、技术设计、测试计划、设计评审、代码评审。
  2. 观察内容区。
- 预期结果：存在的文档显示 Markdown 内容；缺失的文档显示「尚未生成」；不出现整页错误。
- 验证方式与证据：Host 单元测试覆盖存在/缺失；页面人工目视。

### TC-04：复制阶段命令

- 关联需求：AC-04 / FR-05
- 前提与数据：选中一个 Feature
- 操作步骤：
  1. 在阶段下拉框选择 `my-auto-feature`。
  2. 点击「复制命令」。
  3. 在对话输入框粘贴。
- 预期结果：粘贴内容为 `/my-auto-feature 999-sdd-workbench`；按钮短暂显示「已复制」。
- 验证方式与证据：人工粘贴；代码审查确认 Clipboard API 与降级路径。

### TC-05：刷新

- 关联需求：AC-05 / FR-06
- 前提与数据：工作台已打开并选中一个 Feature
- 操作步骤：
  1. 点击「刷新」。
  2. 观察列表与当前文档。
- 预期结果：列表重新加载；当前文档重新请求并显示最新内容。
- 验证方式与证据：网络面板/日志；人工目视。

### TC-06：空状态与错误状态

- 关联需求：AC-06 / FR-07
- 前提与数据：临时目录没有 `mai-specs/`；或路由返回 500
- 操作步骤：
  1. 在无 `mai-specs/` 的工作区打开工作台（单元测试模拟）。
  2. 观察提示与重试按钮。
- 预期结果：显示原因与期望路径；页面骨架不消失；「重试」可再次请求。
- 验证方式与证据：Host 单元测试（空目录）；页面人工观察错误态。

### TC-07：路径安全与只读

- 关联需求：AC-07 / FR-08、BR-03、BR-04、BR-05
- 前提与数据：已认证 owner；构造非法 `feature`、`doc` 与 `../` 参数
- 操作步骤：
  1. 请求 `doc=../BRIEF.md`、`doc=unknown`、`feature=../../etc/passwd`。
  2. 请求一个符号链接文档。
  3. 以非 owner 身份请求（代码审查或模拟）。
  4. 操作前后执行 `git status --short`。
- 预期结果：非法键 400/404；符号链接被拒绝；非 owner 403；工作台不产生文件写入。
- 验证方式与证据：`tests/sdd.test.mjs`；代码审查；`git status`。

### TC-08：性能与兼容

- 关联需求：AC-08 / NFR-01、NFR-02、NFR-05
- 前提与数据：当前工作区 1 个 Feature；30 个 Feature 的夹具（单元测试）
- 操作步骤：
  1. 记录列表首屏时间。
  2. 切换文档并记录时间。
  3. 查看安装结果的 `engines.dsh` 与 `application`。
- 预期结果：列表 < 2 秒、切换 < 1 秒；插件在 0.2.3-alpha.2 启用成功。
- 验证方式与证据：人工计时；安装结果；`engines.dsh` 校验。

### TC-09：构建与元数据

- 关联需求：NFR-05 / 作业质量要求
- 前提与数据：`package.json`、`client.js`、`locale/*.json`、`icon.svg`、`docs/DETAIL.md`
- 操作步骤：
  1. 运行 `node build-client.mjs` 重新构建。
  2. 对比构建前后 `client.js`。
  3. 在 Plugins 页面查看标题、描述、图标、详情。
- 预期结果：构建成功；产物与提交一致；插件信息可读。
- 验证方式与证据：构建命令输出；页面人工目视。

### TC-10：不产生模型可见输入

- 关联需求：NFR-04
- 前提与数据：插件安装前后
- 操作步骤：
  1. 用 `cordis_inspect` 列出当前工具。
  2. 对比安装前后工具列表与系统 prompt 相关注册。
- 预期结果：插件不注册工具、不写 prompt、不写 session 事件。
- 验证方式与证据：工具目录对比；代码审查。

## 4. 执行条件

- Node.js 24.x、pnpm 11.x；DSH 0.2.3-alpha.2 Web profile 已启动。
- 工作区根目录存在 `mai-specs/999-sdd-workbench/`。
- 插件已通过 `install_bundle` 安装并启用；构建后的 `client.js` 已提交。
- 测试数据为仓库内真实 SDD 产物；不引入外部账号、网络或生产数据。

## 5. 执行结果（2026-11-27 首次验收，历史）

| 用例 | 状态 | 实际观察与证据 | 执行时间 |
|---|---|---|---|
| TC-01 | 通过（注册） | `sidebar.panellist` 含 `sdd-workbench`（order 30，active）；`main` 含 key `sdd-workbench`（active）；页面目视待确认 | 2026-11-27 |
| TC-02 | 通过（数据） | 真实扫描 1.49ms；解析 999-sdd-workbench / SDD 工作台 / draft / standard / P1；页面目视待确认 | 2026-11-27 |
| TC-03 | 通过（数据） | 单测覆盖六类文档存在/缺失；真实读取 PRD 11,209 字节；缺失 codeReview 返回 404；页面切换待目视 | 2026-11-27 |
| TC-04 | 待目视 | Clipboard API + execCommand 降级已实现；需在页面点击后粘贴确认 |  |
| TC-05 | 待目视 | 刷新会重新请求 features 并重载当前文档；需在页面点击确认 |  |
| TC-06 | 部分通过 | 空目录单测通过；错误态代码路径已审查；页面视觉待确认 | 2026-11-27 |
| TC-07 | 通过 | 17 项单测覆盖非法键/Feature 名/符号链接/布局逃逸/超大文档；未认证 curl 401；owner/guest/405 路由单测通过 | 2026-11-27 |
| TC-08 | 通过 | 真实扫描 1.49ms；安装 `application: applied`；`engines.dsh ^0.2.3-alpha.2` | 2026-11-27 |
| TC-09 | 通过 | `client.js` 190,997 字节，构建无警告；安装成功；插件详情页视觉待确认 | 2026-11-27 |
| TC-10 | 通过（代码审查） | 插件未注册工具、未写 prompt、未写 session 事件；仅 UI 与只读路由 | 2026-11-27 |

### 2026-11-30 交付复验（历史，提交 `ci: run the SDD workbench plugin tests in the static gates`）

| 检查 | 结果 |
|---|---|
| 干净克隆 `feat/sdd-workbench`（提交 `ci: run the SDD workbench plugin tests in the static gates`）后 `git ls-files plugins/sdd-workbench/lib/sdd.js` | 已跟踪 |
| `git check-ignore -v --no-index plugins/sdd-workbench/lib/sdd.js` | 命中插件内 `!/lib/sdd.js` 精确例外，未被根 `lib/` 规则吞掉 |
| `node --test tests/*.test.mjs`（干净克隆） | 29 pass / 0 fail |
| `node --input-type=module -e "import './index.js'"` | 成功，无 `ERR_MODULE_NOT_FOUND` |
| `listFeatures(<clone>, { maxDocBytes: 1048576 })` | 返回 `999-sdd-workbench`，六类文档均存在 |
| 浏览器回归 | [e2e](../../../apps/web/tests/sdd-workbench.e2e.ts) 覆盖工作区切换、路径前缀、文档链接、阶段刷新、中英文与明暗主题 |

首次验收表（2026-11-27）保留为历史快照；当前状态以本节为准。

## 5.2 2026-12-03 当前执行结果

版本说明见 [验收结果](ACCEPTANCE.md#浏览器回归证据)：证据与首轮超时修复在同一提交中，插件代码自提交 `fix(sdd-workbench): address review findings` 后未变。

| 检查 | 结果 |
|---|---|
| Node 测试 | 29 pass / 0 fail（`sdd` 17、`routes` 8、`anchors` 2、`stage` 2） |
| keyless 浏览器回归 | 连续 5 次 1 test passed / `EXIT=0` |
| 证据 | 日志 [run1](evidence/2026-12-03-run1.log)–[run5](evidence/2026-12-03-run5.log)、[Feature](evidence/sdd-workbench-feature.png)、[Empty](evidence/sdd-workbench-empty.png)、[503](evidence/sdd-workbench-error.png)、[Recovered](evidence/sdd-workbench-recovered.png) |
| 构建复现 | `npm ci && node build-client.mjs` → 177091 bytes / SHA-256 `7553...`；见 [BUILD.md](../../../plugins/sdd-workbench/BUILD.md) |

当前逐项：

| TC | 当前状态 | 证据 |
|---|---|---|
| TC-01 | 通过 | e2e 侧栏入口/主面板 |
| TC-02 | 通过 | e2e Feature 列表 + Host 单测 |
| TC-03 | 通过 | e2e 文档标签/链接/缺失路径 |
| TC-04 | 通过 | e2e 复制 `/my-review-code 001-example` |
| TC-05 | 通过 | e2e 刷新后显示更新设计 |
| TC-06 | 通过 | e2e 空工作区、503、重试恢复 |
| TC-07 | 通过 | 29 项单测/路由安全 |
| TC-08 | 通过 | 安装 applied、engines、干净克隆 29 项 |
| TC-09 | 部分通过 | 构建/安装通过；Plugins 详情页未单独截图 |
| TC-10 | 通过 | 代码审查：无工具/prompt/session 写入 |

上游 real-API e2e 与插件 keyless 回归分开：前者需要 `DEEPSEEK_API_KEY_EXTERNAL`，fork 未配置；本表只报告插件 keyless 回归。

## 6. 缺陷与风险

- 当前工作区限定：多项目用户需要切换工作区；项目注册列为后续。
- 产物存在 ≠ 评审通过：v0 只展示产物与建议，不提供通过/失败判定。
- 剪贴板 API 在非安全上下文可能不可用：Client 提供 `execCommand` 降级并显示失败提示。

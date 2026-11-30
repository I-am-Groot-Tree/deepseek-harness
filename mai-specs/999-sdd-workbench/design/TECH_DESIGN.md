# SDD 工作台 技术方案

> Feature：999 | 有效需求来源：[PRD](../spec/PRD.md) | Profile：standard | 模板：项目 `mai-specs/_templates/TECH_DESIGN.tmpl.md` | 代码基线：DSH `0.2.3-alpha.2` | 状态：待评审

## 需求依据与验收

本方案只实现 [PRD](../spec/PRD.md) 的 v0 范围：Feature 导航、规格文档查看、产物提示、复制阶段启动命令。AC-01 至 AC-08 逐条对应下文设计；跨项目注册、会话启动、评审/验收状态流转、文档编辑明确不在本次范围。

## 1. 方案概述

### 1.1 设计目标和设计原则

- 在 DSH Web 中提供一个**只读**的 SDD 工作台，不改变 DSH 的 Agent、Session、工具和 prompt。
- 以当前工作区的 `mai-specs/` 为唯一数据源，复用 my-ai-infra 已有的 `BRIEF.md`、`FEATURE_LAYOUT.json`、`ROADMAP.md` 约定。
- MVP 优先：Host 只做扫描与安全读取，Client 只做展示与复制；不引入数据库、Remote 服务、跨项目配置或后台任务。
- 产物存在只是提示，不推断评审/验收通过；阶段建议明确标注为按产物推断。

### 1.2 整体架构

```mermaid
flowchart LR
    subgraph Host[DSH Host 进程]
        H1[index.js<br/>apply + webServer 路由]
        H2[lib/sdd.js<br/>扫描/解析/安全读取]
        H1 --> H2
    end
    subgraph Client[浏览器]
        C1[侧栏入口<br/>sidebar.panellist]
        C2[主面板<br/>main key=sdd-workbench]
        C3[fetch /sdd-workbench/*]
        C1 --> C2 --> C3
    end
    C3 -->|GET JSON| H1
    H2 -->|readFile| F[(mai-specs/)]
```

插件是一个 DSH bundle，包含：

- **Host 半**（`index.js` + `lib/sdd.js`）：注册两个只读 HTTP 路由，扫描当前工作区 `mai-specs/`，按白名单读取文档。
- **Client 半**（`client.js`，由 `src/client/` 构建）：注册侧栏入口和主面板，调用 HTTP 路由并渲染 Markdown。
- **插件元数据**：`package.json`（`dsh.bundle` + `dsh.client` + `engines.dsh`）、`cordis.patch.yml`、`locale/*.json`、`icon.svg`、`docs/DETAIL.md`。

### 1.3 关键决策与 Review 索引

| 决策 | 推荐及理由 | 代价与备选 | 待判断事项/确认状态 | 详情 |
| ---- | ---------- | ---------- | ------------------- | ---- |
| Host 用 `webServer` 路由而非自定义 Remote 服务 | 只读 GET 数据，路由契约简单、可直接用同源 `fetch`；不涉及 typert 生成与 Remote 注册 | 需要自己做 JSON 序列化与鉴权检查；备选是 `@Remote` 服务，当前收益不足 | 已确认 | 2.3 |
| 文档用固定键而非路径参数 | 从根上消除 `../` 路径注入；只允许六类登记文档 | 新增文档类型要改键表；备选是传相对路径 + realpath 校验 | 已确认 | 2.3、BR-04 |
| Client 自带 `marked` + `DOMPurify` | 规格文档含表格/列表/代码块，手写渲染器成本高且易错；DOMPurify 处理 HTML | `client.js` 体积增加；React 仍由宿主提供 | 已确认 | 2.5 |
| 本次只读当前工作区 | 工作台使用主会话所属的已登记 Workspace，切换项目后随之更新 | 多项目需要项目注册与状态存储，列为后续 | 已确认 | 1.1、7 |
| 产物存在 ≠ 阶段通过 | SDD 契约明确“目录或文档存在也不代表阶段完成”；工作台不能撒谎 | UI 信息量少于完整状态机；完整状态机需要手动门与状态文件 | 已确认 | 2.1、BR-02 |
| 提交构建后的 `client.js` | 评审者无需安装构建链即可加载插件；源码与构建脚本仍保留 | 构建产物入库；改动需同步重建 | 已确认 | 2.5 |

## 2. 详细设计方案

### 2.1 核心结构设计

#### 2.1.1 数据结构设计

```ts
type DocKey = 'brief' | 'prd' | 'design' | 'testPlan' | 'designReview' | 'codeReview'

interface FeatureSummary {
  name: string        // 999-sdd-workbench
  id: string          // 999
  slug: string        // sdd-workbench
  title: string       // SDD 工作台
  phase: string       // draft
  profile: string     // standard
  priority: string    // P1
  owner: string
  summary: string     // 一句话描述
  docs: Record<DocKey, boolean>
}
```

`docs` 只记录文件是否存在。`FEATURE_LAYOUT.json` 存在时用其 `artifacts[].path` 覆盖默认路径；缺失或损坏时记录 `layoutWarning` 并回退默认路径。

#### 2.1.2 数据流设计

1. Client 从主会话确定 Workspace ID，以 Web 应用根为基准请求 `sdd-workbench/features?workspaceId=<id>`。
2. Host 通过 `workspaceRegistry.get(id).path` 定位已登记工作区，读取其 `mai-specs/`，遍历 `^\d{3}-` 目录，解析 `BRIEF.md`，检查六类文档是否存在，返回 JSON。
3. 用户点选 Feature → Client 默认加载 `brief`；切换标签 → `GET sdd-workbench/doc?workspaceId=<id>&feature=<name>&doc=<key>`。
4. Host 校验 feature 名、doc 键、真实路径与符号链接，读取 UTF-8 文本，返回 `{ content, path, mtime, bytes }`。
5. Client 用 `marked` 渲染、`DOMPurify` 清洗后展示；复制命令只写剪贴板，不发请求。

失败路径：无 `mai-specs` → 200 + 空列表 + `specsRoot`；文档缺失 → 404；非法键/路径 → 400/404；非 owner → 403；超大文档 → 413；读取失败 → 500 + 可读消息。

#### 2.1.3 接口设计

**GET `sdd-workbench/features?workspaceId=<id>`**

```json
{
  "root": "/path/to/workspace",
  "specsRoot": "/path/to/workspace/mai-specs",
  "features": [],
  "paths": {
    "brief": "BRIEF.md",
    "prd": "spec/PRD.md",
    "design": "design/TECH_DESIGN.md",
    "testPlan": "test/TEST_PLAN.md",
    "designReview": "review/design_review.md",
    "codeReview": "review/code_review.md"
  },
  "layout": "default"
}
```

**GET `sdd-workbench/doc?workspaceId=<id>&feature=999-sdd-workbench&doc=prd`**

```json
{
  "feature": "999-sdd-workbench",
  "doc": "prd",
  "path": "spec/PRD.md",
  "content": "# PRD ...",
  "mtime": "2026-11-27T08:49:00.000Z",
  "bytes": 12345
}
```

两个路由都：`auth: 'required'`；`peer.principal.kind === 'owner'`；只接受 GET；否则 403/405。错误体统一 `{ code, message }`。

### 2.2 配置变更

插件配置 `maxDocBytes` 设定单文件读取上限，默认 1 MiB，由 `Config` 校验为正整数。feature 名正则、文档键表属于协议常量，不随部署变化；工作区根来自 Workspace 注册表中对应 ID 的规范路径。

### 2.3 分模块详细设计

#### 2.3.1 Host 扫描与读取（`lib/sdd.js`）

- `listFeatures(workspaceRoot)` 校验工作区与规格目录，返回可读取的 Feature 摘要和完整的生效路径表。布局校验全部通过后才采用覆盖值。
- `readFeatureDoc(workspaceRoot, featureName, docKey)` 按固定文档键解析路径。布局、摘要与正文使用同一个普通文件读取函数，检查实际位置、文件身份与大小，并在打开的文件句柄上限量读取。
- Host 通过稳定错误码区分未知工作区、无效路径、缺失文档和超限文件，Client 按当前界面语言显示提示。

#### 2.3.2 Host 路由（`index.js`）

通过 `webServer` 注册两个 owner-only GET 路由。每个请求携带 `workspaceId`，Host 通过 `workspaceRegistry` 解析目录。缺少 ID 返回 400，未知 ID 返回 404。

#### 2.3.3 Client 注册与页面（`src/client/`）

- `index.js` 注册中英文字典、主面板和侧栏入口。
- `workbench.js` 使用主会话所属 Workspace 的 ID 请求列表与文档。切换工作区时重置选择并取消旧请求。自动阶段建议随产物更新，手动选择在同一 Feature 内保留。
- `markdown.js` 渲染并清洗 Markdown，`anchors.js` 生成标题锚点 ID。工作台根据 Host 返回的文档路径表处理相对链接和缺失提示。
- `styles.js` 使用 DSH 主题变量，`icon.js` 提供侧栏图标。

#### 2.3.4 构建（`build-client.mjs`）

`esbuild` 将 ESM 源码 `src/client/index.js` 打包为 CJS，`external: ['react']`，`marked`/`dompurify` 打入包内；构建结果包进 `window.__ModuleLoader__.load({ id, factory(require) { ... return module.exports } })` 的外壳，输出 `client.js`。React 由宿主模块表提供。

### 2.4 实现与验证

[Host 路由](../../../plugins/sdd-workbench/index.js) 和[文件读取](../../../plugins/sdd-workbench/lib/sdd.js)负责鉴权、定位和读取。[浏览器回归](../../../apps/web/tests/sdd-workbench.e2e.ts)通过真实 Web profile 验证工作区选择、前缀部署、文档导航和刷新。

## 3. 风险评估

| 风险与触发条件 | 影响 | 缓解措施 | 验证方式 |
| -------------- | ---- | -------- | -------- |
| 路径注入/任意文件读取 | 泄露工作区其他文件 | 固定文档键 + feature 名正则 + resolve/realpath containment + 拒绝符号链接 | 单元测试 TC-07 |
| Markdown 内嵌 HTML/XSS | 页面脚本执行 | `marked` 输出经 `DOMPurify` 清洗；外部链接新窗口；不信任文档内容 | 代码审查 + 页面检查 |
| 产物存在被误读为阶段通过 | 用户误判进度 | UI 明确写“产物存在 ≠ 评审通过”；阶段建议只作提示 | 人工检查 + PRD BR-02 |
| 当前工作区没有 `mai-specs` | 页面空白 | 200 + 空列表 + 路径 + 重试 | 单元测试 TC-06 |
| 插件 API 随 DSH 版本变化 | 路由/槽位失效 | `engines.dsh` 锁定 `^0.2.3-alpha.2`；使用已发布的 `webServer`/slot 契约 | 安装与 slot 检查 |
| 构建产物与源码不同步 | 评审者看到旧 UI | 提交 `client.js` 并在 README 写重建命令；代码审查对比 | 构建后 diff + 安装验证 |

## 4. 兼容性考量

| 端与版本/协议组合 | 是否兼容及依据 | breaking change / 旧端行为 | 是否需配套发版与上线顺序 |
| ----------------- | -------------- | -------------------------- | ------------------------ |
| DSH `0.2.3-alpha.2` Web profile | 是；`engines.dsh = ^0.2.3-alpha.2`，使用 `webServer.register`、`main`/`sidebar.panellist` 槽位 | 无 | 不需要 |
| 非 Web profile | 不适用；`dsh.client.platform = web` | 无 | 不需要 |
| 已有 Feature 文档 | 只读，不改变任何文件 | 无 | 不需要 |

## 5. 任务分解

| 任务 | 关联模块/决策 | 变更文件（新增/修改/删除） | 前置依赖 | 交付物与验收条件 |
| ---- | ------------- | -------------------------- | -------- | ---------------- |
| T1 插件骨架与元数据 | 1.2、1.3 | `plugins/sdd-workbench/package.json`、`cordis.patch.yml`、`locale/*.json`、`icon.svg`、`docs/DETAIL.md` | 无 | 可被 `install_bundle` 识别，显示标题/图标/详情 |
| T2 Host 扫描与路由 | 2.3.1、2.3.2 | `plugins/sdd-workbench/index.js`、`lib/sdd.js` | T1 | `GET /sdd-workbench/features`、`doc` 返回正确 JSON；安全用例通过 |
| T3 Client 页面 | 2.3.3 | `src/client/index.js`、`workbench.js`、`markdown.js`、`styles.js`、`icon.js` | T1 | 侧栏入口、Feature 列表、标签、复制命令可用 |
| T4 构建与安装 | 2.3.4 | `build-client.mjs`、`client.js` | T2、T3 | `install_bundle` 成功；slot 注册可见 |
| T5 测试与验收 | 3 | `tests/sdd.test.mjs`、`test/TEST_PLAN.md`、`test/ACCEPTANCE.md` | T2、T3、T4 | 单元测试通过；页面人工验证；验收结果落盘 |
| T6 文档与提交 | 作业要求 | 根 `README.md`、`plugins/sdd-workbench/README.md`、`mai-specs/999-sdd-workbench/**` | T5 | README 可复现；分支提交并推送 |

## 6. 待确认事项

无。跨项目、会话启动、验收结论存储、文档编辑均列入不包含范围，后续 Feature 单独设计。

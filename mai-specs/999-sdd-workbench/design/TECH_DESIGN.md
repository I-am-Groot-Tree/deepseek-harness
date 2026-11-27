# SDD 工作台 技术方案

> Feature：999 | 有效需求来源：[PRD](../spec/PRD.md) | Profile：standard | 模板：项目 `mai-specs/_templates/TECH_DESIGN.tmpl.md` | 代码基线：`master@4b399c39a6` | 状态：待评审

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
| 本次只读当前工作区 | 与作业范围一致；DSH 从仓库根启动时直接命中 `mai-specs/` | 多项目需要项目注册与状态存储，列为后续 | 已确认 | 1.1、7 |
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

1. Client 加载 → `GET /sdd-workbench/features`。
2. Host 读取 `workingDirectory.defaultDirectory/mai-specs`，遍历 `^\d{3}-` 目录，解析 `BRIEF.md`，检查六类文档是否存在，返回 JSON。
3. 用户点选 Feature → Client 默认加载 `brief`；切换标签 → `GET /sdd-workbench/doc?feature=<name>&doc=<key>`。
4. Host 校验 feature 名、doc 键、真实路径与符号链接，读取 UTF-8 文本，返回 `{ content, path, mtime, bytes }`。
5. Client 用 `marked` 渲染、`DOMPurify` 清洗后展示；复制命令只写剪贴板，不发请求。

失败路径：无 `mai-specs` → 200 + 空列表 + `specsRoot`；文档缺失 → 404；非法键/路径 → 400/404；非 owner → 403；超大文档 → 413；读取失败 → 500 + 可读消息。

#### 2.1.3 接口设计

**GET `/sdd-workbench/features`**

```json
{
  "root": "/path/to/workspace",
  "specsRoot": "/path/to/workspace/mai-specs",
  "features": [FeatureSummary],
  "layout": "project" | "default",
  "layoutWarning": "optional"
}
```

**GET `/sdd-workbench/doc?feature=999-sdd-workbench&doc=prd`**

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

无新增配置项。`maxDocBytes = 1 MiB`、feature 名正则、文档键表属于安全/协议常量，不随部署变化；工作区根来自 `ctx.workingDirectory.defaultDirectory`。

### 2.3 分模块详细设计

#### 2.3.1 Host 扫描与读取（`lib/sdd.js`）

- `resolveSpecsRoot(root)`：拼接 `mai-specs`，`stat` 确认目录存在。
- `loadLayout(specsRoot)`：读取 `FEATURE_LAYOUT.json`；校验 `version === 1` 与 `artifacts` 数组；返回 `{ paths, source, warning }`。任何异常回退默认路径并给出 warning。
- `scanFeatures(specsRoot)`：`readdir` 过滤 `^\d{3}-[a-z0-9][a-z0-9-]*$`，逐个读取 `BRIEF.md`，解析标题/元数据/一句话描述，检查六类文档 `lstat` 存在且不是符号链接。
- `readFeatureDoc(specsRoot, featureName, docKey)`：feature 名必须在扫描结果中；doc 键必须在键表中；目标路径 resolve 后必须位于 feature 目录内；`lstat` 拒绝符号链接；`realpath` 再次确认 containment；大小 ≤ 1 MiB。
- 所有读取失败返回结构化 `SddError`（`code`, `status`, `message`），路由层映射为 JSON。

#### 2.3.2 Host 路由（`index.js`）

`export const inject = ['webServer', 'workingDirectory']`；`apply` 内用 `ctx.effect(() => ctx.webServer.register(...), label)` 注册两个路由；路由闭包捕获 `ctx.workingDirectory.defaultDirectory`。所有文件读取在 `try/catch` 中转换为明确状态码，不把异常栈返回给浏览器。

#### 2.3.3 Client 注册与页面（`src/client/`）

- `index.jsx`：`module.exports = { inject: ['slots'], apply(ctx) { ... } }`；注册 `main` key `sdd-workbench` 与 `sidebar.panellist` id `sdd-workbench`。
- `WorkbenchPage`：拉取 features；左侧列表、右侧标签与文档；刷新、复制命令、空/错误状态；`AbortController` 取消过期请求。
- `markdown.js`：`marked.parse` + `DOMPurify.sanitize`；相对链接点击映射到六个标签，外部链接新窗口打开。
- `styles.js`：CSS 字符串，使用 `--dsw-alias-*` token；页面顶部使用 `--dsh-frame-top-clearance` 对齐主面板。
- `icon.jsx`：侧栏 SVG 图标，接收 `size`。

#### 2.3.4 构建（`build-client.mjs`）

`esbuild` 以 CJS 打包 `src/client/index.jsx`，`external: ['react']`，`marked`/`dompurify` 打入包内；构建结果包进 `window.__ModuleLoader__.load({ id, factory(require) { ... return module.exports } })` 的外壳，输出 `client.js`。React 由宿主模块表提供。

### 2.4 供评审的代码设计（for review check）

```js
// lib/sdd.js — 安全读取的核心分支
export async function readFeatureDoc(specsRoot, featureName, docKey) {
  assertFeatureName(featureName)
  const docPath = DOC_PATHS[docKey]              // 固定键表，不接受调用方路径
  if (docPath === undefined) throw sddError(400, 'unknown-doc', `unknown doc: ${docKey}`)
  const featureDir = path.join(specsRoot, featureName)
  const target = path.resolve(featureDir, docPath)
  if (!target.startsWith(featureDir + path.sep)) throw sddError(400, 'invalid-path')
  const info = await lstat(target)                // 存在且不是符号链接
  if (!info.isFile() || info.isSymbolicLink()) throw sddError(404, 'not-file')
  const real = await realpath(target)
  if (!real.startsWith(featureDir + path.sep)) throw sddError(400, 'invalid-path')
  if (info.size > MAX_DOC_BYTES) throw sddError(413, 'too-large')
  return { content: await readFile(real, 'utf8'), bytes: info.size }
}
```

```js
// index.js — 路由鉴权与只读约束
ctx.effect(() => ctx.webServer.register({
  kind: 'exact', path: '/sdd-workbench/features', auth: 'required',
  handler: async (req, res, peer) => {
    if (peer?.principal.kind !== 'owner') return sendJson(res, 403, { code: 'forbidden' })
    if (req.method !== 'GET') return sendJson(res, 405, { code: 'method-not-allowed' })
    try { return sendJson(res, 200, await listFeatures(root)) }
    catch (error) { return sendError(res, error) }
  },
}), 'sdd-workbench: features')
```

```js
// src/client/index.jsx — 注册全局面板
module.exports = {
  inject: ['slots'],
  apply(ctx) {
    ctx.slots.inject('main', () => ctx.slots.register({
      name: 'main', key: 'sdd-workbench',
    }, WorkbenchPage))
    ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
      name: 'sidebar.panellist', id: 'sdd-workbench', order: 30, label: 'SDD 工作台',
    }, NavIcon))
  },
}
```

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
| T3 Client 页面 | 2.3.3 | `src/client/index.jsx`、`WorkbenchPage.jsx`、`markdown.js`、`styles.js`、`icon.jsx` | T1 | 侧栏入口、Feature 列表、标签、复制命令可用 |
| T4 构建与安装 | 2.3.4 | `build-client.mjs`、`client.js` | T2、T3 | `install_bundle` 成功；slot 注册可见 |
| T5 测试与验收 | 3 | `tests/sdd.test.mjs`、`test/TEST_PLAN.md`、`test/ACCEPTANCE.md` | T2、T3、T4 | 单元测试通过；页面人工验证；验收结果落盘 |
| T6 文档与提交 | 作业要求 | 根 `README.md`、`plugins/sdd-workbench/README.md`、`mai-specs/999-sdd-workbench/**` | T5 | README 可复现；分支提交并推送 |

## 6. 待确认事项

无。跨项目、会话启动、验收结论存储、文档编辑均列入不包含范围，后续 Feature 单独设计。

# SDD 工作台（DSH 插件）

在 DSH Web 左侧栏加入一个只读工作台：浏览当前工作区 `mai-specs/` 里的 Feature、查看规格与评审文档、复制下一阶段的 `/my-*` 命令。

这是 my-ai-infra SDD 作业的插件成果。SDD 过程产物在 [`mai-specs/999-sdd-workbench/`](../../mai-specs/999-sdd-workbench/BRIEF.md)，分支 `feat/sdd-workbench`。

## 功能

- **Feature 导航**：扫描 `mai-specs/*/BRIEF.md`，展示 ID、标题、Profile、Phase、优先级、负责人和一句话描述。
- **规格文档查看**：BRIEF / PRD / 技术设计 / 测试计划 / 设计评审 / 代码评审六个标签，缺失文档显示“尚未生成”。
- **产物提示**：每行用圆点显示六类产物是否存在，并明确标注“产物存在 ≠ 评审通过”。
- **复制阶段命令**：选择 `/my-auto-feature`、`/my-create-prd`、`/my-create-design`、`/my-review-design`、`/my-create-test-plan`、`/my-implement-code`、`/my-review-code`，一键复制到剪贴板。
- **只读安全边界**：不写 Feature 文件；Host 路由仅 owner、仅 GET、固定文档键、拒绝路径穿越与符号链接；Markdown 经 DOMPurify 清洗。

## 快速开始

在 fork 的仓库根目录运行：

```sh
pnpm install
pnpm run build
pnpm dsh web
```

打开 `http://127.0.0.1:3080`，进入 **Plugins → Add plugin**，选择本目录：

```text
plugins/sdd-workbench
```

安装后启用 `SDD workbench` bundle。左侧栏出现「SDD 工作台」，点击即可看到本仓库的 `999-sdd-workbench` Feature。

> 本地目录安装会链接当前 checkout；修改 `src/client/` 后重新构建 `client.js`，Client HMR 会刷新页面。Host `index.js` 改动后，在 Plugins 中对已启用的行重新启用一次以触发 recomposition。

### 用 agent 安装（可选）

在 DSH 会话里让 agent 调用 `plugin_manager`：

```text
install_bundle target=<仓库绝对路径>/plugins/sdd-workbench
```

返回 `application: applied` 即已生效；`restart-required` 时按提示重启。

## 验证清单

- [ ] 左侧栏出现「SDD 工作台」，点击后主区域显示 Feature 列表。
- [ ] 列表显示 `999 · SDD 工作台`，带 Profile / Phase / 优先级与产物圆点。
- [ ] 切到 PRD / 技术设计 / 测试计划 / 设计评审能看到内容；代码评审显示“尚未生成”。
- [ ] 选择阶段命令后点击「复制命令」，粘贴得到 `/my-auto-feature 999-sdd-workbench`（或所选阶段）。
- [ ] 点击「刷新」后列表与当前文档重新加载。
- [ ] 在无 `mai-specs/` 的工作区打开时显示空状态与扫描路径。

## 架构

```text
plugins/sdd-workbench/
├── index.js            Host：owner-only 只读 JSON 路由
├── lib/sdd.js          扫描 BRIEF、解析元数据、固定键安全读取
├── src/client/         Client 源码（CJS，React 由宿主提供）
├── client.js           构建产物（提交入库，评审者无需构建链）
├── build-client.mjs    esbuild 构建包装
├── locale/zh.json      插件标题/描述/详情元数据
├── docs/DETAIL.md      Plugins 详情页
├── icon.svg            侧栏/插件图标
└── tests/              Host 与路由单测
```

Host 路由：

- `GET /sdd-workbench/features`：返回当前工作区 `mai-specs/` 的 Feature 摘要。
- `GET /sdd-workbench/doc?feature=<NNN-slug>&doc=<key>`：返回固定键文档内容。

两个路由都要求已认证 owner；未认证请求返回 401，非 owner 返回 403。文档路径来自 `FEATURE_LAYOUT.json`（存在时）或默认布局，读取前做 resolve/realpath containment 并拒绝符号链接。

## 开发与测试

```sh
cd plugins/sdd-workbench
npm install
node build-client.mjs
node --test tests/*.test.mjs
```

当前测试：17 项通过（10 项读取/安全 + 7 项路由）。

## SDD 过程产物

- [BRIEF](../../mai-specs/999-sdd-workbench/BRIEF.md)
- [PRD](../../mai-specs/999-sdd-workbench/spec/PRD.md)
- [技术设计](../../mai-specs/999-sdd-workbench/design/TECH_DESIGN.md)
- [设计评审](../../mai-specs/999-sdd-workbench/review/design_review.md)
- [测试计划](../../mai-specs/999-sdd-workbench/test/TEST_PLAN.md)
- [代码评审](../../mai-specs/999-sdd-workbench/review/code_review.md)
- [验收结果](../../mai-specs/999-sdd-workbench/test/ACCEPTANCE.md)

## 限制

- 只读当前工作区；多项目注册、会话启动、验收结论存储、文档编辑不在本版本范围。
- 产物存在只是提示，不代表评审或验收已通过。
- 复制的是用户命令，不会自动创建会话或发送消息。
- 依赖 DSH `0.2.3-alpha.2` Web profile；`engines.dsh = ^0.2.3-alpha.2`。

## 许可

与 DSH 仓库一致，MIT。

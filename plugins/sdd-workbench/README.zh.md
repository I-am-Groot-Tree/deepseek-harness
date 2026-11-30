---
description: "在所选 DSH 工作区中浏览 Feature 和规格文档。"
kind: "package-bundle"
---

# SDD 工作台

[English](README.md) | 中文

工作台为 DSH Web 添加只读面板，列出所选工作区 `mai-specs/` 下的 Feature，展示规格文档，并提供可复制到对话的阶段命令。插件包自带已构建的客户端，适用于 DSH `^0.2.3-alpha.2` Web profile。

## 打开工作台

1. 启动 DSH Web，打开 `pnpm dsh web` 输出的登录链接。
2. 打开 **插件 → 添加插件**，选择本地 `plugins/sdd-workbench` 目录并启用。
3. 选择包含 `mai-specs/` 的工作区。查看随附示例时，选择本仓库。
4. 在侧栏打开 **SDD 工作台**。选择一个 Feature 查看简报、PRD、技术设计、测试计划和评审。缺失的文档会显示预期路径。

本地安装链接到当前 checkout。也可以让 agent 调用 `plugin_manager`，使用 `install_bundle` 和插件目录的绝对路径安装。

## 阅读文档与复制命令

工作台从各 Feature 的 `BRIEF.md` 读取标题、阶段、规格档位、优先级、负责人和摘要。产物圆点表示文件是否存在，评审结论见对应评审文档。

选择阶段后点击 **复制命令**，需要执行时再粘贴到对话。**刷新** 会重载列表和当前文档。产物变化时自动推荐会更新，手动选择的阶段会保留。推荐的是第一个缺失产物对应的阶段；没有代码评审时推荐实现，已有代码评审时推荐再次代码评审。

文档标签和相对链接共用 `FEATURE_LAYOUT.json` 的有效路径。`#标题` 链接会滚动到对应标题；既不指向标题也不指向已登记文档的链接会显示提示。布局无效时，工作台显示提示并采用完整的默认路径表。

## Host API

已认证的所有者可以使用以下 GET 路由，路径相对于 DSH Web 应用根目录。

- `sdd-workbench/features?workspaceId=<id>` 返回 Feature 摘要、文档存在状态和每个文档键的实际相对路径。
- `sdd-workbench/doc?workspaceId=<id>&feature=<name>&doc=<key>` 返回文档内容、相对路径、修改时间和字节数。

Host 通过注册表解析 Workspace ID，未知 ID 返回 404。读取仅接受所选工作区内的普通文件，并拒绝符号链接。在不区分大小写的卷上，与磁盘文件名仅大小写不同的布局路径会被接受。布局、简报和文档的单次读取共用插件配置中的 `maxDocBytes` 上限，默认 1 MiB，取值须为正整数。简报缺失、为链接或超限的 Feature 会从列表略过；文件读取出错的 Feature 以名称列入 `unreadable`，工作台显示提示，列表其余部分照常展示。直接请求超限文档返回 413。

## 开发与验证

`index.js` 注册 Host 路由，`lib/sdd.js` 读取文件。修改客户端后，从 `src/client/` 重新构建已纳入版本控制的 `client.js`。

```sh
cd plugins/sdd-workbench
npm install
node build-client.mjs
node --test tests/*.test.mjs
```

在仓库根目录运行 `pnpm run test:sdd-workbench` 执行同一组测试，CI 静态检查也会在每次变更时运行它。

浏览器回归覆盖工作区切换、带路径前缀的 Web 部署、自定义文档链接、刷新后的阶段命令、界面语言和深色主题对比度。[浏览器测试](../../apps/web/tests/sdd-workbench.e2e.ts)

需求资料记录了工作范围与验收标准。[需求简报](../../mai-specs/999-sdd-workbench/BRIEF.md) · [需求规格](../../mai-specs/999-sdd-workbench/spec/PRD.md) · [技术设计](../../mai-specs/999-sdd-workbench/design/TECH_DESIGN.md) · [设计评审](../../mai-specs/999-sdd-workbench/review/design_review.md) · [测试计划](../../mai-specs/999-sdd-workbench/test/TEST_PLAN.md) · [代码评审](../../mai-specs/999-sdd-workbench/review/code_review.md) · [验收结果](../../mai-specs/999-sdd-workbench/test/ACCEPTANCE.md)

本插件采用仓库的 MIT 许可证。

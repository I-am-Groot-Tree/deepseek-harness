# SDD 工作台

在当前 DSH 工作区的侧栏中加入一个只读工作台，集中浏览 `mai-specs/` 里的 Feature、查看规格与评审文档、复制下一阶段的 `/my-*` 命令。

## 使用

1. 启动 DSH Web，打开左侧栏的「SDD 工作台」。
2. 左侧选择一个 Feature；右侧默认显示 `BRIEF.md`。
3. 在 BRIEF / PRD / 技术设计 / 测试计划 / 设计评审 / 代码评审之间切换。
4. 选择阶段命令并点击「复制命令」，粘贴到对话输入框执行。

## 范围与限制

- 只读当前工作区的 `mai-specs/`；不读取其他项目，不写任何 Feature 文件。
- 产物圆点只表示文件存在，**不代表评审或验收已通过**；阶段建议按产物推断，仅作提示。
- 复制的是用户命令，不会自动创建会话或发送消息。
- 多项目注册、会话启动、验收结论存储、文档编辑不在本版本范围。

## 数据来源

- Feature 列表：`mai-specs/*/BRIEF.md`。
- 文档路径：项目 `mai-specs/FEATURE_LAYOUT.json`（存在时）或 my-ai-infra 默认布局。
- 两个只读路由：`GET /sdd-workbench/features`、`GET /sdd-workbench/doc`；仅 owner、仅本工作区、固定文档键。

## 开发

```sh
cd plugins/sdd-workbench
npm install
node build-client.mjs
node --test tests/sdd.test.mjs
```

Host 半是 `index.js` + `lib/sdd.js`；Client 半是 `src/client/`，构建产物 `client.js` 随仓库提交。

# 999: SDD 工作台

| 项 | 值 |
|---|---|
| Phase | done |
| Profile | standard |
| 优先级 | P1 |
| 负责人 | I-am-Groot-Tree |
| 目标日期 | 2026-11-27 |
| 涉及子系统 | plugins/sdd-workbench |

## 一句话描述

在 DSH 侧栏浏览 mai-specs Feature、查看规格文档并复制阶段启动命令

## 背景

并行 Feature 进度分散，查找规格和启动阶段需要在文件与对话之间切换

## 关键决策

- v0 只读当前工作区的 `mai-specs/`：不做跨项目注册、会话启动、评审/验收状态流转和文档编辑。
- 产物存在只作提示，不推断评审通过；阶段建议明确标注“产物存在 ≠ 评审通过”。
- “启动阶段”以复制用户命令（`/my-* <feature>`）实现，不自动创建会话或发送消息，避免越过用户输入与审批。
- Host 路由 owner-only，文档读取使用固定键 + 路径 containment + 拒绝符号链接；Client 渲染 Markdown 前经 DOMPurify 清洗。
- 提交构建后的 `client.js`，评审者无需安装构建链即可加载插件。

## 当前结论

2026-12-03：AC-01 至 AC-08 均有当前证据；29 项 Node 测试与 keyless 浏览器回归通过，Phase=done。逐项证据见 [验收结果](test/ACCEPTANCE.md)。

## 上下文索引

- [素材索引](context/_INDEX.md)

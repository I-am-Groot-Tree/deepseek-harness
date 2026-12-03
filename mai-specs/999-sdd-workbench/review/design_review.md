# 设计评审：SDD 工作台

> 评审对象：[技术方案](../design/TECH_DESIGN.md) | 需求：[PRD](../spec/PRD.md) | 评审人：I-am-Groot-Tree（AI 辅助） | 日期：2026-11-27

## 结论

**通过（条件已关闭）**。方案满足 v0 的只读工作台范围，关键安全边界有明确设计；下列 P1/P2 条件在实现与代码评审中复核后即可进入验收。跨项目、会话启动、评审/验收状态流转不属于本次范围，不作为阻塞项。

## 发现

| ID | 级别 | 发现 | 证据/影响 | 处理要求 | 状态 |
|---|---|---|---|---|---|
| DR-01 | P1 | 用“产物存在”表达阶段进度会被误读为“评审已通过” | SDD 契约明确“目录或文档存在也不代表阶段完成”；PRD BR-02 要求提示 | UI 必须写明“产物存在 ≠ 评审通过”；阶段建议只作提示，不显示通过/失败 | 已纳入设计与 PRD |
| DR-02 | P1 | 文档读取如果接受任意相对路径，存在路径穿越风险 | 技术方案 2.3.1 的 `readFeatureDoc` 是唯一读取入口 | 固定六类文档键；feature 名正则；resolve/realpath 双重 containment；拒绝符号链接；单元测试覆盖 | 已纳入设计 |
| DR-03 | P1 | Markdown 文档可能含原始 HTML，直接渲染有 XSS 风险 | Client 使用 `dangerouslySetInnerHTML` 渲染 `marked` 输出 | 必须经 `DOMPurify` 清洗；外部链接新窗口打开；不执行文档内脚本 | 已纳入设计 |
| DR-04 | P1 | 两个 HTTP 路由若匿名可读，同机其他进程可读工作区文档 | `webServer` 默认鉴权为 required | 路由使用 `auth: 'required'`，并显式检查 `peer.principal.kind === 'owner'`；非 owner 403 | 已纳入设计 |
| DR-05 | P2 | 当前工作区没有 `mai-specs/` 时页面可能空白 | 首次在非 SDD 工作区打开是常见路径 | 返回 200 + 空列表 + `specsRoot`；Client 显示空状态与重试 | 已纳入设计 |
| DR-06 | P2 | 大文档可能拖慢渲染或占用内存 | 规格文档通常 < 100 KiB，但需边界 | Host 限制 1 MiB，超过 413；Client 显示错误 | 已纳入设计 |
| DR-07 | P2 | Client 需要构建，评审者不一定有构建链 | 插件在 `plugins/` 下，不在 DSH pnpm workspace | 提交构建后的 `client.js`；保留 `src/` 与 `build-client.mjs`；README 写重建命令 | 已纳入设计 |
| DR-08 | P2 | 产物布局可能被项目 `FEATURE_LAYOUT.json` 覆盖 | 项目可自定义 artifact 路径 | Host 读取项目布局；缺失/损坏时回退默认并返回 `layoutWarning` | 已纳入设计 |
| DR-09 | P2 | 复制命令不是“真正启动阶段” | 作业允许“流程阶段启动或验收结果展示”二选一；预填 composer 在插件 API 中不可用 | PRD 明确“复制阶段启动命令”；不伪造自动启动；后续单独立项 | 已纳入范围 |
| DR-10 | P3 | 侧栏入口/主面板注册依赖 slot 契约 | DSH slot 为预稳定 API | `engines.dsh` 锁定运行版本；安装后用 `cordis_inspect` 验证注册 | 验收覆盖 |

## 2026-12-03 复查

DR-01 至 DR-10 的条件均已关闭：29 项 Node 测试与 keyless 浏览器回归（日志、截图见 [ACCEPTANCE](../test/ACCEPTANCE.md)）通过。旧“待目视”是 2026-11-27 的历史状态，不是当前结论。

## 复查条件

1. 实现必须满足 DR-01 至 DR-04；代码评审逐条核对。
2. `tests/sdd.test.mjs` 覆盖路径穿越、未知文档键、空目录、缺少文档和超大文档。
3. 安装后必须用 `cordis_inspect` 确认 `sidebar.panellist` 与 `main` 两个注册均存在。
4. 页面由 keyless 浏览器回归覆盖：列表、标签、缺失文档、复制命令、空/错误状态；证据见 [ACCEPTANCE](../test/ACCEPTANCE.md)。

## 残余风险

- 产物存在与真实阶段仍可能不一致；v0 只做提示，完整状态机需要后续 Feature 的状态文件与手动门。
- 文档渲染样式与 DSH 宿主组件不保证完全一致；只使用 theme token，不复制宿主组件源码。
- 当前工作区限定意味着多项目用户需要切换工作区；项目注册列为后续。

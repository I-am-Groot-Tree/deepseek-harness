# 验收结果：SDD 工作台

> Feature：999-sdd-workbench | 验收日期：2026-11-27 | 验收人：I-am-Groot-Tree（AI 辅助） | 依据：[PRD](../spec/PRD.md) / [测试计划](TEST_PLAN.md)

## 2026-11-30 交付复验（代码提交 42ce9cc8）

- 从 fork 的 `feat/sdd-workbench@42ce9cc8` 干净克隆后，`plugins/sdd-workbench/lib/sdd.js` 已被跟踪；`git check-ignore --no-index` 命中插件内 `!/lib/sdd.js` 精确例外，没有被根 `lib/` 规则吞掉。`index.js` 导入成功，没有 `ERR_MODULE_NOT_FOUND`。
- `node --test tests/*.test.mjs`：29 项通过（21 项 Host/路由 + 8 项 anchor/stage），0 失败；覆盖工作区 ID、读取上限、符号链接、布局回退、锚点和阶段建议。
- 干净克隆中 `listFeatures(<clone>, { maxDocBytes: 1048576 })` 返回 `999-sdd-workbench`，六类文档均存在（含代码评审）。
- Chromium 在带路径前缀的真实 DSH Web profile 中选取两个工作区，分别显示项目文档和空状态。自定义 PRD 链接、缺失路径、刷新已有文档、自动推荐与手动阶段选择均通过。
- 切换中英文后，工作台标题和操作文案随之更新。明暗两种主题下复制按钮的对比度均达到 4.5∶1，复制命令与所选阶段一致。[浏览器回归](../../../apps/web/tests/sdd-workbench.e2e.ts)

## 2026-11-27 首次验收

**核心链路通过，浏览器交互待目视确认。**

已通过：插件安装与启用、侧栏/主面板 slot 注册、真实工作区 Feature 扫描、BRIEF 元数据解析、PRD 读取、文档键与路径安全、owner 鉴权、缺失文档 404、单元测试 17 项。

待目视：在浏览器中打开「SDD 工作台」后的列表渲染、标签切换、复制命令、刷新、空/错误状态。工具侧能确认 slot 已注册，但看不到像素结果；这些项不影响已通过的读取与注册链路。

## 逐项结果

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

## 实际执行命令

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

## 首次验收时的待验项

1. 浏览器交互目视：请打开 DSH Web → 左侧栏「SDD 工作台」，确认列表、标签、复制、刷新、空/错误态。
2. 多项目注册、会话启动、验收结论结构化存储、文档编辑：本版本明确不做，列为后续 Feature。
3. 产物存在不等同于评审通过：当前只做提示，完整状态机需要后续状态文件与手动门设计。

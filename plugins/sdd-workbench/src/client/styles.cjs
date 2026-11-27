/** Document tabs, stage commands, default artifact paths, and the page stylesheet. */

const DOC_TABS = [
  { key: 'brief', label: 'BRIEF', path: 'BRIEF.md' },
  { key: 'prd', label: 'PRD', path: 'spec/PRD.md' },
  { key: 'design', label: '技术设计', path: 'design/TECH_DESIGN.md' },
  { key: 'testPlan', label: '测试计划', path: 'test/TEST_PLAN.md' },
  { key: 'designReview', label: '设计评审', path: 'review/design_review.md' },
  { key: 'codeReview', label: '代码评审', path: 'review/code_review.md' },
]

const STAGE_COMMANDS = [
  { id: 'my-auto-feature', label: '整条流程 · my-auto-feature' },
  { id: 'my-create-prd', label: 'PRD · my-create-prd' },
  { id: 'my-create-design', label: '技术设计 · my-create-design' },
  { id: 'my-review-design', label: '设计评审 · my-review-design' },
  { id: 'my-create-test-plan', label: '测试计划 · my-create-test-plan' },
  { id: 'my-implement-code', label: '实现 · my-implement-code' },
  { id: 'my-review-code', label: '代码评审 · my-review-code' },
]

/**
 * Suggest the next command from artifact presence. This is a hint, never a
 * stage verdict: a present file does not mean its review passed.
 *
 * @param {Record<string, boolean>} docs - Artifact presence by tab key.
 * @returns {string} Suggested my-ai-infra command id.
 */
function suggestStage(docs) {
  if (!docs.prd) return 'my-create-prd'
  if (!docs.design) return 'my-create-design'
  if (!docs.designReview) return 'my-review-design'
  if (!docs.testPlan) return 'my-create-test-plan'
  if (!docs.codeReview) return 'my-implement-code'
  return 'my-auto-feature'
}

const CSS = `
.sddwb-root {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  box-sizing: border-box;
  padding-top: var(--dsh-frame-top-clearance, 0px);
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-primary);
  font-family: inherit;
}
.sddwb-root *, .sddwb-root *::before, .sddwb-root *::after { box-sizing: border-box; }
.sddwb-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding: 18px 24px 14px;
  border-bottom: 1px solid var(--dsw-alias-border-l1);
  flex: 0 0 auto;
}
.sddwb-heading { margin: 0; font-size: 18px; line-height: 1.3; font-weight: 600; }
.sddwb-subtitle { margin: 5px 0 0; font-size: 12px; line-height: 1.5; color: var(--dsw-alias-label-secondary); }
.sddwb-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.sddwb-button, .sddwb-select {
  font: inherit;
  font-size: 12px;
  line-height: 1.4;
  color: var(--dsw-alias-label-primary);
  background: var(--dsw-alias-bg-layer-1);
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 7px;
  padding: 5px 10px;
  cursor: pointer;
}
.sddwb-button:hover, .sddwb-select:hover { border-color: var(--dsw-alias-border-l2); }
.sddwb-button:focus-visible, .sddwb-select:focus-visible, .sddwb-feature:focus-visible, .sddwb-tab:focus-visible {
  outline: 2px solid var(--dsw-alias-brand-primary);
  outline-offset: 2px;
}
.sddwb-button[data-primary="true"] {
  background: var(--dsw-alias-brand-primary);
  border-color: var(--dsw-alias-brand-primary);
  color: #fff;
}
.sddwb-body { display: grid; grid-template-columns: 300px minmax(0, 1fr); flex: 1 1 auto; min-height: 0; }
.sddwb-list { overflow: auto; padding: 10px; border-right: 1px solid var(--dsw-alias-border-l1); }
.sddwb-feature {
  display: flex;
  flex-direction: column;
  gap: 5px;
  width: 100%;
  margin: 0 0 6px;
  padding: 10px 12px;
  text-align: left;
  font: inherit;
  color: inherit;
  background: transparent;
  border: 1px solid transparent;
  border-radius: 8px;
  cursor: pointer;
}
.sddwb-feature:hover { background: var(--dsw-alias-bg-layer-1); }
.sddwb-feature[data-active="true"] {
  background: var(--dsw-alias-bg-layer-1);
  border-color: var(--dsw-alias-border-l2);
}
.sddwb-feature-title { font-size: 13px; line-height: 1.4; font-weight: 600; }
.sddwb-feature-summary {
  font-size: 11px;
  line-height: 1.5;
  color: var(--dsw-alias-label-secondary);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.sddwb-feature-meta { display: flex; flex-wrap: wrap; gap: 4px; font-size: 10px; color: var(--dsw-alias-label-secondary); }
.sddwb-chip {
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 999px;
  padding: 0 6px;
  line-height: 16px;
  white-space: nowrap;
}
.sddwb-dots { display: flex; gap: 4px; padding-top: 2px; }
.sddwb-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--dsw-alias-state-idle-primary);
  opacity: .3;
}
.sddwb-dot[data-on="true"] { background: var(--dsw-alias-state-success-primary); opacity: 1; }
.sddwb-detail { overflow: auto; padding: 20px 28px 48px; min-width: 0; }
.sddwb-detail-title { margin: 0; font-size: 20px; line-height: 1.3; font-weight: 600; }
.sddwb-detail-summary { margin: 6px 0 0; font-size: 12px; line-height: 1.6; color: var(--dsw-alias-label-secondary); }
.sddwb-detail-meta { display: flex; flex-wrap: wrap; gap: 5px; margin-top: 10px; font-size: 11px; color: var(--dsw-alias-label-secondary); }
.sddwb-command {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin: 18px 0 6px;
  padding: 12px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 9px;
  background: var(--dsw-alias-bg-layer-1);
}
.sddwb-command-label { font-size: 12px; font-weight: 600; }
.sddwb-command-code {
  font-family: var(--dsh-font-family-mono, ui-monospace, SFMono-Regular, Menlo, monospace);
  font-size: 11px;
  padding: 2px 6px;
  border-radius: 5px;
  background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-label-secondary);
  word-break: break-all;
}
.sddwb-note { margin: 0 0 4px; font-size: 11px; line-height: 1.6; color: var(--dsw-alias-label-secondary); }
.sddwb-tabs { display: flex; flex-wrap: wrap; gap: 6px; margin: 18px 0 14px; padding-bottom: 10px; border-bottom: 1px solid var(--dsw-alias-border-l1); }
.sddwb-tab {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font: inherit;
  font-size: 12px;
  line-height: 1.4;
  color: var(--dsw-alias-label-secondary);
  background: transparent;
  border: 1px solid transparent;
  border-radius: 6px;
  padding: 4px 8px;
  cursor: pointer;
}
.sddwb-tab:hover { background: var(--dsw-alias-bg-layer-1); }
.sddwb-tab[data-active="true"] {
  color: var(--dsw-alias-label-primary);
  background: var(--dsw-alias-bg-layer-1);
  border-color: var(--dsw-alias-border-l2);
}
.sddwb-tab-dot { width: 5px; height: 5px; border-radius: 50%; background: var(--dsw-alias-state-idle-primary); opacity: .3; }
.sddwb-tab-dot[data-on="true"] { background: var(--dsw-alias-state-success-primary); opacity: 1; }
.sddwb-doc { max-width: 880px; font-size: 13px; line-height: 1.7; }
.sddwb-doc h1 { font-size: 20px; line-height: 1.35; margin: 24px 0 10px; }
.sddwb-doc h2 { font-size: 16px; line-height: 1.4; margin: 22px 0 8px; }
.sddwb-doc h3 { font-size: 14px; line-height: 1.45; margin: 18px 0 6px; }
.sddwb-doc p { margin: 8px 0; }
.sddwb-doc ul, .sddwb-doc ol { margin: 8px 0; padding-left: 22px; }
.sddwb-doc li { margin: 3px 0; }
.sddwb-doc a { color: var(--dsw-alias-brand-primary); text-decoration: none; }
.sddwb-doc a:hover { text-decoration: underline; }
.sddwb-doc code {
  font-family: var(--dsh-font-family-mono, ui-monospace, SFMono-Regular, Menlo, monospace);
  font-size: 11px;
  padding: 1px 4px;
  border-radius: 4px;
  background: var(--dsw-alias-bg-layer-2);
}
.sddwb-doc pre {
  padding: 12px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 8px;
  background: var(--dsw-alias-bg-layer-1);
  overflow: auto;
}
.sddwb-doc pre code { padding: 0; background: transparent; font-size: 11px; line-height: 1.6; }
.sddwb-doc table { width: 100%; border-collapse: collapse; margin: 10px 0; font-size: 12px; }
.sddwb-doc th, .sddwb-doc td { border: 1px solid var(--dsw-alias-border-l1); padding: 6px 8px; text-align: left; vertical-align: top; }
.sddwb-doc th { background: var(--dsw-alias-bg-layer-1); font-weight: 600; }
.sddwb-doc blockquote {
  margin: 10px 0;
  padding: 2px 12px;
  border-left: 3px solid var(--dsw-alias-border-l2);
  color: var(--dsw-alias-label-secondary);
}
.sddwb-doc hr { border: 0; border-top: 1px solid var(--dsw-alias-border-l1); margin: 18px 0; }
.sddwb-doc img { max-width: 100%; }
.sddwb-state { padding: 40px 24px; text-align: center; color: var(--dsw-alias-label-secondary); font-size: 13px; line-height: 1.7; }
.sddwb-state[data-kind="error"] { color: var(--dsw-alias-state-error-primary); }
.sddwb-state code { font-family: var(--dsh-font-family-mono, ui-monospace, Menlo, monospace); font-size: 12px; }
.sddwb-missing { padding: 32px 0; color: var(--dsw-alias-label-secondary); font-size: 13px; }
.sddwb-warning {
  margin: 0 0 12px;
  padding: 8px 10px;
  border: 1px solid var(--dsw-alias-state-warn-primary);
  border-radius: 7px;
  color: var(--dsw-alias-state-warn-primary);
  font-size: 11px;
  line-height: 1.6;
}
@media (max-width: 900px) {
  .sddwb-body { grid-template-columns: 1fr; }
  .sddwb-list { border-right: 0; border-bottom: 1px solid var(--dsw-alias-border-l1); max-height: 38vh; }
  .sddwb-detail { padding: 16px 18px 32px; }
}
`

const DOC_PATHS = Object.fromEntries(DOC_TABS.map(tab => [tab.key, tab.path]))

module.exports = { CSS, DOC_TABS, DOC_PATHS, STAGE_COMMANDS, suggestStage }

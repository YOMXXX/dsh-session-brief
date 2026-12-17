/**
 * dsh-session-brief — browser half.
 *
 * One projection view feeds the native right-sidebar tab, a compact chip in the
 * session header, and the full overlay fallback panel. No RPC, no polling.
 *
 * The brief is a tiny dashboard: a hero, four KPI tiles with micro-charts, a
 * turn pulse chart, a token donut, a file ranking and a failure mix. Every
 * chart is hand-drawn with divs/SVG so the package stays dependency-free.
 */
window.__ModuleLoader__.load({
  id: 'dsh-session-brief',
  factory(require) {
    const React = require('react')
    const h = React.createElement

    /** Locale namespace and projection key owned by this plugin. */
    const NS = 'session-brief'
    const KEY = 'sessionBrief'
    const EMPTY = {
      v: 2,
      title: '',
      goal: '',
      planMode: false,
      subagent: false,
      fork: false,
      stats: { turns: 0, tools: 0, edits: 0, files: 0, failures: 0, hardFailures: 0, turnErrors: 0, commands: 0, ms: 0, tokens: {} },
      totals: { turns: 0, files: 0, failures: 0, commands: 0, todos: 0 },
      compactions: 0,
      open: [],
      turns: [],
      files: [],
      failures: [],
      commands: [],
      todos: [],
      filesIncomplete: true,
      handoff: '',
      journalMode: 'private',
    }

    const DICT = {
      en: {
        chipTitle: 'Session brief: goal, files, failures and open items',
        title: 'Session brief',
        untitled: 'Untitled session',
        open: 'Open items',
        happened: 'What happened',
        files: 'Files touched',
        copy: 'Copy handoff',
        copied: 'Copied',
        copyFailed: 'Copy failed',
        close: 'Close',
        emptyTitle: 'No turns yet',
        emptyHint: 'The brief fills itself as this session runs; nothing is sent to a model.',
        noGoal: 'No user prompt recorded yet.',
        noOpen: 'Nothing is waiting on you.',
        noTurns: 'No completed turns yet.',
        noFiles: 'No file writes tracked yet.',
        turns: 'turns',
        filesCount: 'files',
        failuresCount: 'failures',
        tokens: 'tokens',
        journal: 'Journal',
        journalOff: 'off',
        filesNote: 'bash / external processes / subagent edits are not tracked',
        footer: 'Copy the handoff into a new session, or turn on resume to inject it automatically.',
        tab: 'Brief',
        tabEmpty: 'Waiting for this session’s brief…',
        guideDescription: 'Where this session stands: goal, turns, files, failures and open items.',
        resumeOrigin: 'Resumed from the previous session brief',
        openBrief: 'Open the session brief',
        search: 'Find a turn',
        filterAll: 'All',
        filterFailures: 'Failures',
        filterEdits: 'Edits',
        filterCompacted: 'Compacted',
        noMatches: 'No turns match this filter.',
        compacted: 'compacted',
        compactions: 'Compactions',
        cacheReuse: 'cache reuse',
        plans: 'Plan mode is active',
        subagent: 'subagent session',
        fork: 'fork — inherited turns are excluded',
        tools: 'tools',
        failed: 'failed',
        active: 'Active',
        avgTurn: 'Avg / turn',
        toolCalls: 'tool calls',
        turnPulse: 'Turn pulse',
        turnPulseNote: 'height = tools · color = outcome',
        earlier: 'earlier',
        tokenMix: 'Token mix',
        inputTokens: 'Input',
        outputTokens: 'Output',
        cacheReadTokens: 'Cache read',
        cacheWriteTokens: 'Cache write',
        totalTokens: 'Total',
        topFiles: 'Top files',
        edits: 'edits',
        failureMix: 'Failure mix',
        hard: 'hard',
        soft: 'soft',
        resolved: 'resolved',
        noFailuresShort: 'No failures',
        noOpenFailures: 'No open failures',
        completed: 'completed',
        openTurn: 'open',
        interrupted: 'interrupted',
        turn: 'turn',
      },
      zh: {
        chipTitle: '会话简报：目标、文件、失败与待办',
        title: '会话简报',
        untitled: '未命名会话',
        open: '待处理',
        happened: '发生了什么',
        files: '改动的文件',
        copy: '复制交接稿',
        copied: '已复制',
        copyFailed: '复制失败',
        close: '关闭',
        emptyTitle: '还没有进行回合',
        emptyHint: '简报会随会话自动填写；不会发送给任何模型。',
        noGoal: '还没有记录到用户输入。',
        noOpen: '没有在等你的东西。',
        noTurns: '还没有完成的回合。',
        noFiles: '还没有记录到文件写入。',
        turns: '回合',
        filesCount: '文件',
        failuresCount: '失败',
        tokens: 'token',
        journal: '日志',
        journalOff: '关闭',
        filesNote: 'bash / 外部进程 / 子 agent 的改动无法追踪',
        footer: '可以把交接稿粘贴到新会话，或开启续接自动注入。',
        tab: '简报',
        tabEmpty: '正在等待这个会话的简报…',
        guideDescription: '看清会话进度：目标、回合、文件、失败和待处理项。',
        resumeOrigin: '已从上一份会话简报续接',
        openBrief: '打开会话简报',
        search: '查找回合',
        filterAll: '全部',
        filterFailures: '失败',
        filterEdits: '编辑',
        filterCompacted: '已压缩',
        noMatches: '没有符合条件的回合。',
        compacted: '已压缩',
        compactions: '压缩',
        cacheReuse: '缓存复用',
        plans: '计划模式进行中',
        subagent: '子 agent 会话',
        fork: '分支会话——继承的回合不计入',
        tools: '工具',
        failed: '失败',
        active: '活跃',
        avgTurn: '平均 / 回合',
        toolCalls: '工具调用',
        turnPulse: '回合脉搏',
        turnPulseNote: '高度 = 工具 · 颜色 = 结果',
        earlier: '更早',
        tokenMix: 'Token 构成',
        inputTokens: '输入',
        outputTokens: '输出',
        cacheReadTokens: '缓存读',
        cacheWriteTokens: '缓存写',
        totalTokens: '合计',
        topFiles: '文件排行',
        edits: '次编辑',
        failureMix: '失败构成',
        hard: '硬失败',
        soft: '软失败',
        resolved: '已解决',
        noFailuresShort: '无失败',
        noOpenFailures: '没有未解决的失败',
        completed: '完成',
        openTurn: '进行中',
        interrupted: '中断',
        turn: '回合',
      },
    }

    const CSS = `
.dsb-chip,.dsb-card,.dsb-tab,.dsb-hero,.dsb-kpi,.dsb-chart,.dsb-foot,.dsb-btn,.dsb-close,.dsb-pulse-col,.dsb-pill{box-sizing:border-box}
.dsb-chip{display:inline-flex;align-items:center;gap:5px;height:24px;padding:0 8px;border-radius:7px;border:1px solid var(--dsw-alias-border-l2);background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:11.5px;line-height:1;cursor:pointer;transition:background .15s ease,color .15s ease,border-color .15s ease,box-shadow .15s ease}
.dsb-chip:hover{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}
.dsb-chip[data-open="true"]{border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-label-primary);box-shadow:0 0 0 2px color-mix(in srgb,var(--dsw-alias-brand-primary) 12%,transparent)}
.dsb-chip:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}
.dsb-chip svg{display:block;flex:none}
.dsb-chip-count{font-variant-numeric:tabular-nums;font-weight:600;color:var(--dsw-alias-label-primary)}
.dsb-dot{width:6px;height:6px;border-radius:999px;flex:none;background:var(--dsw-alias-state-success-primary)}
.dsb-dot[data-tone="warn"]{background:var(--dsw-alias-state-warn-primary)}
.dsb-dot[data-tone="error"]{background:var(--dsw-alias-state-error-primary)}
.dsb-overlay{position:fixed;inset:0;z-index:90;display:flex;align-items:center;justify-content:center;padding:20px;background:color-mix(in srgb,var(--dsw-alias-bg-base) 55%,transparent);backdrop-filter:blur(3px);animation:dsb-fade .18s ease-out;pointer-events:auto}
.dsb-card{--dsb-pad:22px;width:min(860px,calc(100vw - 40px));max-height:min(86vh,900px);overflow:auto;border-radius:18px;border:1px solid var(--dsw-alias-border-l2);background:linear-gradient(180deg,var(--dsw-alias-bg-layer-1),var(--dsw-alias-bg-layer-1));color:var(--dsw-alias-label-primary);box-shadow:0 24px 60px -20px rgba(0,0,0,.35);padding:var(--dsb-pad) var(--dsb-pad) 0;animation:dsb-pop .22s cubic-bezier(.2,.8,.2,1);outline:none}
.dsb-tab{--dsb-pad:14px;display:flex;flex-direction:column;height:100%;min-height:0;overflow:auto;padding:var(--dsb-pad) var(--dsb-pad) 0;gap:4px;font-size:12px}
.dsb-hero{position:relative;overflow:hidden;border-radius:16px;border:1px solid var(--dsw-alias-border-l2);padding:16px 18px;background:radial-gradient(120% 160% at 0% 0%,color-mix(in srgb,var(--dsw-alias-brand-primary) 12%,transparent),transparent 58%),linear-gradient(135deg,var(--dsw-alias-bg-layer-2),var(--dsw-alias-bg-layer-1) 62%)}
.dsb-hero::before{content:"";position:absolute;inset:0;pointer-events:none;background-image:linear-gradient(var(--dsw-alias-border-l1) 1px,transparent 1px),linear-gradient(90deg,var(--dsw-alias-border-l1) 1px,transparent 1px);background-size:24px 24px;opacity:.14;-webkit-mask-image:linear-gradient(180deg,#000,transparent 78%);mask-image:linear-gradient(180deg,#000,transparent 78%)}
.dsb-hero::after{content:"";position:absolute;right:-48px;top:-72px;width:190px;height:190px;border-radius:50%;background:radial-gradient(circle,color-mix(in srgb,var(--dsw-alias-brand-primary) 12%,transparent),transparent 68%);filter:blur(4px);pointer-events:none;opacity:.9}
.dsb-hero>*{position:relative;z-index:1}
.dsb-hero-top{display:flex;align-items:flex-start;justify-content:space-between;gap:14px}
.dsb-hero-main{min-width:0}
.dsb-eyebrow{display:flex;align-items:center;gap:6px;font-size:10px;letter-spacing:.09em;text-transform:uppercase;color:var(--dsw-alias-label-secondary);font-weight:650}
.dsb-live{width:6px;height:6px;border-radius:999px;flex:none;color:var(--dsw-alias-state-success-primary);background:currentColor;animation:dsb-ping 2.6s ease-out infinite}
.dsb-live[data-tone="warn"]{color:var(--dsw-alias-state-warn-primary)}
.dsb-live[data-tone="error"]{color:var(--dsw-alias-state-error-primary)}
.dsb-title{margin:6px 0 0;font-size:16px;font-weight:680;letter-spacing:.005em;line-height:1.3}
.dsb-tab .dsb-title{font-size:13.5px}
.dsb-goal{margin:5px 0 0;font-size:12px;line-height:1.55;color:var(--dsw-alias-label-secondary);max-width:64ch;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.dsb-tab .dsb-goal{font-size:11.5px}
.dsb-tag{margin-top:7px;display:inline-flex;gap:6px;flex-wrap:wrap}
.dsb-pill{font-size:10px;padding:2px 7px;border-radius:999px;border:1px solid var(--dsw-alias-border-l2);color:var(--dsw-alias-label-secondary)}
.dsb-close{border:1px solid var(--dsw-alias-border-l2);background:transparent;color:var(--dsw-alias-label-secondary);border-radius:8px;height:28px;padding:0 10px;font:inherit;font-size:11.5px;cursor:pointer;flex:none;transition:background .15s ease,color .15s ease}
.dsb-close:hover{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}
.dsb-close:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}
.dsb-facts{display:flex;flex-wrap:wrap;gap:8px 18px;margin-top:13px;padding-top:11px;border-top:1px dashed var(--dsw-alias-border-l1)}
.dsb-fact{display:flex;flex-direction:column;gap:2px;min-width:52px}
.dsb-fact-label{font-size:9px;letter-spacing:.07em;text-transform:uppercase;color:var(--dsw-alias-label-secondary);white-space:nowrap}
.dsb-fact-value{font-size:14px;font-weight:660;font-variant-numeric:tabular-nums;letter-spacing:-.01em}
.dsb-tab .dsb-fact-value{font-size:12.5px}
.dsb-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(142px,1fr));gap:10px;margin-top:13px}
.dsb-tab .dsb-kpis{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.dsb-kpi{position:relative;min-width:0;padding:10px 12px 9px;border-radius:12px;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-2);background:linear-gradient(180deg,color-mix(in srgb,var(--dsw-alias-label-primary) 3%,var(--dsw-alias-bg-layer-2)),var(--dsw-alias-bg-layer-1));overflow:hidden;transition:border-color .2s ease,transform .2s ease}
.dsb-kpi:hover{border-color:var(--dsw-alias-border-l2);transform:translateY(-1px)}
.dsb-kpi::before{content:"";position:absolute;left:0;top:0;bottom:0;width:3px;background:var(--dsb-accent,var(--dsw-alias-brand-primary));opacity:.9}
.dsb-kpi-label{font-size:9.5px;letter-spacing:.07em;text-transform:uppercase;color:var(--dsw-alias-label-secondary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dsb-kpi-value{margin-top:4px;font-size:22px;font-weight:690;line-height:1.05;letter-spacing:-.02em;font-variant-numeric:tabular-nums;padding-right:46px}
.dsb-tab .dsb-kpi-value{font-size:18px}
.dsb-tab .dsb-kpi-sub{padding-right:48px}
.dsb-kpi-sub{margin-top:4px;padding-right:52px;font-size:10px;color:var(--dsw-alias-label-secondary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dsb-kpi-viz{position:absolute;right:8px;bottom:7px;pointer-events:none}
.dsb-charts{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-top:13px;align-items:start}
.dsb-tab .dsb-charts{grid-template-columns:1fr;gap:10px}
.dsb-tab .dsb-legend-pct{display:none}
.dsb-tab .dsb-legend-row{grid-template-columns:auto minmax(0,1fr) auto}
.dsb-chart{min-width:0;border:1px solid var(--dsw-alias-border-l2);border-radius:14px;background:var(--dsw-alias-bg-layer-2);background:color-mix(in srgb,var(--dsw-alias-label-primary) 3%,var(--dsw-alias-bg-layer-2));padding:12px 13px}
.dsb-chart-head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px}
.dsb-chart-title{display:flex;align-items:center;gap:6px;font-size:11.5px;font-weight:620;letter-spacing:.02em;color:var(--dsw-alias-label-primary)}
.dsb-chart-title svg{color:var(--dsw-alias-label-secondary)}
.dsb-chart-note{font-size:9.5px;color:var(--dsw-alias-label-secondary);text-align:right;line-height:1.35}
.dsb-pulse{display:flex;align-items:flex-end;gap:4px;height:88px;padding:4px 2px 0;border-bottom:1px solid var(--dsw-alias-border-l1);overflow:hidden}
.dsb-pulse-col{position:relative;flex:1;min-width:4px;height:100%;display:flex;flex-direction:column;justify-content:flex-end;border:0;background:transparent;padding:0;cursor:pointer;border-radius:6px 6px 3px 3px;outline:none}
.dsb-pulse-col:focus-visible{box-shadow:0 0 0 2px var(--dsw-alias-brand-primary)}
.dsb-pulse-bar{display:block;width:100%;height:var(--dsb-h,8%);min-height:3px;border-radius:5px 5px 2px 2px;background:var(--dsb-bar);background:linear-gradient(180deg,var(--dsb-bar),color-mix(in srgb,var(--dsb-bar) 45%,transparent));opacity:.82;transform-origin:bottom;transition:height .3s ease,opacity .15s ease,box-shadow .15s ease;animation:dsb-rise .5s cubic-bezier(.2,.8,.2,1) both;animation-delay:calc(var(--dsb-i,0)*28ms)}
.dsb-pulse-col[data-active="true"] .dsb-pulse-bar{opacity:1;box-shadow:0 0 0 1px color-mix(in srgb,var(--dsb-bar) 60%,transparent),0 8px 20px -8px var(--dsb-bar)}
.dsb-pulse-col[data-tone="ok"]{--dsb-bar:var(--dsw-alias-state-success-primary)}
.dsb-pulse-col[data-tone="open"]{--dsb-bar:var(--dsw-alias-brand-primary)}
.dsb-pulse-col[data-tone="warn"]{--dsb-bar:var(--dsw-alias-state-warn-primary)}
.dsb-pulse-col[data-tone="error"]{--dsb-bar:var(--dsw-alias-state-error-primary)}
.dsb-pulse-fail{position:absolute;top:-1px;left:50%;width:5px;height:5px;margin-left:-2.5px;border-radius:999px;background:var(--dsw-alias-state-error-primary);box-shadow:0 0 0 2px var(--dsw-alias-bg-layer-2)}
.dsb-pulse-caption{display:flex;align-items:baseline;gap:8px;margin-top:9px;min-height:30px;font-size:10.5px;line-height:1.45;color:var(--dsw-alias-label-secondary)}
.dsb-pulse-caption b{min-width:0;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600;color:var(--dsw-alias-label-primary)}
.dsb-pulse-caption span{flex:none;font-variant-numeric:tabular-nums;color:var(--dsw-alias-label-secondary)}
.dsb-legend{display:flex;flex-wrap:wrap;gap:5px 11px;margin-top:8px}
.dsb-legend-item{display:inline-flex;align-items:center;gap:5px;font-size:9.5px;color:var(--dsw-alias-label-secondary)}
.dsb-legend-dot{width:6px;height:6px;border-radius:2px;flex:none;background:var(--dsb-c,var(--dsw-alias-label-secondary))}
.dsb-donut-wrap{display:flex;align-items:center;gap:16px;flex-wrap:wrap}
.dsb-donut{position:relative;width:112px;height:112px;flex:none}
.dsb-donut svg{display:block;width:100%;height:100%;transform:rotate(-90deg)}
.dsb-donut circle{fill:none;stroke-width:11;transition:stroke-dasharray .7s cubic-bezier(.2,.8,.2,1)}
.dsb-donut-track{stroke:var(--dsw-alias-border-l2)}
.dsb-donut-center{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;text-align:center}
.dsb-donut-value{font-size:15px;font-weight:690;letter-spacing:-.02em;font-variant-numeric:tabular-nums;line-height:1.1}
.dsb-donut-label{font-size:8.5px;letter-spacing:.08em;text-transform:uppercase;color:var(--dsw-alias-label-secondary)}
.dsb-legend-list{display:flex;flex-direction:column;gap:7px;min-width:0;flex:1}
.dsb-legend-row{display:grid;grid-template-columns:auto minmax(0,1fr) auto auto;align-items:center;gap:7px;font-size:10.5px}
.dsb-legend-row i{width:7px;height:7px;border-radius:2px;flex:none;background:var(--dsb-c)}
.dsb-legend-name{color:var(--dsw-alias-label-secondary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dsb-legend-val{font-variant-numeric:tabular-nums;color:var(--dsw-alias-label-primary);font-weight:600}
.dsb-legend-pct{width:32px;text-align:right;color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums}
.dsb-files{display:flex;flex-direction:column;gap:1px}
.dsb-file-row{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:3px 8px;padding:6px 0;border-top:1px dashed var(--dsw-alias-border-l1)}
.dsb-file-row:first-child{border-top:0;padding-top:0}
.dsb-file-name{display:flex;align-items:center;gap:6px;min-width:0}
.dsb-file-name code{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:10.5px;color:var(--dsw-alias-label-primary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dsb-file-op{flex:none;font-size:8.5px;padding:1px 5px;border-radius:999px;border:1px solid var(--dsw-alias-border-l2);color:var(--dsw-alias-label-secondary);text-transform:uppercase;letter-spacing:.05em}
.dsb-file-op[data-op="write"]{color:var(--dsw-alias-label-secondary);color:color-mix(in srgb,var(--dsw-alias-state-success-primary) 55%,var(--dsw-alias-label-primary));border-color:color-mix(in srgb,var(--dsw-alias-state-success-primary) 45%,transparent)}
.dsb-file-op[data-op="delete"]{color:var(--dsw-alias-label-secondary);color:color-mix(in srgb,var(--dsw-alias-state-error-primary) 55%,var(--dsw-alias-label-primary));border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary) 45%,transparent)}
.dsb-file-op[data-op="move"]{color:var(--dsw-alias-label-secondary);color:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 55%,var(--dsw-alias-label-primary));border-color:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 45%,transparent)}
.dsb-file-count{font-size:10px;color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums;white-space:nowrap}
.dsb-file-bar{grid-column:1/-1;height:4px;border-radius:999px;background:var(--dsw-alias-bg-layer-2);overflow:hidden}
.dsb-file-bar i{display:block;height:100%;width:var(--dsb-w,0%);border-radius:999px;background:linear-gradient(90deg,var(--dsw-alias-brand-primary),var(--dsw-alias-state-success-primary));transform-origin:left;animation:dsb-sweep .6s cubic-bezier(.2,.8,.2,1) both;animation-delay:calc(var(--dsb-i,0)*40ms)}
.dsb-file-row[data-deleted="true"] .dsb-file-name code{text-decoration:line-through;opacity:.65}
.dsb-stack{display:flex;height:8px;border-radius:999px;overflow:hidden;gap:1px;background:var(--dsw-alias-bg-layer-2)}
.dsb-stack i{display:block;flex:0 0 auto;height:100%;width:var(--dsb-w,0%);transform-origin:left;animation:dsb-sweep .55s cubic-bezier(.2,.8,.2,1) both}
.dsb-stack i[data-kind="hard"]{background:var(--dsw-alias-state-error-primary)}
.dsb-stack i[data-kind="soft"]{background:var(--dsw-alias-state-warn-primary)}
.dsb-stack i[data-kind="resolved"]{background:var(--dsw-alias-state-success-primary);opacity:.7}
.dsb-stack-empty{height:8px;border-radius:999px;background:var(--dsw-alias-bg-layer-2);opacity:.6}
.dsb-section{margin-top:16px}
.dsb-section-title{display:flex;align-items:center;gap:6px;font-size:11.5px;font-weight:620;letter-spacing:.02em;margin-bottom:7px}
.dsb-section-title svg{color:var(--dsw-alias-label-secondary)}
.dsb-section-count{margin-left:auto;font-size:9.5px;font-weight:500;color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums}
.dsb-list{display:flex;flex-direction:column;gap:2px}
.dsb-item{display:flex;align-items:flex-start;gap:8px;padding:5px 2px;font-size:12px;line-height:1.5;color:var(--dsw-alias-label-secondary)}
.dsb-item .dsb-item-kind{flex:none;width:6px;height:6px;margin-top:6px;border-radius:2px;background:var(--dsw-alias-state-idle-primary)}
.dsb-item[data-kind="failure"] .dsb-item-kind{background:var(--dsw-alias-state-error-primary)}
.dsb-item[data-kind="todo"] .dsb-item-kind{background:var(--dsw-alias-state-warn-primary)}
.dsb-item[data-kind="plan"] .dsb-item-kind{background:var(--dsw-alias-brand-primary)}
.dsb-item[data-kind="turn"] .dsb-item-kind{background:var(--dsw-alias-state-error-primary)}
.dsb-item-text{min-width:0;overflow-wrap:anywhere;color:var(--dsw-alias-label-primary)}
.dsb-turn{display:grid;grid-template-columns:26px minmax(0,1fr) auto;gap:8px;align-items:start;padding:7px 2px;border-top:1px dashed var(--dsw-alias-border-l1);font-size:12px}
.dsb-turn:first-child{border-top:0}
.dsb-turn-n{font-variant-numeric:tabular-nums;color:var(--dsw-alias-label-secondary);font-weight:600}
.dsb-turn-main{min-width:0}
.dsb-turn-prompt{color:var(--dsw-alias-label-primary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dsb-turn-outcome{margin-top:2px;color:var(--dsw-alias-label-secondary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:11px}
.dsb-turn-meta{text-align:right;color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums;white-space:nowrap;font-size:10.5px}
.dsb-turn[data-tone="error"] .dsb-turn-n,.dsb-turn[data-tone="error"] .dsb-turn-meta{color:var(--dsw-alias-label-secondary);color:color-mix(in srgb,var(--dsw-alias-state-error-primary) 55%,var(--dsw-alias-label-primary))}
.dsb-turn[data-tone="warn"] .dsb-turn-n{color:var(--dsw-alias-label-secondary);color:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 55%,var(--dsw-alias-label-primary))}
.dsb-turn[data-tone="open"] .dsb-turn-n{color:var(--dsw-alias-brand-primary)}
.dsb-failures{display:flex;flex-direction:column;margin-top:9px}
.dsb-failure{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;padding:6px 2px;border-top:1px dashed var(--dsw-alias-border-l1);font-size:12px}
.dsb-failure:first-child{border-top:0}
.dsb-failure-label{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:10.5px;color:var(--dsw-alias-label-primary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dsb-failure-reason{color:var(--dsw-alias-label-secondary);font-size:11px;overflow-wrap:anywhere;line-height:1.45}
.dsb-failure-sev{font-size:9.5px;padding:2px 6px;border-radius:999px;border:1px solid var(--dsw-alias-border-l2);color:var(--dsw-alias-label-secondary);white-space:nowrap;align-self:start}
.dsb-failure-sev[data-sev="hard"]{color:var(--dsw-alias-label-secondary);color:color-mix(in srgb,var(--dsw-alias-state-error-primary) 55%,var(--dsw-alias-label-primary));border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary) 45%,transparent)}
.dsb-failure-sev[data-resolved="true"]{color:var(--dsw-alias-label-secondary);color:color-mix(in srgb,var(--dsw-alias-state-success-primary) 55%,var(--dsw-alias-label-primary));border-color:color-mix(in srgb,var(--dsw-alias-state-success-primary) 45%,transparent)}
.dsb-foot{position:sticky;bottom:0;z-index:2;display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:18px calc(var(--dsb-pad) * -1) 0;padding:11px var(--dsb-pad) 12px;border-top:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);background:color-mix(in srgb,var(--dsw-alias-bg-layer-1) 86%,transparent);backdrop-filter:blur(10px);font-size:10px;color:var(--dsw-alias-label-secondary)}
.dsb-foot-hint{min-width:0;flex:1;line-height:1.4}
.dsb-actions{display:flex;gap:8px;flex:none}
.dsb-btn{display:inline-flex;align-items:center;gap:6px;border:1px solid var(--dsw-alias-border-l2);background:transparent;color:var(--dsw-alias-label-primary);border-radius:8px;height:28px;padding:0 11px;font:inherit;font-size:11.5px;cursor:pointer;transition:background .15s ease,color .15s ease,border-color .15s ease}
.dsb-btn:hover{background:var(--dsw-alias-bg-layer-2)}
.dsb-btn:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}
.dsb-btn[data-primary="true"]{border-color:transparent;background:var(--dsw-alias-brand-primary);background:linear-gradient(135deg,var(--dsw-alias-brand-primary),color-mix(in srgb,var(--dsw-alias-brand-primary) 62%,var(--dsw-alias-state-success-primary)));color:var(--dsw-alias-bg-base);box-shadow:0 6px 16px -8px var(--dsw-alias-brand-primary)}
.dsb-btn[data-primary="true"]:hover{filter:brightness(1.06)}
.dsb-btn[data-state="copied"]{border-color:transparent;background:var(--dsw-alias-state-success-primary);color:#0f1115}
.dsb-btn[data-state="failed"]{border-color:transparent;background:var(--dsw-alias-state-error-primary);color:#0f1115}
.dsb-empty{padding:30px 8px 22px;text-align:center}
.dsb-empty-title{font-size:13px;font-weight:620}
.dsb-empty-hint{margin-top:6px;font-size:11.5px;line-height:1.6;color:var(--dsw-alias-label-secondary)}
.dsb-tab-empty{padding:28px 10px;text-align:center;color:var(--dsw-alias-label-secondary);font-size:12px;line-height:1.6}
.dsb-native-title{display:inline-flex;align-items:center;gap:6px;min-width:0;color:inherit;font:inherit}
.dsb-native-title svg{flex:none}
.dsb-origin{display:inline-flex;align-items:center;gap:6px;margin:0 0 4px;padding:2px 0;border:0;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:11px;line-height:1.4;cursor:pointer}
.dsb-origin:hover{color:var(--dsw-alias-label-primary)}
.dsb-origin:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px;border-radius:4px}
.dsb-timeline-tools{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-bottom:6px}
.dsb-search{flex:1 1 170px;min-width:110px;height:26px;padding:0 8px;border:1px solid var(--dsw-alias-border-l2);border-radius:7px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font:inherit;font-size:11px;outline:none}
.dsb-search::placeholder{color:var(--dsw-alias-label-secondary)}
.dsb-search:focus-visible{border-color:var(--dsw-alias-brand-primary);box-shadow:0 0 0 2px color-mix(in srgb,var(--dsw-alias-brand-primary) 16%,transparent)}
.dsb-filter{height:24px;padding:0 8px;border:1px solid var(--dsw-alias-border-l2);border-radius:999px;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:10px;line-height:1;cursor:pointer}
.dsb-filter:hover{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}
.dsb-filter[data-active="true"]{border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-label-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 12%,transparent)}
.dsb-filter:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}
.dsb-filter-meta{font-size:10px;color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums;margin:0 0 4px}
.dsb-turn-tag{display:inline-block;margin-left:6px;padding:1px 5px;border:1px solid var(--dsw-alias-border-l2);border-radius:999px;color:var(--dsw-alias-label-secondary);font-size:8.5px;line-height:1.4;letter-spacing:.03em;vertical-align:1px}
@keyframes dsb-pop{from{opacity:0;transform:translateY(8px) scale(.985)}to{opacity:1;transform:none}}
@keyframes dsb-fade{from{opacity:0}to{opacity:1}}
@keyframes dsb-rise{from{transform:scaleY(.02);opacity:.35}to{transform:scaleY(1);opacity:.82}}
@keyframes dsb-sweep{from{transform:scaleX(.02)}to{transform:scaleX(1)}}
@keyframes dsb-ping{0%{box-shadow:0 0 0 0 currentColor;opacity:1}70%{box-shadow:0 0 0 6px transparent;opacity:.85}100%{box-shadow:0 0 0 0 transparent;opacity:1}}
@media (prefers-reduced-motion: reduce){.dsb-card,.dsb-overlay,.dsb-pulse-bar,.dsb-file-bar i,.dsb-stack i,.dsb-live,.dsb-donut circle{animation:none!important;transition:none!important}.dsb-kpi,.dsb-kpi:hover{transform:none!important}}
@media (max-width: 720px){.dsb-charts{grid-template-columns:minmax(0,1fr)}}
@media (max-width: 520px){.dsb-card{--dsb-pad:14px;width:calc(100vw - 16px);max-height:92vh;border-radius:14px}.dsb-overlay{padding:8px}.dsb-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}.dsb-charts{grid-template-columns:1fr}}
`

    // ---------------------------------------------------------------------
    // Pure chart math. Kept free of React so unit tests can exercise it.
    // ---------------------------------------------------------------------

    const finite = (value, fallback = 0) => (typeof value === 'number' && Number.isFinite(value) ? value : fallback)
    const clamp = (value, min, max) => Math.min(max, Math.max(min, value))
    const round = (value) => Math.round(value * 100) / 100

    /** Round an axis maximum up to a friendly step so bars never touch the top. */
    function niceMax(values) {
      let max = 0
      for (const value of Array.isArray(values) ? values : []) {
        const n = finite(value)
        if (n > max) max = n
      }
      if (max <= 0) return 1
      if (max <= 5) return 5
      const step = max <= 20 ? 5 : max <= 50 ? 10 : max <= 200 ? 25 : 100
      return Math.ceil(max / step) * step
    }

    /** SVG path geometry for a 1-D sparkline plus its filled area. */
    function sparklinePath(values, options = {}) {
      const width = Math.max(1, finite(options.width, 96))
      const height = Math.max(1, finite(options.height, 28))
      const padding = clamp(finite(options.padding, 2), 0, Math.min(width, height) / 2)
      const items = (Array.isArray(values) ? values : []).map((value) => Math.max(0, finite(value)))
      if (items.length === 0) return { line: '', area: '', points: [] }
      const max = niceMax(items)
      const step = items.length === 1 ? 0 : (width - padding * 2) / (items.length - 1)
      const points = items.map((value, index) => ({
        x: round(padding + index * step),
        y: round(height - padding - ((height - padding * 2) * value) / max),
        value,
      }))
      const line = points.map((point, index) => `${index === 0 ? 'M' : 'L'}${point.x},${point.y}`).join(' ')
      const first = points[0]
      const last = points[points.length - 1]
      const area = `${line} L${last.x},${round(height - padding)} L${first.x},${round(height - padding)} Z`
      return { line, area, points }
    }

    /** Donut arcs for SVG circles: dash length + negative offset per segment. */
    function donutSegments(parts, radius = 46) {
      const entries = (Array.isArray(parts) ? parts : [])
        .map((part) => ({ key: String(part?.key ?? ''), value: Math.max(0, finite(part?.value)) }))
        .filter((part) => part.value > 0)
      const total = entries.reduce((sum, part) => sum + part.value, 0)
      if (total <= 0) return { total: 0, segments: [] }
      const circumference = 2 * Math.PI * Math.max(1, finite(radius, 46))
      let cursor = 0
      const segments = entries.map((part) => {
        const fraction = part.value / total
        const length = fraction * circumference
        const segment = {
          ...part,
          fraction,
          length,
          offset: -cursor * circumference,
          dasharray: `${round(length)} ${round(circumference - length)}`,
        }
        cursor += fraction
        return segment
      })
      return { total, segments }
    }

    /** Token segments in a stable display order, falling back to the reported total. */
    function tokenParts(tokens) {
      const record = tokens !== null && typeof tokens === 'object' ? tokens : {}
      const parts = [
        { key: 'input', value: Math.max(0, finite(record.input)) },
        { key: 'output', value: Math.max(0, finite(record.output)) },
        { key: 'cacheRead', value: Math.max(0, finite(record.cacheRead)) },
        { key: 'cacheWrite', value: Math.max(0, finite(record.cacheWrite)) },
      ].filter((part) => part.value > 0)
      if (parts.length > 0) return parts
      const total = Math.max(0, finite(record.total))
      return total > 0 ? [{ key: 'total', value: total }] : []
    }

    function tokenTotal(tokens) {
      const record = tokens !== null && typeof tokens === 'object' ? tokens : {}
      const sum = tokenParts(record).reduce((total, part) => total + part.value, 0)
      return sum > 0 ? sum : Math.max(0, finite(record.total))
    }

    /** Share of all reported tokens that came from the prompt cache. */
    function cacheReusePercent(tokens) {
      const total = tokenTotal(tokens)
      if (total <= 0) return null
      const record = tokens !== null && typeof tokens === 'object' ? tokens : {}
      return Math.max(0, Math.min(100, Math.round((Math.max(0, finite(record.cacheRead)) / total) * 100)))
    }

    /**
     * Filter the visible timeline without touching the underlying data.
     * `query` matches every whitespace-separated term against the prompt,
     * outcome, edited paths and the commands/failures attached to the turn.
     */
    function filterTurns(turns, query, filter = 'all', context = {}) {
      const list = Array.isArray(turns) ? turns : []
      const mode = ['all', 'failures', 'edits', 'compacted'].includes(filter) ? filter : 'all'
      const terms = String(query ?? '').trim().toLowerCase().split(/\s+/).filter(Boolean)
      const commandsByTurn = new Map()
      for (const command of Array.isArray(context.commands) ? context.commands : []) {
        const turn = finite(command?.turn)
        commandsByTurn.set(turn, `${commandsByTurn.get(turn) ?? ''}\n${command?.text ?? ''}`)
      }
      const failuresByTurn = new Map()
      for (const failure of Array.isArray(context.failures) ? context.failures : []) {
        const turn = finite(failure?.turn)
        failuresByTurn.set(turn, `${failuresByTurn.get(turn) ?? ''}\n${failure?.label ?? ''}\n${failure?.reason ?? ''}`)
      }
      return list.filter((turn) => {
        const fails = Math.max(0, finite(turn?.fails))
        const edits = Array.isArray(turn?.edits) ? turn.edits : []
        if (mode === 'failures' && fails === 0 && !failuresByTurn.has(finite(turn?.n))) return false
        if (mode === 'edits' && edits.length === 0) return false
        if (mode === 'compacted' && turn?.compacted !== true) return false
        if (terms.length === 0) return true
        const turnNumber = finite(turn?.n)
        const haystack = [
          `#${turnNumber}`,
          ...(Array.isArray(turn?.prompts) ? turn.prompts : []),
          turn?.outcome ?? '',
          turn?.end ?? '',
          turn?.errorCode ?? '',
          ...edits,
          commandsByTurn.get(turnNumber) ?? '',
          failuresByTurn.get(turnNumber) ?? '',
        ].join('\n').toLowerCase()
        return terms.every((term) => haystack.includes(term))
      })
    }

    /** Hard/soft/resolved split of the visible failure rows. */
    function failureMix(failures) {
      const mix = { hard: 0, soft: 0, resolved: 0, total: 0 }
      for (const failure of Array.isArray(failures) ? failures : []) {
        if (failure?.severity === 'soft') mix.soft += 1
        else mix.hard += 1
        if (failure?.resolved === true) mix.resolved += 1
        mix.total += 1
      }
      return mix
    }

    /** Highest-edit files first; ties fall back to path order for stability. */
    function topFiles(files, limit = 5) {
      const max = Math.max(0, Math.trunc(finite(limit, 5)))
      return (Array.isArray(files) ? files : [])
        .filter((file) => file !== null && typeof file === 'object' && typeof file.path === 'string' && file.path !== '')
        .map((file) => ({ ...file, edits: Math.max(0, finite(file.edits)) }))
        .sort((a, b) => b.edits - a.edits || a.path.localeCompare(b.path))
        .slice(0, max)
    }

    function percent(part, total) {
      const whole = finite(total)
      return whole > 0 ? Math.round((finite(part) / whole) * 100) : 0
    }

    function formatTokens(value) {
      const total = Number(value ?? 0)
      if (!Number.isFinite(total) || total <= 0) return '0'
      if (total < 1000) return String(Math.round(total))
      if (total < 999500) return `${(total / 1000).toFixed(total < 10000 ? 1 : 0)}k`
      return `${(total / 1000000).toFixed(1)}M`
    }

    function formatDuration(ms) {
      const value = Number(ms ?? 0)
      const seconds = Number.isFinite(value) ? Math.max(0, Math.round(value / 1000)) : 0
      if (seconds < 60) return `${seconds}s`
      const minutes = Math.floor(seconds / 60)
      if (minutes < 60) return `${minutes}m`
      const hours = Math.floor(minutes / 60)
      const rest = minutes % 60
      return rest === 0 ? `${hours}h` : `${hours}h ${rest}m`
    }

    /** Color tone for one turn, shared by the pulse chart and the timeline. */
    function turnTone(turn) {
      if (turn?.end === 'completed') return 'ok'
      if (turn?.end === 'open') return 'open'
      if (turn?.interrupted === true) return 'warn'
      return 'error'
    }

    /** Human text for a turn end state, used where the view has no outcome. */
    function describeEnd(t, turn) {
      if (turn === null || turn === undefined) return t('openTurn')
      if (turn.end === 'completed') return t('completed')
      if (turn.end === 'open') return t('openTurn')
      if (turn.interrupted === true) return t('interrupted')
      if (turn.end === 'error' || turn.end === 'aborted' || turn.end === 'blocked' || turn.end === 'max-tokens') return t('failed')
      return String(turn.end)
    }

    const TOKEN_COLORS = {
      input: 'var(--dsw-alias-brand-primary)',
      output: 'var(--dsw-alias-brand-primary)',
      cacheRead: 'var(--dsw-alias-state-success-primary)',
      cacheWrite: 'var(--dsw-alias-state-warn-primary)',
      total: 'var(--dsw-alias-brand-primary)',
    }
    const TONE_COLORS = {
      ok: 'var(--dsw-alias-state-success-primary)',
      open: 'var(--dsw-alias-brand-primary)',
      warn: 'var(--dsw-alias-state-warn-primary)',
      error: 'var(--dsw-alias-state-error-primary)',
    }

    // ---------------------------------------------------------------------
    // Store
    // ---------------------------------------------------------------------

    const store = {
      open: false,
      native: false,
      openNative: null,
      data: EMPTY,
      translate: (key) => DICT.en[key] ?? key,
      listeners: new Set(),
    }
    function emit() {
      for (const listener of [...store.listeners]) listener()
    }
    function subscribe(listener) {
      store.listeners.add(listener)
      return () => store.listeners.delete(listener)
    }
    function setOpen(next) {
      if (store.open === next) return
      store.open = next
      emit()
    }
    function setNative(available, opener) {
      const next = available === true
      if (store.native === next && store.openNative === opener) return
      store.native = next
      store.openNative = next && typeof opener === 'function' ? opener : null
      emit()
    }
    /** Open the official sidebar page when present, otherwise the overlay fallback. */
    function openBrief() {
      if (store.native && typeof store.openNative === 'function') {
        try {
          store.openNative()
          return
        } catch {
          // Fall through to the overlay when the sidebar service rejects the open.
        }
      }
      setOpen(!store.open)
    }
    function setData(next) {
      // The projection view is cached per state reference, so identity is the
      // complete "did anything change" check (title, goal, prompts, handoff…).
      if (next === store.data) return
      store.data = next
      emit()
    }
    function useExternal(select) {
      const get = () => select(store)
      if (typeof React.useSyncExternalStore === 'function') {
        return React.useSyncExternalStore(subscribe, get, get)
      }
      const [value, setValue] = React.useState(get)
      React.useEffect(() => {
        const listener = () => setValue(get())
        store.listeners.add(listener)
        return () => store.listeners.delete(listener)
      }, [])
      return value
    }
    const useOpen = () => useExternal((state) => state.open)
    const useData = () => useExternal((state) => state.data)

    function toneOf(data) {
      const open = data?.open ?? []
      if (open.some((item) => item.kind === 'failure' || item.kind === 'turn')) return 'error'
      if (open.length > 0) return 'warn'
      return 'ok'
    }

    // ---------------------------------------------------------------------
    // Animation helpers
    // ---------------------------------------------------------------------

    function usePrefersReducedMotion() {
      const [reduced, setReduced] = React.useState(() => {
        try {
          return window.matchMedia('(prefers-reduced-motion: reduce)').matches === true
        } catch {
          return false
        }
      })
      React.useEffect(() => {
        let media
        try {
          media = window.matchMedia('(prefers-reduced-motion: reduce)')
        } catch {
          return undefined
        }
        const onChange = () => setReduced(media.matches === true)
        if (typeof media.addEventListener === 'function') media.addEventListener('change', onChange)
        else if (typeof media.addListener === 'function') media.addListener(onChange)
        return () => {
          if (typeof media.removeEventListener === 'function') media.removeEventListener('change', onChange)
          else if (typeof media.removeListener === 'function') media.removeListener(onChange)
        }
      }, [])
      return reduced
    }

    function useMounted() {
      const reduced = usePrefersReducedMotion()
      const [mounted, setMounted] = React.useState(reduced || typeof requestAnimationFrame !== 'function')
      React.useEffect(() => {
        if (reduced) {
          setMounted(true)
          return undefined
        }
        if (typeof requestAnimationFrame !== 'function') {
          setMounted(true)
          return undefined
        }
        const frame = requestAnimationFrame(() => setMounted(true))
        return () => cancelAnimationFrame(frame)
      }, [reduced])
      return mounted
    }

    /** Count up to `target`, easing out; instantly when motion is reduced. */
    function Count(props) {
      const target = Math.max(0, finite(props.value))
      const reduced = usePrefersReducedMotion()
      const [display, setDisplay] = React.useState(reduced || typeof requestAnimationFrame !== 'function' ? target : 0)
      const displayRef = React.useRef(display)
      React.useEffect(() => {
        displayRef.current = display
      }, [display])
      React.useEffect(() => {
        if (reduced || typeof requestAnimationFrame !== 'function') {
          setDisplay(target)
          return undefined
        }
        const from = displayRef.current
        const started = performance.now()
        const duration = 620
        let frame = 0
        const tick = (now) => {
          const progress = clamp((now - started) / duration, 0, 1)
          const eased = 1 - (1 - progress) ** 3
          const next = from + (target - from) * eased
          displayRef.current = next
          setDisplay(next)
          if (progress < 1) frame = requestAnimationFrame(tick)
        }
        frame = requestAnimationFrame(tick)
        return () => cancelAnimationFrame(frame)
      }, [target, reduced])
      return h('span', null, (props.format ?? ((value) => String(Math.round(value))))(display))
    }

    async function copyText(text) {
      try {
        await navigator.clipboard.writeText(String(text ?? ''))
        return true
      } catch {
        return false
      }
    }

    // ---------------------------------------------------------------------
    // Shared primitives
    // ---------------------------------------------------------------------

    const ICONS = {
      brief: 'M4 2.5h5l3 3v8H4z M9 2.5v3h3 M6 8.5h4 M6 11h3',
      pulse: 'M2 8h3l2-4 3 8 2-4h2',
      donut: 'M8 2a6 6 0 1 0 6 6 M8 2v6h6',
      file: 'M4 2.5h5l3 3v8H4z M9 2.5v3h3',
      alert: 'M8 2.5 14 13H2z M8 6v3 M8 11h.01',
      clock: 'M8 2.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11z M8 5v3.5l2.2 1.3',
      copy: 'M5.5 5.5h7v7h-7z M3.5 3.5h7',
      check: 'M3 8.5 6.5 12 13 4.5',
      list: 'M3 5h10 M3 8h10 M3 11h6',
    }

    function Icon(props) {
      const d = ICONS[props.name] ?? ICONS.brief
      const size = props.size ?? 13
      return h('svg', {
        width: size,
        height: size,
        viewBox: '0 0 16 16',
        fill: 'none',
        'aria-hidden': true,
        stroke: 'currentColor',
        strokeWidth: 1.6,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
      }, d.split('M').filter(Boolean).map((segment, index) => h('path', { key: index, d: `M${segment}` })))
    }

    function SectionTitle(props) {
      return h('div', { className: 'dsb-section-title' },
        props.icon === undefined ? null : h(Icon, { name: props.icon, size: 12 }),
        h('span', null, props.title),
        props.count === undefined ? null : h('span', { className: 'dsb-section-count' }, props.count),
      )
    }

    function Legend(props) {
      return h('div', { className: 'dsb-legend' }, props.items.map((item) => h('span', {
        key: item.label,
        className: 'dsb-legend-item',
      },
        h('span', { className: 'dsb-legend-dot', style: { '--dsb-c': item.color } }),
        item.label,
      )))
    }

    // ---------------------------------------------------------------------
    // Charts
    // ---------------------------------------------------------------------

    function Sparkline(props) {
      const width = props.width ?? 52
      const height = props.height ?? 22
      const { line, area, points } = sparklinePath(props.values ?? [], { width, height, padding: 1.5 })
      const autoId = typeof React.useId === 'function' ? React.useId() : undefined
      const gradientId = `dsb-grad-${String(autoId ?? props.gradientId).replace(/[^a-zA-Z0-9_-]/g, '')}`
      if (line === '') return null
      const last = points[points.length - 1]
      return h('svg', {
        width,
        height,
        viewBox: `0 0 ${width} ${height}`,
        fill: 'none',
        role: 'img',
        'aria-label': props.label ?? '',
      },
        h('defs', null,
          h('linearGradient', { id: gradientId, x1: 0, y1: 0, x2: 0, y2: 1 },
            h('stop', { offset: '0%', stopColor: props.color, stopOpacity: .38 }),
            h('stop', { offset: '100%', stopColor: props.color, stopOpacity: 0 }),
          ),
        ),
        h('path', { d: area, fill: `url(#${gradientId})` }),
        h('path', { d: line, stroke: props.color, strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round' }),
        h('circle', { cx: last.x, cy: last.y, r: 1.8, fill: props.color }),
      )
    }

    function MicroSplit(props) {
      const total = Math.max(0, props.hard + props.soft)
      if (total === 0) {
        return h('div', { style: { width: 44, height: 6, borderRadius: 999, background: 'var(--dsw-alias-state-success-primary)', opacity: .45 } })
      }
      return h('div', { style: { display: 'flex', width: 44, height: 6, borderRadius: 999, overflow: 'hidden', gap: 1, background: 'var(--dsw-alias-bg-layer-2)' } },
        props.hard > 0 ? h('i', { style: { display: 'block', height: '100%', width: `${percent(props.hard, total)}%`, background: 'var(--dsw-alias-state-error-primary)' } }) : null,
        props.soft > 0 ? h('i', { style: { display: 'block', height: '100%', width: `${percent(props.soft, total)}%`, background: 'var(--dsw-alias-state-warn-primary)' } }) : null,
      )
    }

    function Kpi(props) {
      return h('div', {
        className: 'dsb-kpi',
        style: props.accent === undefined ? undefined : { '--dsb-accent': props.accent },
      },
        h('div', { className: 'dsb-kpi-label' }, props.label),
        h('div', { className: 'dsb-kpi-value' }, props.children),
        h('div', { className: 'dsb-kpi-sub' }, props.sub ?? ''),
        props.viz === undefined ? null : h('div', { className: 'dsb-kpi-viz' }, props.viz),
      )
    }

    function PulseChart(props) {
      const t = props.t
      const turns = props.turns ?? []
      // The view already caps at 12; keep a defensive 24 so a future schema
      // change cannot paint bars outside the card.
      const visible = turns.slice(-24)
      const hidden = Math.max(0, turns.length - visible.length)
      const [active, setActive] = React.useState(Math.max(0, visible.length - 1))
      React.useEffect(() => {
        setActive((index) => Math.min(index, Math.max(0, visible.length - 1)))
      }, [visible.length])
      if (visible.length === 0) {
        return h('div', { className: 'dsb-chart' },
          h('div', { className: 'dsb-chart-head' }, h('div', { className: 'dsb-chart-title' }, h(Icon, { name: 'pulse', size: 12 }), t('turnPulse'))),
          h('div', { className: 'dsb-empty-hint', style: { padding: '14px 0' } }, t('noTurns')),
        )
      }
      const activeIndex = Math.min(active, visible.length - 1)
      const max = Math.max(1, ...visible.map((turn) => finite(turn.tools)))
      const current = visible[activeIndex] ?? visible[0]
      const caption = current?.prompts?.[0] || current?.outcome || `${t('turn')} #${current?.n ?? ''}`
      const tones = [...new Set(visible.map((turn) => turnTone(turn)))]
      const note = hidden > 0 ? `${t('turnPulseNote')} · +${hidden} ${t('earlier')}` : t('turnPulseNote')
      return h('div', { className: 'dsb-chart' },
        h('div', { className: 'dsb-chart-head' },
          h('div', { className: 'dsb-chart-title' }, h(Icon, { name: 'pulse', size: 12 }), t('turnPulse')),
          h('div', { className: 'dsb-chart-note' }, note),
        ),
        h('div', { className: 'dsb-pulse', role: 'group', 'aria-label': t('turnPulse') },
          visible.map((turn, index) => {
            const height = Math.max(5, Math.round((finite(turn.tools) / max) * 100))
            const turnToneValue = turnTone(turn)
            return h('button', {
              key: turn.n ?? index,
              type: 'button',
              className: 'dsb-pulse-col',
              'data-tone': turnToneValue,
              'data-active': String(index === activeIndex),
              tabIndex: index === activeIndex ? 0 : -1,
              style: { '--dsb-h': `${height}%`, '--dsb-i': index },
              title: `${t('turn')} #${turn.n} · ${formatDuration(turn.ms)} · ${Number(turn.tools ?? 0)} ${t('tools')}`,
              'aria-label': `${t('turn')} #${turn.n}: ${Number(turn.tools ?? 0)} ${t('tools')}, ${formatDuration(turn.ms)}, ${describeEnd(t, turn)}`,
              onMouseEnter: () => setActive(index),
              onFocus: () => setActive(index),
              onClick: () => setActive(index),
              onKeyDown: (event) => {
                const delta = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0
                if (delta === 0) return
                event.preventDefault()
                const next = clamp(index + delta, 0, visible.length - 1)
                setActive(next)
                event.currentTarget.parentElement?.children?.[next]?.focus?.()
              },
            },
              h('span', { className: 'dsb-pulse-bar' }),
              Number(turn.fails ?? 0) > 0 ? h('span', { className: 'dsb-pulse-fail' }) : null,
            )
          }),
        ),
        h('div', { className: 'dsb-pulse-caption' },
          h('b', { title: caption }, caption),
          h('span', null, `#${current?.n ?? ''} · ${formatDuration(current?.ms)} · ${Number(current?.tools ?? 0)} ${t('tools')}${Number(current?.fails ?? 0) > 0 ? ` · ${Number(current.fails)} ${t('failed')}` : ''}`),
        ),
        h(Legend, {
          items: [
            tones.includes('ok') ? { label: t('completed'), color: TONE_COLORS.ok } : null,
            tones.includes('open') ? { label: t('openTurn'), color: TONE_COLORS.open } : null,
            tones.includes('warn') ? { label: t('interrupted'), color: TONE_COLORS.warn } : null,
            tones.includes('error') ? { label: t('failed'), color: TONE_COLORS.error } : null,
          ].filter(Boolean),
        }),
      )
    }

    function TokenDonut(props) {
      const t = props.t
      const parts = tokenParts(props.tokens)
      const total = tokenTotal(props.tokens)
      const cachePct = cacheReusePercent(props.tokens)
      const mounted = useMounted()
      const radius = 46
      const circumference = 2 * Math.PI * radius
      const { segments } = donutSegments(parts, radius)
      const labels = {
        input: t('inputTokens'),
        output: t('outputTokens'),
        cacheRead: t('cacheReadTokens'),
        cacheWrite: t('cacheWriteTokens'),
        total: t('totalTokens'),
      }
      return h('div', { className: 'dsb-chart' },
        h('div', { className: 'dsb-chart-head' },
          h('div', { className: 'dsb-chart-title' }, h(Icon, { name: 'donut', size: 12 }), t('tokenMix')),
          h('div', { className: 'dsb-chart-note' },
            `${formatTokens(total)}${cachePct === null ? '' : ` · ${cachePct}% ${t('cacheReuse')}`}`),
        ),
        total === 0
          ? h('div', { className: 'dsb-empty-hint', style: { padding: '14px 0' } }, '—')
          : h('div', { className: 'dsb-donut-wrap' },
            h('div', { className: 'dsb-donut' },
              h('svg', { viewBox: '0 0 112 112', role: 'img', 'aria-label': `${t('tokenMix')}: ${formatTokens(total)}` },
                h('circle', { className: 'dsb-donut-track', cx: 56, cy: 56, r: radius, strokeWidth: 11 }),
                segments.map((segment) => h('circle', {
                  key: segment.key,
                  cx: 56,
                  cy: 56,
                  r: radius,
                  stroke: TOKEN_COLORS[segment.key] ?? TOKEN_COLORS.total,
                  strokeLinecap: 'butt',
                  strokeDasharray: mounted ? segment.dasharray : `0 ${round(circumference)}`,
                  strokeDashoffset: segment.offset,
                  style: { '--dsb-c': TOKEN_COLORS[segment.key] ?? TOKEN_COLORS.total },
                })),
              ),
              h('div', { className: 'dsb-donut-center' },
                h('span', { className: 'dsb-donut-value' }, formatTokens(total)),
                h('span', { className: 'dsb-donut-label' }, t('tokens')),
              ),
            ),
            h('div', { className: 'dsb-legend-list' }, segments.map((segment) => h('div', { key: segment.key, className: 'dsb-legend-row' },
              h('i', { style: { '--dsb-c': TOKEN_COLORS[segment.key] ?? TOKEN_COLORS.total } }),
              h('span', { className: 'dsb-legend-name' }, labels[segment.key] ?? segment.key),
              h('span', { className: 'dsb-legend-val' }, formatTokens(segment.value)),
              h('span', { className: 'dsb-legend-pct' }, `${percent(segment.value, total)}%`),
            ))),
          ),
      )
    }

    function FilesChart(props) {
      const t = props.t
      const rows = topFiles(props.files, 5)
      const max = Math.max(1, ...rows.map((file) => file.edits))
      return h('div', { className: 'dsb-chart' },
        h('div', { className: 'dsb-chart-head' },
          h('div', { className: 'dsb-chart-title' }, h(Icon, { name: 'file', size: 12 }), t('topFiles')),
          h('div', { className: 'dsb-chart-note' }, `${rows.length} ${t('filesCount')}`),
        ),
        rows.length === 0
          ? h('div', { className: 'dsb-empty-hint', style: { padding: '14px 0' } }, t('noFiles'))
          : h('div', { className: 'dsb-files' }, rows.map((file, index) => h('div', {
            key: file.path,
            className: 'dsb-file-row',
            'data-deleted': String(file.deleted === true),
            title: file.movedTo ? `${file.path} → ${file.movedTo}` : file.path,
          },
            h('div', { className: 'dsb-file-name' },
              h('code', null, file.path),
              file.op !== 'edit' ? h('span', { className: 'dsb-file-op', 'data-op': file.op }, file.op) : null,
            ),
            h('span', { className: 'dsb-file-count' }, `${file.edits} ${t('edits')}`),
            h('div', { className: 'dsb-file-bar' }, h('i', { style: { '--dsb-w': `${Math.max(4, Math.round((file.edits / max) * 100))}%`, '--dsb-i': index } })),
          ))),
        props.filesIncomplete === true && rows.length > 0
          ? h('div', { className: 'dsb-chart-note', style: { marginTop: 8, textAlign: 'left' } }, t('filesNote'))
          : null,
      )
    }

    function FailureChart(props) {
      const t = props.t
      const failures = props.failures ?? []
      const mix = failureMix(failures)
      const total = mix.total
      const hard = mix.hard
      const soft = mix.soft
      const resolved = mix.resolved
      const historical = Math.max(0, finite(props.totalFailures))
      return h('div', { className: 'dsb-chart' },
        h('div', { className: 'dsb-chart-head' },
          h('div', { className: 'dsb-chart-title' }, h(Icon, { name: 'alert', size: 12 }), t('failureMix')),
          h('div', { className: 'dsb-chart-note' }, total === 0 ? (historical > 0 ? t('noOpenFailures') : t('noFailuresShort')) : `${total} ${t('failuresCount')}`),
        ),
        total === 0
          ? h('div', { className: 'dsb-stack-empty', 'aria-hidden': true })
          : h('div', { className: 'dsb-stack', role: 'img', 'aria-label': `${t('failureMix')}: ${hard} ${t('hard')}, ${soft} ${t('soft')}, ${resolved} ${t('resolved')}` },
            hard > 0 ? h('i', { 'data-kind': 'hard', style: { '--dsb-w': `${percent(hard, total)}%` } }) : null,
            soft > 0 ? h('i', { 'data-kind': 'soft', style: { '--dsb-w': `${percent(soft, total)}%` } }) : null,
          ),
        h(Legend, {
          items: [
            { label: `${hard} ${t('hard')}`, color: TONE_COLORS.error },
            { label: `${soft} ${t('soft')}`, color: TONE_COLORS.warn },
            resolved > 0 ? { label: `${resolved} ${t('resolved')}`, color: TONE_COLORS.ok } : null,
          ].filter(Boolean),
        }),
        failures.length > 0
          ? h('div', { className: 'dsb-failures' }, failures.slice(0, 3).map((failure, index) => h('div', { key: `${failure.turn}-${index}`, className: 'dsb-failure' },
            h('div', null,
              h('div', { className: 'dsb-failure-label', title: failure.label }, failure.label),
              h('div', { className: 'dsb-failure-reason' }, failure.reason),
            ),
            h('span', { className: 'dsb-failure-sev', 'data-sev': failure.severity, 'data-resolved': String(failure.resolved === true) }, failure.resolved === true ? t('resolved') : t(failure.severity)),
          )))
          : null,
      )
    }

    // ---------------------------------------------------------------------
    // Sections
    // ---------------------------------------------------------------------

    function OpenItems(props) {
      const t = props.t
      const items = props.data?.open ?? []
      return h('div', { className: 'dsb-section' },
        h(SectionTitle, { icon: 'list', title: t('open'), count: items.length > 0 ? String(items.length) : undefined }),
        items.length === 0
          ? h('div', { className: 'dsb-list' }, h('div', { className: 'dsb-item', 'data-kind': 'none' }, h('span', { className: 'dsb-item-text' }, t('noOpen'))))
          : h('div', { className: 'dsb-list' }, items.map((item, index) => h('div', {
            key: `${item.kind}-${index}`,
            className: 'dsb-item',
            'data-kind': item.kind,
          },
            h('span', { className: 'dsb-item-kind' }),
            h('span', { className: 'dsb-item-text' }, item.text),
          ))),
      )
    }

    function Timeline(props) {
      const t = props.t
      const data = props.data ?? EMPTY
      const turns = [...(data.turns ?? [])].reverse()
      const [query, setQuery] = React.useState('')
      const [filter, setFilter] = React.useState('all')
      if (turns.length === 0) {
        return h('div', { className: 'dsb-section' },
          h(SectionTitle, { icon: 'clock', title: t('happened') }),
          h('div', { className: 'dsb-list' }, h('div', { className: 'dsb-item' }, h('span', { className: 'dsb-item-text' }, t('noTurns')))),
        )
      }
      const shown = filterTurns(turns, query, filter, {
        commands: data.commands,
        failures: data.failures,
      })
      const filters = [
        ['all', 'filterAll'],
        ['failures', 'filterFailures'],
        ['edits', 'filterEdits'],
        ['compacted', 'filterCompacted'],
      ]
      const narrowed = String(query).trim() !== '' || filter !== 'all'
      return h('div', { className: 'dsb-section' },
        h(SectionTitle, { icon: 'clock', title: t('happened'), count: `${shown.length} / ${turns.length}` }),
        h('div', { className: 'dsb-timeline-tools' },
          h('input', {
            type: 'search',
            className: 'dsb-search',
            value: query,
            placeholder: t('search'),
            'aria-label': t('search'),
            onChange: (event) => setQuery(event.target.value),
            onKeyDown: (event) => {
              if (event.key === 'Escape' && query !== '') {
                event.stopPropagation()
                setQuery('')
              }
            },
          }),
          filters.map(([value, key]) => h('button', {
            key: value,
            type: 'button',
            className: 'dsb-filter',
            'data-active': String(filter === value),
            'aria-pressed': String(filter === value),
            onClick: () => setFilter(value),
          }, t(key))),
        ),
        narrowed ? h('div', { className: 'dsb-filter-meta' }, `${shown.length} / ${turns.length}`) : null,
        shown.length === 0
          ? h('div', { className: 'dsb-list' }, h('div', { className: 'dsb-item' }, h('span', { className: 'dsb-item-text' }, t('noMatches'))))
          : shown.map((turn) => h('div', {
            key: turn.n,
            className: 'dsb-turn',
            'data-tone': turnTone(turn),
          },
            h('span', { className: 'dsb-turn-n' }, `#${turn.n}`),
            h('div', { className: 'dsb-turn-main' },
              h('div', { className: 'dsb-turn-prompt', title: turn.prompts?.[0] ?? '' }, turn.prompts?.[0] ?? t('noGoal')),
              h('div', { className: 'dsb-turn-outcome', title: turn.outcome ?? '' }, turn.outcome ?? `${describeEnd(t, turn)}${turn.errorCode ? ` (${turn.errorCode})` : ''}`),
            ),
            h('div', { className: 'dsb-turn-meta' },
              `${formatDuration(turn.ms)} · ${Number(turn.tools ?? 0)} ${t('tools')}`,
              Number(turn.fails ?? 0) > 0 ? ` · ${Number(turn.fails)} ${t('failed')}` : '',
              turn.compacted === true ? h('span', { className: 'dsb-turn-tag' }, t('compacted')) : null,
            ),
          ),
        ),
      )
    }

    function CopyButton(props) {
      const t = props.t
      const [state, setState] = React.useState('idle')
      React.useEffect(() => {
        if (state === 'idle') return undefined
        const timer = setTimeout(() => setState('idle'), 1600)
        return () => clearTimeout(timer)
      }, [state])
      return h('button', {
        type: 'button',
        className: 'dsb-btn',
        'data-primary': 'true',
        'data-state': state,
        onClick: async () => {
          const ok = await copyText(props.text)
          setState(ok ? 'copied' : 'failed')
        },
      },
        h(Icon, { name: state === 'copied' ? 'check' : 'copy', size: 12 }),
        state === 'copied' ? t('copied') : state === 'failed' ? t('copyFailed') : t('copy'),
      )
    }

    // ---------------------------------------------------------------------
    // Views
    // ---------------------------------------------------------------------

    function BriefView(props) {
      const t = props.t
      const data = props.data ?? EMPTY
      const stats = data.stats ?? {}
      const turns = data.turns ?? []
      const turnCount = Math.max(0, finite(stats.turns))
      // `stats.ms` covers the whole session; older checkpoints fall back to the
      // visible window so the average is never silently understated.
      const activeMs = finite(stats.ms) > 0 ? finite(stats.ms) : turns.reduce((sum, turn) => sum + finite(turn.ms), 0)
      const avg = turnCount > 0 ? activeMs / turnCount : 0
      const tokenTotalValue = tokenTotal(stats.tokens)
      const failureTotal = Math.max(0, finite(stats.failures))
      const failureHard = Math.max(0, finite(stats.hardFailures))
      const failureSoft = Math.max(0, failureTotal - failureHard)
      const compactions = Math.max(0, finite(data.compactions))
      return h(React.Fragment, null,
        h('div', { className: 'dsb-hero' },
          h('div', { className: 'dsb-hero-top' },
            h('div', { className: 'dsb-hero-main' },
              h('div', { className: 'dsb-eyebrow' },
                h('span', { className: 'dsb-live', 'data-tone': toneOf(data) }),
                t('title'),
              ),
              h('h2', { className: 'dsb-title' }, data.title === '' ? t('untitled') : data.title),
              h('p', { className: 'dsb-goal', title: data.goal === '' ? '' : data.goal }, data.goal === '' ? t('noGoal') : data.goal),
              (data.planMode || data.subagent || data.fork)
                ? h('div', { className: 'dsb-tag' },
                  data.planMode ? h('span', { className: 'dsb-pill' }, t('plans')) : null,
                  data.subagent ? h('span', { className: 'dsb-pill' }, t('subagent')) : null,
                  data.fork ? h('span', { className: 'dsb-pill' }, t('fork')) : null,
                )
                : null,
            ),
            props.showClose ? h('button', { type: 'button', className: 'dsb-close', onClick: props.onClose }, t('close')) : null,
          ),
          turnCount > 0
            ? h('div', { className: 'dsb-facts' },
              h('div', { className: 'dsb-fact' }, h('span', { className: 'dsb-fact-label' }, t('active')), h('span', { className: 'dsb-fact-value' }, formatDuration(activeMs))),
              h('div', { className: 'dsb-fact' }, h('span', { className: 'dsb-fact-label' }, t('avgTurn')), h('span', { className: 'dsb-fact-value' }, formatDuration(avg))),
              h('div', { className: 'dsb-fact' }, h('span', { className: 'dsb-fact-label' }, t('toolCalls')), h('span', { className: 'dsb-fact-value' }, String(finite(stats.tools)))),
              h('div', { className: 'dsb-fact' }, h('span', { className: 'dsb-fact-label' }, t('turns')), h('span', { className: 'dsb-fact-value' }, String(turnCount))),
              compactions > 0
                ? h('div', { className: 'dsb-fact' }, h('span', { className: 'dsb-fact-label' }, t('compactions')), h('span', { className: 'dsb-fact-value' }, String(compactions)))
                : null,
            )
            : null,
        ),
        turnCount === 0
          ? h('div', { className: 'dsb-empty' },
            h('div', { className: 'dsb-empty-title' }, t('emptyTitle')),
            h('div', { className: 'dsb-empty-hint' }, t('emptyHint')),
          )
          : h(React.Fragment, null,
            h('div', { className: 'dsb-kpis' },
              h(Kpi, {
                label: t('turns'),
                sub: `${finite(stats.tools)} ${t('tools')}`,
                viz: h(Sparkline, {
                  values: turns.map((turn) => finite(turn.tools)),
                  color: TONE_COLORS.ok,
                  gradientId: 'dsb-grad-tools',
                  label: `${t('turnPulse')}: ${turns.map((turn) => finite(turn.tools)).join(', ')}`,
                }),
              }, h(Count, { value: turnCount })),
              h(Kpi, {
                label: t('filesCount'),
                sub: `${finite(stats.edits)} ${t('edits')}`,
                accent: 'var(--dsw-alias-state-success-primary)',
                viz: h(Sparkline, {
                  values: turns.map((turn) => (turn.edits ?? []).length),
                  color: TONE_COLORS.ok,
                  gradientId: 'dsb-grad-files',
                  label: `${t('files')}: ${turns.map((turn) => (turn.edits ?? []).length).join(', ')}`,
                }),
              }, h(Count, { value: finite(stats.files) })),
              h(Kpi, {
                label: t('failuresCount'),
                sub: failureTotal === 0 ? t('noFailuresShort') : `${failureHard} ${t('hard')} · ${failureSoft} ${t('soft')}`,
                accent: failureTotal === 0 ? 'var(--dsw-alias-state-success-primary)' : 'var(--dsw-alias-state-error-primary)',
                viz: h(MicroSplit, { hard: failureHard, soft: failureSoft }),
              }, h(Count, { value: failureTotal })),
              h(Kpi, {
                label: t('tokens'),
                sub: `${formatTokens(stats.tokens?.output)} ${t('outputTokens').toLowerCase()}`,
                accent: 'var(--dsw-alias-brand-primary)',
                viz: h(TokenMini, { tokens: stats.tokens }),
              }, h(Count, { value: tokenTotalValue, format: formatTokens })),
            ),
            h(OpenItems, { data, t }),
            h('div', { className: 'dsb-charts' },
              h(PulseChart, { turns, t }),
              h(TokenDonut, { tokens: stats.tokens, t }),
              h(FilesChart, { files: data.files ?? [], t, filesIncomplete: data.filesIncomplete === true }),
              h(FailureChart, { failures: data.failures ?? [], hardFailures: failureHard, totalFailures: failureTotal, t }),
            ),
            h(Timeline, { data, t }),
          ),
        h('div', { className: 'dsb-foot' },
          h('span', { className: 'dsb-foot-hint', title: t('footer') }, `${t('journal')}: ${data.journalMode === 'off' ? t('journalOff') : data.journalMode}`),
          h('div', { className: 'dsb-actions' },
            h(CopyButton, { t, text: data.handoff ?? '' }),
          ),
        ),
      )
    }

    function TokenMini(props) {
      const parts = tokenParts(props.tokens)
      const total = tokenTotal(props.tokens)
      const size = 40
      if (total === 0) {
        return h('div', { style: { width: size, height: size, borderRadius: 999, border: '2px solid var(--dsw-alias-border-l2)', opacity: .6 } })
      }
      const padding = 2
      const radius = (size - padding * 2) / 2
      const { segments } = donutSegments(parts, radius)
      return h('svg', { width: size, height: size, viewBox: `0 0 ${size} ${size}`, 'aria-hidden': true, style: { transform: 'rotate(-90deg)' } },
        h('circle', { cx: size / 2, cy: size / 2, r: radius, fill: 'none', strokeWidth: 5, stroke: 'var(--dsw-alias-border-l2)' }),
        segments.map((segment) => h('circle', {
          key: segment.key,
          cx: size / 2,
          cy: size / 2,
          r: radius,
          fill: 'none',
          strokeWidth: 5,
          stroke: TOKEN_COLORS[segment.key] ?? TOKEN_COLORS.total,
          strokeDasharray: segment.dasharray,
          strokeDashoffset: segment.offset,
        })),
      )
    }

    function ChipView(props) {
      const t = props.t
      const data = props.data ?? EMPTY
      const open = props.open
      const native = props.native === true
      const count = (data.open ?? []).length
      const tone = toneOf(data)
      const label = `${t('chipTitle')}${count > 0 ? ` · ${count}` : ''}`
      return h('button', {
        type: 'button',
        className: 'dsb-chip',
        title: data.goal === '' ? label : `${label} — ${data.goal}`,
        'aria-label': label,
        'aria-expanded': native ? undefined : String(open),
        'data-open': String(!native && open),
        onClick: props.onOpen ?? (() => setOpen(!store.open)),
      },
        h(Icon, { name: 'brief', size: 13 }),
        h('span', { className: 'dsb-dot', 'data-tone': tone }),
        count > 0 ? h('span', { className: 'dsb-chip-count' }, String(count)) : null,
      )
    }

    function ChipReader(props) {
      const open = useOpen()
      const native = useExternal((state) => state.native)
      const translate = useExternal((state) => state.translate)
      const projected = props.useProjection(KEY, (value) => value)
      const data = projected ?? undefined
      React.useEffect(() => {
        if (data !== undefined) setData(data)
      }, [projected])
      if (data === undefined) return null
      return h(ChipView, { data, open, native, t: translate, onOpen: openBrief })
    }

    function ChipFallback(props) {
      const open = useOpen()
      const native = useExternal((state) => state.native)
      const data = useData()
      return h(ChipView, { data, open, native, t: store.translate, onOpen: openBrief })
    }

    function BriefChip(props) {
      return typeof props.useProjection === 'function' ? h(ChipReader, props) : h(ChipFallback, props)
    }

    function PanelView(props) {
      const t = props.t ?? store.translate
      const data = props.data ?? EMPTY
      const cardRef = React.useRef(null)
      React.useEffect(() => {
        const previous = document.activeElement
        const frame = requestAnimationFrame(() => {
          try {
            cardRef.current?.focus?.()
          } catch {
            // focus is best-effort
          }
        })
        return () => {
          cancelAnimationFrame(frame)
          try {
            previous?.focus?.()
          } catch {
            // focus is best-effort
          }
        }
      }, [])
      return h('div', {
        className: 'dsb-overlay',
        role: 'presentation',
        onMouseDown: (event) => {
          if (event.target === event.currentTarget) setOpen(false)
        },
      },
        h('div', {
          ref: cardRef,
          className: 'dsb-card',
          role: 'dialog',
          'aria-modal': 'true',
          'aria-label': t('title'),
          tabIndex: -1,
          onKeyDown: (event) => {
            if (event.key !== 'Tab') return
            const card = cardRef.current
            if (card === null) return
            const focusables = [...card.querySelectorAll('button,[href],input,select,textarea,[tabindex]:not([tabindex="-1"])')]
              .filter((element) => element.disabled !== true && element.offsetParent !== null)
            if (focusables.length === 0) {
              event.preventDefault()
              card.focus()
              return
            }
            const first = focusables[0]
            const last = focusables[focusables.length - 1]
            if (event.shiftKey && (document.activeElement === first || document.activeElement === card)) {
              event.preventDefault()
              last.focus()
            } else if (!event.shiftKey && document.activeElement === last) {
              event.preventDefault()
              first.focus()
            }
          },
        },
          h(BriefView, { data, t, showClose: true, onClose: () => setOpen(false) }),
        ),
      )
    }

    function BriefPanel() {
      const open = useOpen()
      const data = useData()
      const translate = useExternal((state) => state.translate)
      React.useEffect(() => {
        if (!open) return undefined
        const onKey = (event) => {
          if (event.key === 'Escape') {
            event.stopPropagation()
            setOpen(false)
          }
        }
        document.addEventListener('keydown', onKey, true)
        return () => document.removeEventListener('keydown', onKey, true)
      }, [open])
      if (!open) return null
      return h(PanelView, { data, t: translate })
    }

    const TAB_ID = 'dsh-session-brief'
    const TAB_KIND = 'session-brief'

    /** Projection-bound native body; the framework supplies `useProjection`. */
    function NativeTabProjection(props) {
      const projected = props.useProjection(KEY, (value) => value)
      if (projected === undefined) {
        return h('div', { className: 'dsb-tab' }, h('div', { className: 'dsb-tab-empty' }, props.t('tabEmpty')))
      }
      return h('div', { className: 'dsb-tab' }, h(BriefView, { data: projected, t: props.t, showClose: false }))
    }

    /** The native sidebar page body; the framework supplies the projection hook. */
    function NativeTabBody(props) {
      const t = useExternal((state) => state.translate)
      if (typeof props.useProjection !== 'function') {
        return h('div', { className: 'dsb-tab' }, h('div', { className: 'dsb-tab-empty' }, t('tabEmpty')))
      }
      return h(NativeTabProjection, { useProjection: props.useProjection, t })
    }

    /** The chip title in the native sidebar, localized on every locale change. */
    function NativeTabTitle() {
      const t = useExternal((state) => state.translate)
      return h('span', { className: 'dsb-native-title' },
        h(Icon, { name: 'brief', size: 14 }),
        h('span', null, t('tab')),
      )
    }

    /** A clickable source line above a user message injected by the resume path. */
    function ResumeOrigin() {
      const t = useExternal((state) => state.translate)
      return h('button', {
        type: 'button',
        className: 'dsb-origin',
        title: t('openBrief'),
        onClick: openBrief,
      },
        h(Icon, { name: 'brief', size: 11 }),
        h('span', null, t('resumeOrigin')),
      )
    }

    /** Chain selector: only the resume messages this plugin injected get the line. */
    function resumeOriginSelector(owner) {
      if (owner?.kind !== 'user') return null
      const source = owner?.source
      if (source === null || typeof source !== 'object') return null
      return source.kind === 'session-brief' ? source : null
    }

    function Guarded(Component, fallback) {
      class Boundary extends React.Component {
        constructor(props) {
          super(props)
          this.state = { failed: false }
        }

        static getDerivedStateFromError() {
          return { failed: true }
        }

        componentDidCatch(error) {
          try {
            console.error('session-brief: render failed', error)
          } catch {
            // ignore logging failures
          }
        }

        render() {
          if (this.state.failed) {
            return typeof fallback === 'function' ? fallback() : h('span', { className: 'dsb-chip' }, h(Icon, { name: 'brief', size: 13 }))
          }
          return h(Component, this.props)
        }
      }
      Boundary.displayName = `Guarded(${Component.name || 'Component'})`
      return Boundary
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, DICT), 'session-brief: locale')
        const rebind = () => {
          try {
            store.translate = ctx.locale.bind(NS)
          } catch {
            store.translate = (key) => DICT.en[key] ?? key
          }
          emit()
        }
        rebind()
        ctx.effect(() => ctx.locale.subscribe(rebind), 'session-brief: locale changes')

        ctx.effect(() => {
          const tag = document.createElement('style')
          tag.setAttribute('data-plugin-css', JSON.stringify(NS))
          tag.textContent = CSS
          document.head.appendChild(tag)
          return () => {
            tag.remove()
          }
        }, 'session-brief: styles')

        ctx.slots.inject('conversation.session.header.utilities', () => ctx.slots.register({
          name: 'conversation.session.header.utilities',
          id: 'session-brief',
          order: 0,
          locale: NS,
        }, Guarded(BriefChip, () => null)))

        ctx.slots.inject('shell.overlay', () => ctx.slots.register({
          name: 'shell.overlay',
          id: 'session-brief-panel',
          order: 60,
          locale: NS,
        }, Guarded(BriefPanel, () => null)))

        ctx.slots.inject('conversation.chat.user.before', () => ctx.slots.register({
          name: 'conversation.chat.user.before',
          select: resumeOriginSelector,
        }, Guarded(ResumeOrigin, () => null)))

        ctx.inject(['sidebarRight', 'sidebarRightTabs'], (scope) => {
          scope.effect(() => scope.sidebarRightTabs.register({
            id: TAB_ID,
            kind: TAB_KIND,
            priority: 'extension',
            title: () => store.translate('tab'),
            guide: [{
              id: 'session-brief',
              order: 60,
              title: () => store.translate('tab'),
              description: () => store.translate('guideDescription'),
            }],
          }), 'session-brief: native sidebar type')

          scope.effect(() => scope.slots.inject('sidebar.right.pane.tab', () => scope.slots.register({
            name: 'sidebar.right.pane.tab',
            key: TAB_ID,
            locale: NS,
          }, Guarded(NativeTabBody, () => h('div', { className: 'dsb-tab' },
            h('div', { className: 'dsb-tab-empty' }, store.translate('tabEmpty')))))), 'session-brief: native sidebar body')

          scope.effect(() => scope.slots.inject('sidebar.right.pane.tab.title', () => scope.slots.register({
            name: 'sidebar.right.pane.tab.title',
            key: TAB_ID,
          }, Guarded(NativeTabTitle, () => h('span', { className: 'dsb-native-title' }, store.translate('tab'))))), 'session-brief: native sidebar title')

          scope.effect(() => {
            setNative(true, () => scope.sidebarRight.openTab(TAB_KIND))
            return () => setNative(false, null)
          }, 'session-brief: native sidebar availability')
        })
      },
      /**
       * Pure chart helpers and the view components, exported for unit tests and
       * the static preview build. The runtime never reads this object.
       */
      __test: {
        preview: { BriefView, PanelView, ChipView, CSS, DICT },
        filterTurns,
        cacheReusePercent,
        resumeOriginSelector,
        niceMax,
        sparklinePath,
        donutSegments,
        tokenParts,
        tokenTotal,
        failureMix,
        topFiles,
        percent,
        formatTokens,
        formatDuration,
        turnTone,
        describeEnd,
        clamp,
      },
    }
  },
})

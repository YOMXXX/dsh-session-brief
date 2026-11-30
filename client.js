/**
 * dsh-session-brief — browser half.
 *
 * One projection view feeds three surfaces: the better-sidebar tab (when that
 * plugin is installed), a compact chip in the session header, and the full
 * panel it opens in `shell.overlay`. No RPC, no polling.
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
        chip: 'Brief',
        chipTitle: 'Session brief: goal, files, failures and open items',
        chipHint: 'Open the session brief',
        title: 'Session brief',
        untitled: 'Untitled session',
        goal: 'Goal',
        open: 'Open items',
        happened: 'What happened',
        files: 'Files touched',
        failures: 'Failed calls',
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
        noFailures: 'No failed calls recorded.',
        turns: 'turns',
        filesCount: 'files',
        failuresCount: 'failures',
        tokens: 'tokens',
        journal: 'Journal',
        journalOff: 'off',
        resumeOn: 'Resume on',
        resumeOff: 'Resume off',
        filesNote: 'bash / external processes / subagent edits are not tracked',
        footer: 'Copy the handoff into a new session, or turn on resume to inject it automatically.',
        tab: 'Brief',
        tabEmpty: 'Open this session to load its brief.',
        plans: 'Plan mode is active',
        subagent: 'subagent session',
        fork: 'fork — inherited turns are excluded',
        tools: 'tools',
        failed: 'failed',
      },
      zh: {
        chip: '简报',
        chipTitle: '会话简报：目标、文件、失败与待办',
        chipHint: '打开会话简报',
        title: '会话简报',
        untitled: '未命名会话',
        goal: '目标',
        open: '待处理',
        happened: '发生了什么',
        files: '改动的文件',
        failures: '失败的调用',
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
        noFailures: '没有失败的调用。',
        turns: '回合',
        filesCount: '文件',
        failuresCount: '失败',
        tokens: 'token',
        journal: '日志',
        journalOff: '关闭',
        resumeOn: '续接开',
        resumeOff: '续接关',
        filesNote: 'bash / 外部进程 / 子 agent 的改动无法追踪',
        footer: '可以把交接稿粘贴到新会话，或开启续接自动注入。',
        tab: '简报',
        tabEmpty: '打开这个会话后即可加载简报。',
        plans: '计划模式进行中',
        subagent: '子 agent 会话',
        fork: '分支会话——继承的回合不计入',
        tools: '工具',
        failed: '失败',
      },
    }

    const CSS = `
.dsb-chip{display:inline-flex;align-items:center;gap:5px;height:24px;padding:0 7px;border-radius:7px;border:1px solid var(--dsw-alias-border-l2);background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:11.5px;line-height:1;cursor:pointer;transition:background .15s ease,color .15s ease,border-color .15s ease}
.dsb-chip:hover{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}
.dsb-chip[data-open="true"]{border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-label-primary)}
.dsb-chip svg{display:block;flex:none}
.dsb-chip-count{font-variant-numeric:tabular-nums;font-weight:600;color:var(--dsw-alias-label-primary)}
.dsb-dot{width:6px;height:6px;border-radius:999px;flex:none;background:var(--dsw-alias-state-success-primary)}
.dsb-dot[data-tone="warn"]{background:var(--dsw-alias-state-warn-primary)}
.dsb-dot[data-tone="error"]{background:var(--dsw-alias-state-error-primary)}
.dsb-overlay{position:fixed;inset:0;z-index:90;display:flex;align-items:center;justify-content:center;background:var(--dsw-alias-bg-mask-1, rgba(0,0,0,.42));pointer-events:auto}
.dsb-card{width:min(820px,calc(100vw - 40px));max-height:min(84vh,860px);overflow:auto;border-radius:16px;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);box-shadow:0 28px 72px rgba(0,0,0,.42);padding:20px 22px 16px}
.dsb-head{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;margin-bottom:14px}
.dsb-title{margin:0;font-size:15px;font-weight:650;letter-spacing:.01em}
.dsb-goal{margin:6px 0 0;font-size:12.5px;line-height:1.55;color:var(--dsw-alias-label-secondary);max-width:62ch}
.dsb-tag{margin-top:6px;display:inline-flex;gap:6px;flex-wrap:wrap}
.dsb-pill{font-size:10.5px;padding:2px 7px;border-radius:999px;border:1px solid var(--dsw-alias-border-l2);color:var(--dsw-alias-label-secondary)}
.dsb-close{border:1px solid var(--dsw-alias-border-l2);background:transparent;color:var(--dsw-alias-label-secondary);border-radius:8px;height:28px;padding:0 10px;font:inherit;font-size:12px;cursor:pointer;flex:none}
.dsb-close:hover{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}
.dsb-kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin:2px 0 6px}
.dsb-kpi{position:relative;padding:10px 12px;border-radius:12px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2);overflow:hidden}
.dsb-kpi::before{content:"";position:absolute;left:0;top:0;bottom:0;width:3px;background:var(--dsb-accent,var(--dsw-alias-brand-primary));opacity:.9}
.dsb-kpi-label{font-size:10.5px;letter-spacing:.05em;text-transform:uppercase;color:var(--dsw-alias-label-secondary)}
.dsb-kpi-value{margin-top:4px;font-size:19px;font-weight:650;line-height:1.1;font-variant-numeric:tabular-nums}
.dsb-section{margin-top:16px}
.dsb-section-title{font-size:12px;font-weight:600;letter-spacing:.02em;margin-bottom:8px}
.dsb-list{display:flex;flex-direction:column;gap:2px}
.dsb-item{display:flex;align-items:flex-start;gap:8px;padding:5px 2px;font-size:12px;line-height:1.5;color:var(--dsw-alias-label-secondary)}
.dsb-item .dsb-item-kind{flex:none;width:7px;height:7px;margin-top:5px;border-radius:3px;background:var(--dsw-alias-state-idle-primary)}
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
.dsb-turn-outcome{margin-top:2px;color:var(--dsw-alias-label-secondary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dsb-turn-meta{text-align:right;color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums;white-space:nowrap;font-size:11px}
.dsb-turn[data-failed="true"] .dsb-turn-n{color:var(--dsw-alias-state-error-primary)}
.dsb-chips{display:flex;flex-wrap:wrap;gap:6px}
.dsb-file{display:inline-flex;align-items:center;gap:5px;max-width:100%;padding:3px 7px;border-radius:7px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2);font-size:11px;color:var(--dsw-alias-label-secondary)}
.dsb-file code{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:10.5px;color:var(--dsw-alias-label-primary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:34ch}
.dsb-file[data-deleted="true"] code{text-decoration:line-through;opacity:.7}
.dsb-failure{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;padding:6px 2px;border-top:1px dashed var(--dsw-alias-border-l1);font-size:12px}
.dsb-failure:first-child{border-top:0}
.dsb-failure-label{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:11px;color:var(--dsw-alias-label-primary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dsb-failure-reason{color:var(--dsw-alias-label-secondary);font-size:11.5px;overflow-wrap:anywhere}
.dsb-failure-sev{font-size:10.5px;padding:2px 6px;border-radius:999px;border:1px solid var(--dsw-alias-border-l2);color:var(--dsw-alias-label-secondary);white-space:nowrap}
.dsb-failure-sev[data-sev="hard"]{color:var(--dsw-alias-state-error-primary);border-color:var(--dsw-alias-state-error-primary)}
.dsb-foot{margin-top:18px;padding-top:12px;border-top:1px solid var(--dsw-alias-border-l1);display:flex;align-items:center;gap:10px;flex-wrap:wrap;font-size:11px;color:var(--dsw-alias-label-secondary)}
.dsb-actions{margin-left:auto;display:flex;gap:8px}
.dsb-btn{border:1px solid var(--dsw-alias-border-l2);background:transparent;color:var(--dsw-alias-label-primary);border-radius:8px;height:28px;padding:0 11px;font:inherit;font-size:12px;cursor:pointer}
.dsb-btn:hover{background:var(--dsw-alias-bg-layer-2)}
.dsb-btn[data-primary="true"]{border-color:var(--dsw-alias-brand-primary);background:var(--dsw-alias-brand-primary);color:var(--dsw-alias-bg-base)}
.dsb-btn[data-primary="true"]:hover{opacity:.92}
.dsb-empty{padding:26px 8px 18px;text-align:center}
.dsb-empty-title{font-size:13px}
.dsb-empty-hint{margin-top:6px;font-size:12px;line-height:1.6;color:var(--dsw-alias-label-secondary)}
.dsb-tab{display:flex;flex-direction:column;height:100%;min-height:0;overflow:auto;padding:14px 14px 18px;gap:4px;font-size:12px}
.dsb-tab .dsb-kpis{grid-template-columns:repeat(2,1fr)}
.dsb-tab .dsb-title{font-size:13px}
.dsb-tab-empty{padding:28px 10px;text-align:center;color:var(--dsw-alias-label-secondary);font-size:12px;line-height:1.6}
`

    const store = {
      open: false,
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
    function signatureOf(data) {
      return [
        data?.stats?.turns,
        data?.stats?.files,
        data?.stats?.failures,
        data?.stats?.tokens?.total,
        (data?.open ?? []).length,
        (data?.files ?? []).length,
        data?.handoff?.length,
      ].join('|')
    }
    function setData(next) {
      if (signatureOf(next) === signatureOf(store.data)) return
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

    function tokens(value) {
      const total = Number(value ?? 0)
      if (!Number.isFinite(total) || total <= 0) return '0'
      if (total < 1000) return String(Math.round(total))
      if (total < 1000000) return `${(total / 1000).toFixed(total < 10000 ? 1 : 0)}k`
      return `${(total / 1000000).toFixed(1)}M`
    }
    function duration(ms) {
      const seconds = Math.max(0, Math.round(Number(ms ?? 0) / 1000))
      if (seconds < 60) return `${seconds}s`
      const minutes = Math.floor(seconds / 60)
      if (minutes < 60) return `${minutes}m`
      return `${Math.floor(minutes / 60)}h ${minutes % 60}m`
    }
    function toneOf(data) {
      if (Number(data?.stats?.failures ?? 0) > 0) return 'error'
      if ((data?.open ?? []).length > 0) return 'warn'
      return 'ok'
    }
    async function copyText(text) {
      try {
        await navigator.clipboard.writeText(String(text ?? ''))
        return true
      } catch {
        return false
      }
    }

    function Glyph(props) {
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
      },
        h('path', { d: 'M4 2.5h5l3 3v8H4z' }),
        h('path', { d: 'M9 2.5v3h3' }),
        h('path', { d: 'M6 8.5h4M6 11h3' }),
      )
    }

    function Kpi(props) {
      return h('div', {
        className: 'dsb-kpi',
        style: props.accent === undefined ? undefined : { '--dsb-accent': props.accent },
      },
        h('div', { className: 'dsb-kpi-label' }, props.label),
        h('div', { className: 'dsb-kpi-value' }, props.value),
      )
    }

    function Empty(props) {
      return h('div', { className: 'dsb-empty' },
        h('div', { className: 'dsb-empty-title' }, props.title),
        h('div', { className: 'dsb-empty-hint' }, props.hint),
      )
    }

    function OpenItems(props) {
      const t = props.t
      const items = props.data?.open ?? []
      return h('div', { className: 'dsb-section' },
        h('div', { className: 'dsb-section-title' }, t('open')),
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
      const turns = props.data?.turns ?? []
      if (turns.length === 0) {
        return h('div', { className: 'dsb-section' },
          h('div', { className: 'dsb-section-title' }, t('happened')),
          h('div', { className: 'dsb-list' }, h('div', { className: 'dsb-item' }, h('span', { className: 'dsb-item-text' }, t('noTurns')))),
        )
      }
      return h('div', { className: 'dsb-section' },
        h('div', { className: 'dsb-section-title' }, t('happened')),
        turns.map((turn) => h('div', {
          key: turn.n,
          className: 'dsb-turn',
          'data-failed': String(turn.end !== 'completed' && turn.end !== 'open'),
        },
          h('span', { className: 'dsb-turn-n' }, `#${turn.n}`),
          h('div', { className: 'dsb-turn-main' },
            h('div', { className: 'dsb-turn-prompt', title: turn.prompts?.[0] ?? '' }, turn.prompts?.[0] ?? t('noGoal')),
            h('div', { className: 'dsb-turn-outcome', title: turn.outcome ?? '' }, turn.outcome ?? `${turn.end}${turn.errorCode ? ` (${turn.errorCode})` : ''}`),
          ),
          h('div', { className: 'dsb-turn-meta' },
            `${duration(turn.ms)} · ${Number(turn.tools ?? 0)} ${t('tools')}`,
            Number(turn.fails ?? 0) > 0 ? ` · ${Number(turn.fails)} ${t('failed')}` : '',
          ),
        )),
      )
    }

    function Files(props) {
      const t = props.t
      const files = props.data?.files ?? []
      return h('div', { className: 'dsb-section' },
        h('div', { className: 'dsb-section-title' }, t('files')),
        files.length === 0
          ? h('div', { className: 'dsb-list' }, h('div', { className: 'dsb-item' }, h('span', { className: 'dsb-item-text' }, t('noFiles'))))
          : h('div', { className: 'dsb-chips' }, files.map((file) => h('span', {
            key: file.path,
            className: 'dsb-file',
            'data-deleted': String(file.deleted === true),
            title: file.movedTo === null || file.movedTo === undefined ? file.path : `${file.path} → ${file.movedTo}`,
          },
            h('code', null, file.path),
            h('span', null, `×${Number(file.edits ?? 0)}`),
          ))),
        files.length > 0 && props.data?.filesIncomplete === true
          ? h('div', { className: 'dsb-item', style: { paddingTop: '6px' } }, h('span', { className: 'dsb-item-text' }, t('filesNote')))
          : null,
      )
    }

    function Failures(props) {
      const t = props.t
      const failures = props.data?.failures ?? []
      if (failures.length === 0) return null
      return h('div', { className: 'dsb-section' },
        h('div', { className: 'dsb-section-title' }, t('failures')),
        failures.map((failure, index) => h('div', { key: `${failure.turn}-${index}`, className: 'dsb-failure' },
          h('div', null,
            h('div', { className: 'dsb-failure-label', title: failure.label }, failure.label),
            h('div', { className: 'dsb-failure-reason' }, failure.reason),
          ),
          h('span', { className: 'dsb-failure-sev', 'data-sev': failure.severity }, failure.severity),
        )),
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
        onClick: async () => {
          const ok = await copyText(props.text)
          setState(ok ? 'copied' : 'failed')
        },
      }, state === 'copied' ? t('copied') : state === 'failed' ? t('copyFailed') : t('copy'))
    }

    function BriefView(props) {
      const t = props.t
      const data = props.data ?? EMPTY
      const stats = data.stats ?? {}
      const total = stats.tokens?.total ?? 0
      return h(React.Fragment, null,
        h('div', { className: 'dsb-head' },
          h('div', { style: { minWidth: 0 } },
            h('h2', { className: 'dsb-title' }, data.title === '' ? t('untitled') : data.title),
            h('p', { className: 'dsb-goal' }, data.goal === '' ? t('noGoal') : data.goal),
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
        Number(stats.turns ?? 0) === 0
          ? h(Empty, { title: t('emptyTitle'), hint: t('emptyHint') })
          : h(React.Fragment, null,
            h('div', { className: 'dsb-kpis' },
              h(Kpi, { label: t('turns'), value: String(Number(stats.turns ?? 0)) }),
              h(Kpi, { label: t('filesCount'), value: String(Number(stats.files ?? 0)), accent: 'var(--dsw-alias-state-success-primary)' }),
              h(Kpi, { label: t('failuresCount'), value: String(Number(stats.failures ?? 0)), accent: 'var(--dsw-alias-state-error-primary)' }),
              h(Kpi, { label: t('tokens'), value: tokens(total), accent: 'var(--dsw-alias-brand-primary)' }),
            ),
            h(OpenItems, { data, t }),
            h(Timeline, { data, t }),
            h(Files, { data, t }),
            h(Failures, { data, t }),
          ),
        h('div', { className: 'dsb-foot' },
          h('span', null, `${t('journal')}: ${data.journalMode === 'off' ? t('journalOff') : data.journalMode}`),
          h('div', { className: 'dsb-actions' },
            h(CopyButton, { t, text: data.handoff ?? '' }),
          ),
        ),
      )
    }

    function ChipView(props) {
      const t = props.t
      const data = props.data ?? EMPTY
      const open = props.open
      const count = (data.open ?? []).length
      const tone = toneOf(data)
      const label = `${t('chipTitle')}${count > 0 ? ` · ${count}` : ''}`
      return h('button', {
        type: 'button',
        className: 'dsb-chip',
        title: data.goal === '' ? label : `${label} — ${data.goal}`,
        'aria-label': label,
        'aria-expanded': String(open),
        'data-open': String(open),
        onClick: () => setOpen(!store.open),
      },
        h(Glyph, { size: 13 }),
        h('span', { className: 'dsb-dot', 'data-tone': tone }),
        count > 0 ? h('span', { className: 'dsb-chip-count' }, String(count)) : null,
      )
    }

    function ChipReader(props) {
      const open = useOpen()
      const translate = useExternal((state) => state.translate)
      const projected = props.useProjection(KEY, (value) => value)
      const data = projected ?? undefined
      React.useEffect(() => {
        if (data !== undefined) setData(data)
      }, [projected])
      if (data === undefined) return null
      return h(ChipView, { data, open, t: translate })
    }

    function BriefChip(props) {
      if (typeof props.useProjection !== 'function') {
        const open = useOpen()
        const data = useData()
        return h(ChipView, { data, open, t: store.translate })
      }
      return h(ChipReader, props)
    }

    function PanelView(props) {
      const t = store.translate
      const data = props.data ?? EMPTY
      return h('div', {
        className: 'dsb-overlay',
        role: 'presentation',
        onMouseDown: (event) => {
          if (event.target === event.currentTarget) setOpen(false)
        },
      },
        h('div', {
          className: 'dsb-card',
          role: 'dialog',
          'aria-modal': 'true',
          'aria-label': t('title'),
        },
          h(BriefView, { data, t, showClose: true, onClose: () => setOpen(false) }),
        ),
      )
    }

    function BriefPanel() {
      const open = useOpen()
      const data = useData()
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
      return h(PanelView, { data })
    }

    /**
     * Read one session's projection for the better-sidebar tab. The tab is not a
     * slot entry, so it cannot receive `useProjection`; it borrows the retained
     * session binding instead and re-attaches when the session catalog changes.
     */
    function useSessionBrief(ctx, sessionId) {
      const read = () => {
        try {
          const binding = ctx.sessions.binding(sessionId)
          const face = binding?.session?.projections?.faceOf?.(KEY)
          return face?.getSnapshot?.()
        } catch {
          return undefined
        }
      }
      const [value, setValue] = React.useState(read)
      React.useEffect(() => {
        let detach
        const attach = () => {
          if (typeof detach === 'function') detach()
          detach = undefined
          let binding
          try {
            binding = ctx.sessions.binding(sessionId)
          } catch {
            binding = undefined
          }
          const face = binding?.session?.projections?.faceOf?.(KEY)
          if (face === undefined) {
            setValue(undefined)
            return
          }
          const apply = () => setValue(face.getSnapshot())
          apply()
          const unsubscribe = face.subscribe(apply)
          detach = () => unsubscribe()
        }
        attach()
        let off
        try {
          off = ctx.sessions.list?.subscribe?.(attach)
        } catch {
          off = undefined
        }
        return () => {
          if (typeof detach === 'function') detach()
          if (typeof off === 'function') off()
        }
      }, [sessionId])
      return value
    }

    function TabView(props) {
      const { ctx, sessionId } = props
      const t = props.t
      const data = useSessionBrief(ctx, sessionId)
      React.useEffect(() => {
        if (data !== undefined) setData(data)
      }, [data])
      if (data === undefined) {
        return h('div', { className: 'dsb-tab' }, h('div', { className: 'dsb-tab-empty' }, t('tabEmpty')))
      }
      return h('div', { className: 'dsb-tab' },
        h(BriefView, { data, t, showClose: false }),
      )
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
            return typeof fallback === 'function' ? fallback() : h('span', { className: 'dsb-chip' }, h(Glyph, { size: 13 }))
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

        const t = () => store.translate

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

        ctx.inject(['betterSidebar'], (scope) => {
          scope.effect(() => scope.betterSidebar.registerTab({
            id: 'session-brief',
            title: t()('tab'),
            component: ({ scope: tabScope }) => h(TabView, {
              ctx: scope,
              sessionId: tabScope?.sessionId,
              t: t(),
            }),
          }), 'session-brief: better-sidebar tab')
        })
      },
    }
  },
})

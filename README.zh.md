# dsh-session-brief

[English](README.md) | [中文](README.zh.md)

给 [DeepSeek Harness](https://www.deepseek.com/harness/) 的**零模型会话简报**：每个会话自动写下自己的目标、进展、改动文件、失败、待办和 token；一眼看清工作状态，一键复制交接稿，下一个会话还能从私密日志自动接上。

```
会话简报
目标：发布插件并修完 QA 发现的问题
6 回合 · 47 分钟 · 18 个文件 · 2 个失败 · 1.2M token · 2 次压缩
待处理
  ● M4 发布清单（进行中）
  ● `pnpm test` — AssertionError: expected 1（需复核）
发生了什么
  #6  修 journal 竞态 → 完成 · 8 分钟 · 12 个工具 · 已压缩
  #5  用真实日志复核折叠规则 → 发现 3 个失败 · 21 分钟 · 19 个工具
改动的文件   src/brief.js ×4   src/journal.js ×2   client.js ×3
```

不调模型、不做 embedding、不发网络请求。简报由已提交的会话日志折叠而来，因此 fork、重放、刷新页面后依然正确；不打开就不花任何 token。

## 出现位置

- **原生右侧边栏标签页（推荐）**：插件在 DSH 官方右侧边栏注册 `session-brief` 页面，带本地化标题，并在侧栏 guide 中提供入口。标题栏药丸会打开并聚焦它。
- **会话标题栏药丸 + overlay 回退**：可选的侧栏服务不可用时，同一个药丸改为打开 `shell.overlay` 里的完整仪表盘。

所有形态读同一份 `sessionBrief` 投影。

## 仪表盘

所有形态都是同一份简报，渲染成一块紧凑的仪表盘：

![Session Pulse 仪表盘：Hero 事实栏、四个带微型图表的 KPI、回合脉搏图、Token 环形图、文件排行与失败构成](docs/preview.svg)

图表编码与出现位置见 [docs/DETAIL.zh.md](docs/DETAIL.zh.md)。

- **Hero**：标题、目标、实时状态点，以及一条事实栏（活跃时长、平均回合、工具调用、回合数、压缩次数）。
- **KPI 卡片**：回合数配工具 sparkline、文件数配编辑 sparkline、失败数配硬/软分段条、
  token 配合计小环。
- **回合脉搏**：每个回合一根柱子；高度是工具调用数，颜色是结果，失败回合顶部有红点。
  悬停或聚焦可看输入、时长与失败数。
- **Token 构成**：输入 / 输出 / 缓存读 / 缓存写的环形图，带数值与百分比；token 卡片另外标出缓存读取占全部 token 的比例。
- **文件排行**：编辑次数最多的文件，带次数与操作徽标。
- **失败构成**：未解决失败的硬/软堆叠条，下面是失败列表（已解决的不会算作未解决）。
- **时间线**：最新在前，按结果着色，带时长、工具/失败数，以及 `已压缩` 标签。搜索框和
  **全部 / 失败 / 编辑 / 已压缩** 过滤只作用于可见时间线，并显示匹配回合数。
- **续接来源**：自动续接注入的 `user/message` 上方会多一行“已从上一份会话简报续接”，点击即可打开简报标签页。

图表全部用 div + SVG 手绘（无图表库、无构建），只使用当前 DSH 主题变量；侧栏标签页自动变单列，
并遵循 `prefers-reduced-motion`。

## 它做什么

| 部分 | 行为 |
|---|---|
| 目标 | 会话里第一条真正的用户输入（系统提示、注入上下文不计） |
| 回合 | 起止、时长、首末两条输入、工具数、失败数、压缩状态 |
| 文件 | 文件工具（`write` / `edit` / `apply_patch` / `str_replace_editor`）实际写成功的文件，含编辑次数、移动/删除 |
| 失败 | `isError`、结构化工具错误、**shell `[exit code: N]`** 与 `meta.stopped`；分 `soft`（read/grep 的探索性未命中）与 `hard`（测试、构建、写入）；同一命令后来成功会把旧失败标为已解决 |
| 用量 | 输入 / 输出 / 缓存命中 / 缓存写入，保留官方 total |
| 待处理 | pending todo、未解决的 hard 失败、以 error/blocked/max-tokens 结束的回合、进行中的计划模式 |
| 交接稿 | 一键复制的 Markdown：目标、时间线、文件、失败、续接提示 |
| 时间线搜索 | 纯客户端搜索 prompt、结果、编辑路径、当前可见命令和失败 |
| 日志 | 默认写到 `~/.dsh/session-brief/<workspace-key>/`，在回合结束时更新 |
| 续接 | 同一工作区的新会话会把上一条日志作为可见的 context 行注入（≤1200 字符、每会话一次、可关） |

## 它永远不做

- **不调模型**：同一份日志永远折叠出同一份简报。
- **不联网**、不依赖外部二进制。
- **不新增会话事件类型**，也不注入伪造的工具调用。自动续接只通过 agent 注入一条普通
  `user/message`，并标记 `source.kind = 'session-brief'`。
- **默认不写工作区**：日志放 home；写进仓库是可选项。
- **不让密钥进简报**：常见密钥形态、JSON 键值、私钥块、JWT、URL 凭据、邮箱都会在截断前打码；日志文件权限 0600。

## 安装

DSH 里：**Plugins → Add plugin →** 搜 `dsh-session-brief` → **Install**，然后启用。

命令行：

```sh
dsh plugin --profile <profile> add dsh-session-brief
```

纯 ESM：无构建、无安装脚本、无外部二进制。

## 使用

- 点标题栏药丸（`简报`）打开原生右侧边栏标签页，或在侧栏 guide 中选 **简报**。侧栏服务缺失时，药丸切换 overlay 面板。
- **复制交接稿**会把 Markdown 放进剪贴板；粘到新会话即可续上。
- 用时间线搜索框和过滤 chip 缩小可见回合。搜索只覆盖受控视图（最近 12 个回合以及可见的命令/失败列表）。
- 会话里输入 `/brief`：

| 命令 | 结果 |
|---|---|
| `/brief` | 数字、日志模式与续接状态 |
| `/brief markdown` | 把完整交接稿打印到会话里 |
| `/brief journal [private\|workspace\|off]` | 切换本进程的日志位置 |
| `/brief resume on\|off` | 切换本进程的自动续接 |
| `/brief on\|off` | 总开关 |

运行时开关到进程重启为止；持久化请改 patch 配置。

## 配置

在 profile 的 `cordis.patch.yml` 里改这一行：

```yaml
- id: dsh-session-brief
  name: dsh-session-brief
  config:
    journalMode: private
    resume: true
```

| 键 | 默认 | 含义 |
|---|---|---|
| `enabled` | `true` | 总开关；false 时无日志、无注入、无 UI 数据 |
| `journalMode` | `private` | `private`（`~/.dsh/session-brief`）、`workspace`（`.dsh/journal`）、`off` |
| `journalMinTurns` | `3` | 少于该回合数不落盘 |
| `resume` | `true` | 新会话注入上一条日志 |
| `resumeWithinDays` | `7` | 超期日志不注入 |
| `resumeMinTurns` | `3` | 少于该回合数不注入 |
| `resumeMaxChars` | `1200` | 注入上下文上限 |
| `includeCommands` | `true` | 日志/交接稿记录命令 |
| `includeFiles` | `true` | 日志/交接稿记录文件 |

想让日志跟着仓库走（可提交、可分享）就设 `journalMode: workspace`；该模式会写 `.dsh/.gitignore`，非本地目录会跳过。开启前请读隐私说明。

## 实现

- **Host**：`sessionBrief` 投影（`sessionProjections`）折叠已提交事件；`turn/end` 监听写日志；`agent/created` 监听用 `createUserMessage` + `agent.inject` 注入续接上下文，source kind 为 `session-brief`；`/brief` 是 host 命令。
- **Client**：通过 `ctx.sidebarRightTabs` 注册原生右侧边栏页面类型 `dsh-session-brief`（kind `session-brief`），正文与本地化标题注册到 `sidebar.right.pane.tab` / `sidebar.right.pane.tab.title`，并提供 guide 入口。`conversation.session.header.utilities` 药丸打开/聚焦该标签页；可选侧栏服务缺失时回退到 `shell.overlay` 面板。
- **来源安全**：fork 会话跳过继承前缀，不写也不从日志续接；子 agent 和 `side` 会话不写日志、不自动续接。
- 同一份投影视图，无 RPC、无轮询；图表全部是当前主题变量手绘的 div/SVG，不依赖图表库。

## 已知限制

- **shell 改动不可见**：`sed -i`、`> file`、`mv`、`git apply`、脚本或子 agent 写的内容不会出现在「改动的文件」里；面板会明确说明。
- **fork 历史不计入**：分支会话的简报只覆盖它自己的回合。
- **远程工作区日志在本机**：私密日志在运行 DSH 的机器上；`workspace` 模式在非本地目录会跳过。
- **搜索受视图边界限制**：时间线搜索只覆盖最近 12 个回合和投影暴露的受控命令/失败列表，不是全量历史索引。
- **续接是提示不是总结**：只带上一会话的目标、最后结果、待办与文件路径，不虚构日志里没有的决策。
- **工作区不可写**时不落日志，面板仍可用。
- 仓库模式可能被 `git add -A` 扫进提交；插件会写警告和 `.dsh/.gitignore`，开启前请先检查仓库。

## 开发

```sh
npm test             # 106 条单测
npm run pack:check   # 检查 tarball 内容
```

## 兼容

- DSH `^0.3.0-rc.2 || ^0.4.0-rc.1`（面向 DSH 0.3 与 0.4，已在 `0.4.0-rc.1` 上验证）。
- 不再依赖 `dsh-better-sidebar`，改用 DSH 官方右侧边栏。可选的 `sidebarRight` / `sidebarRightTabs` 服务缺失时，药丸 + overlay 回退仍可用。
- manifest 支持 DSH 0.3 与 0.4，不再支持 0.2.x。

## License

MIT

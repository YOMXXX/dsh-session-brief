![会话简报仪表盘：Hero 事实栏、四个带微型图表的 KPI、回合脉搏图、Token 环形图、文件排行与失败构成](preview.svg)

## 出现位置

- `dsh-session-brief` 药丸 —— 会话标题栏动作（`conversation.session.header.utilities`）。它打开并聚焦原生侧栏页面；可选侧栏服务不可用时回退到 overlay。
- `dsh-session-brief` 原生页面 —— 官方右侧边栏标签页，通过 `sidebarRightTabs` 以 kind `session-brief` 注册，通过 `sidebar.right.pane.tab.title` 本地化标题，并在侧栏 guide 中提供入口。
- `dsh-session-brief-panel` —— 完整的 `shell.overlay` 回退面板，仅在原生页面不可用时由药丸打开。
- `conversation.chat.user.before` —— 在 `source.kind` 为 `session-brief` 的 `user/message` 上方显示一行“已从上一份会话简报续接”的动作，点击可打开简报。

## 仪表盘

所有形态共用同一份 `sessionBrief` 投影。面板是两列网格；侧栏标签页收成一列，KPI 两列。

| 图表 | 编码 |
|---|---|
| 回合脉搏 | 柱高 = 工具调用数，颜色 = 结果，红点 = 失败回合 |
| Token 构成 | 环形弧 = 输入 / 输出 / 缓存读 / 缓存写，中心 = 合计；标题旁显示缓存读取占比 |
| 文件排行 | 条长 = 编辑次数，徽标 = 写 / 删 / 移动 |
| 失败构成 | 未解决失败的硬 / 软堆叠条，下面是失败列表 |
| 时间线 | 最新在前；提供全部 / 失败 / 编辑 / 已压缩的搜索与过滤；已压缩回合带标签 |

Hero 事实栏还会显示已压缩回合数。时间线搜索是纯客户端过滤，覆盖 prompt、结果、编辑路径、当前可见命令和失败；不会影响 KPI、文件/失败列表或复制出的交接稿。

图表全部是普通 div 与 SVG：无图表库、无构建、无网络请求。颜色只使用当前 DSH 主题变量，每张图都有
文字替代，`prefers-reduced-motion` 会关闭入场动画。

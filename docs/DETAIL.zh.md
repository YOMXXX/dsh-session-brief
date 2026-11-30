![会话简报仪表盘：Hero 事实栏、四个带微型图表的 KPI、回合脉搏图、Token 环形图、文件排行与失败构成](preview.svg)

## 出现位置

- `dsh-session-brief` —— 会话标题栏药丸（`conversation.session.header.utilities`）。
- `dsh-session-brief-panel` —— 全屏面板（`shell.overlay`），由药丸打开。
- `dsh-session-brief` 标签页 —— 装了 `ctx.betterSidebar` 时的 better-sidebar 页面。

## 仪表盘

所有形态共用同一份 `sessionBrief` 投影。面板是两列网格；侧栏标签页收成一列，KPI 两列。

| 图表 | 编码 |
|---|---|
| 回合脉搏 | 柱高 = 工具调用数，颜色 = 结果，红点 = 失败回合 |
| Token 构成 | 环形弧 = 输入 / 输出 / 缓存读 / 缓存写，中心 = 合计 |
| 文件排行 | 条长 = 编辑次数，徽标 = 写 / 删 / 移动 |
| 失败构成 | 未解决失败的硬 / 软堆叠条，下面是失败列表 |

图表全部是普通 div 与 SVG：无图表库、无构建、无网络请求。颜色只使用 DSH 主题变量，每张图都有
文字替代，`prefers-reduced-motion` 会关闭入场动画。

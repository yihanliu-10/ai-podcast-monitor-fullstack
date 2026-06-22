# AI 播客监控 (AI Podcast Monitor)

> 一条用 Claude Code 编排的自动化工作流，帮你从冗长的播客和长视频中快速提炼关键洞察。

AI 时代金融与科技领域的认知迭代极快，优质创作者多以长视频和播客形式分享前沿洞察，但这类内容时长普遍较长、信息密度高、核心观点占比有限。上班族受时间所限难以逐期完整观看。本项目针对这一痛点，用 AI agent 自动监控订阅频道、提炼每期的核心内容，并沉淀为可复用的结构化笔记。

## 工作流
> 订阅频道 → 自动拉取新节目 + 去重 → 用户勾选 → AI 分析（概述/洞察/金句）→ 本地存档 → 网页展示

整条流程由一个 Claude Code 的 SKILL agent 编排。用户在网页点击运行后，系统自动完成拉取、去重、分析与存档，仅在"分析哪几集"这一步保留人工选择，把算力花在用户真正想看的内容上。

## 核心设计

- **SKILL agent 编排**：核心流程由 Claude Code 读取 `SKILL.md` 自主执行，而非裸调 API，保留了渐进式披露与自主编排能力。
- **两阶段拆分**：将 skill 拆为 `--list`（列出新集、输出结构化 JSON）和 `--analyze`（分析指定视频）两个可独立调用的阶段，中间靠 video_id 对齐，便于程序化集成。
- **成本意识**：确定性的"拉取去重"用脚本完成，只在"内容分析"环节调用大模型，平衡成本与效果。
- **状态去重**：用状态库记录已处理的节目，避免重复分析。
- **多平台抓取**：YouTube 通过 RSS、B站通过签名 API 获取更新，自动处理字幕缺失等异常。

## 技术栈

| 层 | 技术 |
|---|---|
| Agent | Claude Code (SKILL.md)，通过 `claude -p` 驱动 |
| 后端 | Python + Flask |
| 前端 | React + Vite |
| 数据源 | YouTube (RSS)、Bilibili (API) |
| 存储 | 本地 JSON |

## 项目结构
.

├── .claude/skills/podcast/SKILL.md   # SKILL agent 定义（核心）

├── scripts/                          # 拉取、字幕、状态、频道管理脚本

├── config/                           # 订阅频道配置

├── data/results/                     # 分析结果存档

├── server.py                         # Flask 后端，6 个 API 接口

└── web/                              # React 前端
## 快速开始

### 前置要求

- 已安装并登录 [Claude Code](https://docs.claude.com/claude-code)
- Python 3.10+，Node.js 18+

### 后端

```bash
pip install -r requirements.txt
python server.py        # 运行在 http://127.0.0.1:5000
```

### 前端

```bash
cd web
npm install
npm run dev             # 运行在 http://localhost:5173
```

打开 `http://localhost:5173` 即可使用。

## API 接口

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/results` | 读取历史分析结果 |
| GET | `/api/channels` | 列出订阅频道 |
| POST | `/api/channels/add` | 添加频道（自动解析） |
| POST | `/api/channels/remove` | 删除频道 |
| POST | `/api/podcast/list` | 列出新集（agent 阶段一） |
| POST | `/api/podcast/analyze` | 分析选中集（agent 阶段二） |

## 说明

本项目为个人作品。运行依赖本地 Claude Code 环境与账号，因此不提供公开体验链接；可通过源码与演示录屏了解完整运行过程。

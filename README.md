# AI Prototype Studio

AI 需求可视化与交互原型平台。将原始 HTML 需求文档转换为结构化需求、可点击的页面原型、重点区域标注、业务流程图与可交付版本。

> 这不是文档生成器。核心目标是让开发人员通过真实页面、可点击交互和关键区域标注快速理解需求。

## 快速开始

```bash
pnpm install
pnpm dev
```

打开 `http://localhost:3000`。本地演示默认访问口令为 `demo`，登录邮箱可任意填写。首次登录会自动创建一个包含原始 HTML、结构化需求、原型页面、标注和流程图的示例项目。

常用命令：

```bash
pnpm typecheck
pnpm lint
pnpm test
pnpm test:e2e
pnpm build
pnpm preview
pnpm db:generate
pnpm db:push
```

## 1. 项目整体架构

采用 **Nuxt 4 全栈单体架构**，前后端位于同一仓库：

```text
app/                         Nuxt 前端应用
  components/
    editor/                  三栏编辑器（顶栏、左侧面板、画布、右侧属性面板）
    project/                 项目工作台、HTML 导入、需求目录、原型页面、流程图、交付
    prototype/               JSON 驱动的 Vue 动态原型渲染器与元素组件
  composables/               导出下载等组合式函数
  layouts/                   默认工作台布局、编辑器全屏布局
  middleware/                全局会话校验
  pages/                     登录、项目工作台、项目详情、原型编辑器、只读分享
  stores/                    Pinia：auth / projects / editor
  utils/                     前端 API 错误归一化
shared/
  schemas/                   Zod 边界校验与 AI JSON Schema 来源
  types/                     领域模型、API 契约、原型与标注类型
  utils/                     需求扁平化、标签、流程 Mermaid、坐标工具
server/
  api/                       Nitro API：认证、项目、文档、解析、版本、分享、导出
  database/                  Drizzle PostgreSQL Schema 与连接管理
  services/
    ai/                      AI 客户端、结构化输出、重试、流式输出、本地降级解析
    html/                    安全清洗 + HTML 结构解析（Cheerio + sanitize-html）
    prototype/               JSON 原型生成器、示例项目工厂
    export/                  自包含交互 HTML、PDF（Playwright）
    repository/              文件持久化 + PostgreSQL 仓储抽象
    storage.ts               本地文件 / S3 兼容存储
  utils/                     会话签名、权限校验、统一 API 错误
tests/                       Vitest 单元测试、Playwright E2E
```

持久化策略：

- 默认零配置使用 `.data/studio.json` + `.data/files/` 的原子文件持久化，重启后数据仍在，便于本地直接运行。
- 配置 `DATABASE_URL` 后使用 PostgreSQL + Drizzle ORM，将同一份项目快照与所有规范化子表同步写入数据库。
- 配置 `S3_*` 后，原始 HTML 与资源写入 MinIO / S3 兼容对象存储；未配置时写入 `.data/files/`。
- Redis 仅在后续引入分布式任务队列/缓存时需要，当前异步任务由请求级编排即可完成，不额外增加运行依赖。

## 2. 技术选型

| 领域 | 选型 | 说明 |
| --- | --- | --- |
| 全栈框架 | Nuxt 4 + Nitro | 前后端统一工程、API 路由、服务端运行时配置 |
| 前端 | Vue 3 + TypeScript + Vite | `<script setup lang="ts">`、严格类型、JSON 驱动动态组件 |
| UI | Naive UI | 表单、弹窗、下拉、开关、消息与确认框；CSS 变量统一视觉 Token |
| 状态 | Pinia | auth / projects / editor 三个领域 store |
| 工具库 | VueUse | 防抖自动保存、组合式工具 |
| 数据库 | PostgreSQL + Drizzle ORM | 11 张核心表，JSONB 存结构化字段，外键关联 |
| 存储 | 本地文件 / S3 兼容对象存储 | 原始 HTML 独立保存，支持 MinIO |
| AI | 服务端统一适配层 | OpenAI Responses API，兼容 Chat Completions 风格接口；Zod 校验；失败重试；自动降级本地解析 |
| HTML | Cheerio + sanitize-html | 结构提取与不可信内容清洗 |
| 流程 | Mermaid | 业务流程图、页面跳转图、操作流程、状态流转图 |
| 导出 | 自包含 HTML + Playwright | HTML 可离线交互；PDF 由服务端 Playwright 输出 |
| 测试 | Vitest + Playwright | 纯函数/服务单元测试 + 浏览器端到端验证 |

## 3. 数据库 ER 设计

Schema 位于 `server/database/schema.ts`。

```mermaid
erDiagram
  users ||--o{ projects : owns
  projects ||--o{ source_documents : has
  projects ||--o{ requirements : contains
  projects ||--o{ prototype_pages : contains
  projects ||--o{ business_flows : contains
  projects ||--o{ prototype_versions : versions
  projects ||--o{ assets : stores
  source_documents ||--o{ requirements : evidence_source
  prototype_pages ||--o{ prototype_elements : contains
  prototype_pages ||--o{ prototype_interactions : configures
  prototype_pages ||--o{ annotations : annotated
  prototype_elements ||--o{ prototype_interactions : triggers
  prototype_elements ||--o{ annotations : anchors
  requirements ||--o{ annotations : explains
  users ||--o{ prototype_versions : creates
```

核心表：

- `users`：工作区用户与角色。
- `projects`：项目元信息、分享 token、当前阶段与完整项目快照。
- `source_documents`：原始 HTML 元信息、存储 Key、安全预览 HTML、结构摘要。
- `requirements`：结构化需求条目、类别、状态、置信度、原始证据 `jsonb`。
- `prototype_pages`：页面尺寸、背景、模块与排序。
- `prototype_elements`：元素类型、页面相对布局、组件属性、关联需求。
- `prototype_interactions`：结构化交互类型与配置。
- `annotations`：编号、类型、内容、相对坐标、连线、元素/需求关联、解决状态。
- `business_flows`：流程节点、边与 Mermaid 文本。
- `prototype_versions`：版本号、备注与可恢复快照。
- `assets`：图片与资源元信息。

## 4. 页面路由规划

| 路由 | 作用 |
| --- | --- |
| `/login` | 工作区口令登录；展示 AI 与存储状态 |
| `/` | 项目工作台：项目列表、搜索筛选、统计、创建/删除 |
| `/projects/:id` | 项目详情：HTML 导入、安全预览、结构化需求、原型页面、流程、版本与导出 |
| `/projects/:id/editor` | Figma / Axure 风格三栏原型编辑器 |
| `/share/:token` | 无需登录的只读交互原型分享页 |

项目详情页使用 `?tab=source|requirements|prototype|flows|delivery` 保持可回退的模块状态。

## 5. 核心组件拆分

- `project/SourceImportPanel.vue`：文件上传 / 源码粘贴、原文独立保存、sandbox iframe 预览、结构摘要、重新解析。
- `project/RequirementCatalog.vue`：需求分类筛选、来源证据展示、人工编辑与确认。
- `project/PrototypePageGrid.vue`：真实原型缩略图、页面预览、重新生成原型。
- `project/FlowBoard.vue`：Mermaid 渲染与节点到页面/需求的映射。
- `project/DeliveryPanel.vue`：HTML/PDF/JSON 导出、只读分享、版本创建与恢复。
- `prototype/PrototypeElement.vue`：导航、指标、搜索、表格、表单、Modal、Drawer、Tab、图表等组件渲染。
- `prototype/PrototypeRenderer.vue`：绝对坐标画布、交互运行时、弹窗/抽屉状态、提示反馈。
- `editor/EditorTopbar.vue`：保存状态、撤销恢复、编辑/预览模式、导出。
- `editor/EditorSidebar.vue`：页面树、功能模块、需求目录、标注列表。
- `editor/EditorCanvas.vue`：缩放、平移、元素选择、标注添加/拖动/连线、快捷键。
- `editor/EditorInspector.vue`：元素属性、交互配置、需求绑定、标注编辑与页面设置。

## 6. AI 服务设计

代码位于 `server/services/ai/`：

- `client.ts`
  - 服务端读取 `AI_API_KEY`、`AI_BASE_URL`、`AI_MODEL`、`AI_API_STYLE`。
  - 默认使用 OpenAI Responses API + `json_schema` 结构化输出。
  - 兼容 `/chat/completions` 的 `response_format` 风格。
  - 指数退避重试（仅 408/409/429/5xx 与网络错误）。
  - 超时与 AbortSignal。
  - `generateStructured()` 通过 Zod 校验后才允许进入业务逻辑。
  - `streamPlainText()` 提供服务端 SSE 流式输出，暴露在 `POST /api/ai/stream`。
- `requirements.ts`
  - 提示词强制每条需求必须引用原始 `evidenceBlocks`。
  - 输出经 Zod 校验、证据回填与去重后才写入项目。
  - 无法确定的内容进入 `questions` 并标记 `needs_confirmation`。
  - AI 未配置或调用失败时自动降级到本地解析引擎，不阻塞业务闭环。
- `local-requirements.ts`
  - 从标题、表格、表单、按钮、列表、规则句与异常句中确定性提取需求，保留 selector、blockIndex 和原文 quote。

API Key 只存在于 Nitro 运行时，不会进入 `runtimeConfig.public`、页面 HTML 或浏览器请求。

## 7. 标注系统技术方案

- 坐标模型：`position: { xPct, yPct }`，基于页面逻辑尺寸 `1280 × 900` 的百分比；画布缩放使用 CSS transform，标注层位于页面坐标系内部，因此缩放、窗口变化和导出时保持一致。
- 元素锚点：标注可绑定 `elementId`，连线终点根据元素 `layout` 实时计算中心点；未绑定元素时使用标注相邻的相对锚点。
- 连线：SVG 覆盖层渲染直线或折线，随页面一起缩放；支持显示/隐藏。
- 交互：工具栏“添加标注”后在页面任意位置点击创建；点击元素时自动绑定；标注 pin 支持 Pointer Events 拖动，拖动过程只记录一次历史；键盘 Delete 删除选中标注。
- 关联：`annotation.requirementId` 关联结构化需求，右侧面板展示来源证据；`elementId` 关联原型元素。
- 编号：按页面内最大编号递增，导出 HTML 与分享页保持相同编号与相对位置。
- 状态：支持类型、正文、显示/隐藏、已解决、连线样式编辑。

## 8. 分阶段开发计划与当前状态

| 阶段 | 内容 | 状态 |
| --- | --- | --- |
| 第一阶段 | Nuxt、TypeScript、Naive UI、Pinia、Drizzle、项目管理、HTML 导入与隔离预览 | 已实现 |
| 第二阶段 | HTML 提取、AI 接口封装、结构化需求、证据追溯、人工修改 | 已实现 |
| 第三阶段 | JSON 原型结构、Vue 动态组件、多页面、Mock 交互 | 已实现 |
| 第四阶段 | 三栏编辑器、元素选择、属性/交互编辑、编辑与预览模式、无限撤销恢复、自动保存 | 已实现 |
| 第五阶段 | 标注添加/拖动/删除/编号/连线/列表定位/元素锚点/需求关联 | 已实现 |
| 第六阶段 | 四类流程图、HTML/PDF/JSON 导出、版本恢复、只读分享 | 已实现 |

后续可在当前架构上继续扩展：多人实时协作（Yjs/Liveblocks）、分布式任务队列（Redis + BullMQ）、对象存储 CDN、权限细分与团队空间、原型组件库模板。

## 环境变量

复制 `.env.example` 为 `.env` 后按需配置。所有 AI / 数据库 / S3 凭据均只在服务端使用。

```dotenv
STUDIO_ACCESS_CODE=demo
NUXT_SESSION_SECRET=
DATABASE_URL=
AI_API_KEY=
AI_BASE_URL=https://api.openai.com/v1
AI_MODEL=gpt-4.1-mini
AI_API_STYLE=responses
```

### PostgreSQL

```bash
# 配置 DATABASE_URL 后
pnpm db:generate
pnpm db:push
```

### 安全说明

- 原始 HTML 原样保存到独立文件；解析结果不会覆盖原始文件。
- 预览使用 `sandbox=""` iframe 展示清洗后的 HTML，禁用脚本、表单提交、弹窗与同源访问。
- 服务端拒绝非 HTML 文件、空字节与超过 2 MB 的文档。
- 所有项目 API 均要求签名 HttpOnly 会话 Cookie。
- 下载与导出接口校验当前用户对项目的所有权。
- AI 输出只作为 JSON 数据，经 Zod 校验后驱动组件渲染，不执行任何生成代码。
- 只读分享只返回页面、交互、流程与可见标注，不包含原始 HTML、存储 Key、历史版本或 AI 配置。

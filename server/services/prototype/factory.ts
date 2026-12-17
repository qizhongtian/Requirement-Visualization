import type {
  ProjectAccent,
  ProjectSnapshot,
  PrototypeAnnotation,
  PrototypePage,
  StructuredRequirementSet,
} from '../../../shared/types/studio'
import {
  buildMermaidFromFlow,
  createEmptyRequirements,
  flattenRequirements,
  slugify,
} from '../../../shared/utils/studio'
import { parseHtmlDocument, sanitizeHtmlForPreview } from '../html/parser'
import { buildLocalRequirements } from '../ai/local-requirements'
import { buildDocumentStorageKey, putTextObject } from '../storage'
import { generatePrototypeFromRequirements } from './generator'

const DEFAULT_SETTINGS = {
  gridSize: 8,
  showAnnotations: true,
  autoSave: true,
  canvasBackground: 'paper' as const,
}

export const DEMO_HTML = `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <title>订单履约管理后台 · 需求说明 v1.2</title>
</head>
<body>
  <header>
    <h1>订单履约管理后台 · 需求说明 v1.2</h1>
    <p>本项目旨在统一订单履约、库存协同和异常处理流程，帮助运营团队在一个工作台内完成日常处理。随着业务增长，需要通过清晰的状态和操作反馈降低沟通成本。</p>
  </header>
  <main>
    <section id="orders">
      <h2>订单管理</h2>
      <p>订单列表必须默认按创建时间倒序展示，每页最多显示 20 条。只有待审核订单允许编辑，已完成订单不可修改。</p>
      <p>订单列表必须默认按创建时间倒序展示，每页最多显示 20 条。</p>
      <form aria-label="订单筛选">
        <label for="order-keyword">订单关键词</label>
        <input id="order-keyword" name="keyword" placeholder="订单编号或客户名称" />
        <label for="order-status">订单状态</label>
        <select id="order-status" name="status"><option>全部</option><option>待审核</option><option>处理中</option><option>已完成</option></select>
        <label for="order-date">创建日期</label>
        <input id="order-date" name="date" type="date" />
        <button type="button">查询</button>
        <button type="button">重置</button>
      </form>
      <table>
        <caption>订单列表</caption>
        <thead><tr><th>订单编号</th><th>客户名称</th><th>订单金额</th><th>订单状态</th><th>负责人</th><th>更新时间</th></tr></thead>
        <tbody>
          <tr><td>SO-20261217-001</td><td>澄明科技</td><td>¥12,800</td><td>待审核</td><td>林澈</td><td>2026-12-17</td></tr>
        </tbody>
      </table>
      <button type="button">新建订单</button>
      <button type="button">导出订单</button>
      <button type="button">查看详情</button>
      <form aria-label="新建订单">
        <label>客户名称</label><input name="customer" placeholder="请选择或输入客户名称" />
        <label>订单来源</label><select name="source"><option>官网</option><option>销售录入</option><option>渠道同步</option></select>
        <label>预计发货日期</label><input name="deliveryDate" type="date" />
        <label>备注</label><textarea name="remark" placeholder="填写订单补充说明"></textarea>
        <button type="button">提交</button>
      </form>
      <p>订单金额超过 50,000 元时需要主管审批。审批驳回后必须填写驳回原因。</p>
      <p>如果接口超时，页面应提示“数据加载失败，请稍后重试”。</p>
    </section>

    <section id="inventory">
      <h2>库存协同</h2>
      <p>库存低于安全库存时必须高亮预警。订单取消时自动释放锁定库存。导出最多 5000 条，超过限制时提示缩小筛选范围。</p>
      <table>
        <caption>库存列表</caption>
        <thead><tr><th>商品编号</th><th>SKU 名称</th><th>可用库存</th><th>锁定库存</th><th>安全库存</th><th>状态</th></tr></thead>
        <tbody><tr><td>SKU-001</td><td>智能温控器</td><td>36</td><td>8</td><td>20</td><td>正常</td></tr></tbody>
      </table>
      <form aria-label="库存调整">
        <label>仓库</label><select name="warehouse"><option>华东仓</option><option>华南仓</option></select>
        <label>商品名称</label><input name="product" placeholder="输入商品名称或 SKU" />
        <label>调整数量</label><input name="quantity" type="number" />
        <label>调整原因</label><textarea name="reason"></textarea>
        <button type="button">提交调整</button>
      </form>
      <button type="button">同步库存</button>
      <button type="button">批量导出</button>
      <p>同步库存失败时保留上一次成功数据，并显示失败原因。无权限用户不能执行库存调整。</p>
    </section>

    <section id="questions">
      <h2>异常与待确认</h2>
      <ul>
        <li>待确认：订单取消后是否允许恢复？</li>
        <li>待确认：库存同步频率尚未确定。</li>
        <li>如果网络异常，需要提示用户检查网络并支持重新加载。</li>
        <li>操作日志至少保留 180 天，且仅管理员可见。</li>
      </ul>
      <p>总结：本系统将显著提升订单履约效率，建议采用先进技术架构。</p>
    </section>
  </main>
</body>
</html>`

export interface CreateProjectInput {
  name: string
  description: string
  accent: ProjectAccent
  tags: string[]
}

export function createBlankProject(ownerId: string, input: CreateProjectInput): ProjectSnapshot {
  const now = new Date().toISOString()
  const id = crypto.randomUUID()
  return {
    id,
    ownerId,
    name: input.name,
    description: input.description,
    status: 'draft',
    currentPhase: 'source',
    tags: input.tags,
    accent: input.accent,
    createdAt: now,
    updatedAt: now,
    lastEditedAt: now,
    settings: { ...DEFAULT_SETTINGS },
    sourceDocuments: [],
    requirements: createEmptyRequirements(),
    pages: [],
    interactions: [],
    annotations: [],
    flows: [],
    versions: [],
    assets: [],
    share: { enabled: false },
  }
}

function buildDemoAnnotations(projectId: string, page: PrototypePage, requirements: StructuredRequirementSet): PrototypeAnnotation[] {
  const flat = flattenRequirements(requirements)
  const pageId = page.id
  const tableElement = page.elements.find((element) => element.type === 'data-table')
  const ruleElement = page.elements.find((element) => element.type === 'stat-group') ?? page.elements.find((element) => element.type === 'chart')
  const questionElement = page.elements.find((element) => element.type === 'alert')
  const now = new Date().toISOString()
  const rules = flat.filter((item) => item.kind === 'rule' || item.kind === 'exception')
  const questions = flat.filter((item) => item.kind === 'question')
  const interactions = flat.filter((item) => item.kind === 'interaction')

  const make = (
    number: number,
    type: PrototypeAnnotation['type'],
    title: string,
    content: string,
    xPct: number,
    yPct: number,
    requirementId?: string,
    elementId?: string,
  ): PrototypeAnnotation => ({
    id: crypto.randomUUID(),
    projectId,
    pageId,
    elementId,
    requirementId,
    number,
    type,
    title,
    content,
    position: { xPct, yPct },
    connector: { show: true, style: 'straight' },
    visible: true,
    resolved: false,
    createdAt: now,
    updatedAt: now,
  })

  return [
    make(
      1,
      'functionality',
      '列表主操作区',
      '列表默认按创建时间倒序，支持筛选、分页、导出及查看详情。原型中已绑定表格行操作。',
      78,
      29,
      interactions[0]?.id,
      tableElement?.id,
    ),
    make(
      2,
      'business_rule',
      '金额审批阈值',
      '订单金额超过 50,000 元时需要主管审批；该规则来自原始需求，请在联调前确认审批人来源。',
      84,
      68,
      rules[0]?.id,
      ruleElement?.id,
    ),
    make(
      3,
      'question',
      '取消订单后是否可恢复？',
      '原始需求将“取消后是否允许恢复”列为待确认，原型不擅自补充恢复操作。',
      92,
      84,
      questions[0]?.id,
      questionElement?.id,
    ),
  ]
}

export async function createDemoProject(ownerId: string): Promise<ProjectSnapshot> {
  const base = createBlankProject(ownerId, {
    name: '订单履约管理后台',
    description: '由 HTML 需求文档自动解析、生成原型并完成关键区域标注的完整示例项目。',
    accent: 'ember',
    tags: ['电商履约', 'AI 解析', '示例项目'],
  })
  const documentId = crypto.randomUUID()
  const now = new Date().toISOString()
  const storageKey = buildDocumentStorageKey(base.id, documentId)
  await putTextObject(storageKey, DEMO_HTML, 'text/html; charset=utf-8')

  const outline = parseHtmlDocument(DEMO_HTML)
  const requirements = buildLocalRequirements(outline)
  const prototype = generatePrototypeFromRequirements(base.id, requirements)
  const firstPage = prototype.pages[0]
  const annotations = firstPage
    ? buildDemoAnnotations(base.id, firstPage, requirements)
    : []

  const versionData = {
    requirements,
    pages: prototype.pages,
    interactions: prototype.interactions,
    annotations,
    flows: prototype.flows,
    settings: { ...DEFAULT_SETTINGS },
  }

  return {
    ...base,
    status: 'prototype_ready',
    currentPhase: 'annotations',
    updatedAt: now,
    lastEditedAt: now,
    sourceDocuments: [
      {
        id: documentId,
        projectId: base.id,
        filename: '订单履约管理后台-需求说明.html',
        mimeType: 'text/html',
        size: Buffer.byteLength(DEMO_HTML, 'utf8'),
        storageKey,
        status: 'parsed',
        title: outline.title,
        sanitizedHtml: sanitizeHtmlForPreview(DEMO_HTML),
        outline,
        parserMode: 'local',
        createdAt: now,
        updatedAt: now,
        parsedAt: now,
      },
    ],
    requirements,
    pages: prototype.pages,
    interactions: prototype.interactions,
    annotations,
    flows: prototype.flows.map((flow) => ({ ...flow, mermaid: buildMermaidFromFlow(flow) })),
    versions: [
      {
        id: crypto.randomUUID(),
        projectId: base.id,
        number: 1,
        label: 'AI 初版原型',
        note: '由示例 HTML 自动解析需求并生成页面原型与标注。',
        createdAt: now,
        createdBy: ownerId,
        pageCount: prototype.pages.length,
        annotationCount: annotations.length,
        data: versionData,
      },
    ],
  }
}

export function addPageToProject(project: ProjectSnapshot, name: string): ProjectSnapshot {
  const now = new Date().toISOString()
  const pageId = crypto.randomUUID()
  const page = {
    id: pageId,
    projectId: project.id,
    name,
    slug: slugify(name),
    moduleId: project.requirements.collections.modules[0]?.moduleRef,
    description: '在原型编辑器中创建的自定义页面。',
    width: 1280,
    height: 900,
    background: 'paper' as const,
    elements: [
      {
        id: crypto.randomUUID(),
        pageId,
        name: '页面标题',
        type: 'page-header' as const,
        layout: { x: 32, y: 32, width: 1216, height: 72, zIndex: 2 },
        props: { title: name, subtitle: '自定义原型页面', actions: [] },
        requirementIds: [],
        interactionIds: [],
      },
    ],
    sortOrder: project.pages.length,
    updatedAt: now,
  }
  return {
    ...project,
    pages: [...project.pages, page],
    updatedAt: now,
    lastEditedAt: now,
  }
}

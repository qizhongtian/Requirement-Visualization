import type {
  AnnotationType,
  BusinessFlow,
  FlattenedRequirement,
  ProjectSnapshot,
  ProjectStatus,
  PrototypeElementType,
  RequirementCollection,
  RequirementKind,
  StructuredRequirementSet,
} from '../types/studio'

export const REQUIREMENT_COLLECTION_KEYS: Array<keyof RequirementCollection> = [
  'modules',
  'pages',
  'layouts',
  'elements',
  'tableFields',
  'formFields',
  'buttons',
  'rules',
  'interactions',
  'navigations',
  'exceptions',
  'questions',
]

export const REQUIREMENT_KIND_LABELS: Record<RequirementKind, string> = {
  module: '功能模块',
  page: '页面',
  layout: '页面布局',
  element: '页面元素',
  table_field: '表格字段',
  form_field: '表单字段',
  button: '按钮操作',
  rule: '业务规则',
  interaction: '交互逻辑',
  navigation: '页面跳转',
  exception: '异常情况',
  question: '待确认问题',
}

export const ANNOTATION_TYPE_LABELS: Record<AnnotationType, string> = {
  functionality: '功能说明',
  interaction: '交互说明',
  business_rule: '业务规则',
  field: '字段说明',
  development: '开发注意',
  question: '待确认',
}

export const ELEMENT_TYPE_LABELS: Record<PrototypeElementType, string> = {
  navigation: '侧边导航',
  'page-header': '页面标题',
  'stat-group': '指标组',
  'search-form': '搜索条件',
  'data-table': '数据表格',
  button: '按钮',
  form: '表单',
  tabs: '标签页',
  modal: '弹窗',
  drawer: '抽屉',
  'detail-panel': '详情面板',
  chart: '图表',
  'status-badge': '状态标签',
  card: '卡片',
  text: '文本',
  alert: '提示',
  divider: '分割线',
}

export const PROJECT_STATUS_LABELS: Record<ProjectStatus, string> = {
  draft: '草稿',
  imported: '已导入',
  analyzed: '已解析',
  prototype_ready: '原型就绪',
  review: '评审中',
}

export const FLOW_KIND_LABELS: Record<BusinessFlow['kind'], string> = {
  business: '业务流程图',
  navigation: '页面跳转图',
  user_action: '用户操作流程',
  state: '状态流转图',
}

const COLLECTION_TO_KIND: Record<keyof RequirementCollection, RequirementKind> = {
  modules: 'module',
  pages: 'page',
  layouts: 'layout',
  elements: 'element',
  tableFields: 'table_field',
  formFields: 'form_field',
  buttons: 'button',
  rules: 'rule',
  interactions: 'interaction',
  navigations: 'navigation',
  exceptions: 'exception',
  questions: 'question',
}

export function flattenRequirements(requirements: StructuredRequirementSet | null | undefined): FlattenedRequirement[] {
  if (!requirements) return []
  const output: FlattenedRequirement[] = []
  for (const collectionKey of REQUIREMENT_COLLECTION_KEYS) {
    const kind = COLLECTION_TO_KIND[collectionKey]
    for (const item of requirements.collections[collectionKey] ?? []) {
      output.push({
        ...item,
        kind,
        kindLabel: REQUIREMENT_KIND_LABELS[kind],
      })
    }
  }
  return output
}

export function countRequirements(requirements: StructuredRequirementSet | null | undefined): number {
  return flattenRequirements(requirements).length
}

export function createEmptyRequirements(): StructuredRequirementSet {
  return {
    version: 1,
    projectInfo: {
      name: '',
      summary: '',
      goals: [],
    },
    collections: {
      modules: [],
      pages: [],
      layouts: [],
      elements: [],
      tableFields: [],
      formFields: [],
      buttons: [],
      rules: [],
      interactions: [],
      navigations: [],
      exceptions: [],
      questions: [],
    },
    filteredOut: [],
    generatedAt: new Date(0).toISOString(),
    generator: 'local',
  }
}

export function summarizeProject(project: ProjectSnapshot) {
  return {
    id: project.id,
    name: project.name,
    description: project.description,
    status: project.status,
    currentPhase: project.currentPhase,
    tags: project.tags,
    accent: project.accent,
    pageCount: project.pages.length,
    annotationCount: project.annotations.length,
    documentCount: project.sourceDocuments.length,
    requirementCount: countRequirements(project.requirements),
    updatedAt: project.updatedAt,
    lastEditedAt: project.lastEditedAt,
    ownerId: project.ownerId,
  }
}

export function formatRelativeTime(value: string | Date): string {
  const date = value instanceof Date ? value : new Date(value)
  const diff = Date.now() - date.getTime()
  if (!Number.isFinite(diff)) return '刚刚'
  if (diff < 60_000) return '刚刚'
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)} 分钟前`
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)} 小时前`
  if (diff < 7 * 86_400_000) return `${Math.floor(diff / 86_400_000)} 天前`
  return new Intl.DateTimeFormat('zh-CN', { month: 'short', day: 'numeric' }).format(date)
}

export function formatDateTime(value: string | Date): string {
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function roundPct(value: number): number {
  return Math.round(clamp(value, 0, 100) * 100) / 100
}

export function buildMermaidFromFlow(flow: Pick<BusinessFlow, 'nodes' | 'edges'>): string {
  const direction = flow.nodes.length >= 5 ? 'TD' : 'LR'
  const lines = [`flowchart ${direction}`]
  const idMap = new Map<string, string>()
  flow.nodes.forEach((node, index) => {
    idMap.set(node.id, `n_${index + 1}`)
  })
  for (const node of flow.nodes) {
    const safeLabel = node.label.replaceAll('"', '\\"')
    const mermaidId = idMap.get(node.id) ?? `n_${idMap.size + 1}`
    switch (node.type) {
      case 'start':
      case 'end':
        lines.push(`  ${mermaidId}(["${safeLabel}"])`)
        break
      case 'decision':
        lines.push(`  ${mermaidId}{"${safeLabel}"}`)
        break
      case 'page':
        lines.push(`  ${mermaidId}[["${safeLabel}"]]`)
        break
      default:
        lines.push(`  ${mermaidId}["${safeLabel}"]`)
    }
  }
  for (const edge of flow.edges) {
    const source = idMap.get(edge.source)
    const target = idMap.get(edge.target)
    if (!source || !target) continue
    const label = edge.label ? `|"${edge.label.replaceAll('"', '\\"')}"|` : ''
    lines.push(`  ${source} -->${label} ${target}`)
  }
  return lines.join('\n')
}

export function slugify(value: string): string {
  const normalized = value
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
  return normalized || `page-${Date.now()}`
}

export function isHexColor(value: string): boolean {
  return /^#[0-9a-f]{6}$/i.test(value)
}

export function deepClone<T>(value: T): T {
  if (typeof structuredClone === 'function') return structuredClone(value)
  return JSON.parse(JSON.stringify(value)) as T
}

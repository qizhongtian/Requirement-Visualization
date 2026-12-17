import type {
  BusinessFlow,
  BusinessFlowEdge,
  BusinessFlowNode,
  ElementAction,
  ElementColumn,
  ElementField,
  ElementMetric,
  PrototypeElement,
  PrototypeInteraction,
  PrototypePage,
  RequirementEntry,
  StructuredRequirementSet,
} from '../../../shared/types/studio'
import { buildMermaidFromFlow, slugify } from '../../../shared/utils/studio'

export interface GeneratedPrototype {
  pages: PrototypePage[]
  interactions: PrototypeInteraction[]
  flows: BusinessFlow[]
}

function newId(): string {
  return crypto.randomUUID()
}

function uniqueBy<T>(list: T[], key: (item: T) => string): T[] {
  const seen = new Set<string>()
  return list.filter((item) => {
    const value = key(item)
    if (seen.has(value)) return false
    seen.add(value)
    return true
  })
}

function findModuleName(requirements: StructuredRequirementSet, moduleRef?: string): string {
  if (moduleRef) {
    const found = requirements.collections.modules.find((item) => item.moduleRef === moduleRef)
    if (found) return found.title
  }
  return requirements.collections.modules[0]?.title || requirements.projectInfo.name || '核心业务'
}

function extractColumnTitles(requirements: StructuredRequirementSet): string[] {
  const titles = requirements.collections.tableFields
    .map((item) => {
      const parts = item.title.split('·').map((part) => part.trim())
      return parts[parts.length - 1] ?? item.title
    })
    .map((title) => title.replace(/^(字段|列)[:：]\s*/, '').trim())
    .filter(Boolean)
  return uniqueBy(titles, (title) => title.toLowerCase()).slice(0, 6)
}

function extractFormFields(requirements: StructuredRequirementSet, moduleName: string): ElementField[] {
  const fromRequirements = requirements.collections.formFields
    .map((item) => {
      const parts = item.title.split('·').map((part) => part.trim())
      return parts[parts.length - 1] ?? item.title
    })
    .filter(Boolean)
  const labels = uniqueBy(fromRequirements, (label) => label.toLowerCase()).slice(0, 7)

  const fallbackLabels = [`${moduleName}名称`, '状态', '负责人', '备注']
  const selected = labels.length > 0 ? labels : fallbackLabels

  return selected.map((label, index) => {
    const select = /状态|类型|分类|级别|渠道/.test(label)
    const textarea = /备注|说明|描述|原因|内容/.test(label)
    const date = /日期|时间/.test(label)
    const number = /数量|金额|价格|次数|天数/.test(label)
    return {
      key: `field_${index + 1}`,
      label,
      type: select ? 'select' : textarea ? 'textarea' : date ? 'date' : number ? 'number' : 'text',
      placeholder: `请输入${label}`,
      required: index < 3,
      options: select ? ['待处理', '处理中', '已完成'] : undefined,
    }
  })
}

function buildColumns(requirements: StructuredRequirementSet): ElementColumn[] {
  const extracted = extractColumnTitles(requirements)
  const source = extracted.length > 0 ? extracted : ['编号', '名称', '状态', '负责人', '更新时间']
  const columns: ElementColumn[] = source.slice(0, 5).map((title, index) => {
    const format =
      /状态|结果|阶段/.test(title)
        ? 'status'
        : /日期|时间/.test(title)
          ? 'date'
          : /金额|价格|费用|收入/.test(title)
            ? 'currency'
            : 'text'
    return {
      key: `col_${index + 1}`,
      title,
      width: index === 0 ? 120 : undefined,
      align: index > 0 && format === 'currency' ? 'right' : 'left',
      format,
    }
  })
  if (!columns.some((column) => column.key === 'col_status' || /状态/.test(column.title))) {
    columns.push({ key: 'col_status', title: '状态', width: 108, format: 'status' })
  }
  if (columns.length > 5) columns.splice(5)
  return columns
}

function buildRows(columns: ElementColumn[], moduleName: string) {
  const statuses = ['待处理', '处理中', '已完成', '待确认', '已完成', '处理中']
  const owners = ['林澈', '周屿', '陈安', '许宁', '顾言', '沈乔']
  const dates = ['2026-12-17', '2026-12-16', '2026-12-15', '2026-12-14', '2026-12-13', '2026-12-12']
  return Array.from({ length: 6 }, (_value, rowIndex) => {
    const row: Record<string, string | number> = {}
    columns.forEach((column, columnIndex) => {
      if (column.format === 'status' || /状态/.test(column.title)) {
        row[column.key] = statuses[rowIndex] ?? '待处理'
      } else if (/日期|时间/.test(column.title)) {
        row[column.key] = dates[rowIndex] ?? '2026-12-17'
      } else if (/负责人|创建人|处理人/.test(column.title)) {
        row[column.key] = owners[rowIndex] ?? '林澈'
      } else if (/金额|价格|费用/.test(column.title)) {
        row[column.key] = `¥${(1280 + rowIndex * 735).toLocaleString('zh-CN')}`
      } else if (columnIndex === 0) {
        row[column.key] = `REQ-${String(rowIndex + 1).padStart(4, '0')}`
      } else if (/名称|标题|项目|模块/.test(column.title) || columnIndex === 1) {
        row[column.key] = `${moduleName}示例记录 ${rowIndex + 1}`
      } else {
        row[column.key] = `示例值 ${rowIndex + 1}`
      }
    })
    return row
  })
}

function buildMetrics(requirements: StructuredRequirementSet): ElementMetric[] {
  const collections = requirements.collections
  const pendingCount =
    collections.questions.length +
    Object.values(collections)
      .flat()
      .filter((item) => item.status === 'needs_confirmation').length
  const ruleCount = collections.rules.length
  return [
    {
      label: '已识别需求',
      value: String(Object.values(collections).flat().length),
      delta: `${collections.modules.length} 个模块`,
      tone: 'neutral',
    },
    {
      label: '业务规则与异常',
      value: String(ruleCount + collections.exceptions.length),
      delta: `${collections.exceptions.length} 条异常`,
      tone: 'neutral',
    },
    {
      label: '待确认项',
      value: String(pendingCount),
      delta: pendingCount > 0 ? '需要在评审前确认' : '结构已完整',
      tone: pendingCount > 0 ? 'warning' : 'positive',
    },
  ]
}

function buildHeaderActions(
  moduleName: string,
  exportInteractionId: string,
  openModalInteractionId: string,
): ElementAction[] {
  return [
    { id: 'export', label: '导出', tone: 'neutral', interactionId: exportInteractionId },
    { id: 'create', label: `新建${moduleName.replace(/管理|工作台|看板|列表/g, '') || '记录'}`, tone: 'primary', interactionId: openModalInteractionId },
  ]
}

function createInteraction(
  projectId: string,
  pageId: string,
  elementId: string,
  type: PrototypeInteraction['type'],
  config: PrototypeInteraction['config'],
  requirementIds: string[] = [],
): PrototypeInteraction {
  return {
    id: newId(),
    projectId,
    pageId,
    elementId,
    type,
    config,
    requirementIds,
  }
}

function createPage(
  projectId: string,
  pageId: string,
  name: string,
  description: string,
  moduleId: string | undefined,
  sortOrder: number,
): PrototypePage {
  return {
    id: pageId,
    projectId,
    name,
    slug: slugify(name),
    moduleId,
    description,
    width: 1280,
    height: 900,
    background: sortOrder % 2 === 0 ? 'paper' : 'muted',
    elements: [],
    sortOrder,
    updatedAt: new Date().toISOString(),
  }
}

export function generatePrototypeFromRequirements(
  projectId: string,
  requirements: StructuredRequirementSet,
): GeneratedPrototype {
  const pageRequirements: RequirementEntry[] =
    requirements.collections.pages.length > 0
      ? requirements.collections.pages.slice(0, 6)
      : [
          {
            id: newId(),
            title: '核心工作台',
            description: requirements.projectInfo.summary || '承载核心业务操作的原型页面。',
            evidence: [{ label: '需求摘要', quote: requirements.projectInfo.summary || '默认页面' }],
            status: 'needs_confirmation' as const,
            confidence: 0.6,
          },
        ]

  const allRequirementIds = Object.values(requirements.collections).flat().map((item) => item.id)
  const moduleRequirementIds = requirements.collections.modules.map((item) => item.id)
  const ruleRequirementIds = [...requirements.collections.rules, ...requirements.collections.exceptions].map((item) => item.id)
  const formRequirementIds = requirements.collections.formFields.map((item) => item.id)
  const tableRequirementIds = requirements.collections.tableFields.map((item) => item.id)
  const buttonRequirementIds = requirements.collections.buttons.map((item) => item.id)

  const pages: PrototypePage[] = pageRequirements.map((pageRequirement, index) => {
    const moduleName = findModuleName(requirements, pageRequirement.moduleRef)
    const pageId = newId()
    const name = pageRequirement.title || `${moduleName}管理页`
    return createPage(projectId, pageId, name, pageRequirement.description, pageRequirement.moduleRef, index)
  })

  const pageMapByModule = new Map<string, PrototypePage>()
  pages.forEach((page) => {
    if (page.moduleId && !pageMapByModule.has(page.moduleId)) pageMapByModule.set(page.moduleId, page)
  })

  const interactions: PrototypeInteraction[] = []
  const navItems = pages.map((page) => ({
    id: page.slug,
    label: page.name,
    description: findModuleName(requirements, page.moduleId),
  }))

  pages.forEach((page, pageIndex) => {
    const moduleName = findModuleName(requirements, page.moduleId)
    const modalId = newId()
    const drawerId = newId()
    const navId = newId()
    const headerId = newId()
    const statsId = newId()
    const chartId = newId()
    const searchId = newId()
    const tableId = newId()
    const modalElementId = modalId
    const drawerElementId = drawerId
    const modalInteractionId = newId()
    const submitInteractionId = newId()
    const tableInteractionId = newId()
    const searchInteractionId = newId()
    const exportInteractionId = newId()

    const modalInteraction = createInteraction(projectId, page.id, headerId, 'open-modal', {
      targetElementId: modalElementId,
      message: '打开新建表单',
    }, buttonRequirementIds.slice(0, 3))
    modalInteraction.id = modalInteractionId
    const submitInteraction = createInteraction(projectId, page.id, modalElementId, 'submit-form', {
      targetElementId: modalElementId,
      message: `${moduleName}已保存（原型演示）`,
      resetForm: true,
    }, formRequirementIds.slice(0, 3))
    submitInteraction.id = submitInteractionId
    const tableInteraction = createInteraction(projectId, page.id, tableId, 'table-row-action', {
      targetElementId: drawerElementId,
      rowActionLabel: '查看详情',
      message: '已打开记录详情',
    }, [...tableRequirementIds.slice(0, 4), ...ruleRequirementIds.slice(0, 2)])
    tableInteraction.id = tableInteractionId
    const searchInteraction = createInteraction(projectId, page.id, searchId, 'show-message', {
      message: '已按条件筛选 6 条模拟数据',
      resetForm: false,
    }, formRequirementIds.slice(0, 2))
    searchInteraction.id = searchInteractionId
    const exportInteraction = createInteraction(projectId, page.id, headerId, 'show-message', {
      message: '已生成当前页面导出任务（原型演示）',
    }, allRequirementIds.slice(0, 2))
    exportInteraction.id = exportInteractionId

    interactions.push(modalInteraction, submitInteraction, tableInteraction, searchInteraction, exportInteraction)

    const columns = buildColumns(requirements)
    const rows = buildRows(columns, moduleName)
    const metrics = buildMetrics(requirements)
    const formFields = extractFormFields(requirements, moduleName)

    const navElement: PrototypeElement = {
      id: navId,
      pageId: page.id,
      name: '主导航',
      type: 'navigation',
      layout: { x: 0, y: 0, width: 208, height: 900, zIndex: 2 },
      props: {
        title: requirements.projectInfo.name || 'Prototype Studio',
        subtitle: '交互原型',
        items: navItems,
        activeId: page.slug,
        content: `共 ${pages.length} 个页面`,
      },
      requirementIds: moduleRequirementIds,
      interactionIds: [],
    }

    const headerElement: PrototypeElement = {
      id: headerId,
      pageId: page.id,
      name: '页面标题',
      type: 'page-header',
      layout: { x: 240, y: 24, width: 1000, height: 64, zIndex: 3 },
      props: {
        title: page.name,
        subtitle: page.description,
        actions: buildHeaderActions(moduleName, exportInteractionId, modalInteractionId),
      },
      requirementIds: [pageRequirements[pageIndex]?.id, ...buttonRequirementIds.slice(0, 2)].filter((id): id is string => Boolean(id)),
      interactionIds: [exportInteractionId, modalInteractionId],
    }

    const statsElement: PrototypeElement = {
      id: statsId,
      pageId: page.id,
      name: '关键指标',
      type: 'stat-group',
      layout: { x: 240, y: 108, width: 620, height: 108, zIndex: 2 },
      props: { metrics },
      requirementIds: ruleRequirementIds.slice(0, 4),
      interactionIds: [],
    }

    const chartElement: PrototypeElement = {
      id: chartId,
      pageId: page.id,
      name: '趋势图表',
      type: 'chart',
      layout: { x: 876, y: 108, width: 364, height: 108, zIndex: 2 },
      props: {
        title: '近 7 天处理趋势',
        subtitle: 'Mock 视图',
        data: [
          { label: '周一', value: 12 },
          { label: '周二', value: 18 },
          { label: '周三', value: 15 },
          { label: '周四', value: 24 },
          { label: '周五', value: 21 },
          { label: '周六', value: 28 },
          { label: '周日', value: 26 },
        ],
      },
      requirementIds: ruleRequirementIds.slice(0, 2),
      interactionIds: [],
    }

    const searchElement: PrototypeElement = {
      id: searchId,
      pageId: page.id,
      name: '搜索条件',
      type: 'search-form',
      layout: { x: 240, y: 232, width: 1000, height: 84, zIndex: 2 },
      props: {
        title: '筛选条件',
        fields: [
          { key: 'keyword', label: '关键词', type: 'text', placeholder: `搜索${moduleName}名称或编号` },
          {
            key: 'status',
            label: '状态',
            type: 'select',
            placeholder: '全部状态',
            options: ['待处理', '处理中', '已完成', '待确认'],
          },
          { key: 'date', label: '更新时间', type: 'date', placeholder: '选择日期' },
        ],
        submitLabel: '查询',
        actions: [{ id: 'reset', label: '重置', tone: 'neutral' }],
      },
      requirementIds: [...tableRequirementIds.slice(0, 3), ...formRequirementIds.slice(0, 2)],
      interactionIds: [searchInteractionId],
    }

    const tableElement: PrototypeElement = {
      id: tableId,
      pageId: page.id,
      name: '数据表格',
      type: 'data-table',
      layout: { x: 240, y: 332, width: 1000, height: 390, zIndex: 2 },
      props: {
        title: `${moduleName}列表`,
        subtitle: `根据原始需求生成 · Mock 数据 ${rows.length} 条`,
        columns,
        rows,
        actions: [{ id: 'view', label: '查看详情', tone: 'neutral', interactionId: tableInteractionId }],
      },
      requirementIds: [...tableRequirementIds, ...buttonRequirementIds.slice(0, 4)],
      interactionIds: [tableInteractionId],
    }

    const pendingCount = Object.values(requirements.collections)
      .flat()
      .filter((item) => item.status === 'needs_confirmation').length
    const alertElement: PrototypeElement = {
      id: newId(),
      pageId: page.id,
      name: '待确认提示',
      type: 'alert',
      layout: { x: 240, y: 738, width: 1000, height: 54, zIndex: 2, hidden: pendingCount === 0 },
      props: {
        title: pendingCount > 0 ? `${pendingCount} 项需求待确认` : '需求结构已确认',
        text:
          pendingCount > 0
            ? '带有“待确认”标记的内容不会被当作既定业务规则，请在原型评审中确认。'
            : '当前页面的结构化需求均已标记为已确认。',
        tone: pendingCount > 0 ? 'warning' : 'positive',
      },
      requirementIds: requirements.collections.questions.map((item) => item.id).slice(0, 4),
      interactionIds: [],
    }

    const modalElement: PrototypeElement = {
      id: modalElementId,
      pageId: page.id,
      name: '新建弹窗',
      type: 'modal',
      layout: { x: 350, y: 180, width: 580, height: 520, zIndex: 20, hidden: true },
      props: {
        title: `新建${moduleName.replace(/管理|工作台|看板|列表/g, '') || '记录'}`,
        subtitle: '配置表单并保存，当前仅演示 Mock 交互',
        fields: formFields,
        submitLabel: '保存',
        actions: [{ id: 'cancel', label: '取消', tone: 'neutral' }],
      },
      requirementIds: formRequirementIds.slice(0, 4),
      interactionIds: [submitInteractionId],
    }

    const drawerElement: PrototypeElement = {
      id: drawerElementId,
      pageId: page.id,
      name: '记录详情抽屉',
      type: 'drawer',
      layout: { x: 840, y: 0, width: 440, height: 900, zIndex: 18, hidden: true },
      props: {
        title: `${moduleName}详情`,
        subtitle: '从表格行操作打开',
        items: columns.slice(0, 5).map((column, index) => ({
          id: column.key,
          label: column.title,
          value: index === 0 ? 'REQ-0001' : index === 1 ? `${moduleName}示例记录 1` : `示例值 ${index + 1}`,
        })),
        actions: [{ id: 'close', label: '关闭', tone: 'neutral' }],
      },
      requirementIds: [...pageRequirements.slice(0, 1).map((item) => item.id), ...ruleRequirementIds.slice(0, 2)],
      interactionIds: [],
    }

    page.elements = [
      navElement,
      headerElement,
      statsElement,
      chartElement,
      searchElement,
      tableElement,
      alertElement,
      modalElement,
      drawerElement,
    ]
  })

  const flows = buildFlows(projectId, requirements, pages)
  return { pages, interactions, flows }
}

function edge(source: string, target: string, label?: string): BusinessFlowEdge {
  return { id: newId(), source, target, label }
}

function buildFlows(
  projectId: string,
  requirements: StructuredRequirementSet,
  pages: PrototypePage[],
): BusinessFlow[] {
  const now = new Date().toISOString()
  const firstPage = pages[0]
  const moduleNodes: BusinessFlowNode[] = pages.map((page, index) => ({
    id: `page_${index + 1}`,
    label: page.name,
    type: 'page',
    pageId: page.id,
    requirementId: requirements.collections.pages[index]?.id,
    description: page.description,
  }))
  const moduleEdges: BusinessFlowEdge[] = moduleNodes.slice(1).map((node, index) => {
    const previous = moduleNodes[index]
    return edge(previous?.id ?? 'start', node.id, '完成当前步骤')
  })

  const businessNodes: BusinessFlowNode[] = [
    { id: 'start', label: '导入 HTML 需求', type: 'start', description: '原始文档独立保存并安全预览' },
    ...moduleNodes,
    { id: 'confirm', label: '确认待确认项', type: 'decision', requirementId: requirements.collections.questions[0]?.id },
    { id: 'end', label: '原型交付', type: 'end' },
  ]
  const businessEdges: BusinessFlowEdge[] = [
    edge('start', moduleNodes[0]?.id ?? 'confirm', 'AI 结构化'),
    ...moduleEdges,
    edge(moduleNodes[moduleNodes.length - 1]?.id ?? 'start', 'confirm', '评审'),
    edge('confirm', 'end', '确认完成'),
  ]
  const businessFlow: BusinessFlow = {
    id: newId(),
    projectId,
    name: '核心业务闭环',
    kind: 'business',
    description: '从原始 HTML 需求导入到原型验收的端到端流程。',
    nodes: businessNodes,
    edges: businessEdges,
    mermaid: '',
    updatedAt: now,
  }
  businessFlow.mermaid = buildMermaidFromFlow(businessFlow)

  const navigationNodes: BusinessFlowNode[] = [
    { id: 'entry', label: '工作区入口', type: 'start' },
    ...pages.map((page, index) => ({
      id: `nav_page_${index + 1}`,
      label: page.name,
      type: 'page' as const,
      pageId: page.id,
    })),
  ]
  const navigationEdges: BusinessFlowEdge[] = navigationNodes.slice(1).map((node, index) => {
    const source = navigationNodes[index]
    return edge(source?.id ?? 'entry', node.id, index === 0 ? '进入项目' : '切换菜单')
  })
  const navigationFlow: BusinessFlow = {
    id: newId(),
    projectId,
    name: '页面跳转关系',
    kind: 'navigation',
    description: '菜单与页面之间的导航关系，可继续在编辑器中绑定具体按钮。',
    nodes: navigationNodes,
    edges: navigationEdges,
    mermaid: '',
    updatedAt: now,
  }
  navigationFlow.mermaid = buildMermaidFromFlow(navigationFlow)

  const actions = requirements.collections.buttons.slice(0, 5)
  const userNodes: BusinessFlowNode[] = [
    { id: 'open', label: '进入页面', type: 'start', pageId: firstPage?.id },
    { id: 'filter', label: '筛选与查找', type: 'action', pageId: firstPage?.id },
    ...actions.map((action, index) => ({
      id: `action_${index + 1}`,
      label: action.title.replace('按钮操作：', ''),
      type: 'action' as const,
      requirementId: action.id,
      pageId: firstPage?.id,
    })),
    { id: 'done', label: '完成操作', type: 'end' },
  ]
  const userEdges: BusinessFlowEdge[] = [
    edge('open', 'filter', '加载数据'),
    ...actions.map((_action, index) => edge(index === 0 ? 'filter' : `action_${index}`, `action_${index + 1}`)),
    edge(actions.length > 0 ? `action_${actions.length}` : 'filter', 'done'),
  ]
  const userFlow: BusinessFlow = {
    id: newId(),
    projectId,
    name: '用户操作路径',
    kind: 'user_action',
    description: '用户进入页面后的主要操作路径与按钮触发顺序。',
    nodes: userNodes,
    edges: userEdges,
    mermaid: '',
    updatedAt: now,
  }
  userFlow.mermaid = buildMermaidFromFlow(userFlow)

  const stateFlow: BusinessFlow = {
    id: newId(),
    projectId,
    name: '记录状态流转',
    kind: 'state',
    description: 'Mock 数据中使用的通用状态流转，实际业务状态需结合原始需求确认。',
    nodes: [
      { id: 'pending', label: '待处理', type: 'start' },
      { id: 'processing', label: '处理中', type: 'action' },
      { id: 'done', label: '已完成', type: 'end' },
      { id: 'question', label: '待确认', type: 'decision' },
    ],
    edges: [
      edge('pending', 'processing', '开始处理'),
      edge('processing', 'done', '完成'),
      edge('processing', 'question', '信息不足'),
      edge('question', 'processing', '补充完成'),
    ],
    mermaid: '',
    updatedAt: now,
  }
  stateFlow.mermaid = buildMermaidFromFlow(stateFlow)

  return [businessFlow, navigationFlow, userFlow, stateFlow]
}

export function regenerateFlowMermaid(flow: BusinessFlow): BusinessFlow {
  return {
    ...flow,
    mermaid: buildMermaidFromFlow(flow),
    updatedAt: new Date().toISOString(),
  }
}

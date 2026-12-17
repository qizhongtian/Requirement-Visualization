import type {
  DocumentEvidenceBlock,
  DocumentOutline,
  RequirementEntry,
  StructuredRequirementSet,
} from '../../../shared/types/studio'

const RULE_PATTERN = /必须|不能|不得|需要|仅|至少|最多|当|如果|超过|校验|权限|状态|自动|允许|禁止|应该|只能|默认/
const EXCEPTION_PATTERN = /失败|异常|错误|超时|为空|不存在|重复|超限|无权限|未登录|校验不通过|异常情况/
const IGNORE_PATTERN = /^(背景|项目背景|总结|概述|写在前面|分析过程|AI\s*分析|技术建议|技术选型)$/i
const BACKGROUND_PATTERN = /^(本项目旨在|随着|近年来|综上所述|总而言之)/

const ACTION_RULES: Array<{ pattern: RegExp; action: string; confidence: number }> = [
  { pattern: /搜索|查询|筛选|重置/, action: '根据搜索条件刷新当前列表，并回到第一页。', confidence: 0.86 },
  { pattern: /新建|创建|新增|添加/, action: '打开新建表单弹窗，提交后刷新列表并显示成功反馈。', confidence: 0.82 },
  { pattern: /编辑|修改|调整/, action: '打开编辑表单并回填当前记录，保存后更新列表。', confidence: 0.82 },
  { pattern: /删除|移除|作废/, action: '先显示二次确认，确认后删除记录并给出结果反馈。', confidence: 0.84 },
  { pattern: /提交|保存|发布|确认/, action: '校验表单字段，阻止重复提交，成功后关闭当前操作区。', confidence: 0.8 },
  { pattern: /导出|下载/, action: '按当前筛选条件导出文件，并显示下载进度或结果。', confidence: 0.8 },
  { pattern: /审核|审批|通过|驳回/, action: '更新记录状态，并记录本次操作结果。', confidence: 0.78 },
  { pattern: /查看|详情|预览/, action: '打开详情抽屉或详情面板，展示当前记录完整信息。', confidence: 0.82 },
  { pattern: /切换|标签|Tab/i, action: '切换当前内容区，不刷新整页。', confidence: 0.8 },
]

function clean(value: string): string {
  return value.replace(/\s+/g, ' ').trim()
}

function newId(): string {
  return crypto.randomUUID()
}

function evidence(block: DocumentEvidenceBlock, label?: string): RequirementEntry['evidence'][number] {
  return {
    label: label ?? `原始文档 · ${block.tag} #${block.blockIndex}`,
    selector: block.selector,
    quote: block.text.slice(0, 280),
    blockIndex: block.blockIndex,
  }
}

function fallbackEvidence(outline: DocumentOutline, label: string): RequirementEntry['evidence'][number] {
  const first = outline.evidenceBlocks[0]
  if (first) return evidence(first, label)
  return {
    label,
    quote: outline.summary || outline.title,
    blockIndex: 0,
  }
}

function findEvidence(
  blocks: DocumentEvidenceBlock[],
  keyword: string,
  label: string,
): RequirementEntry['evidence'][number] | null {
  const needle = keyword.toLowerCase()
  const found = blocks.find((block) => block.text.toLowerCase().includes(needle))
  return found ? evidence(found, label) : null
}

function createEntry(
  title: string,
  description: string,
  evidenceItems: RequirementEntry['evidence'],
  options: Partial<RequirementEntry> = {},
): RequirementEntry {
  return {
    id: newId(),
    title: title.slice(0, 120),
    description: description.slice(0, 600),
    evidence: evidenceItems.length > 0 ? evidenceItems : [],
    status: options.status ?? 'confirmed',
    confidence: options.confidence ?? 0.86,
    moduleRef: options.moduleRef,
    pageRef: options.pageRef,
    elementRef: options.elementRef,
    notes: options.notes,
  }
}

function inferAction(label: string): { action: string; confidence: number; matched: boolean } {
  const found = ACTION_RULES.find((rule) => rule.pattern.test(label))
  if (found) return { action: found.action, confidence: found.confidence, matched: true }
  return {
    action: '需要确认该按钮的触发动作、目标页面或弹窗，以及成功与失败反馈。',
    confidence: 0.48,
    matched: false,
  }
}

export function buildLocalRequirements(outline: DocumentOutline): StructuredRequirementSet {
  const collections: StructuredRequirementSet['collections'] = {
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
  }

  const blocks = outline.evidenceBlocks
  const firstBlock = blocks[0]
  const docEvidence = firstBlock ? evidence(firstBlock, '原始文档') : fallbackEvidence(outline, '原始文档')

  const moduleHeadings = outline.headings
    .filter((heading) => heading.level >= 2 && heading.level <= 3)
    .filter((heading) => !IGNORE_PATTERN.test(heading.text))
    .map((heading) => heading.text)
    .filter((text, index, list) => text.length >= 2 && list.indexOf(text) === index)
    .slice(0, 6)

  const moduleNames =
    moduleHeadings.length > 0
      ? moduleHeadings
      : outline.tables.length > 0 || outline.forms.length > 0
        ? ['核心业务管理']
        : ['原型工作台']

  moduleNames.forEach((name, index) => {
    const moduleRef = `module-${index + 1}`
    const matched = findEvidence(blocks, name, `模块标题：${name}`) ?? docEvidence
    collections.modules.push(
      createEntry(name, `从原始文档识别出的功能模块「${name}」，后续页面与交互均归属于该模块。`, [matched], {
        moduleRef,
        confidence: moduleHeadings.length > 0 ? 0.9 : 0.68,
        status: moduleHeadings.length > 0 ? 'confirmed' : 'needs_confirmation',
      }),
    )

    const pageRef = `page-${index + 1}`
    collections.pages.push(
      createEntry(
        `${name}${/管理|工作台|看板|列表/.test(name) ? '' : '管理页'}`,
        `承载「${name}」模块的主要操作，包含信息展示区、筛选区与主操作区。`,
        [matched],
        {
          moduleRef,
          pageRef,
          confidence: moduleHeadings.length > 0 ? 0.84 : 0.64,
          status: moduleHeadings.length > 0 ? 'confirmed' : 'needs_confirmation',
        },
      ),
    )
  })

  const primaryPageRef = 'page-1'
  const layoutHints: string[] = []
  if (outline.forms.length > 0) layoutHints.push('表单录入区')
  if (outline.tables.length > 0) layoutHints.push('数据表格区')
  if (outline.buttons.length > 0) layoutHints.push('主操作区')
  if (outline.headings.length > 0) layoutHints.push('标题与说明区')
  collections.layouts.push(
    createEntry(
      layoutHints.length > 0 ? layoutHints.join(' + ') : '标准内容区 + 操作区',
      `页面采用${layoutHints.length > 0 ? layoutHints.join('、') : '标准内容与操作分区'}的布局，具体栅格与断点由原型编辑器继续调整。`,
      [docEvidence],
      {
        pageRef: primaryPageRef,
        confidence: 0.72,
        status: outline.tables.length > 0 || outline.forms.length > 0 ? 'confirmed' : 'needs_confirmation',
      },
    ),
  )

  outline.tables.forEach((table, index) => {
    collections.elements.push(
      createEntry(
        `表格：${table.caption}`,
        `展示${table.caption}，共 ${table.columns.length} 个字段、${table.rowCount} 行原始数据。`,
        [fallbackEvidence(outline, `表格：${table.caption}`)],
        {
          pageRef: primaryPageRef,
          elementRef: `element-table-${index + 1}`,
          confidence: 0.9,
        },
      ),
    )
    if (table.columns.length === 0) {
      collections.questions.push(
        createEntry('表格字段未识别', `表格「${table.caption}」没有明确表头，需要确认展示字段与字段顺序。`, [docEvidence], {
          pageRef: primaryPageRef,
          status: 'needs_confirmation',
          confidence: 0.5,
        }),
      )
    }
    table.columns.forEach((column) => {
      const fieldEvidence = findEvidence(blocks, column, `表格字段：${table.caption}.${column}`) ?? docEvidence
      collections.tableFields.push(
        createEntry(
          `${table.caption} · ${column}`,
          `表格「${table.caption}」中的字段「${column}」，需要在原型表格中保留该列。`,
          [fieldEvidence],
          {
            pageRef: primaryPageRef,
            elementRef: `element-table-${index + 1}`,
            confidence: 0.88,
          },
        ),
      )
    })
  })

  outline.forms.forEach((form, index) => {
    collections.elements.push(
      createEntry(
        `表单：${form.label}`,
        `表单包含 ${form.fieldCount} 个输入项：${form.fields.join('、') || '字段待确认'}。`,
        [fallbackEvidence(outline, `表单：${form.label}`)],
        {
          pageRef: primaryPageRef,
          elementRef: `element-form-${index + 1}`,
          confidence: 0.88,
        },
      ),
    )
    form.fields.forEach((field) => {
      const fieldEvidence = findEvidence(blocks, field, `表单字段：${form.label}.${field}`) ?? docEvidence
      collections.formFields.push(
        createEntry(
          `${form.label} · ${field}`,
          `表单字段「${field}」需要配置输入控件、必填状态、格式校验与错误提示。`,
          [fieldEvidence],
          {
            pageRef: primaryPageRef,
            elementRef: `element-form-${index + 1}`,
            confidence: 0.82,
            status: /必填|可选|格式/.test(field) ? 'confirmed' : 'needs_confirmation',
          },
        ),
      )
    })
  })

  outline.images.forEach((image, index) => {
    collections.elements.push(
      createEntry(`图片：${image.alt}`, `原始需求包含图片「${image.alt}」，需在原型或需求说明中保留视觉参考。`, [docEvidence], {
        pageRef: primaryPageRef,
        elementRef: `element-image-${index + 1}`,
        confidence: 0.78,
        status: 'needs_confirmation',
      }),
    )
  })

  outline.buttons.forEach((button, index) => {
    const buttonEvidence = findEvidence(blocks, button.label, `按钮：${button.label}`) ?? docEvidence
    collections.buttons.push(
      createEntry(`按钮操作：${button.label}`, `用户可触发「${button.label}」操作。`, [buttonEvidence], {
        pageRef: primaryPageRef,
        elementRef: `element-button-${index + 1}`,
        confidence: 0.9,
      }),
    )

    const inferred = inferAction(button.label)
    collections.interactions.push(
      createEntry(
        `点击「${button.label}」`,
        inferred.action,
        [buttonEvidence],
        {
          pageRef: primaryPageRef,
          elementRef: `element-button-${index + 1}`,
          confidence: inferred.confidence,
          status: inferred.matched ? 'confirmed' : 'needs_confirmation',
        },
      ),
    )

    if (!inferred.matched) {
      collections.questions.push(
        createEntry(
          `按钮「${button.label}」的目标不明确`,
          `请确认「${button.label}」点击后的目标页面、弹窗、状态变化及失败提示。`,
          [buttonEvidence],
          {
            pageRef: primaryPageRef,
            elementRef: `element-button-${index + 1}`,
            confidence: 0.45,
            status: 'needs_confirmation',
          },
        ),
      )
    }
  })

  const sentences = [...outline.textBlocks, ...outline.lists.flatMap((list) => list.sample)]
  const ruleCandidates = sentences
    .filter((text) => RULE_PATTERN.test(text) && !BACKGROUND_PATTERN.test(text))
    .filter((text, index, list) => list.indexOf(text) === index)
    .slice(0, 18)

  ruleCandidates.forEach((rule) => {
    const ruleEvidence = findEvidence(blocks, rule.slice(0, 16), '业务规则来源') ?? docEvidence
    collections.rules.push(
      createEntry(rule.length > 36 ? `${rule.slice(0, 36)}…` : rule, rule, [ruleEvidence], {
        pageRef: primaryPageRef,
        confidence: 0.86,
        status: 'confirmed',
      }),
    )
  })

  const exceptionCandidates = sentences
    .filter((text) => EXCEPTION_PATTERN.test(text))
    .filter((text, index, list) => list.indexOf(text) === index)
    .slice(0, 10)
  exceptionCandidates.forEach((exception) => {
    const exceptionEvidence = findEvidence(blocks, exception.slice(0, 16), '异常情况来源') ?? docEvidence
    collections.exceptions.push(
      createEntry(exception.length > 36 ? `${exception.slice(0, 36)}…` : exception, exception, [exceptionEvidence], {
        pageRef: primaryPageRef,
        confidence: 0.83,
      }),
    )
  })

  outline.links.forEach((link, index) => {
    collections.navigations.push(
      createEntry(
        `跳转到：${link.label}`,
        `点击「${link.label}」后跳转到 ${link.href}。`,
        [findEvidence(blocks, link.label, '链接来源') ?? docEvidence],
        {
          pageRef: primaryPageRef,
          confidence: 0.7,
          status: link.href.startsWith('#') ? 'needs_confirmation' : 'confirmed',
          notes: `目标地址：${link.href}`,
        },
      ),
    )
    if (index >= 7) return
  })

  const explicitQuestions = sentences
    .filter((text) => /待确认|尚未确定|待明确|不确定|是否需要|是否允许/.test(text))
    .filter((text, index, list) => list.indexOf(text) === index)
    .slice(0, 8)
  explicitQuestions.forEach((question) => {
    const questionEvidence = findEvidence(blocks, question.slice(0, 16), '待确认问题来源') ?? docEvidence
    collections.questions.push(
      createEntry(
        question.length > 36 ? `${question.slice(0, 36)}…` : question,
        question,
        [questionEvidence],
        {
          pageRef: primaryPageRef,
          status: 'needs_confirmation',
          confidence: 0.55,
        },
      ),
    )
  })

  if (collections.rules.length === 0) {
    collections.questions.push(
      createEntry(
        '尚未发现明确业务规则',
        '原始文档中没有识别到带约束词的业务规则。请确认是否存在权限、校验、状态流转或计算规则需要补充。',
        [docEvidence],
        {
          pageRef: primaryPageRef,
          status: 'needs_confirmation',
          confidence: 0.42,
        },
      ),
    )
  }

  if (collections.buttons.length === 0) {
    collections.questions.push(
      createEntry(
        '尚未发现明确操作入口',
        '原始文档没有标准 button 元素。请确认页面中的点击入口、提交方式及导航动作。',
        [docEvidence],
        {
          pageRef: primaryPageRef,
          status: 'needs_confirmation',
          confidence: 0.45,
        },
      ),
    )
  }

  const duplicateCount = outline.textBlocks.length - new Set(outline.textBlocks.map((text) => clean(text))).size
  const ignoredHeadings = outline.headings.filter((heading) => IGNORE_PATTERN.test(heading.text)).length
  const backgroundCount = outline.textBlocks.filter((text) => BACKGROUND_PATTERN.test(text) || text.length > 500).length

  return {
    version: 1,
    projectInfo: {
      name: outline.title,
      summary: outline.summary,
      goals: [
        ...collections.modules.slice(0, 2).map((item) => `支持${item.title}相关操作`),
        ...collections.buttons.slice(0, 2).map((item) => `提供${item.title.replace('按钮操作：', '')}入口`),
      ].slice(0, 4),
    },
    collections,
    filteredOut: [
      { reason: '重复描述', count: Math.max(0, duplicateCount) },
      { reason: '无意义背景与冗长总结', count: backgroundCount + ignoredHeadings },
      { reason: 'AI 自我分析与无关技术建议', count: 0 },
    ],
    generatedAt: new Date().toISOString(),
    generator: 'local',
  }
}

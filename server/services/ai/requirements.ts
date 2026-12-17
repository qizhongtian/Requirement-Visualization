import type {
  DocumentEvidenceBlock,
  DocumentOutline,
  RequirementCollection,
  RequirementEntry,
  SourceEvidence,
  StructuredRequirementSet,
} from '../../../shared/types/studio'
import { requirementsAiSchema } from '../../../shared/schemas/studio'
import { generateStructured, getAiRuntimeConfig } from './client'
import { buildLocalRequirements } from './local-requirements'

export interface ExtractRequirementsResult {
  requirements: StructuredRequirementSet
  usedAi: boolean
  warning?: string
}

function findGroundBlock(outline: DocumentOutline, quote: string, title: string): DocumentEvidenceBlock | null {
  const needle = quote.trim().slice(0, 28).toLowerCase()
  if (needle) {
    const exact = outline.evidenceBlocks.find((block) => block.text.toLowerCase().includes(needle))
    if (exact) return exact
  }
  const titleNeedle = title.trim().slice(0, 12).toLowerCase()
  if (titleNeedle) {
    const byTitle = outline.evidenceBlocks.find((block) => block.text.toLowerCase().includes(titleNeedle))
    if (byTitle) return byTitle
  }
  return outline.evidenceBlocks[0] ?? null
}

function groundEntry(entry: RequirementEntry, outline: DocumentOutline): RequirementEntry {
  const evidence: SourceEvidence[] = []
  for (const item of entry.evidence) {
    const candidateBlock =
      typeof item.blockIndex === 'number'
        ? outline.evidenceBlocks.find((block) => block.blockIndex === item.blockIndex)
        : undefined
    const quoteMatches = candidateBlock && candidateBlock.text.toLowerCase().includes(item.quote.slice(0, 20).toLowerCase())
    if (candidateBlock && quoteMatches) {
      evidence.push({
        label: item.label || `原始文档 · ${candidateBlock.tag} #${candidateBlock.blockIndex}`,
        selector: candidateBlock.selector,
        quote: candidateBlock.text.slice(0, 280),
        blockIndex: candidateBlock.blockIndex,
      })
      continue
    }
    const grounded = findGroundBlock(outline, item.quote, entry.title)
    if (grounded) {
      evidence.push({
        label: item.label || `原始文档 · ${grounded.tag} #${grounded.blockIndex}`,
        selector: grounded.selector,
        quote: grounded.text.slice(0, 280),
        blockIndex: grounded.blockIndex,
      })
    }
  }

  if (evidence.length === 0) {
    const fallback = outline.evidenceBlocks[0]
    if (fallback) {
      evidence.push({
        label: `原始文档 · ${fallback.tag} #${fallback.blockIndex}`,
        selector: fallback.selector,
        quote: fallback.text.slice(0, 280),
        blockIndex: fallback.blockIndex,
      })
    } else {
      evidence.push({
        label: '原始文档',
        quote: outline.summary || outline.title,
        blockIndex: 0,
      })
    }
  }

  return {
    ...entry,
    id: crypto.randomUUID(),
    title: entry.title.trim().slice(0, 120) || '未命名需求',
    description: entry.description.trim().slice(0, 800),
    evidence,
    confidence: Math.max(0, Math.min(1, entry.confidence)),
    status: entry.status === 'confirmed' ? 'confirmed' : 'needs_confirmation',
  }
}

function dedupeEntries(entries: RequirementEntry[], outline: DocumentOutline): RequirementEntry[] {
  const seen = new Set<string>()
  const output: RequirementEntry[] = []
  for (const raw of entries) {
    const entry = groundEntry(raw, outline)
    const key = `${entry.title.toLowerCase()}::${entry.description.toLowerCase()}`
    if (seen.has(key)) continue
    if (!entry.title.trim() && !entry.description.trim()) continue
    seen.add(key)
    output.push(entry)
  }
  return output
}

function normalizeCollections(
  collections: RequirementCollection,
  outline: DocumentOutline,
): RequirementCollection {
  return {
    modules: dedupeEntries(collections.modules, outline),
    pages: dedupeEntries(collections.pages, outline),
    layouts: dedupeEntries(collections.layouts, outline),
    elements: dedupeEntries(collections.elements, outline),
    tableFields: dedupeEntries(collections.tableFields, outline),
    formFields: dedupeEntries(collections.formFields, outline),
    buttons: dedupeEntries(collections.buttons, outline),
    rules: dedupeEntries(collections.rules, outline),
    interactions: dedupeEntries(collections.interactions, outline),
    navigations: dedupeEntries(collections.navigations, outline),
    exceptions: dedupeEntries(collections.exceptions, outline),
    questions: dedupeEntries(
      collections.questions.map((question) => ({ ...question, status: 'needs_confirmation' as const })),
      outline,
    ),
  }
}

const SYSTEM_PROMPT = `你是资深产品需求分析师。你的任务是把原始 HTML 需求文档转换为严格的结构化 JSON，供原型生成器消费。

必须遵守：
1. 只提取文档中明确存在或可以可靠推断的信息，禁止补充未经文档支持的业务规则、字段、权限、校验或状态。
2. 每一条需求必须提供至少一条 evidence，引用给定 outline.evidenceBlocks 中真实存在的 blockIndex、selector 和原文 quote。禁止编造引用。
3. 无法确定的内容必须放入 questions，并将 status 设为 needs_confirmation；能由文档直接证明的内容才可设为 confirmed。
4. 过滤重复描述、无意义背景介绍、冗长总结、AI 自我分析和无关技术建议，并在 filteredOut 中统计数量。
5. buttons 提取所有操作入口；interactions 描述点击后的行为，目标不明确时 confidence 降低并在 questions 中提问。
6. tableFields 和 formFields 按字段逐项输出，尽量保留所属表格/表单上下文。
7. 页面、模块、布局、元素、规则、交互、跳转、异常情况必须全部覆盖；没有发现时返回空数组，不要编造。
8. 所有标题和说明使用简洁的中文，不输出 Markdown，只输出符合指定 JSON Schema 的 JSON 对象。`

export async function extractRequirementsFromOutline(outline: DocumentOutline): Promise<ExtractRequirementsResult> {
  const localFallback = buildLocalRequirements(outline)
  if (!getAiRuntimeConfig()) {
    return {
      requirements: localFallback,
      usedAi: false,
      warning: '未配置服务端 AI_API_KEY，已使用本地需求解析引擎完成结构化提取。',
    }
  }

  const compactOutline = {
    title: outline.title,
    summary: outline.summary,
    headings: outline.headings.slice(0, 40),
    tables: outline.tables.slice(0, 16),
    forms: outline.forms.slice(0, 16),
    buttons: outline.buttons.slice(0, 40),
    links: outline.links.slice(0, 30),
    lists: outline.lists.slice(0, 16),
    images: outline.images.slice(0, 16),
    evidenceBlocks: outline.evidenceBlocks.slice(0, 80),
  }

  try {
    const result = await generateStructured({
      schema: requirementsAiSchema,
      schemaName: 'prototype_requirements',
      schemaDescription: '从 HTML 需求文档提取的结构化需求集合，每条需求都带原始文档证据。',
      system: SYSTEM_PROMPT,
      user: `请解析以下 HTML 需求文档摘要与证据块，并返回结构化需求 JSON：\n\n${JSON.stringify(compactOutline, null, 2)}`,
    })

    const normalized: StructuredRequirementSet = {
      version: result.data.version || 1,
      projectInfo: {
        name: result.data.projectInfo.name.trim() || outline.title,
        summary: result.data.projectInfo.summary.trim() || outline.summary,
        goals: [...new Set(result.data.projectInfo.goals.map((goal) => goal.trim()).filter(Boolean))].slice(0, 8),
      },
      collections: normalizeCollections(result.data.collections, outline),
      filteredOut: result.data.filteredOut,
      generatedAt: new Date().toISOString(),
      generator: result.provider,
    }
    return { requirements: normalized, usedAi: true }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    return {
      requirements: localFallback,
      usedAi: false,
      warning: `AI 解析失败，已自动降级到本地解析引擎：${message.slice(0, 180)}`,
    }
  }
}

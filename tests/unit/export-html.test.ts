import { describe, expect, it } from 'vitest'
import type { ProjectSnapshot, StructuredRequirementSet } from '../../shared/types/studio'
import { createEmptyRequirements } from '../../shared/utils/studio'
import { buildLocalRequirements } from '../../server/services/ai/local-requirements'
import { parseHtmlDocument } from '../../server/services/html/parser'
import { generatePrototypeFromRequirements } from '../../server/services/prototype/generator'
import { buildAnnotationsExport, buildInteractivePrototypeHtml, buildRequirementJsonExport } from '../../server/services/export/html'

const HTML = `<!doctype html><html><head><title>导出测试</title></head><body>
  <h1>导出测试</h1><h2>订单管理</h2>
  <p>订单列表必须按创建时间倒序。</p>
  <table><caption>订单</caption><thead><tr><th>编号</th><th>状态</th></tr></thead><tbody><tr><td>1</td><td>待处理</td></tr></tbody></table>
  <button type="button">查询</button><button type="button">导出</button>
</body></html>`

function createProject(): ProjectSnapshot {
  const requirements: StructuredRequirementSet = buildLocalRequirements(parseHtmlDocument(HTML))
  const pages = generatePrototypeFromRequirements('11111111-1111-4111-8111-111111111111', requirements)
  const now = new Date().toISOString()
  return {
    id: '11111111-1111-4111-8111-111111111111',
    ownerId: '22222222-2222-4222-8222-222222222222',
    name: '导出测试项目 <script>alert(1)</script>',
    description: '测试导出安全',
    status: 'prototype_ready',
    currentPhase: 'annotations',
    tags: ['测试'],
    accent: 'ember',
    createdAt: now,
    updatedAt: now,
    lastEditedAt: now,
    settings: { gridSize: 8, showAnnotations: true, autoSave: true, canvasBackground: 'paper' },
    sourceDocuments: [],
    requirements,
    pages: pages.pages,
    interactions: pages.interactions,
    annotations: [],
    flows: pages.flows,
    versions: [],
    assets: [],
    share: { enabled: false },
  }
}

describe('export generators', () => {
  it('builds a self-contained interactive HTML and escapes project content', () => {
    const html = buildInteractivePrototypeHtml(createProject())
    expect(html).toContain('<!doctype html>')
    expect(html).toContain('xp-runtime-data')
    expect(html).toContain('交互原型')
    expect(html).toContain('data-interaction')
    expect(html).not.toContain('<script>alert(1)</script>')
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;')
  })

  it('builds requirement JSON and annotation exports', () => {
    const project = createProject()
    const requirementExport = buildRequirementJsonExport(project)
    expect(requirementExport.project.name).toContain('导出测试项目')
    expect(requirementExport.requirements.collections.buttons.length).toBeGreaterThan(0)
    expect(requirementExport.prototype.pages.length).toBe(project.pages.length)

    const annotationExport = buildAnnotationsExport(project)
    expect(annotationExport.annotations).toEqual([])
  })

  it('keeps empty requirements schema shape', () => {
    const empty = createEmptyRequirements()
    expect(empty.collections.questions).toEqual([])
    expect(empty.version).toBe(1)
  })
})

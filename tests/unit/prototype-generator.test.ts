import { describe, expect, it } from 'vitest'
import { buildLocalRequirements } from '../../server/services/ai/local-requirements'
import { parseHtmlDocument } from '../../server/services/html/parser'
import { generatePrototypeFromRequirements } from '../../server/services/prototype/generator'

const HTML = `<!doctype html>
<html>
<head><title>订单管理需求</title></head>
<body>
  <h1>订单管理</h1>
  <h2>订单列表</h2>
  <p>订单列表必须按创建时间倒序，每页最多 20 条。</p>
  <table>
    <caption>订单列表</caption>
    <thead><tr><th>订单编号</th><th>客户名称</th><th>订单金额</th><th>状态</th></tr></thead>
    <tbody><tr><td>SO-1</td><td>澄明科技</td><td>1200</td><td>待审核</td></tr></tbody>
  </table>
  <form aria-label="新建订单">
    <label>客户名称</label><input name="customer" />
    <label>备注</label><textarea name="remark"></textarea>
    <button type="button">提交</button>
  </form>
  <button type="button">查询</button>
  <button type="button">导出订单</button>
  <button type="button">查看详情</button>
</body>
</html>`

describe('prototype generator', () => {
  const requirements = buildLocalRequirements(parseHtmlDocument(HTML))
  const prototype = generatePrototypeFromRequirements('11111111-1111-4111-8111-111111111111', requirements)

  it('generates renderable pages with normalized relative layout', () => {
    expect(prototype.pages.length).toBeGreaterThan(0)
    const page = prototype.pages[0]
    expect(page).toBeDefined()
    expect(page?.width).toBe(1280)
    expect(page?.height).toBe(900)
    expect(page?.elements.some((element) => element.type === 'navigation')).toBe(true)
    expect(page?.elements.some((element) => element.type === 'data-table')).toBe(true)
    expect(page?.elements.some((element) => element.type === 'modal')).toBe(true)
    expect(page?.elements.some((element) => element.type === 'drawer')).toBe(true)
    for (const element of page?.elements ?? []) {
      expect(element.layout.x).toBeGreaterThanOrEqual(0)
      expect(element.layout.y).toBeGreaterThanOrEqual(0)
      expect(element.layout.width).toBeGreaterThan(0)
    }
  })

  it('generates structured interactions linked to elements', () => {
    const types = new Set(prototype.interactions.map((interaction) => interaction.type))
    expect(types.has('open-modal')).toBe(true)
    expect(types.has('table-row-action')).toBe(true)
    expect(types.has('submit-form')).toBe(true)
    expect(types.has('show-message')).toBe(true)
    const elementIds = new Set(prototype.pages.flatMap((page) => page.elements.map((element) => element.id)))
    expect(prototype.interactions.every((interaction) => elementIds.has(interaction.elementId))).toBe(true)
  })

  it('generates four linked business flows with valid mermaid', () => {
    expect(prototype.flows).toHaveLength(4)
    expect(prototype.flows.map((flow) => flow.kind).sort()).toEqual(['business', 'navigation', 'state', 'user_action'])
    for (const flow of prototype.flows) {
      expect(/^flowchart (LR|TD)/.test(flow.mermaid)).toBe(true)
      expect(flow.nodes.length).toBeGreaterThan(0)
    }
    const business = prototype.flows.find((flow) => flow.kind === 'business')
    expect(business?.nodes.some((node) => node.pageId === prototype.pages[0]?.id)).toBe(true)
  })
})

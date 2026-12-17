import { describe, expect, it } from 'vitest'
import { structuredRequirementsSchema } from '../../shared/schemas/studio'
import { parseHtmlDocument } from '../../server/services/html/parser'
import { buildLocalRequirements } from '../../server/services/ai/local-requirements'
import { flattenRequirements } from '../../shared/utils/studio'

const REQUIREMENT_HTML = `<!doctype html>
<html>
<head><title>库存协同需求</title></head>
<body>
  <h1>库存协同需求</h1>
  <p>本项目旨在提升仓储效率。随着业务发展，需要统一管理库存。</p>
  <section>
    <h2>库存管理</h2>
    <p>库存低于安全库存时必须高亮预警。订单取消时自动释放锁定库存。</p>
    <p>导出最多 5000 条，超过限制时提示缩小筛选范围。</p>
    <table>
      <caption>库存列表</caption>
      <thead><tr><th>商品编号</th><th>可用库存</th><th>状态</th></tr></thead>
      <tbody><tr><td>SKU-1</td><td>36</td><td>正常</td></tr></tbody>
    </table>
    <form aria-label="库存调整">
      <label>调整数量</label><input name="quantity" type="number" />
      <label>调整原因</label><textarea name="reason"></textarea>
      <button type="button">提交调整</button>
    </form>
    <button type="button">同步库存</button>
    <button type="button">批量导出</button>
    <p>如果接口超时，页面应提示“数据加载失败，请稍后重试”。</p>
    <p>同步库存失败时保留上一次成功数据，并显示失败原因。</p>
    <p>待确认：库存同步频率尚未确定。</p>
  </section>
</body>
</html>`

describe('local requirement extraction', () => {
  it('produces schema-valid structured requirements with evidence for every entry', () => {
    const outline = parseHtmlDocument(REQUIREMENT_HTML)
    const requirements = buildLocalRequirements(outline)
    expect(() => structuredRequirementsSchema.parse(requirements)).not.toThrow()

    const flattened = flattenRequirements(requirements)
    expect(flattened.length).toBeGreaterThan(8)
    expect(flattened.every((item) => item.evidence.length > 0)).toBe(true)
    expect(flattened.every((item) => item.evidence.every((evidence) => evidence.quote.length > 0))).toBe(true)
  })

  it('extracts modules, fields, rules, interactions and exceptions', () => {
    const requirements = buildLocalRequirements(parseHtmlDocument(REQUIREMENT_HTML))
    expect(requirements.collections.modules.some((item) => item.title === '库存管理')).toBe(true)
    expect(requirements.collections.tableFields.some((item) => item.title.includes('可用库存'))).toBe(true)
    expect(requirements.collections.formFields.some((item) => item.title.includes('调整数量'))).toBe(true)
    expect(requirements.collections.buttons.length).toBeGreaterThanOrEqual(3)
    expect(requirements.collections.rules.some((item) => item.description.includes('安全库存'))).toBe(true)
    expect(requirements.collections.exceptions.some((item) => item.description.includes('接口超时'))).toBe(true)
    expect(requirements.collections.questions.some((item) => item.description.includes('同步频率'))).toBe(true)
  })

  it('marks unknown button behavior as needing confirmation instead of inventing rules', () => {
    const requirements = buildLocalRequirements(parseHtmlDocument(REQUIREMENT_HTML))
    const syncInteraction = requirements.collections.interactions.find((item) => item.title.includes('同步库存'))
    expect(syncInteraction).toBeDefined()
    expect(syncInteraction?.status).toBe('needs_confirmation')
    expect(requirements.collections.questions.some((item) => item.title.includes('同步库存'))).toBe(true)
  })
})

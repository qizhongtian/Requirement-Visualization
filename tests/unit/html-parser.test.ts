import { describe, expect, it } from 'vitest'
import { parseHtmlDocument, sanitizeHtmlForPreview } from '../../server/services/html/parser'

const UNSAFE_HTML = `<!doctype html>
<html>
<head>
  <title>售后工单需求</title>
  <script>window.__xss = true</script>
</head>
<body>
  <h1>售后工单管理</h1>
  <h2>工单列表</h2>
  <p>工单列表必须按创建时间倒序，每页最多 20 条。</p>
  <form aria-label="工单筛选">
    <label>工单编号</label><input name="ticketNo" placeholder="输入工单编号" onfocus="alert(1)">
    <label>工单状态</label><select name="status"><option>待处理</option></select>
    <button type="button">查询</button>
  </form>
  <table>
    <caption>工单列表</caption>
    <thead><tr><th>工单编号</th><th>客户</th><th>状态</th></tr></thead>
    <tbody><tr><td>T-001</td><td>澄明科技</td><td>待处理</td></tr></tbody>
  </table>
  <button type="button">新建工单</button>
  <a href="javascript:alert(1)">恶意链接</a>
  <img src="x" onerror="alert(1)" alt="流程图" />
  <iframe src="https://evil.example"></iframe>
</body>
</html>`

describe('HTML parser and sanitizer', () => {
  it('extracts headings, forms, tables, buttons and safe links', () => {
    const outline = parseHtmlDocument(UNSAFE_HTML)
    expect(outline.title).toBe('售后工单需求')
    expect(outline.headings.some((heading) => heading.text === '售后工单管理')).toBe(true)
    expect(outline.forms).toHaveLength(1)
    expect(outline.forms[0]?.fields).toContain('工单编号')
    expect(outline.tables).toHaveLength(1)
    expect(outline.tables[0]?.columns).toEqual(['工单编号', '客户', '状态'])
    expect(outline.buttons.map((button) => button.label)).toEqual(['查询', '新建工单'])
    expect(outline.links).toHaveLength(0)
    expect(outline.images).toHaveLength(1)
    expect(outline.evidenceBlocks.length).toBeGreaterThan(2)
  })

  it('strips scripts, event handlers, iframes and javascript URLs for preview', () => {
    const preview = sanitizeHtmlForPreview(UNSAFE_HTML)
    expect(preview).not.toContain('<script')
    expect(preview).not.toContain('window.__xss')
    expect(preview).not.toContain('onerror')
    expect(preview).not.toContain('onfocus')
    expect(preview).not.toContain('javascript:')
    expect(preview).not.toContain('<iframe')
    expect(preview).toContain('Content-Security-Policy')
    expect(preview).toContain('sandbox')
  })
})

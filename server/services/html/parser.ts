import * as cheerio from 'cheerio'
import sanitizeHtml from 'sanitize-html'
import type {
  DocumentEvidenceBlock,
  DocumentOutline,
} from '../../../shared/types/studio'

const PREVIEW_STYLES = `
  :root { color-scheme: light; }
  * { box-sizing: border-box; }
  body { margin: 0; padding: 28px; color: #1d1d1b; background: #fbfaf7; font-family: "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif; line-height: 1.55; }
  h1, h2, h3, h4 { line-height: 1.2; color: #151513; margin: 1.2em 0 .5em; }
  h1 { font-size: 28px; letter-spacing: -.02em; }
  h2 { font-size: 21px; }
  h3 { font-size: 17px; }
  p, li { max-width: 78ch; }
  table { width: 100%; border-collapse: collapse; margin: 16px 0; font-size: 13px; background: #fff; }
  th, td { border: 1px solid #e4e1d9; padding: 9px 11px; text-align: left; vertical-align: top; }
  th { background: #f2f0ea; font-weight: 650; }
  form { padding: 16px; border: 1px solid #e4e1d9; border-radius: 10px; background: #fff; margin: 16px 0; }
  label { display: block; margin: 10px 0 5px; font-size: 13px; font-weight: 600; }
  input, select, textarea, button { font: inherit; }
  input, select, textarea { width: 100%; border: 1px solid #d9d5ca; border-radius: 6px; padding: 8px 10px; background: #fff; }
  button { border: 0; border-radius: 6px; padding: 8px 13px; background: #1d1d1b; color: #fff; cursor: pointer; }
  img { max-width: 100%; height: auto; border-radius: 8px; }
  a { color: #b84225; }
  pre, code { background: #f2f0ea; border-radius: 5px; }
  pre { padding: 12px; overflow: auto; }
  .void-preview-note { margin: 0 0 20px; padding: 10px 12px; border: 1px solid #ead8c8; background: #fff8f2; color: #7b4a2f; border-radius: 8px; font-size: 12px; }
`

const ALLOWED_TAGS = [
  'main', 'header', 'footer', 'nav', 'aside',
  'section', 'article', 'div', 'span', 'p', 'br', 'hr', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  'ul', 'ol', 'li', 'dl', 'dt', 'dd', 'table', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td',
  'caption', 'form', 'fieldset', 'legend', 'label', 'input', 'select', 'option', 'textarea',
  'button', 'img', 'figure', 'figcaption', 'a', 'strong', 'b', 'em', 'i', 'u', 'code', 'pre',
  'blockquote', 'details', 'summary',
]

export function sanitizeHtmlForPreview(rawHtml: string): string {
  const sanitized = sanitizeHtml(rawHtml, {
    allowedTags: ALLOWED_TAGS,
    allowedAttributes: {
      '*': ['class', 'id', 'title', 'role', 'aria-label'],
      a: ['href', 'target', 'rel'],
      img: ['src', 'alt', 'width', 'height'],
      input: ['type', 'name', 'value', 'placeholder', 'disabled', 'checked', 'readonly', 'required', 'min', 'max', 'step'],
      select: ['name', 'disabled', 'required'],
      option: ['value', 'selected', 'disabled'],
      textarea: ['name', 'placeholder', 'disabled', 'readonly', 'required', 'rows', 'cols'],
      button: ['type', 'name', 'value', 'disabled'],
      th: ['colspan', 'rowspan'],
      td: ['colspan', 'rowspan'],
      label: ['for'],
    },
    allowedSchemes: ['http', 'https', 'mailto', 'tel'],
    allowedSchemesByTag: {
      img: ['http', 'https', 'data'],
    },
    allowProtocolRelative: false,
    disallowedTagsMode: 'discard',
    transformTags: {
      a: (tagName, attribs) => ({
        tagName,
        attribs: {
          ...attribs,
          rel: 'noreferrer noopener',
          target: '_blank',
        },
      }),
    },
  })

  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data: https: http:; style-src 'unsafe-inline'; font-src data:; base-uri 'none'; form-action 'none'">
  <style>${PREVIEW_STYLES}</style>
</head>
<body>
  <div class="void-preview-note">安全预览：原始 HTML 已独立保存，脚本、事件处理器、iframe 与外部表单提交均由 sandbox 隔离。</div>
  ${sanitized}
</body>
</html>`
}

function cleanText(value: string): string {
  return value.replace(/\s+/g, ' ').trim()
}

function selectorFor(index: number, tag: string, id?: string): string {
  if (id && /^[A-Za-z][\w:-]*$/.test(id)) return `#${id}`
  return `${tag}:nth-of-type(${index + 1})`
}

export function parseHtmlDocument(rawHtml: string): DocumentOutline {
  const $ = cheerio.load(rawHtml)
  $('script, style, noscript, template, iframe, object, embed').remove()

  const title = cleanText($('title').first().text()) || cleanText($('h1').first().text()) || '未命名需求文档'
  const headings: DocumentOutline['headings'] = []
  $('h1, h2, h3, h4, h5, h6').each((index, element) => {
    const el = $(element)
    const text = cleanText(el.text())
    if (!text) return
    const tag = (element as { tagName?: string }).tagName?.toLowerCase() ?? 'h2'
    headings.push({
      level: Number(tag.slice(1)) || 2,
      text: text.slice(0, 180),
      selector: selectorFor(index, tag, el.attr('id')),
    })
  })

  const images: DocumentOutline['images'] = []
  $('img').each((_index, element) => {
    const el = $(element)
    const src = el.attr('src')?.trim() ?? ''
    if (!src || src.toLowerCase().startsWith('javascript:')) return
    images.push({ alt: cleanText(el.attr('alt') ?? '') || '未命名图片', src: src.slice(0, 500) })
  })

  const tables: DocumentOutline['tables'] = []
  $('table').each((index, element) => {
    const el = $(element)
    const firstRow = el.find('tr').first()
    const headerCells = firstRow.find('th')
    const sourceCells = headerCells.length > 0 ? headerCells : firstRow.find('td')
    const columns = sourceCells
      .map((_i, cell) => cleanText($(cell).text()))
      .get()
      .filter(Boolean)
      .slice(0, 24)
    tables.push({
      caption: cleanText(el.find('caption').first().text()) || cleanText(el.prev('h1,h2,h3,h4').text()) || `数据表格 ${index + 1}`,
      columns,
      rowCount: Math.max(0, el.find('tr').length - (headerCells.length > 0 ? 1 : 0)),
      selector: selectorFor(index, 'table', el.attr('id')),
    })
  })

  const lists: DocumentOutline['lists'] = []
  $('ul, ol').each((_index, element) => {
    const el = $(element)
    const items = el
      .find('li')
      .map((_i, item) => cleanText($(item).text()))
      .get()
      .filter(Boolean)
    if (items.length === 0) return
    lists.push({
      type: el.is('ol') ? 'ordered' : 'unordered',
      count: items.length,
      sample: items.slice(0, 4).map((item) => item.slice(0, 160)),
    })
  })

  const forms: DocumentOutline['forms'] = []
  $('form').each((index, element) => {
    const el = $(element)
    const fields = el
      .find('input, select, textarea')
      .filter((_i, field) => !['hidden', 'submit', 'button', 'reset'].includes(($(field).attr('type') ?? '').toLowerCase()))
      .map((_i, field) => {
        const item = $(field)
        const inputId = item.attr('id')
        const explicitLabel = inputId
          ? el.find(`label[for="${inputId.replaceAll('"', '\\"')}"]`).first().text()
          : ''
        const wrappedLabel = item.closest('label').text()
        const siblingLabel = item.prev('label').text()
        const candidates = [
          item.attr('aria-label'),
          explicitLabel,
          wrappedLabel,
          siblingLabel,
          item.attr('placeholder'),
          item.attr('name'),
          item.attr('type'),
        ]
        return cleanText(candidates.find((candidate) => candidate && candidate.trim()) ?? '')
      })
      .get()
      .filter(Boolean)
    const uniqueFields = [...new Set(fields)].slice(0, 30)
    forms.push({
      label: cleanText(el.attr('aria-label') ?? el.attr('name') ?? '') || `表单 ${index + 1}`,
      fieldCount: uniqueFields.length,
      fields: uniqueFields,
      selector: selectorFor(index, 'form', el.attr('id')),
    })
  })

  const buttons: DocumentOutline['buttons'] = []
  $('button, input[type="submit"], input[type="button"]').each((index, element) => {
    const el = $(element)
    const label = cleanText(el.text() || el.attr('value') || el.attr('aria-label') || '')
    if (!label) return
    buttons.push({
      label: label.slice(0, 80),
      selector: selectorFor(index, element.tagName?.toLowerCase() ?? 'button', el.attr('id')),
    })
  })

  const links: DocumentOutline['links'] = []
  $('a[href]').each((_index, element) => {
    const el = $(element)
    const href = el.attr('href')?.trim() ?? ''
    if (!href || href.toLowerCase().startsWith('javascript:')) return
    const label = cleanText(el.text()) || href
    links.push({ label: label.slice(0, 100), href: href.slice(0, 500) })
  })

  const textBlocks: string[] = []
  $('p, li, blockquote, td, dd').each((_index, element) => {
    const text = cleanText($(element).text())
    if (text.length < 8 || text.length > 900) return
    if (!textBlocks.includes(text)) textBlocks.push(text.slice(0, 320))
  })

  const evidenceBlocks: DocumentEvidenceBlock[] = []
  $('h1, h2, h3, h4, h5, h6, p, li, button, label, table, form, section, article').each((_index, element) => {
    if (evidenceBlocks.length >= 100) return false
    const el = $(element)
    const text = cleanText(el.text())
    if (!text) return
    const tag = element.tagName?.toLowerCase() ?? 'div'
    evidenceBlocks.push({
      blockIndex: evidenceBlocks.length + 1,
      selector: selectorFor(evidenceBlocks.length, tag, el.attr('id')),
      tag,
      text: text.slice(0, 500),
      htmlExcerpt: ($.html(element) ?? '').slice(0, 700),
    })
    return
  })

  const summaryParts = textBlocks.slice(0, 2)
  const summary = cleanText(summaryParts.join(' ')) || `${title} 的原始需求文档`

  return {
    title,
    summary: summary.slice(0, 360),
    headings,
    images,
    tables,
    lists,
    forms,
    buttons,
    links,
    textBlocks: textBlocks.slice(0, 80),
    evidenceBlocks,
  }
}

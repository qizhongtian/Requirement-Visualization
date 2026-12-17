import type {
  ElementProps,
  ProjectSnapshot,
  PrototypeAnnotation,
  PrototypeElement,
  PrototypeInteraction,
  PrototypePage,
} from '../../../shared/types/studio'
import { ANNOTATION_TYPE_LABELS, ELEMENT_TYPE_LABELS } from '../../../shared/utils/studio'

export interface HtmlExportOptions {
  print?: boolean
  includeAnnotations?: boolean
}

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

function safeJson(value: unknown): string {
  return JSON.stringify(value).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026')
}

function statusTone(value: string): string {
  if (/完成|通过|正常|启用|已确认/.test(value)) return 'good'
  if (/待确认|待处理|待审核|暂停/.test(value)) return 'warn'
  if (/失败|驳回|异常|取消|禁用/.test(value)) return 'bad'
  return 'neutral'
}

function actionButton(action: { label: string; tone?: string; interactionId?: string }): string {
  const tone = action.tone === 'primary' ? 'primary' : action.tone === 'danger' ? 'danger' : 'ghost'
  return `<button type="button" class="xp-btn xp-btn-${tone}" ${
    action.interactionId ? `data-interaction="${escapeHtml(action.interactionId)}"` : ''
  }>${escapeHtml(action.label)}</button>`
}

function renderChart(props: ElementProps): string {
  const data = props.data ?? []
  const max = Math.max(1, ...data.map((point) => point.value))
  const bars = data
    .map((point, index) => {
      const height = Math.max(8, Math.round((point.value / max) * 64))
      const x = 12 + index * 44
      return `<rect x="${x}" y="${92 - height}" width="26" height="${height}" rx="5" fill="${
        index === data.length - 1 ? '#d64b2a' : '#d9d5ca'
      }" /><text x="${x + 13}" y="106" text-anchor="middle" font-size="9" fill="#77736b">${escapeHtml(
        point.label,
      )}</text>`
    })
    .join('')
  return `<div class="xp-chart-head"><div><strong>${escapeHtml(props.title || '趋势')}</strong><span>${escapeHtml(
    props.subtitle || '',
  )}</span></div></div><svg viewBox="0 0 330 112" class="xp-chart-svg" role="img" aria-label="${escapeHtml(
    props.title || '趋势图',
  )}">${bars}</svg>`
}

function renderTable(element: PrototypeElement, pageId: string): string {
  const columns = element.props.columns ?? []
  const rows = element.props.rows ?? []
  const rowAction = element.props.actions?.[0]
  const head = columns
    .map(
      (column) =>
        `<th style="${column.width ? `width:${column.width}px;` : ''}text-align:${column.align ?? 'left'}">${escapeHtml(
          column.title,
        )}</th>`,
    )
    .join('')
  const body = rows
    .map((row, rowIndex) => {
      const cells = columns
        .map((column) => {
          const value = String(row[column.key] ?? '')
          if (column.format === 'status' || /状态/.test(column.title)) {
            return `<td><span class="xp-status xp-status-${statusTone(value)}">${escapeHtml(value)}</span></td>`
          }
          return `<td class="${column.align === 'right' ? 'xp-align-right' : ''}">${escapeHtml(value)}</td>`
        })
        .join('')
      const actionCell =
        rowAction?.interactionId
          ? `<td class="xp-align-right"><button type="button" class="xp-link-btn" data-interaction="${escapeHtml(
              rowAction.interactionId,
            )}" data-row="${rowIndex}">${escapeHtml(rowAction.label)}</button></td>`
          : ''
      return `<tr>${cells}${actionCell}</tr>`
    })
    .join('')
  return `<div class="xp-element xp-panel xp-table-card" data-element-id="${escapeHtml(
    element.id,
  )}" data-page-id="${escapeHtml(pageId)}" style="left:${element.layout.x}px;top:${element.layout.y}px;width:${
    element.layout.width
  }px;${element.layout.height ? `height:${element.layout.height}px;` : ''}z-index:${element.layout.zIndex ?? 1}">
    <div class="xp-panel-head"><div><strong>${escapeHtml(element.props.title || '数据列表')}</strong><span>${escapeHtml(
      element.props.subtitle || '',
    )}</span></div><div class="xp-panel-count">${rows.length} 条记录</div></div>
    <div class="xp-table-scroll"><table class="xp-table"><thead><tr>${head}${
      rowAction ? '<th style="width:100px"></th>' : ''
    }</tr></thead><tbody>${body}</tbody></table></div>
    <div class="xp-pagination"><span>共 ${rows.length} 条</span><div><button type="button" class="xp-page-btn" disabled>上一页</button><button type="button" class="xp-page-btn xp-page-active">1</button><button type="button" class="xp-page-btn" disabled>下一页</button></div></div>
  </div>`
}

function renderElement(element: PrototypeElement, pageId: string): string {
  if (element.layout.hidden && element.type !== 'modal' && element.type !== 'drawer') return ''
  const hiddenClass = element.layout.hidden ? 'xp-hidden' : ''
  const style = `left:${element.layout.x}px;top:${element.layout.y}px;width:${element.layout.width}px;${
    element.layout.height ? `height:${element.layout.height}px;` : ''
  }z-index:${element.layout.zIndex ?? 1}`
  const common = `class="xp-element xp-type-${escapeHtml(element.type)} ${hiddenClass}" data-element-id="${escapeHtml(
    element.id,
  )}" data-page-id="${escapeHtml(pageId)}" data-element-type="${escapeHtml(element.type)}" style="${style}"`

  switch (element.type) {
    case 'navigation': {
      const items = (element.props.items ?? [])
        .map(
          (item) =>
            `<button type="button" class="xp-nav-item ${
              item.id === element.props.activeId ? 'is-active' : ''
            }" data-page-slug="${escapeHtml(item.id)}"><span class="xp-nav-dot"></span><span><strong>${escapeHtml(
              item.label,
            )}</strong><small>${escapeHtml(item.description || '')}</small></span></button>`,
        )
        .join('')
      return `<aside ${common}><div class="xp-brand"><div class="xp-brand-mark">P</div><div><strong>${escapeHtml(
        element.props.title || 'Prototype',
      )}</strong><span>${escapeHtml(element.props.subtitle || '交互原型')}</span></div></div><nav class="xp-nav">${items}</nav><div class="xp-nav-foot">${escapeHtml(
        element.props.content || '',
      )}</div></aside>`
    }
    case 'page-header':
      return `<header ${common}><div><h1>${escapeHtml(element.props.title || '页面')}</h1><p>${escapeHtml(
        element.props.subtitle || '',
      )}</p></div><div class="xp-actions">${(element.props.actions ?? []).map(actionButton).join('')}</div></header>`
    case 'stat-group':
      return `<div ${common}><div class="xp-metrics">${(element.props.metrics ?? [])
        .map(
          (metric) =>
            `<div class="xp-metric"><span>${escapeHtml(metric.label)}</span><strong>${escapeHtml(
              metric.value,
            )}</strong><small class="xp-tone-${escapeHtml(metric.tone || 'neutral')}">${escapeHtml(
              metric.delta || '',
            )}</small></div>`,
        )
        .join('')}</div></div>`
    case 'chart':
      return `<div ${common}>${renderChart(element.props)}</div>`
    case 'search-form':
      return `<form ${common} data-form-kind="search"><div class="xp-search-grid">${(element.props.fields ?? [])
        .map((field) => {
          const control =
            field.type === 'select'
              ? `<select name="${escapeHtml(field.key)}">${(field.options ?? [])
                  .map((option) => `<option>${escapeHtml(option)}</option>`)
                  .join('')}</select>`
              : `<input type="${escapeHtml(field.type)}" name="${escapeHtml(
                  field.key,
                )}" placeholder="${escapeHtml(field.placeholder || '')}" />`
          return `<label class="xp-field"><span>${escapeHtml(field.label)}</span>${control}</label>`
        })
        .join('')}<div class="xp-search-actions"><button type="submit" class="xp-btn xp-btn-primary">${escapeHtml(
        element.props.submitLabel || '查询',
      )}</button><button type="reset" class="xp-btn xp-btn-ghost">重置</button></div></div></form>`
    case 'data-table':
      return renderTable(element, pageId)
    case 'button':
      return `<div ${common}><div class="xp-inline-actions">${
        (element.props.actions ?? []).length > 0
          ? (element.props.actions ?? []).map(actionButton).join('')
          : `<button type="button" class="xp-btn xp-btn-primary">${escapeHtml(element.props.label || '操作')}</button>`
      }</div></div>`
    case 'form':
      return `<form ${common} data-form-kind="standard"><div class="xp-form-title"><strong>${escapeHtml(
        element.props.title || '表单',
      )}</strong><span>${escapeHtml(
        element.props.subtitle || '',
      )}</span></div>${(element.props.fields ?? [])
        .map(
          (field) =>
            `<label class="xp-field"><span>${escapeHtml(field.label)}${field.required ? ' *' : ''}</span><input type="${escapeHtml(
              field.type,
            )}" name="${escapeHtml(field.key)}" placeholder="${escapeHtml(field.placeholder || '')}" ${
              field.required ? 'required' : ''
            } /></label>`,
        )
        .join('')}<div class="xp-form-actions"><button type="submit" class="xp-btn xp-btn-primary">${escapeHtml(
        element.props.submitLabel || '提交',
      )}</button></div></form>`
    case 'tabs':
      return `<section ${common}><div class="xp-tabs-bar">${(element.props.tabs ?? [])
        .map(
          (tab, index) =>
            `<button type="button" class="xp-tab ${index === 0 ? 'is-active' : ''}" data-tab-id="${escapeHtml(
              tab.id,
            )}">${escapeHtml(tab.label)}</button>`,
        )
        .join('')}</div>${(element.props.tabs ?? [])
        .map(
          (tab, index) =>
            `<div class="xp-tab-panel ${index === 0 ? 'is-active' : ''}" data-tab-panel="${escapeHtml(
              tab.id,
            )}">${escapeHtml(tab.content || '该标签页内容尚未配置。')}</div>`,
        )
        .join('')}</section>`
    case 'modal':
      return `<div class="xp-overlay ${hiddenClass}" data-overlay-for="${escapeHtml(
        element.id,
      )}"><section class="xp-modal" data-element-id="${escapeHtml(
        element.id,
      )}" data-page-id="${escapeHtml(pageId)}" data-element-type="modal"><div class="xp-dialog-head"><div><strong>${escapeHtml(
        element.props.title || '弹窗',
      )}</strong><span>${escapeHtml(
        element.props.subtitle || '',
      )}</span></div><button type="button" class="xp-icon-btn" data-close-element="${escapeHtml(
        element.id,
      )}" aria-label="关闭">×</button></div><form data-form-kind="modal" data-modal-id="${escapeHtml(
        element.id,
      )}">${(element.props.fields ?? [])
        .map(
          (field) =>
            `<label class="xp-field"><span>${escapeHtml(field.label)}${field.required ? ' *' : ''}</span>${
              field.type === 'select'
                ? `<select name="${escapeHtml(field.key)}">${(field.options ?? ['待处理', '处理中', '已完成'])
                    .map((option) => `<option>${escapeHtml(option)}</option>`)
                    .join('')}</select>`
                : field.type === 'textarea'
                  ? `<textarea name="${escapeHtml(field.key)}" placeholder="${escapeHtml(field.placeholder || '')}"></textarea>`
                  : `<input type="${escapeHtml(field.type)}" name="${escapeHtml(
                      field.key,
                    )}" placeholder="${escapeHtml(field.placeholder || '')}" ${field.required ? 'required' : ''} />`
            }</label>`,
        )
        .join('')}<div class="xp-dialog-actions"><button type="button" class="xp-btn xp-btn-ghost" data-close-element="${escapeHtml(
          element.id,
        )}">取消</button><button type="submit" class="xp-btn xp-btn-primary">${escapeHtml(
          element.props.submitLabel || '保存',
        )}</button></div></form></section></div>`
    case 'drawer':
      return `<div class="xp-overlay xp-drawer-overlay ${hiddenClass}" data-overlay-for="${escapeHtml(
        element.id,
      )}"><aside class="xp-drawer" data-element-id="${escapeHtml(
        element.id,
      )}" data-page-id="${escapeHtml(pageId)}" data-element-type="drawer"><div class="xp-dialog-head"><div><strong>${escapeHtml(
        element.props.title || '详情',
      )}</strong><span>${escapeHtml(
        element.props.subtitle || '',
      )}</span></div><button type="button" class="xp-icon-btn" data-close-element="${escapeHtml(
        element.id,
      )}" aria-label="关闭">×</button></div><div class="xp-detail-list">${(element.props.items ?? [])
        .map(
          (item) =>
            `<div class="xp-detail-row"><span>${escapeHtml(item.label)}</span><strong>${escapeHtml(
              item.value || item.description || '—',
            )}</strong></div>`,
        )
        .join('')}</div><div class="xp-dialog-actions"><button type="button" class="xp-btn xp-btn-primary" data-close-element="${escapeHtml(
          element.id,
        )}">完成</button></div></aside></div>`
    case 'detail-panel':
      return `<section ${common}><div class="xp-panel-head"><strong>${escapeHtml(
        element.props.title || '详情',
      )}</strong></div><div class="xp-detail-list">${(element.props.items ?? [])
        .map(
          (item) =>
            `<div class="xp-detail-row"><span>${escapeHtml(item.label)}</span><strong>${escapeHtml(
              item.value || item.description || '—',
            )}</strong></div>`,
        )
        .join('')}</div></section>`
    case 'status-badge':
      return `<div ${common}><span class="xp-status xp-status-${statusTone(
        element.props.label || '',
      )}">${escapeHtml(element.props.label || '状态')}</span></div>`
    case 'card':
      return `<article ${common}><div class="xp-card-pad"><strong>${escapeHtml(
        element.props.title || '卡片',
      )}</strong><p>${escapeHtml(element.props.text || '')}</p></div></article>`
    case 'alert':
      return `<div ${common}><div class="xp-alert xp-alert-${escapeHtml(
        element.props.tone || 'neutral',
      )}"><strong>${escapeHtml(element.props.title || '')}</strong><span>${escapeHtml(
        element.props.text || '',
      )}</span></div></div>`
    case 'divider':
      return `<div ${common}><hr /></div>`
    default:
      return `<div ${common}><div class="xp-text-block"><strong>${escapeHtml(
        element.props.title || '',
      )}</strong><p>${escapeHtml(element.props.text || element.props.content || '')}</p></div></div>`
  }
}

function renderAnnotations(page: PrototypePage, annotations: PrototypeAnnotation[]): string {
  return annotations
    .filter((annotation) => annotation.pageId === page.id && annotation.visible)
    .map(
      (annotation) =>
        `<button type="button" class="xp-annotation-pin xp-annotation-${annotation.type}" style="left:${annotation.position.xPct}%;top:${annotation.position.yPct}%" data-annotation-id="${escapeHtml(
          annotation.id,
        )}" aria-label="标注 ${annotation.number}：${escapeHtml(annotation.title)}">${annotation.number}</button>`,
    )
    .join('')
}

function renderAnnotationPanel(page: PrototypePage, annotations: PrototypeAnnotation[]): string {
  const pageAnnotations = annotations.filter((annotation) => annotation.pageId === page.id && annotation.visible)
  const items = pageAnnotations
    .map(
      (annotation) =>
        `<div class="xp-note-item"><span class="xp-note-num">${annotation.number}</span><span><strong>${escapeHtml(
          annotation.title,
        )}</strong><small>${escapeHtml(ANNOTATION_TYPE_LABELS[annotation.type])}</small><p>${escapeHtml(
          annotation.content,
        )}</p></span></div>`,
    )
    .join('')
  return `<aside class="xp-note-panel" aria-label="标注列表"><div class="xp-note-head"><strong>页面标注</strong><span>${
    pageAnnotations.length
  } 条</span></div><div class="xp-note-list">${items || '<p class="xp-empty">当前页面没有标注。</p>'}</div></aside>`
}

export function buildInteractivePrototypeHtml(
  project: ProjectSnapshot,
  options: HtmlExportOptions = {},
): string {
  const includeAnnotations = options.includeAnnotations ?? true
  const pageList = project.pages
  const initialPage = pageList[0]
  const pageMarkup = pageList
    .map(
      (page, pageIndex) =>
        `<section class="xp-page ${page.background === 'muted' ? 'xp-page-muted' : ''} ${
          pageIndex === 0 ? 'is-active' : ''
        }" data-page-slug="${escapeHtml(page.slug)}" data-page-id="${escapeHtml(
          page.id,
        )}" style="width:${page.width}px;height:${page.height}px"><div class="xp-page-inner">${page.elements
          .map((element) => renderElement(element, page.id))
          .join('')}</div>${
          includeAnnotations
            ? `<div class="xp-annotation-layer">${renderAnnotations(page, project.annotations)}</div>${renderAnnotationPanel(
                page,
                project.annotations,
              )}`
            : ''
        }</section>`,
    )
    .join('')

  const pageTabs = pageList
    .map(
      (page, index) =>
        `<button type="button" class="xp-top-page ${index === 0 ? 'is-active' : ''}" data-page-slug="${escapeHtml(
          page.slug,
        )}">${escapeHtml(page.name)}</button>`,
    )
    .join('')
  const runtimeData = {
    interactions: project.interactions,
    pages: project.pages,
  }
  const annotationCount = project.annotations.filter((item) => item.visible).length
  const printClass = options.print ? 'xp-print' : ''
  const noteToggle =
    includeAnnotations && !options.print
      ? `<button type="button" class="xp-btn xp-btn-ghost" id="xp-toggle-notes">标注 ${annotationCount}</button>`
      : ''

  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(project.name)} · 可交互原型</title>
  <style>
    :root { --ink:#1c1b19; --muted:#716e66; --paper:#f7f6f2; --surface:#fff; --line:#e4e0d7; --accent:#d64b2a; --good:#287a53; --warn:#a26a16; --bad:#b43a31; }
    * { box-sizing:border-box; } html,body { margin:0; min-height:100%; background:#ebe9e3; color:var(--ink); font-family:"Manrope","Segoe UI","PingFang SC","Microsoft YaHei",sans-serif; }
    button,input,select,textarea { font:inherit; } button { cursor:pointer; }
    .xp-shell { min-height:100vh; display:flex; flex-direction:column; }
    .xp-topbar { position:sticky; top:0; z-index:100; height:56px; display:flex; align-items:center; gap:18px; padding:0 20px; background:rgba(250,249,246,.94); backdrop-filter:blur(14px); border-bottom:1px solid var(--line); }
    .xp-top-brand { display:flex; align-items:center; gap:10px; min-width:220px; } .xp-top-brand-mark { width:28px; height:28px; display:grid; place-items:center; border-radius:8px; background:var(--ink); color:#fff; font-weight:800; }
    .xp-top-brand strong { display:block; font-size:13px; line-height:1.2; } .xp-top-brand span { display:block; font-size:11px; color:var(--muted); }
    .xp-top-pages { display:flex; gap:6px; flex:1; overflow:auto; } .xp-top-page { border:0; background:transparent; color:var(--muted); border-radius:8px; padding:7px 10px; font-size:12px; white-space:nowrap; }
    .xp-top-page.is-active { background:#fff; color:var(--ink); box-shadow:0 1px 4px rgba(28,27,25,.08); font-weight:700; } .xp-top-meta { font-size:12px; color:var(--muted); white-space:nowrap; }
    .xp-stage { flex:1; overflow:auto; padding:28px; display:flex; justify-content:center; align-items:flex-start; }
    .xp-page { display:none; position:relative; background:var(--paper); border-radius:16px; box-shadow:0 20px 60px rgba(28,27,25,.12),0 2px 6px rgba(28,27,25,.06); overflow:hidden; flex:none; transform-origin:top center; } .xp-page.is-active { display:block; } .xp-page-inner { position:relative; width:100%; height:100%; } .xp-element { position:absolute; } .xp-hidden { display:none !important; }
    .xp-type-navigation { background:#1f1e1b; color:#f5f3ed; padding:22px 14px; display:flex; flex-direction:column; } .xp-brand { display:flex; gap:10px; align-items:center; padding:4px 8px 20px; } .xp-brand-mark { width:34px; height:34px; border-radius:10px; background:var(--accent); display:grid; place-items:center; color:#fff; font-weight:800; } .xp-brand strong { display:block; font-size:13px; } .xp-brand span { display:block; font-size:10px; color:#a9a59b; margin-top:2px; }
    .xp-nav { display:flex; flex-direction:column; gap:5px; } .xp-nav-item { border:0; background:transparent; color:#c9c5bb; text-align:left; display:flex; gap:9px; align-items:center; padding:10px 9px; border-radius:9px; } .xp-nav-item:hover { background:rgba(255,255,255,.06); color:#fff; } .xp-nav-item.is-active { background:rgba(214,75,42,.18); color:#fff; } .xp-nav-dot { width:7px; height:7px; border-radius:99px; background:currentColor; opacity:.55; } .xp-nav-item strong { display:block; font-size:12px; font-weight:650; } .xp-nav-item small { display:block; font-size:10px; opacity:.65; margin-top:2px; max-width:135px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; } .xp-nav-foot { margin-top:auto; padding:12px 9px; font-size:10px; color:#8e8a81; border-top:1px solid rgba(255,255,255,.1); }
    .xp-type-page-header { display:flex; align-items:center; justify-content:space-between; gap:16px; } .xp-type-page-header h1 { margin:0; font-size:24px; line-height:1.15; letter-spacing:-.025em; } .xp-type-page-header p { margin:5px 0 0; font-size:12px; color:var(--muted); max-width:620px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
    .xp-actions,.xp-inline-actions,.xp-dialog-actions { display:flex; gap:8px; align-items:center; } .xp-btn { border:1px solid var(--line); border-radius:8px; padding:8px 13px; font-size:12px; font-weight:650; background:#fff; color:var(--ink); transition:transform .14s ease,box-shadow .14s ease; } .xp-btn:hover { transform:translateY(-1px); box-shadow:0 4px 12px rgba(28,27,25,.08); } .xp-btn:focus-visible,.xp-link-btn:focus-visible,.xp-nav-item:focus-visible,.xp-top-page:focus-visible { outline:2px solid var(--accent); outline-offset:2px; } .xp-btn-primary { background:var(--ink); border-color:var(--ink); color:#fff; } .xp-btn-ghost { background:#fff; }
    .xp-type-stat-group { display:flex; } .xp-metrics { display:grid; grid-template-columns:repeat(3,1fr); width:100%; gap:10px; } .xp-metric { background:#fff; border:1px solid var(--line); border-radius:12px; padding:12px 14px; display:flex; flex-direction:column; min-width:0; } .xp-metric span { font-size:10px; color:var(--muted); } .xp-metric strong { font-family:"JetBrains Mono Variable",Consolas,monospace; font-size:22px; line-height:1.2; margin:4px 0 2px; letter-spacing:-.03em; } .xp-metric small { font-size:10px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; } .xp-tone-warning { color:var(--warn); } .xp-tone-positive { color:var(--good); } .xp-tone-danger { color:var(--bad); } .xp-tone-neutral { color:var(--muted); }
    .xp-type-chart { background:#fff; border:1px solid var(--line); border-radius:12px; padding:11px 12px; overflow:hidden; } .xp-chart-head strong { display:block; font-size:11px; } .xp-chart-head span { display:block; font-size:9px; color:var(--muted); } .xp-chart-svg { width:100%; height:64px; display:block; margin-top:4px; }
    .xp-type-search-form { background:#fff; border:1px solid var(--line); border-radius:12px; padding:12px 14px; } .xp-search-grid { display:flex; gap:12px; align-items:flex-end; width:100%; } .xp-field { display:flex; flex-direction:column; gap:4px; flex:1; min-width:0; font-size:10px; color:var(--muted); } .xp-field span { font-weight:600; } .xp-field input,.xp-field select,.xp-field textarea { width:100%; border:1px solid #dcd7cc; border-radius:7px; padding:7px 9px; background:#fdfcf9; color:var(--ink); font-size:11px; outline:none; } .xp-field input:focus,.xp-field select:focus { border-color:var(--accent); box-shadow:0 0 0 3px rgba(214,75,42,.11); } .xp-search-actions { display:flex; gap:7px; }
    .xp-table-card { background:#fff; border:1px solid var(--line); border-radius:13px; overflow:hidden; display:flex; flex-direction:column; } .xp-panel-head { display:flex; align-items:center; justify-content:space-between; padding:12px 14px 10px; } .xp-panel-head strong { display:block; font-size:13px; } .xp-panel-head span { display:block; font-size:10px; color:var(--muted); margin-top:2px; } .xp-panel-count { font-size:10px; color:var(--muted); background:var(--paper); border-radius:99px; padding:4px 8px; }
    .xp-table-scroll { flex:1; overflow:auto; } .xp-table { width:100%; border-collapse:collapse; font-size:11px; } .xp-table th { text-align:left; color:var(--muted); font-size:10px; font-weight:650; background:#faf9f6; border-top:1px solid var(--line); border-bottom:1px solid var(--line); padding:8px 10px; white-space:nowrap; } .xp-table td { padding:9px 10px; border-bottom:1px solid #efede7; white-space:nowrap; } .xp-table tbody tr:hover { background:#fcfbf8; } .xp-align-right { text-align:right !important; }
    .xp-status { display:inline-flex; align-items:center; gap:4px; border-radius:99px; padding:3px 7px; font-size:9px; font-weight:700; } .xp-status::before { content:""; width:5px; height:5px; border-radius:99px; background:currentColor; } .xp-status-good { background:#edf7f1; color:var(--good); } .xp-status-warn { background:#fff6e8; color:var(--warn); } .xp-status-bad { background:#fff0ee; color:var(--bad); } .xp-status-neutral { background:#f1f0eb; color:#69665f; } .xp-link-btn { border:0; background:transparent; color:var(--accent); font-size:11px; font-weight:650; }
    .xp-pagination { display:flex; align-items:center; justify-content:space-between; padding:8px 13px; border-top:1px solid var(--line); color:var(--muted); font-size:10px; } .xp-pagination > div { display:flex; gap:4px; } .xp-page-btn { border:1px solid var(--line); background:#fff; border-radius:6px; padding:3px 7px; font-size:9px; color:var(--muted); } .xp-page-btn:disabled { opacity:.45; } .xp-page-active { background:var(--ink); border-color:var(--ink); color:#fff; }
    .xp-type-alert { display:flex; align-items:center; } .xp-alert { width:100%; border-radius:10px; padding:9px 12px; display:flex; align-items:center; gap:10px; font-size:11px; border:1px solid var(--line); background:#fff; } .xp-alert strong { white-space:nowrap; } .xp-alert span { color:var(--muted); overflow:hidden; text-overflow:ellipsis; white-space:nowrap; } .xp-alert-warning { background:#fff8ed; border-color:#efdab7; } .xp-alert-warning strong { color:var(--warn); } .xp-alert-positive { background:#f0f8f3; border-color:#cee5d7; } .xp-alert-positive strong { color:var(--good); }
    .xp-overlay { position:absolute; inset:0; z-index:15; background:rgba(24,23,21,.42); backdrop-filter:blur(2px); display:flex; align-items:center; justify-content:center; } .xp-drawer-overlay { justify-content:flex-end; align-items:stretch; } .xp-modal { width:min(520px,calc(100% - 48px)); max-height:82%; overflow:auto; background:#fff; border-radius:16px; padding:18px; box-shadow:0 24px 70px rgba(20,19,18,.26); } .xp-drawer { width:420px; max-width:86%; height:100%; background:#fff; padding:20px; box-shadow:-18px 0 60px rgba(20,19,18,.2); overflow:auto; display:flex; flex-direction:column; gap:16px; } .xp-dialog-head { display:flex; justify-content:space-between; gap:12px; margin-bottom:14px; } .xp-dialog-head strong { display:block; font-size:16px; } .xp-dialog-head span { display:block; color:var(--muted); font-size:11px; margin-top:3px; } .xp-icon-btn { border:0; background:var(--paper); width:28px; height:28px; border-radius:8px; font-size:18px; }
    .xp-modal form { display:flex; flex-direction:column; gap:10px; } .xp-dialog-actions { justify-content:flex-end; margin-top:8px; } .xp-detail-row { display:flex; justify-content:space-between; gap:18px; padding:10px 0; border-bottom:1px solid #efede7; font-size:11px; } .xp-detail-row span { color:var(--muted); } .xp-detail-row strong { text-align:right; }
    .xp-tabs-bar { display:flex; gap:4px; border-bottom:1px solid var(--line); } .xp-tab { border:0; background:transparent; padding:8px 10px; font-size:11px; color:var(--muted); border-bottom:2px solid transparent; } .xp-tab.is-active { color:var(--ink); border-bottom-color:var(--accent); font-weight:700; } .xp-tab-panel { display:none; padding:10px 0; font-size:11px; color:var(--muted); } .xp-tab-panel.is-active { display:block; }
    .xp-annotation-layer { position:absolute; inset:0; pointer-events:none; z-index:40; } .xp-annotation-pin { position:absolute; transform:translate(-50%,-50%); width:25px; height:25px; border-radius:50% 50% 50% 8px; border:2px solid #fff; background:var(--accent); color:#fff; font-family:"JetBrains Mono Variable",monospace; font-size:10px; font-weight:800; box-shadow:0 3px 10px rgba(28,27,25,.25); pointer-events:auto; } .xp-annotation-business_rule { background:#a26a16; } .xp-annotation-question { background:#6d59a8; } .xp-annotation-interaction { background:#287a53; }
    body.xp-notes-hidden .xp-annotation-layer, body.xp-notes-hidden .xp-note-panel { display:none; } .xp-note-panel { position:absolute; right:16px; top:16px; width:250px; max-height:calc(100% - 32px); z-index:41; background:rgba(255,255,255,.96); border:1px solid var(--line); border-radius:12px; box-shadow:0 12px 34px rgba(28,27,25,.15); overflow:hidden; display:flex; flex-direction:column; } .xp-note-head { display:flex; justify-content:space-between; padding:10px 12px; border-bottom:1px solid var(--line); font-size:11px; } .xp-note-list { overflow:auto; padding:6px; display:flex; flex-direction:column; gap:5px; } .xp-note-item { display:flex; gap:8px; padding:7px; border-radius:8px; } .xp-note-num { width:21px; height:21px; flex:none; display:grid; place-items:center; border-radius:99px; background:var(--accent); color:#fff; font:700 9px "JetBrains Mono Variable",monospace; } .xp-note-item strong { display:block; font-size:11px; } .xp-note-item small { display:block; font-size:9px; color:var(--muted); } .xp-note-item p { margin:4px 0 0; font-size:10px; line-height:1.45; color:var(--muted); }
    .xp-toast { position:fixed; left:50%; bottom:24px; transform:translate(-50%,20px); opacity:0; pointer-events:none; background:var(--ink); color:#fff; padding:10px 14px; border-radius:10px; font-size:12px; z-index:1000; transition:opacity .18s ease,transform .18s ease; } .xp-toast.is-visible { opacity:1; transform:translate(-50%,0); } .xp-empty { color:var(--muted); font-size:11px; padding:12px; }
    .xp-print .xp-topbar,.xp-print .xp-toast { display:none !important; } .xp-print .xp-stage { display:block; padding:0; overflow:visible; background:#ebe9e3; } .xp-print .xp-page { display:block !important; margin:0 auto 20px; box-shadow:none; page-break-after:always; } .xp-print .xp-note-panel { display:none !important; }
    @media (max-width:900px) { .xp-top-brand { min-width:auto; } .xp-stage { padding:12px; justify-content:flex-start; } .xp-top-meta { display:none; } }
    @media print { @page { size:A4 landscape; margin:8mm; } .xp-page { box-shadow:none !important; } }
  </style>
</head>
<body class="${printClass}">
  <div class="xp-shell">
    <header class="xp-topbar"><div class="xp-top-brand"><div class="xp-top-brand-mark">P</div><div><strong>${escapeHtml(
      project.name,
    )}</strong><span>只读交互原型</span></div></div><nav class="xp-top-pages" aria-label="原型页面">${pageTabs}</nav>${noteToggle}<span class="xp-top-meta">${
      initialPage ? `画布 ${initialPage.width} × ${initialPage.height}` : '暂无页面'
    }</span></header>
    <main class="xp-stage" id="xp-stage">${pageMarkup || '<p class="xp-empty">当前项目尚未生成原型页面。</p>'}</main>
  </div>
  <div class="xp-toast" id="xp-toast" role="status" aria-live="polite"></div>
  <script id="xp-runtime-data" type="application/json">${safeJson(runtimeData)}</script>
  <script>
    (() => {
      const runtime = JSON.parse(document.getElementById('xp-runtime-data').textContent || '{}');
      const interactions = new Map((runtime.interactions || []).map((item) => [item.id, item]));
      const toast = document.getElementById('xp-toast');
      let toastTimer;
      function showToast(message) {
        if (!toast || !message) return;
        toast.textContent = message;
        toast.classList.add('is-visible');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => toast.classList.remove('is-visible'), 2300);
      }
      function fitPage(page) {
        const stage = document.getElementById('xp-stage');
        if (!stage || !page) return;
        const scale = Math.min(1, Math.max(0.48, (stage.clientWidth - 56) / (Number(page.style.width.replace('px','')) || 1280)));
        page.style.transform = scale < 1 ? 'scale(' + scale + ')' : '';
        page.style.marginBottom = scale < 1 ? '-' + Math.round(page.offsetHeight * (1 - scale)) + 'px' : '';
      }
      function switchPage(slug) {
        document.querySelectorAll('.xp-page').forEach((page) => page.classList.toggle('is-active', page.dataset.pageSlug === slug));
        document.querySelectorAll('.xp-top-page,.xp-nav-item').forEach((item) => item.classList.toggle('is-active', item.dataset.pageSlug === slug));
        const page = document.querySelector('.xp-page.is-active');
        if (page) fitPage(page);
      }
      function openOverlay(id, open) {
        if (!id) return;
        const overlay = document.querySelector('[data-overlay-for="' + CSS.escape(id) + '"]');
        if (overlay) overlay.classList.toggle('xp-hidden', !open);
      }
      function runInteraction(interaction) {
        if (!interaction) return;
        const c = interaction.config || {};
        if (interaction.type === 'open-modal' || interaction.type === 'open-drawer' || interaction.type === 'table-row-action') openOverlay(c.targetElementId, true);
        else if (interaction.type === 'navigate') {
          const page = (runtime.pages || []).find((item) => item.id === c.targetPageId);
          if (page) switchPage(page.slug);
        } else if (interaction.type === 'submit-form') { openOverlay(c.targetElementId, false); showToast(c.message || '已保存'); }
        else if (interaction.type === 'toggle-visibility') {
          const target = document.querySelector('[data-element-id="' + CSS.escape(c.targetElementId || '') + '"]');
          if (target) target.classList.toggle('xp-hidden', c.visibility === 'hide' ? true : c.visibility === 'show' ? false : !target.classList.contains('xp-hidden'));
          if (c.message) showToast(c.message);
        } else showToast(c.message || '操作已触发');
      }
      document.addEventListener('click', (event) => {
        const pageTrigger = event.target.closest('[data-page-slug]');
        if (pageTrigger?.dataset.pageSlug) { switchPage(pageTrigger.dataset.pageSlug); return; }
        const close = event.target.closest('[data-close-element]');
        if (close) { openOverlay(close.dataset.closeElement, false); return; }
        const trigger = event.target.closest('[data-interaction]');
        if (trigger) { runInteraction(interactions.get(trigger.dataset.interaction)); return; }
        const tab = event.target.closest('.xp-tab');
        if (tab) {
          const host = tab.closest('[data-element-id]');
          if (!host) return;
          host.querySelectorAll('.xp-tab').forEach((item) => item.classList.toggle('is-active', item === tab));
          host.querySelectorAll('.xp-tab-panel').forEach((panel) => panel.classList.toggle('is-active', panel.dataset.tabPanel === tab.dataset.tabId));
          return;
        }
        if (event.target.classList.contains('xp-overlay')) openOverlay(event.target.dataset.overlayFor, false);
      });
      document.addEventListener('submit', (event) => {
        const form = event.target.closest('form[data-form-kind]');
        if (!form) return;
        event.preventDefault();
        const host = form.closest('[data-element-id]');
        const elementId = host?.dataset.elementId || form.dataset.modalId;
        const interaction = (runtime.interactions || []).find((item) => item.elementId === elementId && (item.type === 'submit-form' || item.type === 'show-message'));
        const message = interaction?.config?.message || (form.dataset.formKind === 'search' ? '已按条件刷新列表' : '已保存');
        showToast(message);
        if (form.dataset.formKind === 'modal' && form.dataset.modalId) { openOverlay(form.dataset.modalId, false); form.reset(); }
      });
      document.addEventListener('reset', (event) => { if (event.target.closest('form')) setTimeout(() => showToast('筛选条件已重置'), 0); });
      const toggle = document.getElementById('xp-toggle-notes');
      if (toggle) toggle.addEventListener('click', () => document.body.classList.toggle('xp-notes-hidden'));
      window.addEventListener('resize', () => { const page = document.querySelector('.xp-page.is-active'); if (page) fitPage(page); });
      const first = document.querySelector('.xp-page.is-active');
      if (first) fitPage(first);
    })();
  </script>
</body>
</html>`
}

export function buildRequirementJsonExport(project: ProjectSnapshot) {
  return {
    exportedAt: new Date().toISOString(),
    schemaVersion: 1,
    project: {
      id: project.id,
      name: project.name,
      description: project.description,
      tags: project.tags,
    },
    requirements: project.requirements,
    prototype: {
      pages: project.pages,
      interactions: project.interactions,
      flows: project.flows,
    },
    annotations: project.annotations,
  }
}

export function buildAnnotationsExport(project: ProjectSnapshot) {
  const pageMap = new Map(project.pages.map((page) => [page.id, page.name]))
  const requirementMap = new Map(
    Object.values(project.requirements.collections)
      .flat()
      .map((item) => [item.id, item]),
  )
  return {
    exportedAt: new Date().toISOString(),
    project: { id: project.id, name: project.name },
    annotations: project.annotations.map((annotation) => ({
      ...annotation,
      pageName: pageMap.get(annotation.pageId) ?? '未知页面',
      requirement: annotation.requirementId ? requirementMap.get(annotation.requirementId) ?? null : null,
      elementName:
        project.pages
          .find((page) => page.id === annotation.pageId)
          ?.elements.find((element) => element.id === annotation.elementId)?.name ?? null,
    })),
  }
}

export function describeElementType(type: PrototypeElement['type']): string {
  return ELEMENT_TYPE_LABELS[type] ?? type
}

export function interactionSummary(interaction: PrototypeInteraction): string {
  switch (interaction.type) {
    case 'open-modal':
      return '打开弹窗'
    case 'open-drawer':
      return '打开抽屉'
    case 'navigate':
      return '页面跳转'
    case 'switch-tab':
      return '切换标签页'
    case 'submit-form':
      return '提交表单'
    case 'table-row-action':
      return '表格行操作'
    case 'set-status':
      return '状态切换'
    case 'toggle-visibility':
      return '显示/隐藏元素'
    default:
      return '显示提示'
  }
}

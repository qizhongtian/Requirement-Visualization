<script setup lang="ts">
import { useMessage } from 'naive-ui'
import {
  Eye,
  EyeOff,
  Hand,
  MapPinPlus,
  Maximize2,
  Minus,
  MousePointer2,
  Plus,
  ZoomIn,
} from 'lucide-vue-next'
import type { PrototypeAnnotation } from '#shared/types/studio'
import { ANNOTATION_TYPE_LABELS, clamp } from '#shared/utils/studio'
import PrototypeRenderer from '~/components/prototype/PrototypeRenderer.vue'
import { useEditorStore } from '~/stores/editor'

const editor = useEditorStore()
const message = useMessage()

const viewport = ref<HTMLElement | null>(null)
const pageRef = ref<HTMLElement | null>(null)
const panState = ref<{ pointerId: number; startX: number; startY: number; originX: number; originY: number } | null>(null)
const dragState = ref<{ annotationId: string; pointerId: number } | null>(null)
let resizeObserver: ResizeObserver | null = null
let hasFittedOnce = false

const page = computed(() => editor.activePage)
const captureMode = computed<'select' | 'annotate'>(() => (editor.tool === 'annotate' && editor.mode === 'edit' ? 'annotate' : 'select'))
const stageWidth = computed(() => (page.value ? page.value.width * editor.zoom : 0))
const stageHeight = computed(() => (page.value ? page.value.height * editor.zoom : 0))
const visibleAnnotations = computed(() => editor.pageAnnotations.filter((annotation) => annotation.visible))
const showAnnotationLayer = computed(() => editor.showAnnotations)

const connectors = computed(() => {
  const currentPage = page.value
  if (!currentPage || !showAnnotationLayer.value) return []
  return visibleAnnotations.value
    .filter((annotation) => annotation.connector.show)
    .map((annotation) => {
      const element = annotation.elementId
        ? currentPage.elements.find((item) => item.id === annotation.elementId)
        : undefined
      let anchor = annotation.connector.anchor
      if (!anchor && element) {
        anchor = {
          xPct: ((element.layout.x + element.layout.width / 2) / currentPage.width) * 100,
          yPct: ((element.layout.y + (element.layout.height ?? 48) / 2) / currentPage.height) * 100,
        }
      }
      if (!anchor) {
        anchor = {
          xPct: clamp(annotation.position.xPct + 6, 0, 100),
          yPct: clamp(annotation.position.yPct + 7, 0, 100),
        }
      }
      const x1 = (annotation.position.xPct / 100) * currentPage.width
      const y1 = (annotation.position.yPct / 100) * currentPage.height
      const x2 = (anchor.xPct / 100) * currentPage.width
      const y2 = (anchor.yPct / 100) * currentPage.height
      const midX = x1 + (x2 - x1) * 0.55
      const d =
        annotation.connector.style === 'elbow'
          ? `M ${x1} ${y1} L ${midX} ${y1} L ${midX} ${y2} L ${x2} ${y2}`
          : `M ${x1} ${y1} L ${x2} ${y2}`
      return {
        annotation,
        d,
        x2,
        y2,
        bound: Boolean(annotation.elementId),
      }
    })
})

const toolHint = computed(() => {
  if (editor.mode === 'preview') return '预览模式：点击按钮、表格行与页面导航验证交互'
  if (editor.tool === 'annotate') return '添加标注：点击页面任意位置创建相对坐标标注，点击元素会自动绑定'
  if (editor.tool === 'pan') return '移动画布：按住拖动画布，滚轮或工具栏按钮可缩放'
  return '选择模式：点击页面元素查看属性、交互与关联需求'
})

function fitCanvas() {
  if (!viewport.value || !page.value) return
  const availableWidth = viewport.value.clientWidth - 68
  const availableHeight = viewport.value.clientHeight - 68
  const scale = clamp(Math.min(availableWidth / page.value.width, availableHeight / page.value.height, 1), 0.4, 1)
  editor.setZoom(scale)
  editor.pan = { x: 0, y: 0 }
}

function zoomBy(delta: number) {
  editor.setZoom(editor.zoom + delta)
}

function handleCanvasClick(payload: { xPct: number; yPct: number; elementId?: string }) {
  if (editor.mode !== 'edit' || editor.tool !== 'annotate') return
  const annotation = editor.addAnnotation(
    { xPct: payload.xPct, yPct: payload.yPct },
    {
      elementId: payload.elementId,
      type: 'functionality',
      title: '新标注',
      content: '',
    },
  )
  if (annotation) {
    editor.tool = 'select'
    message.success(annotation.elementId ? '已添加元素标注，可在右侧编辑内容' : '已添加自由标注，可在右侧编辑内容')
  }
}

function handleSelectElement(elementId: string | null) {
  if (editor.mode !== 'edit') return
  editor.selectElement(elementId)
}

function handleNavigate(pageSlug: string) {
  const target = editor.pages.find((item) => item.slug === pageSlug)
  if (target) editor.setActivePage(target.id)
}

function startAnnotationDrag(event: PointerEvent, annotation: PrototypeAnnotation) {
  if (editor.mode !== 'edit' || editor.tool !== 'select') return
  event.stopPropagation()
  event.preventDefault()
  editor.selectAnnotation(annotation.id)
  editor.captureHistory()
  dragState.value = { annotationId: annotation.id, pointerId: event.pointerId }
  ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
}

function moveAnnotationDrag(event: PointerEvent) {
  if (!dragState.value || dragState.value.pointerId !== event.pointerId) return
  const pageElement = pageRef.value?.querySelector('.prototype-page-surface') as HTMLElement | null
  if (!pageElement) return
  const rect = pageElement.getBoundingClientRect()
  if (rect.width === 0 || rect.height === 0) return
  editor.moveAnnotation(
    dragState.value.annotationId,
    {
      xPct: ((event.clientX - rect.left) / rect.width) * 100,
      yPct: ((event.clientY - rect.top) / rect.height) * 100,
    },
    false,
  )
}

function endAnnotationDrag(event: PointerEvent) {
  if (!dragState.value || dragState.value.pointerId !== event.pointerId) return
  const target = event.currentTarget as HTMLElement
  if (target.hasPointerCapture(event.pointerId)) target.releasePointerCapture(event.pointerId)
  dragState.value = null
}

function startPan(event: PointerEvent) {
  const shouldPan =
    editor.tool === 'pan' ||
    event.button === 1 ||
    event.altKey
  if (!shouldPan) return
  if (event.button === 1) event.preventDefault()
  panState.value = {
    pointerId: event.pointerId,
    startX: event.clientX,
    startY: event.clientY,
    originX: editor.pan.x,
    originY: editor.pan.y,
  }
  ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
}

function movePan(event: PointerEvent) {
  if (!panState.value || panState.value.pointerId !== event.pointerId) return
  editor.pan = {
    x: panState.value.originX + (event.clientX - panState.value.startX),
    y: panState.value.originY + (event.clientY - panState.value.startY),
  }
}

function endPan(event: PointerEvent) {
  if (!panState.value || panState.value.pointerId !== event.pointerId) return
  const target = event.currentTarget as HTMLElement
  if (target.hasPointerCapture(event.pointerId)) target.releasePointerCapture(event.pointerId)
  panState.value = null
}

function handleWheel(event: WheelEvent) {
  if (event.ctrlKey || event.metaKey) {
    event.preventDefault()
    const next = editor.zoom * (event.deltaY < 0 ? 1.08 : 0.92)
    editor.setZoom(next)
    return
  }
  if (editor.tool === 'pan') {
    event.preventDefault()
    editor.pan = {
      x: editor.pan.x - event.deltaX,
      y: editor.pan.y - event.deltaY,
    }
  }
}

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  return /INPUT|TEXTAREA|SELECT/.test(target.tagName) || target.isContentEditable
}

function handleKeydown(event: KeyboardEvent) {
  if (isTypingTarget(event.target)) return
  const modifier = event.ctrlKey || event.metaKey
  if (modifier && event.key.toLowerCase() === 'z') {
    event.preventDefault()
    if (event.shiftKey) editor.redo()
    else editor.undo()
    return
  }
  if (modifier && event.key.toLowerCase() === 'y') {
    event.preventDefault()
    editor.redo()
    return
  }
  if (event.key === 'Escape') {
    editor.tool = 'select'
    editor.selectElement(null)
    editor.selectAnnotation(null)
    editor.selectRequirement(null)
    return
  }
  if (event.key === 'Delete' || event.key === 'Backspace') {
    if (editor.selectedAnnotationId) {
      event.preventDefault()
      editor.deleteAnnotation(editor.selectedAnnotationId)
      message.success('标注已删除')
    }
  }
}

watch(
  () => editor.activePageId,
  async () => {
    await nextTick()
    fitCanvas()
  },
)

watch(
  () => editor.selectedAnnotationId,
  async (annotationId) => {
    if (!annotationId) return
    await nextTick()
    const pin = viewport.value?.querySelector(`[data-annotation-id="${CSS.escape(annotationId)}"]`) as HTMLElement | null
    pin?.scrollIntoView({ block: 'center', inline: 'center', behavior: 'smooth' })
  },
)

onMounted(async () => {
  window.addEventListener('keydown', handleKeydown)
  await nextTick()
  if (viewport.value) {
    resizeObserver = new ResizeObserver(() => {
      if (!hasFittedOnce && viewport.value) {
        fitCanvas()
        hasFittedOnce = true
      }
    })
    resizeObserver.observe(viewport.value)
  }
  fitCanvas()
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleKeydown)
  resizeObserver?.disconnect()
  resizeObserver = null
})
</script>

<template>
  <section class="editor-canvas">
    <div class="canvas-toolbar">
      <div class="tool-group">
        <button
          type="button"
          class="tool-btn"
          :class="{ 'is-active': editor.tool === 'select' }"
          :title="editor.mode === 'preview' ? '交互模式' : '选择元素'"
          @click="editor.tool = 'select'"
        >
          <MousePointer2 :size="14" />
          {{ editor.mode === 'preview' ? '交互' : '选择' }}
        </button>
        <button
          type="button"
          class="tool-btn"
          :class="{ 'is-active': editor.tool === 'annotate' }"
          :disabled="editor.mode === 'preview'"
          title="点击页面添加标注"
          @click="editor.tool = 'annotate'"
        >
          <MapPinPlus :size="14" />
          添加标注
        </button>
        <button
          type="button"
          class="tool-btn"
          :class="{ 'is-active': editor.tool === 'pan' }"
          title="拖动页面画布"
          @click="editor.tool = 'pan'"
        >
          <Hand :size="14" />
          移动画布
        </button>
      </div>

      <div class="canvas-tool-divider" />

      <div class="zoom-group">
        <button type="button" class="tool-icon" title="缩小" aria-label="缩小" @click="zoomBy(-0.08)">
          <Minus :size="14" />
        </button>
        <button type="button" class="zoom-value mono" title="重置为 100%" @click="editor.setZoom(1)">
          <ZoomIn :size="13" />
          {{ Math.round(editor.zoom * 100) }}%
        </button>
        <button type="button" class="tool-icon" title="放大" aria-label="放大" @click="zoomBy(0.08)">
          <Plus :size="14" />
        </button>
        <button type="button" class="tool-btn fit-btn" title="适应画布" @click="fitCanvas">
          <Maximize2 :size="13" />
          适应
        </button>
      </div>

      <div class="canvas-tool-spacer" />

      <button
        type="button"
        class="tool-btn annotation-toggle"
        :class="{ 'is-active': editor.showAnnotations }"
        :title="editor.showAnnotations ? '隐藏全部标注' : '显示全部标注'"
        @click="editor.showAnnotations = !editor.showAnnotations"
      >
        <Eye v-if="editor.showAnnotations" :size="14" />
        <EyeOff v-else :size="14" />
        标注 {{ editor.pageAnnotations.length }}
      </button>
    </div>

    <div v-if="!page" class="canvas-empty">
      <div class="empty-state">
        <span class="empty-state-icon"><MapPinPlus :size="22" /></span>
        <h3>当前项目还没有原型页面</h3>
        <p>返回项目页解析 HTML 需求并生成原型，或在左侧页面面板新增空白页面。</p>
      </div>
    </div>

    <div
      v-else
      ref="viewport"
      class="canvas-viewport"
      :class="[`tool-${editor.tool}`, `mode-${editor.mode}`]"
      @pointerdown="startPan"
      @pointermove="movePan"
      @pointerup="endPan"
      @pointercancel="endPan"
      @wheel="handleWheel"
    >
      <div
        class="canvas-pan-layer"
        :style="{ transform: `translate(${editor.pan.x}px, ${editor.pan.y}px)` }"
      >
        <div
          class="canvas-stage-content"
          :style="{ width: `${stageWidth}px`, height: `${stageHeight}px` }"
        >
          <div
            ref="pageRef"
            class="canvas-page-holder"
            :style="{
              width: `${page.width}px`,
              height: `${page.height}px`,
              transform: `scale(${editor.zoom})`,
            }"
          >
            <PrototypeRenderer
              :page="page"
              :pages="editor.pages"
              :interactions="editor.project?.interactions ?? []"
              :mode="editor.mode"
              :capture-mode="captureMode"
              :selected-element-id="editor.selectedElementId"
              :active-annotation-id="editor.selectedAnnotationId"
              @select-element="handleSelectElement"
              @navigate="handleNavigate"
              @canvas-click="handleCanvasClick"
            >
              <template v-if="showAnnotationLayer">
                <svg
                  class="annotation-svg"
                  :viewBox="`0 0 ${page.width} ${page.height}`"
                  aria-hidden="true"
                >
                  <template v-for="line in connectors" :key="`line-${line.annotation.id}`">
                    <path
                      :d="line.d"
                      class="annotation-line"
                      :class="{ 'is-bound': line.bound, 'is-active': editor.selectedAnnotationId === line.annotation.id }"
                    />
                    <circle
                      :cx="line.x2"
                      :cy="line.y2"
                      r="4"
                      class="annotation-anchor"
                      :class="{ 'is-active': editor.selectedAnnotationId === line.annotation.id }"
                    />
                  </template>
                </svg>

                <button
                  v-for="annotation in visibleAnnotations"
                  :key="annotation.id"
                  type="button"
                  class="annotation-pin"
                  :class="[
                    `type-${annotation.type}`,
                    {
                      'is-active': editor.selectedAnnotationId === annotation.id,
                      'is-resolved': annotation.resolved,
                      'is-dragging': dragState?.annotationId === annotation.id,
                    },
                  ]"
                  :style="{
                    left: `${annotation.position.xPct}%`,
                    top: `${annotation.position.yPct}%`,
                  }"
                  :data-annotation-id="annotation.id"
                  :title="`${annotation.number}. ${annotation.title} · ${ANNOTATION_TYPE_LABELS[annotation.type]}`"
                  :aria-label="`标注 ${annotation.number}：${annotation.title}`"
                  @pointerdown="startAnnotationDrag($event, annotation)"
                  @pointermove="moveAnnotationDrag"
                  @pointerup="endAnnotationDrag"
                  @pointercancel="endAnnotationDrag"
                  @click.stop="editor.selectAnnotation(annotation.id)"
                >
                  <span class="annotation-pin-number mono">{{ annotation.number }}</span>
                  <span v-if="editor.selectedAnnotationId === annotation.id" class="annotation-pin-label">
                    {{ annotation.title || ANNOTATION_TYPE_LABELS[annotation.type] }}
                  </span>
                </button>
              </template>
            </PrototypeRenderer>
          </div>
        </div>
      </div>
    </div>

    <footer v-if="page" class="canvas-statusbar">
      <div class="status-left">
        <span class="status-page">{{ page.name }}</span>
        <span class="status-sep">/</span>
        <span>{{ page.width }} × {{ page.height }}</span>
        <span class="status-sep">/</span>
        <span>{{ page.elements.length }} 个元素</span>
        <span class="status-sep">/</span>
        <span>{{ editor.pageAnnotations.length }} 条标注</span>
      </div>
      <span class="status-hint">{{ toolHint }}</span>
      <span class="status-zoom mono">{{ Math.round(editor.zoom * 100) }}%</span>
    </footer>
  </section>
</template>

<style scoped>
.editor-canvas {
  position: relative;
  min-width: 0;
  min-height: 0;
  height: 100%;
  display: flex;
  flex-direction: column;
  background: #e8e5de;
  overflow: hidden;
}

.canvas-toolbar {
  display: flex;
  align-items: center;
  gap: 6px;
  height: 44px;
  flex: none;
  padding: 0 12px;
  border-bottom: 1px solid var(--ink-200);
  background: rgba(246, 244, 239, 0.96);
  backdrop-filter: blur(10px);
  z-index: 5;
}

.tool-group,
.zoom-group {
  display: flex;
  align-items: center;
  gap: 3px;
}

.tool-btn,
.tool-icon,
.zoom-value {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  height: 28px;
  padding: 0 8px;
  border: 1px solid transparent;
  border-radius: 6px;
  background: transparent;
  color: var(--ink-600);
  font-size: 10px;
  font-weight: 650;
  cursor: pointer;
  transition: background-color 120ms ease, color 120ms ease, border-color 120ms ease;
}

.tool-btn:hover:not(:disabled),
.tool-icon:hover,
.zoom-value:hover {
  border-color: var(--ink-200);
  background: var(--surface);
  color: var(--ink-950);
}

.tool-btn.is-active {
  border-color: var(--ink-200);
  background: var(--surface);
  color: var(--ink-950);
  box-shadow: var(--shadow-xs);
}

.tool-btn:disabled {
  cursor: not-allowed;
  opacity: 0.36;
}

.tool-icon {
  width: 28px;
  padding: 0;
}

.zoom-value {
  min-width: 68px;
  font-size: 9px;
  font-family: var(--font-mono);
}

.canvas-tool-divider {
  width: 1px;
  height: 18px;
  margin: 0 3px;
  background: var(--ink-200);
}

.canvas-tool-spacer {
  flex: 1;
}

.annotation-toggle.is-active {
  border-color: #efd2c8;
  background: var(--accent-50);
  color: var(--accent-700);
}

.canvas-viewport {
  position: relative;
  flex: 1;
  min-height: 0;
  overflow: auto;
  background:
    radial-gradient(circle at 1px 1px, rgba(30, 29, 26, 0.12) 1px, transparent 0) 0 0 / 20px 20px,
    #e8e5de;
  overscroll-behavior: contain;
}

.canvas-viewport.tool-pan {
  cursor: grab;
}

.canvas-viewport.tool-pan:active {
  cursor: grabbing;
}

.canvas-pan-layer {
  min-width: 100%;
  min-height: 100%;
  display: flex;
  justify-content: center;
  align-items: flex-start;
  padding: 34px;
  will-change: transform;
}

.canvas-stage-content {
  position: relative;
  flex: none;
}

.canvas-page-holder {
  position: relative;
  transform-origin: top left;
  border-radius: 12px;
}

.tool-pan .canvas-page-holder {
  pointer-events: none;
}

.annotation-svg {
  position: absolute;
  inset: 0;
  z-index: 24;
  width: 100%;
  height: 100%;
  overflow: visible;
  pointer-events: none;
}

.annotation-line {
  fill: none;
  stroke: #d64b2a;
  stroke-width: 1.5;
  stroke-dasharray: 4 4;
  opacity: 0.64;
  vector-effect: non-scaling-stroke;
}

.annotation-line.is-bound {
  stroke-dasharray: none;
  opacity: 0.82;
}

.annotation-line.is-active {
  stroke-width: 2.2;
  opacity: 1;
}

.annotation-anchor {
  fill: #fff;
  stroke: #d64b2a;
  stroke-width: 1.8;
  vector-effect: non-scaling-stroke;
}

.annotation-anchor.is-active {
  fill: #d64b2a;
}

.annotation-pin {
  position: absolute;
  z-index: 26;
  display: inline-flex;
  align-items: center;
  gap: 0;
  padding: 0;
  border: 0;
  background: transparent;
  transform: translate(-50%, -50%);
  cursor: grab;
  touch-action: none;
  pointer-events: auto;
}

.annotation-pin:active,
.annotation-pin.is-dragging {
  cursor: grabbing;
}

.annotation-pin-number {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border: 2px solid #fff;
  border-radius: 50% 50% 50% 7px;
  background: var(--accent-500);
  color: #fff;
  font-size: 10px;
  font-weight: 800;
  box-shadow: 0 5px 14px rgba(23, 22, 20, 0.25);
  transition: transform 120ms ease, box-shadow 120ms ease;
}

.annotation-pin:hover .annotation-pin-number,
.annotation-pin.is-active .annotation-pin-number {
  transform: scale(1.08);
  box-shadow: 0 7px 18px rgba(23, 22, 20, 0.3), 0 0 0 4px rgba(214, 75, 42, 0.17);
}

.annotation-pin.type-interaction .annotation-pin-number { background: var(--good-500); }
.annotation-pin.type-business_rule .annotation-pin-number { background: var(--warn-500); }
.annotation-pin.type-question .annotation-pin-number { background: var(--violet-600); }
.annotation-pin.type-field .annotation-pin-number { background: var(--ink-700); }
.annotation-pin.type-development .annotation-pin-number { background: #4f7562; }
.annotation-pin.is-resolved .annotation-pin-number { opacity: 0.58; }

.annotation-pin-label {
  max-width: 180px;
  margin-left: 6px;
  padding: 4px 7px;
  overflow: hidden;
  border-radius: 6px;
  background: var(--ink-950);
  color: #fff;
  font-size: 9px;
  font-weight: 650;
  white-space: nowrap;
  text-overflow: ellipsis;
  box-shadow: var(--shadow-md);
}

.canvas-statusbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  height: 30px;
  flex: none;
  padding: 0 12px;
  border-top: 1px solid var(--ink-200);
  background: rgba(246, 244, 239, 0.96);
  color: var(--ink-500);
  font-size: 9px;
}

.status-left {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.status-page {
  color: var(--ink-800);
  font-weight: 700;
}

.status-sep {
  color: var(--ink-300);
}

.status-hint {
  flex: 1;
  overflow: hidden;
  text-align: center;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.status-zoom {
  color: var(--ink-700);
}

.canvas-empty {
  flex: 1;
  display: grid;
  place-items: center;
  background: #e8e5de;
}

@media (max-width: 1050px) {
  .canvas-statusbar .status-hint {
    display: none;
  }
}

@media (max-width: 640px) {
  .canvas-toolbar {
    overflow-x: auto;
  }

  .canvas-pan-layer {
    padding: 20px;
  }

  .status-left span:nth-child(n + 4) {
    display: none;
  }
}
</style>

<script setup lang="ts">
import type {
  PrototypeElement,
  PrototypeInteraction,
  PrototypePage,
} from '#shared/types/studio'
import PrototypeElementView from './PrototypeElement.vue'
interface PrototypeActionPayload {
  trigger: 'action' | 'row-action' | 'submit' | 'search' | 'reset' | 'tab' | 'close' | 'navigate'
  interactionId?: string
  actionId?: string
  label?: string
  rowIndex?: number
  tabId?: string
  pageSlug?: string
  values?: Record<string, string>
}

const props = withDefaults(
  defineProps<{
    page: PrototypePage
    interactions: PrototypeInteraction[]
    pages: PrototypePage[]
    mode?: 'edit' | 'preview' | 'readonly'
    captureMode?: 'select' | 'annotate'
    selectedElementId?: string | null
    activeAnnotationId?: string | null
  }>(),
  {
    mode: 'preview',
    captureMode: 'select',
    selectedElementId: null,
    activeAnnotationId: null,
  },
)

const emit = defineEmits<{
  'select-element': [elementId: string | null]
  navigate: [pageSlug: string]
  'canvas-click': [payload: { xPct: number; yPct: number; elementId?: string }]
}>()

const pageSurface = ref<HTMLElement | null>(null)
const openOverlayId = ref<string | null>(null)
const runtimeTabs = ref<Record<string, string>>({})
const runtimeVisibility = ref<Record<string, boolean>>({})
const toast = ref('')
let toastTimer: ReturnType<typeof setTimeout> | null = null

const interactive = computed(() => props.mode !== 'edit')
const elements = computed(() => {
  const sorted = [...props.page.elements].sort((a, b) => (a.layout.zIndex ?? 1) - (b.layout.zIndex ?? 1))
  return sorted
})

const overlayElements = computed<PrototypeElement[]>(() =>
  elements.value.filter(
    (element) =>
      (element.type === 'modal' || element.type === 'drawer') &&
      element.id === openOverlayId.value,
  ),
)

function elementVisible(element: PrototypeElement): boolean {
  if (element.type === 'modal' || element.type === 'drawer') {
    if (element.id === openOverlayId.value) return false
    return !element.layout.hidden
  }
  if (runtimeVisibility.value[element.id] === false) return false
  return !element.layout.hidden
}

function styleFor(element: PrototypeElement) {
  return {
    left: `${element.layout.x}px`,
    top: `${element.layout.y}px`,
    width: `${element.layout.width}px`,
    height: element.layout.height ? `${element.layout.height}px` : 'auto',
    zIndex: element.layout.zIndex ?? 1,
  }
}

function activeTabFor(element: PrototypeElement): string {
  return runtimeTabs.value[element.id] || element.props.tabs?.[0]?.id || element.props.activeId || ''
}

function showToast(message: string) {
  if (!message) return
  toast.value = message
  if (toastTimer) clearTimeout(toastTimer)
  toastTimer = setTimeout(() => {
    toast.value = ''
  }, 2200)
}

function relativePosition(event: MouseEvent | PointerEvent) {
  const surface = pageSurface.value
  if (!surface) return { xPct: 0, yPct: 0 }
  const rect = surface.getBoundingClientRect()
  return {
    xPct: Math.min(100, Math.max(0, ((event.clientX - rect.left) / rect.width) * 100)),
    yPct: Math.min(100, Math.max(0, ((event.clientY - rect.top) / rect.height) * 100)),
  }
}

function handleSurfaceClick(event: MouseEvent) {
  if (props.mode === 'edit' && props.captureMode === 'annotate') {
    emit('canvas-click', relativePosition(event))
  } else if (props.mode === 'edit') {
    emit('select-element', null)
  }
}

function handleBoxClick(event: MouseEvent, element: PrototypeElement) {
  if (props.mode === 'edit' && props.captureMode === 'annotate') {
    event.stopPropagation()
    emit('canvas-click', { ...relativePosition(event), elementId: element.id })
    return
  }
  if (props.mode === 'edit') {
    event.stopPropagation()
    emit('select-element', element.id)
  }
}

function findInteraction(payload: PrototypeActionPayload, element: PrototypeElement): PrototypeInteraction | null {
  if (payload.interactionId) {
    const exact = props.interactions.find((item) => item.id === payload.interactionId)
    if (exact) return exact
  }
  return props.interactions.find((item) => item.elementId === element.id) ?? null
}

function closeOverlay() {
  openOverlayId.value = null
}

function runInteraction(interaction: PrototypeInteraction | null, element: PrototypeElement) {
  if (!interaction) {
    if (element.type === 'search-form') showToast('已按当前条件刷新模拟数据')
    else if (element.type === 'form' || element.type === 'modal') showToast('表单已提交（原型演示）')
    else showToast('操作已触发')
    return
  }
  const config = interaction.config
  switch (interaction.type) {
    case 'open-modal':
    case 'open-drawer':
    case 'table-row-action': {
      if (config.targetElementId && props.page.elements.some((item) => item.id === config.targetElementId)) {
        openOverlayId.value = config.targetElementId
      } else {
        showToast(config.message || '目标弹窗或抽屉尚未配置')
      }
      break
    }
    case 'navigate': {
      const targetPage = props.pages.find((page) => page.id === config.targetPageId)
      if (targetPage) emit('navigate', targetPage.slug)
      else showToast('目标页面尚未配置')
      break
    }
    case 'switch-tab': {
      const targetId = config.targetElementId || element.id
      if (config.targetTabId) runtimeTabs.value[targetId] = config.targetTabId
      if (config.message) showToast(config.message)
      break
    }
    case 'toggle-visibility': {
      const targetId = config.targetElementId || element.id
      const current = runtimeVisibility.value[targetId]
      runtimeVisibility.value[targetId] =
        config.visibility === 'show'
          ? true
          : config.visibility === 'hide'
            ? false
            : current === false
      if (config.message) showToast(config.message)
      break
    }
    case 'submit-form':
      if (config.targetElementId) closeOverlay()
      showToast(config.message || '已保存')
      break
    case 'set-status':
      showToast(config.message || `状态已更新为「${config.statusValue || '已完成'}」`)
      break
    default:
      showToast(config.message || '操作已触发')
  }
}

function handleAction(element: PrototypeElement, payload: PrototypeActionPayload) {
  if (!interactive.value) return
  if (payload.trigger === 'close') {
    closeOverlay()
    return
  }
  if (payload.trigger === 'navigate' && payload.pageSlug) {
    emit('navigate', payload.pageSlug)
    return
  }
  if (payload.trigger === 'tab') {
    if (payload.tabId) runtimeTabs.value[element.id] = payload.tabId
    const interaction = findInteraction(payload, element)
    if (interaction?.type === 'switch-tab' && interaction.config.targetTabId) {
      runtimeTabs.value[interaction.config.targetElementId || element.id] = interaction.config.targetTabId
    }
    return
  }
  if (payload.trigger === 'reset') {
    showToast('筛选条件已重置')
    return
  }
  const interaction = findInteraction(payload, element)
  runInteraction(interaction, element)
}

onBeforeUnmount(() => {
  if (toastTimer) clearTimeout(toastTimer)
})
</script>

<template>
  <div
    ref="pageSurface"
    class="prototype-page-surface"
    :class="[`mode-${mode}`, `capture-${captureMode}`, page.background === 'muted' ? 'is-muted' : 'is-paper']"
    :style="{ width: `${page.width}px`, height: `${page.height}px` }"
    @click="handleSurfaceClick"
  >
    <div class="prototype-grid" aria-hidden="true" />
    <div
      v-for="element in elements"
      v-show="elementVisible(element)"
      :key="element.id"
      class="prototype-element-box"
      :class="{
        'is-selected': selectedElementId === element.id,
        'is-locked-type': element.type === 'navigation',
      }"
      :style="styleFor(element)"
      @click="handleBoxClick($event, element)"
    >
      <PrototypeElementView
        :element="element"
        :interactive="interactive"
        :active-tab-id="activeTabFor(element)"
        :selected="selectedElementId === element.id"
        @action="handleAction(element, $event)"
        @select="emit('select-element', element.id)"
      />
      <span v-if="mode === 'edit' && selectedElementId === element.id" class="selection-label">
        {{ element.name }}
      </span>
      <template v-if="mode === 'edit' && selectedElementId === element.id">
        <span
          v-for="handle in ['nw', 'ne', 'sw', 'se']"
          :key="handle"
          class="selection-handle"
          :class="`handle-${handle}`"
        />
      </template>
    </div>

    <template v-for="element in overlayElements" :key="`overlay-${element.id}`">
      <div class="prototype-overlay" @click.self="closeOverlay">
        <div
          class="prototype-overlay-dialog"
          :class="element.type === 'drawer' ? 'overlay-drawer' : 'overlay-modal'"
        >
          <PrototypeElementView
            :element="element"
            interactive
            @action="handleAction(element, $event)"
          />
        </div>
      </div>
    </template>

    <slot />

    <Transition name="toast">
      <div v-if="toast" class="prototype-toast" role="status" aria-live="polite">{{ toast }}</div>
    </Transition>
  </div>
</template>

<style scoped>
.prototype-page-surface {
  position: relative;
  flex: none;
  overflow: hidden;
  transform-origin: top left;
  border-radius: 12px;
  background: var(--surface-warm);
  color: var(--ink-950);
  box-shadow: 0 18px 52px rgba(23, 22, 20, 0.13), 0 2px 6px rgba(23, 22, 20, 0.05);
  user-select: none;
}

.prototype-page-surface.is-muted {
  background: #efede7;
}

.prototype-grid {
  position: absolute;
  inset: 0;
  z-index: 0;
  pointer-events: none;
  opacity: 0;
  background-image:
    linear-gradient(to right, rgba(32, 31, 28, 0.055) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(32, 31, 28, 0.055) 1px, transparent 1px);
  background-size: 24px 24px;
}

.mode-edit .prototype-grid {
  opacity: 1;
}

.prototype-element-box {
  position: absolute;
  border: 1px solid transparent;
  border-radius: 10px;
  transition: border-color 120ms ease, box-shadow 120ms ease;
}

.mode-edit .prototype-element-box {
  cursor: pointer;
}

.mode-edit .prototype-element-box:hover {
  border-color: rgba(214, 75, 42, 0.5);
  box-shadow: 0 0 0 3px rgba(214, 75, 42, 0.09);
}

.mode-edit .prototype-element-box.is-selected {
  z-index: 12 !important;
  border-color: var(--accent-500);
  box-shadow: 0 0 0 3px rgba(214, 75, 42, 0.16);
}

.mode-edit.capture-annotate .prototype-element-box {
  cursor: crosshair;
}

.selection-label {
  position: absolute;
  left: -1px;
  bottom: calc(100% + 4px);
  max-width: 200px;
  padding: 3px 7px;
  overflow: hidden;
  border-radius: 5px;
  background: var(--accent-500);
  color: #fff;
  font-size: 9px;
  font-weight: 700;
  line-height: 1.35;
  white-space: nowrap;
  text-overflow: ellipsis;
  pointer-events: none;
}

.selection-handle {
  position: absolute;
  width: 8px;
  height: 8px;
  border: 1.5px solid #fff;
  border-radius: 2px;
  background: var(--accent-500);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.22);
  pointer-events: none;
}

.handle-nw { left: -4px; top: -4px; }
.handle-ne { right: -4px; top: -4px; }
.handle-sw { left: -4px; bottom: -4px; }
.handle-se { right: -4px; bottom: -4px; }

.prototype-overlay {
  position: absolute;
  inset: 0;
  z-index: 30;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(23, 22, 20, 0.42);
  backdrop-filter: blur(2px);
  animation: overlay-in 150ms ease both;
}

.prototype-overlay-dialog.overlay-modal {
  width: 560px;
  max-width: calc(100% - 64px);
  max-height: 82%;
  border-radius: 16px;
  overflow: hidden;
  box-shadow: 0 28px 80px rgba(15, 14, 13, 0.32);
  animation: dialog-in 160ms ease both;
}

.prototype-overlay-dialog.overlay-drawer {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  width: 440px;
  max-width: 86%;
  box-shadow: -18px 0 64px rgba(15, 14, 13, 0.26);
  animation: drawer-in 180ms ease both;
}

.prototype-toast {
  position: absolute;
  left: 50%;
  bottom: 22px;
  z-index: 60;
  max-width: 70%;
  padding: 9px 14px;
  transform: translateX(-50%);
  border-radius: 9px;
  background: var(--ink-950);
  color: #fff;
  font-size: 11px;
  font-weight: 600;
  box-shadow: 0 12px 32px rgba(15, 14, 13, 0.25);
  pointer-events: none;
}

.toast-enter-active,
.toast-leave-active {
  transition: opacity 150ms ease, transform 150ms ease;
}

.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translate(-50%, 8px);
}

@keyframes overlay-in {
  from { opacity: 0; }
  to { opacity: 1; }
}

@keyframes dialog-in {
  from { opacity: 0; transform: translateY(8px) scale(0.985); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}

@keyframes drawer-in {
  from { transform: translateX(18px); opacity: 0.5; }
  to { transform: translateX(0); opacity: 1; }
}
</style>

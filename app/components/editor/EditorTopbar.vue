<script setup lang="ts">
import {
  ArrowLeft,
  ChevronDown,
  Download,
  Eye,
  EyeOff,
  FileJson2,
  FileText,
  LayoutPanelLeft,
  PanelRight,
  PencilRuler,
  Play,
  Redo2,
  Save,
  Share2,
  Undo2,
} from 'lucide-vue-next'
import { NDropdown, useMessage } from 'naive-ui'
import { h } from 'vue'
import { useStudioDownload } from '~/composables/useStudioDownload'
import { useEditorStore } from '~/stores/editor'

const emit = defineEmits<{
  'toggle-sidebar': []
  'toggle-inspector': []
}>()

const editor = useEditorStore()
const message = useMessage()
const { exporting, download: downloadFile } = useStudioDownload()

const exportOptions = [
  { label: '导出可交互 HTML', key: 'html', icon: () => h(FileText, { size: 15 }) },
  { label: '导出 PDF', key: 'pdf', icon: () => h(FileText, { size: 15 }) },
  { label: '导出需求 JSON', key: 'json', icon: () => h(FileJson2, { size: 15 }) },
  { label: '导出标注 JSON', key: 'annotations', icon: () => h(FileJson2, { size: 15 }) },
  { type: 'divider', key: 'd1' },
  { label: '版本与分享设置', key: 'delivery', icon: () => h(Share2, { size: 15 }) },
]

function setMode(mode: 'edit' | 'preview') {
  editor.mode = mode
  editor.selectElement(null)
  editor.selectAnnotation(null)
  editor.selectRequirement(null)
  if (mode === 'preview') editor.tool = 'select'
}

async function saveProject() {
  try {
    await editor.save()
    message.success('项目已保存')
  } catch (error) {
    message.error(error instanceof Error ? error.message : '保存失败')
  }
}

async function handleExport(selectedKey: string | number) {
  if (!editor.project) return
  const key = String(selectedKey)
  const base = `/api/projects/${editor.project.id}/export`
  if (key === 'delivery') {
    await navigateTo(`/projects/${editor.project.id}?tab=delivery`)
    return
  }
  const targets: Record<string, { endpoint: string; filename: string }> = {
    html: { endpoint: `${base}/html`, filename: `${editor.project.name}-交互原型.html` },
    pdf: { endpoint: `${base}/pdf`, filename: `${editor.project.name}-原型.pdf` },
    json: { endpoint: `${base}/json`, filename: `${editor.project.name}-需求.json` },
    annotations: { endpoint: `${base}/annotations`, filename: `${editor.project.name}-标注.json` },
  }
  const target = targets[key]
  if (!target) return
  try {
    await downloadFile(target.endpoint, target.filename, key)
    message.success('导出文件已开始下载')
  } catch (error) {
    message.error(error instanceof Error ? error.message : '导出失败')
  }
}

const saveLabel = computed(() => {
  if (editor.saving) return '保存中'
  if (editor.dirty) return '未保存'
  return '已保存'
})
</script>

<template>
  <header class="editor-topbar">
    <div class="topbar-left">
      <NuxtLink :to="editor.project ? `/projects/${editor.project.id}` : '/'" class="topbar-icon-btn" title="返回项目" aria-label="返回项目">
        <ArrowLeft :size="17" />
      </NuxtLink>
      <div class="topbar-project">
        <strong>{{ editor.project?.name || '原型编辑器' }}</strong>
        <span class="save-state" :class="{ 'is-dirty': editor.dirty, 'is-saving': editor.saving }">
          <i />
          {{ saveLabel }}
        </span>
      </div>
    </div>

    <div class="topbar-center">
      <div class="mode-switch" role="tablist" aria-label="编辑模式">
        <button type="button" class="mode-btn" :class="{ 'is-active': editor.mode === 'edit' }" @click="setMode('edit')">
          <PencilRuler :size="14" />
          编辑
        </button>
        <button type="button" class="mode-btn" :class="{ 'is-active': editor.mode === 'preview' }" @click="setMode('preview')">
          <Play :size="14" />
          预览
        </button>
      </div>
      <div class="topbar-divider" />
      <button type="button" class="topbar-icon-btn" :disabled="!editor.canUndo" title="撤销 (Ctrl+Z)" aria-label="撤销" @click="editor.undo()">
        <Undo2 :size="16" />
      </button>
      <button type="button" class="topbar-icon-btn" :disabled="!editor.canRedo" title="恢复 (Ctrl+Shift+Z)" aria-label="恢复" @click="editor.redo()">
        <Redo2 :size="16" />
      </button>
    </div>

    <div class="topbar-right">
      <button type="button" class="topbar-mobile-btn" title="打开页面与需求面板" aria-label="打开页面与需求面板" @click="emit('toggle-sidebar')">
        <LayoutPanelLeft :size="16" />
      </button>
      <button
        type="button"
        class="topbar-icon-btn"
        :class="{ 'is-active': editor.showAnnotations }"
        :title="editor.showAnnotations ? '隐藏标注' : '显示标注'"
        :aria-label="editor.showAnnotations ? '隐藏标注' : '显示标注'"
        @click="editor.showAnnotations = !editor.showAnnotations"
      >
        <Eye v-if="editor.showAnnotations" :size="16" />
        <EyeOff v-else :size="16" />
      </button>
      <button type="button" class="save-button" :disabled="editor.saving" @click="saveProject">
        <Save v-if="!editor.saving" :size="15" />
        <span v-else class="mini-spinner" />
        {{ editor.saving ? '保存中' : '保存' }}
      </button>
      <n-dropdown :options="exportOptions" trigger="click" :disabled="Boolean(exporting)" @select="handleExport">
        <button type="button" class="export-button" :disabled="Boolean(exporting)">
          <Download :size="15" />
          {{ exporting ? '导出中…' : '导出' }}
          <ChevronDown :size="13" />
        </button>
      </n-dropdown>
      <button type="button" class="topbar-mobile-btn" title="打开属性面板" aria-label="打开属性面板" @click="emit('toggle-inspector')">
        <PanelRight :size="16" />
      </button>
    </div>
  </header>
</template>

<style scoped>
.editor-topbar {
  height: 58px;
  display: grid;
  grid-template-columns: minmax(220px, 1fr) auto minmax(220px, 1fr);
  align-items: center;
  gap: 12px;
  padding: 0 12px;
  border-bottom: 1px solid var(--ink-100);
  background: rgba(251, 250, 247, 0.96);
  backdrop-filter: blur(14px);
  z-index: 50;
}

.topbar-left,
.topbar-center,
.topbar-right {
  display: flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
}

.topbar-right {
  justify-content: flex-end;
}

.topbar-icon-btn,
.topbar-mobile-btn {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  flex: none;
  border: 1px solid transparent;
  border-radius: 8px;
  background: transparent;
  color: var(--ink-600);
  cursor: pointer;
  transition: background-color 130ms ease, color 130ms ease, border-color 130ms ease;
}

.topbar-icon-btn:hover:not(:disabled),
.topbar-mobile-btn:hover {
  border-color: var(--ink-100);
  background: var(--surface);
  color: var(--ink-950);
}

.topbar-icon-btn:disabled {
  cursor: not-allowed;
  opacity: 0.35;
}

.topbar-icon-btn.is-active {
  background: var(--accent-50);
  color: var(--accent-700);
}

.topbar-project {
  min-width: 0;
}

.topbar-project strong {
  display: block;
  overflow: hidden;
  font-size: 13px;
  font-weight: 750;
  letter-spacing: -0.015em;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.save-state {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-top: 2px;
  color: var(--ink-500);
  font-size: 10px;
}

.save-state i {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--good-500);
}

.save-state.is-dirty {
  color: var(--warn-700);
}

.save-state.is-dirty i {
  background: var(--warn-500);
}

.save-state.is-saving i {
  background: var(--accent-500);
  animation: pulse-dot 900ms ease infinite;
}

.mode-switch {
  display: flex;
  gap: 2px;
  padding: 3px;
  border: 1px solid var(--ink-100);
  border-radius: 9px;
  background: var(--paper);
}

.mode-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 27px;
  padding: 0 10px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--ink-500);
  font-size: 11px;
  font-weight: 650;
  cursor: pointer;
}

.mode-btn.is-active {
  background: var(--surface);
  color: var(--ink-950);
  box-shadow: var(--shadow-xs);
}

.topbar-divider {
  width: 1px;
  height: 20px;
  margin: 0 2px;
  background: var(--ink-100);
}

.save-button,
.export-button {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  padding: 0 11px;
  border: 1px solid var(--ink-200);
  border-radius: 8px;
  background: var(--surface);
  color: var(--ink-800);
  font-size: 11px;
  font-weight: 680;
  cursor: pointer;
  transition: background-color 130ms ease, border-color 130ms ease;
}

.save-button:hover:not(:disabled),
.export-button:hover:not(:disabled) {
  background: var(--ink-50);
  border-color: var(--ink-300);
}

.export-button {
  border-color: var(--ink-950);
  background: var(--ink-950);
  color: #fff;
}

.export-button:hover:not(:disabled) {
  background: var(--ink-800);
  border-color: var(--ink-800);
}

.save-button:disabled,
.export-button:disabled {
  cursor: not-allowed;
  opacity: 0.55;
}

.topbar-mobile-btn {
  display: none;
}

.mini-spinner {
  width: 13px;
  height: 13px;
  border: 1.5px solid var(--ink-300);
  border-top-color: var(--accent-500);
  border-radius: 50%;
  animation: spin 700ms linear infinite;
}

@keyframes pulse-dot {
  0%, 100% { opacity: 0.35; }
  50% { opacity: 1; }
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

@media (max-width: 1050px) {
  .editor-topbar {
    grid-template-columns: minmax(0, 1fr) auto;
  }

  .topbar-center {
    display: none;
  }

  .topbar-mobile-btn {
    display: grid;
  }
}

@media (max-width: 620px) {
  .topbar-project {
    max-width: 120px;
  }

  .save-button {
    width: 32px;
    padding: 0;
    justify-content: center;
    font-size: 0;
  }
}
</style>

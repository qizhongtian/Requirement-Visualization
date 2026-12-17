<script setup lang="ts">
import { NSelect, useMessage } from 'naive-ui'
import {
  CheckCircle2,
  Code2,
  Download,
  FileCode2,
  FileUp,
  ListChecks,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  UploadCloud,
} from 'lucide-vue-next'
import type { ProjectSnapshot, SourceDocument } from '#shared/types/studio'
import { formatDateTime } from '#shared/utils/studio'
import { useProjectsStore } from '~/stores/projects'

const props = defineProps<{
  project: ProjectSnapshot
}>()

const projectsStore = useProjectsStore()
const message = useMessage()

const uploadMode = ref<'file' | 'paste'>('file')
const sourceHtml = ref('')
const sourceFilename = ref('requirements.html')
const sourceMime = ref('text/html')
const uploading = ref(false)
const parsingId = ref<string | null>(null)
const selectedDocumentId = ref('')
const dragActive = ref(false)
const fileInput = ref<HTMLInputElement | null>(null)

const selectedDocument = computed<SourceDocument | null>(() => {
  const docs = props.project.sourceDocuments
  return docs.find((doc) => doc.id === selectedDocumentId.value) ?? docs[0] ?? null
})

const previewDocument = computed(() => selectedDocument.value)
const documentOptions = computed(() =>
  props.project.sourceDocuments.map((doc) => ({
    label: `${doc.filename} · ${formatDateTime(doc.createdAt)}`,
    value: doc.id,
  })),
)

watch(
  () => props.project.sourceDocuments.map((doc) => doc.id).join(','),
  () => {
    if (!props.project.sourceDocuments.some((doc) => doc.id === selectedDocumentId.value)) {
      selectedDocumentId.value = props.project.sourceDocuments[0]?.id ?? ''
    }
  },
  { immediate: true },
)

function fileSizeKb(text: string): string {
  return (new TextEncoder().encode(text).length / 1024).toFixed(1)
}

function openFilePicker() {
  fileInput.value?.click()
}

async function readFile(file: File) {
  if (!/\.(html?|xhtml)$/i.test(file.name) && !/^(text\/html|application\/xhtml\+xml)$/i.test(file.type)) {
    message.warning('仅支持 .html 或 .htm 文件')
    return
  }
  if (file.size > 2_000_000) {
    message.warning('HTML 文件不能超过 2 MB')
    return
  }
  const text = await file.text()
  sourceHtml.value = text
  sourceFilename.value = file.name
  sourceMime.value = 'text/html'
  uploadMode.value = 'file'
  message.success(`已读取 ${file.name}，可继续导入`)
}

async function handleFileChange(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (file) await readFile(file)
}

async function handleDrop(event: DragEvent) {
  dragActive.value = false
  const file = event.dataTransfer?.files?.[0]
  if (file) await readFile(file)
}

async function importDocument() {
  const html = sourceHtml.value.trim()
  if (!html) {
    message.warning(uploadMode.value === 'file' ? '请先选择 HTML 文件' : '请粘贴 HTML 源码')
    return
  }
  uploading.value = true
  try {
    const result = await projectsStore.uploadDocument(props.project.id, {
      filename: uploadMode.value === 'file' ? sourceFilename.value : `pasted-${Date.now()}.html`,
      html,
      mimeType: uploadMode.value === 'file' ? sourceMime.value : 'text/html',
    })
    selectedDocumentId.value = result.document.id
    sourceHtml.value = ''
    message.success('HTML 已独立保存并生成安全预览')
  } catch (error) {
    message.error(error instanceof Error ? error.message : 'HTML 导入失败')
  } finally {
    uploading.value = false
  }
}

async function parseSelectedDocument() {
  if (!selectedDocument.value) return
  parsingId.value = selectedDocument.value.id
  try {
    const result = await projectsStore.parseDocument(props.project.id, selectedDocument.value.id)
    if (result.warning) message.warning(result.warning)
    else message.success(`结构化需求已生成，共 ${Object.values(result.project.requirements.collections).flat().length} 条`)
  } catch (error) {
    message.error(error instanceof Error ? error.message : '需求解析失败')
  } finally {
    parsingId.value = null
  }
}

const outlineStats = computed(() => {
  const outline = selectedDocument.value?.outline
  if (!outline) return []
  return [
    { label: '标题', value: outline.headings.length },
    { label: '表格', value: outline.tables.length },
    { label: '表单', value: outline.forms.length },
    { label: '按钮', value: outline.buttons.length },
    { label: '列表', value: outline.lists.length },
    { label: '图片', value: outline.images.length },
  ]
})
</script>

<template>
  <div class="source-panel">
    <section class="source-import-card card">
      <div class="source-card-head">
        <div>
          <span class="eyebrow"><Code2 :size="12" /> Source import</span>
          <h2>导入原始 HTML 需求</h2>
          <p>原始文件独立保存，不会被解析结果覆盖；预览使用无脚本 sandbox iframe。</p>
        </div>
        <span class="safe-badge"><ShieldCheck :size="14" /> 安全隔离</span>
      </div>

      <div class="import-mode-switch">
        <button type="button" :class="{ 'is-active': uploadMode === 'file' }" @click="uploadMode = 'file'">
          <UploadCloud :size="14" />
          上传文件
        </button>
        <button type="button" :class="{ 'is-active': uploadMode === 'paste' }" @click="uploadMode = 'paste'">
          <FileCode2 :size="14" />
          粘贴源码
        </button>
      </div>

      <template v-if="uploadMode === 'file'">
        <input
          ref="fileInput"
          class="hidden-file-input"
          type="file"
          accept=".html,.htm,text/html"
          @change="handleFileChange"
        />
        <button
          type="button"
          class="dropzone"
          :class="{ 'is-dragging': dragActive }"
          @click="openFilePicker"
          @dragover.prevent="dragActive = true"
          @dragleave.prevent="dragActive = false"
          @drop.prevent="handleDrop"
        >
          <span class="dropzone-icon"><FileUp :size="22" /></span>
          <strong>{{ sourceHtml ? '已读取文件，点击可重新选择' : '拖拽 HTML 文件到这里，或点击选择' }}</strong>
          <span>仅支持 .html / .htm，最大 2 MB</span>
        </button>
        <div v-if="sourceHtml" class="selected-file">
          <span class="selected-file-icon"><FileCode2 :size="17" /></span>
          <div>
            <strong>{{ sourceFilename }}</strong>
            <span>{{ fileSizeKb(sourceHtml) }} KB · 等待导入</span>
          </div>
          <CheckCircle2 :size="17" class="selected-file-check" />
        </div>
      </template>

      <template v-else>
        <label class="source-textarea-label">
          <span>HTML 源码</span>
          <textarea
            v-model="sourceHtml"
            class="source-textarea mono"
            spellcheck="false"
            placeholder="粘贴完整 HTML 源码，包括标题、表格、表单、按钮与业务规则说明..."
          />
        </label>
      </template>

      <button type="button" class="action-button action-button-accent import-button" :disabled="uploading || !sourceHtml.trim()" @click="importDocument">
        <UploadCloud :size="15" />
        {{ uploading ? '正在保存并解析结构…' : '保存原始文件并导入' }}
      </button>
    </section>

    <section class="source-preview-card card">
      <div class="preview-toolbar">
        <div class="preview-title">
          <span class="eyebrow"><ShieldCheck :size="12" /> Safe preview</span>
          <h2>原始需求预览</h2>
        </div>
        <div class="preview-actions">
          <n-select
            v-if="project.sourceDocuments.length > 0"
            v-model:value="selectedDocumentId"
            size="small"
            :options="documentOptions"
            style="width: 240px"
          />
          <a
            v-if="selectedDocument"
            :href="`/api/projects/${project.id}/documents/${selectedDocument.id}/download`"
            class="action-button preview-download"
          >
            <Download :size="14" />
            下载原文
          </a>
          <button
            v-if="selectedDocument"
            type="button"
            class="action-button action-button-primary"
            :disabled="parsingId === selectedDocument.id"
            @click="parseSelectedDocument"
          >
            <Sparkles v-if="parsingId !== selectedDocument.id" :size="14" />
            <RefreshCw v-else :size="14" class="spin" />
            {{ parsingId === selectedDocument.id ? '解析中…' : selectedDocument.status === 'parsed' ? '重新解析' : 'AI 提炼需求' }}
          </button>
        </div>
      </div>

      <template v-if="previewDocument">
        <div class="document-meta">
          <div class="meta-title">
            <strong>{{ previewDocument.title || previewDocument.filename }}</strong>
            <span>{{ previewDocument.filename }} · {{ (previewDocument.size / 1024).toFixed(1) }} KB · {{ formatDateTime(previewDocument.createdAt) }}</span>
          </div>
          <div class="meta-status">
            <span class="pill" :class="previewDocument.status === 'parsed' ? 'pill-good' : previewDocument.status === 'failed' ? 'pill-danger' : 'pill-neutral'">
              {{ previewDocument.status === 'parsed' ? '已解析' : previewDocument.status === 'failed' ? '解析失败' : '已导入' }}
            </span>
            <span v-if="previewDocument.parserMode" class="pill pill-accent">
              {{ previewDocument.parserMode === 'local' ? '本地引擎' : 'AI 引擎' }}
            </span>
          </div>
        </div>

        <div v-if="outlineStats.length > 0" class="outline-stats">
          <div v-for="item in outlineStats" :key="item.label" class="outline-stat">
            <strong class="mono">{{ item.value }}</strong>
            <span>{{ item.label }}</span>
          </div>
          <div class="outline-note">
            <ListChecks :size="13" />
            已识别页面结构与功能描述，可继续 AI 结构化提炼
          </div>
        </div>

        <div class="iframe-shell">
          <div class="iframe-security-bar">
            <ShieldCheck :size="13" />
            <span>隔离 iframe · sandbox 禁用脚本、表单提交、弹窗与同源访问</span>
            <span class="mono">sandbox=""</span>
          </div>
          <iframe
            :srcdoc="previewDocument.sanitizedHtml"
            sandbox=""
            referrerpolicy="no-referrer"
            title="原始 HTML 安全预览"
            class="preview-iframe"
          />
        </div>
      </template>

      <div v-else class="empty-state source-empty">
        <span class="empty-state-icon"><FileCode2 :size="22" /></span>
        <h3>还没有原始需求文档</h3>
        <p>在左侧上传 HTML 文件或粘贴源码，导入后这里会显示安全隔离预览与结构识别结果。</p>
      </div>
    </section>
  </div>
</template>

<style scoped>
.source-panel {
  display: grid;
  grid-template-columns: minmax(320px, 0.72fr) minmax(0, 1.28fr);
  gap: 18px;
  align-items: start;
}

.source-import-card,
.source-preview-card {
  padding: 20px;
}

.source-card-head,
.preview-toolbar {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
}

.source-card-head h2,
.preview-title h2 {
  margin-top: 6px;
  font-size: 18px;
  letter-spacing: -0.02em;
}

.source-card-head p {
  margin-top: 6px;
  color: var(--ink-500);
  font-size: 11px;
  line-height: 1.55;
}

.safe-badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  flex: none;
  padding: 5px 8px;
  border-radius: 99px;
  background: var(--good-100);
  color: var(--good-700);
  font-size: 9px;
  font-weight: 700;
}

.import-mode-switch {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 3px;
  margin-top: 18px;
  padding: 3px;
  border: 1px solid var(--ink-100);
  border-radius: 9px;
  background: var(--surface-warm);
}

.import-mode-switch button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  height: 32px;
  border: 0;
  border-radius: 7px;
  background: transparent;
  color: var(--ink-500);
  font-size: 11px;
  font-weight: 650;
  cursor: pointer;
}

.import-mode-switch button.is-active {
  background: var(--surface);
  color: var(--ink-950);
  box-shadow: var(--shadow-xs);
}

.hidden-file-input {
  display: none;
}

.dropzone {
  width: 100%;
  min-height: 164px;
  margin-top: 12px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 20px;
  border: 1px dashed var(--ink-200);
  border-radius: 11px;
  background: var(--surface-warm);
  color: var(--ink-500);
  cursor: pointer;
  transition: border-color 140ms ease, background-color 140ms ease;
}

.dropzone:hover,
.dropzone.is-dragging {
  border-color: var(--accent-400);
  background: var(--accent-50);
}

.dropzone-icon {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  margin-bottom: 10px;
  border-radius: 12px;
  background: var(--surface);
  color: var(--accent-600);
  box-shadow: var(--shadow-xs);
}

.dropzone strong {
  color: var(--ink-700);
  font-size: 12px;
  font-weight: 680;
}

.dropzone span:last-child {
  margin-top: 5px;
  font-size: 10px;
}

.selected-file {
  display: flex;
  align-items: center;
  gap: 9px;
  margin-top: 10px;
  padding: 9px 10px;
  border: 1px solid var(--ink-100);
  border-radius: 9px;
  background: var(--surface);
}

.selected-file-icon {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border-radius: 8px;
  background: var(--accent-50);
  color: var(--accent-600);
}

.selected-file div {
  min-width: 0;
  flex: 1;
}

.selected-file strong,
.selected-file span {
  display: block;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.selected-file strong {
  font-size: 11px;
}

.selected-file span {
  margin-top: 1px;
  color: var(--ink-400);
  font-size: 9px;
}

.selected-file-check {
  color: var(--good-500);
}

.source-textarea-label {
  display: block;
  margin-top: 12px;
}

.source-textarea-label > span {
  display: block;
  margin-bottom: 6px;
  color: var(--ink-600);
  font-size: 10px;
  font-weight: 650;
}

.source-textarea {
  width: 100%;
  min-height: 210px;
  padding: 11px;
  border: 1px solid var(--ink-200);
  border-radius: 9px;
  background: var(--surface-warm);
  color: var(--ink-800);
  font-size: 10px;
  line-height: 1.6;
  resize: vertical;
  outline: none;
}

.source-textarea:focus {
  border-color: var(--accent-400);
  box-shadow: 0 0 0 3px rgba(214, 75, 42, 0.09);
}

.import-button {
  width: 100%;
  margin-top: 12px;
}

.preview-actions {
  display: flex;
  align-items: center;
  gap: 7px;
  flex-wrap: wrap;
  justify-content: flex-end;
}

.preview-download {
  min-height: 30px;
  padding: 0 10px;
  font-size: 10px;
}

.document-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  margin-top: 18px;
  padding: 11px 12px;
  border: 1px solid var(--ink-100);
  border-radius: 10px;
  background: var(--surface-warm);
}

.meta-title {
  min-width: 0;
}

.meta-title strong,
.meta-title span {
  display: block;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.meta-title strong {
  font-size: 12px;
}

.meta-title span {
  margin-top: 2px;
  color: var(--ink-400);
  font-size: 9px;
}

.meta-status {
  display: flex;
  gap: 5px;
  flex: none;
}

.outline-stats {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 10px;
  overflow-x: auto;
}

.outline-stat {
  min-width: 50px;
  padding: 7px 9px;
  border: 1px solid var(--ink-100);
  border-radius: 8px;
  background: var(--surface);
  text-align: center;
}

.outline-stat strong,
.outline-stat span {
  display: block;
}

.outline-stat strong {
  font-size: 13px;
  line-height: 1.1;
}

.outline-stat span {
  margin-top: 3px;
  color: var(--ink-400);
  font-size: 8px;
}

.outline-note {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  margin-left: auto;
  color: var(--ink-400);
  font-size: 9px;
  white-space: nowrap;
}

.iframe-shell {
  margin-top: 11px;
  border: 1px solid var(--ink-100);
  border-radius: 11px;
  background: #fff;
  overflow: hidden;
}

.iframe-security-bar {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 10px;
  border-bottom: 1px solid var(--ink-100);
  background: #f6f9f6;
  color: var(--good-700);
  font-size: 9px;
  font-weight: 600;
}

.iframe-security-bar span:last-child {
  margin-left: auto;
  color: var(--ink-400);
  font-size: 8px;
}

.preview-iframe {
  display: block;
  width: 100%;
  height: 560px;
  border: 0;
  background: #fff;
}

.source-empty {
  min-height: 460px;
}

.spin {
  animation: spin 800ms linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

@media (max-width: 1080px) {
  .source-panel {
    grid-template-columns: 1fr;
  }

  .preview-iframe {
    height: 480px;
  }
}

@media (max-width: 640px) {
  .preview-toolbar {
    flex-direction: column;
  }

  .preview-actions {
    width: 100%;
    justify-content: flex-start;
  }

  .preview-actions :deep(.n-select) {
    width: 100% !important;
  }

  .preview-iframe {
    height: 380px;
  }
}
</style>

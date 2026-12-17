<script setup lang="ts">
import { NInput, NSwitch, useDialog, useMessage } from 'naive-ui'
import {
  ArchiveRestore,
  Check,
  Clock3,
  Copy,
  Download,
  ExternalLink,
  FileCode2,
  FileJson2,
  FileText,
  History,
  Link2,
  Plus,
  Share2,
  ShieldCheck,
  Sparkles,
} from 'lucide-vue-next'
import type { ProjectSnapshot, ProjectVersion } from '#shared/types/studio'
import { formatDateTime } from '#shared/utils/studio'
import { useStudioDownload } from '~/composables/useStudioDownload'
import { useProjectsStore } from '~/stores/projects'

const props = defineProps<{
  project: ProjectSnapshot
}>()

const projectsStore = useProjectsStore()
const message = useMessage()
const dialog = useDialog()
const { exporting, download } = useStudioDownload()

const origin = ref('')
const shareUpdating = ref(false)
const versionLabel = ref('')
const versionNote = ref('')
const creatingVersion = ref(false)
const restoringId = ref<string | null>(null)

const shareUrl = computed(() =>
  props.project.share.token && origin.value ? `${origin.value}/share/${props.project.share.token}` : '',
)

const sortedVersions = computed(() =>
  [...props.project.versions].sort((a, b) => b.number - a.number),
)

const exportItems = computed(() => [
  {
    key: 'html',
    title: '可交互 HTML',
    description: '单文件离线打开，保留页面跳转、按钮、弹窗、抽屉、表格行操作与标注浮层。',
    icon: FileCode2,
    accent: true,
    endpoint: `/api/projects/${props.project.id}/export/html`,
    filename: `${props.project.name}-交互原型.html`,
    disabled: props.project.pages.length === 0,
  },
  {
    key: 'pdf',
    title: '原型评审 PDF',
    description: '使用服务端 Playwright 渲染所有原型页面，适合评审归档与打印。',
    icon: FileText,
    accent: false,
    endpoint: `/api/projects/${props.project.id}/export/pdf`,
    filename: `${props.project.name}-原型.pdf`,
    disabled: props.project.pages.length === 0,
  },
  {
    key: 'json',
    title: '需求与原型 JSON',
    description: '完整导出结构化需求、原型页面、交互、流程图与标注数据。',
    icon: FileJson2,
    accent: false,
    endpoint: `/api/projects/${props.project.id}/export/json`,
    filename: `${props.project.name}-需求原型.json`,
    disabled: false,
  },
  {
    key: 'annotations',
    title: '标注数据 JSON',
    description: '导出标注相对坐标、连线、页面元素、关联需求与来源证据。',
    icon: FileJson2,
    accent: false,
    endpoint: `/api/projects/${props.project.id}/export/annotations`,
    filename: `${props.project.name}-标注.json`,
    disabled: props.project.annotations.length === 0,
  },
])

onMounted(() => {
  origin.value = window.location.origin
})

async function handleExport(item: (typeof exportItems.value)[number]) {
  if (item.disabled) return
  try {
    await download(item.endpoint, item.filename, item.key)
    message.success(`${item.title}已开始下载`)
  } catch (error) {
    message.error(error instanceof Error ? error.message : '导出失败')
  }
}

async function toggleShare(enabled: boolean) {
  shareUpdating.value = true
  try {
    const result = await projectsStore.updateShare(props.project.id, enabled)
    if (enabled) message.success(result.url ? '只读分享链接已开启' : '分享已开启')
    else message.info('只读分享已关闭')
  } catch (error) {
    message.error(error instanceof Error ? error.message : '分享设置更新失败')
  } finally {
    shareUpdating.value = false
  }
}

async function copyShareLink() {
  if (!shareUrl.value) return
  try {
    await navigator.clipboard.writeText(shareUrl.value)
    message.success('分享链接已复制')
  } catch {
    message.warning('浏览器未允许自动复制，请手动选择链接')
  }
}

async function createVersion() {
  const label = versionLabel.value.trim() || `手工版本 v${sortedVersions.value.length + 1}`
  creatingVersion.value = true
  try {
    await projectsStore.createVersion(props.project.id, {
      label,
      note: versionNote.value.trim(),
    })
    versionLabel.value = ''
    versionNote.value = ''
    message.success('新版本已保存，可用于回滚')
  } catch (error) {
    message.error(error instanceof Error ? error.message : '版本创建失败')
  } finally {
    creatingVersion.value = false
  }
}

function restoreVersion(version: ProjectVersion) {
  dialog.warning({
    title: `恢复到版本 v${version.number}？`,
    content: `将把当前需求、页面、交互、流程图和标注恢复到「${version.label}」。当前状态不会自动保存为新版本，建议先创建一个版本。`,
    positiveText: '确认恢复',
    negativeText: '取消',
    onPositiveClick: async () => {
      restoringId.value = version.id
      try {
        await projectsStore.restoreVersion(props.project.id, version.id)
        message.success(`已恢复至 v${version.number}`)
      } catch (error) {
        message.error(error instanceof Error ? error.message : '版本恢复失败')
      } finally {
        restoringId.value = null
      }
    },
  })
}
</script>

<template>
  <div class="delivery-panel">
    <div class="delivery-main">
      <section class="export-section card">
        <div class="section-head">
          <div>
            <span class="eyebrow"><Download :size="12" /> Export center</span>
            <h2>保存与导出</h2>
            <p>导出内容只来自当前 JSON 状态，不会执行 AI 生成的任意脚本或 HTML。</p>
          </div>
          <span class="pill pill-neutral">{{ project.pages.length }} 页面 · {{ project.annotations.length }} 标注</span>
        </div>

        <div class="export-grid">
          <article
            v-for="item in exportItems"
            :key="item.key"
            class="export-card"
            :class="{ 'is-disabled': item.disabled, 'is-accent': item.accent }"
          >
            <span class="export-icon"><component :is="item.icon" :size="19" /></span>
            <div class="export-card-copy">
              <strong>{{ item.title }}</strong>
              <p>{{ item.description }}</p>
            </div>
            <button
              type="button"
              class="action-button"
              :class="item.accent ? 'action-button-primary' : ''"
              :disabled="item.disabled || Boolean(exporting)"
              @click="handleExport(item)"
            >
              <Download :size="14" />
              {{ exporting === item.key ? '生成中…' : item.disabled ? '暂不可导出' : '导出' }}
            </button>
          </article>
        </div>
      </section>

      <section class="version-section card">
        <div class="section-head">
          <div>
            <span class="eyebrow"><History :size="12" /> Version history</span>
            <h2>原型版本</h2>
            <p>每次自动生成原型都会创建版本；也可以在任何人工编辑后保存快照并恢复。</p>
          </div>
        </div>

        <div class="version-create">
          <div class="version-create-fields">
            <label>
              <span class="field-label">版本名称</span>
              <n-input v-model:value="versionLabel" placeholder="例如：评审前定稿" size="large" maxlength="60" />
            </label>
            <label>
              <span class="field-label">变更备注</span>
              <n-input v-model:value="versionNote" placeholder="本次调整的页面或标注说明" size="large" maxlength="240" />
            </label>
          </div>
          <button type="button" class="action-button action-button-primary" :disabled="creatingVersion" @click="createVersion">
            <Plus :size="14" />
            {{ creatingVersion ? '保存中…' : '保存当前版本' }}
          </button>
        </div>

        <div v-if="sortedVersions.length === 0" class="version-empty">
          <History :size="22" />
          <strong>还没有历史版本</strong>
          <span>生成原型或点击上方按钮后会创建一个可恢复的快照。</span>
        </div>

        <div v-else class="version-list">
          <article v-for="version in sortedVersions" :key="version.id" class="version-item">
            <div class="version-number mono">v{{ version.number }}</div>
            <div class="version-copy">
              <strong>{{ version.label }}</strong>
              <p v-if="version.note">{{ version.note }}</p>
              <span>
                <Clock3 :size="11" />
                {{ formatDateTime(version.createdAt) }}
                · {{ version.pageCount }} 页面
                · {{ version.annotationCount }} 标注
              </span>
            </div>
            <button
              type="button"
              class="action-button version-restore"
              :disabled="restoringId === version.id"
              @click="restoreVersion(version)"
            >
              <ArchiveRestore :size="13" />
              {{ restoringId === version.id ? '恢复中…' : '恢复' }}
            </button>
          </article>
        </div>
      </section>
    </div>

    <aside class="delivery-aside">
      <section class="card share-card">
        <div class="aside-title">
          <span class="share-icon"><Share2 :size="17" /></span>
          <div>
            <strong>只读分享预览</strong>
            <span>接收者无需登录，仅能查看原型、交互与可见标注</span>
          </div>
        </div>

        <div class="share-status">
          <span class="share-state-dot" :class="{ 'is-on': project.share.enabled }" />
          <div>
            <strong>{{ project.share.enabled ? '分享链接已开启' : '分享链接已关闭' }}</strong>
            <span>{{ project.share.enabled ? '任何获得链接的人都能访问只读原型' : '开启后会生成不可猜测的随机 token' }}</span>
          </div>
          <n-switch
            :value="project.share.enabled"
            :loading="shareUpdating"
            @update:value="toggleShare($event)"
          />
        </div>

        <template v-if="project.share.enabled && shareUrl">
          <div class="share-url-box">
            <Link2 :size="14" />
            <input :value="shareUrl" readonly aria-label="只读分享链接" @focus="($event.target as HTMLInputElement).select()" />
            <button type="button" class="copy-btn" title="复制链接" aria-label="复制分享链接" @click="copyShareLink">
              <Copy :size="14" />
            </button>
          </div>
          <a :href="shareUrl" target="_blank" rel="noopener noreferrer" class="action-button share-open-button">
            <ExternalLink :size="14" />
            打开只读预览
          </a>
        </template>

        <div class="share-notes">
          <span><ShieldCheck :size="12" />不暴露原始 HTML 与历史版本</span>
          <span><Check :size="12" />仅返回分享确认前的原型快照</span>
          <span><Check :size="12" />关闭开关后链接立即失效</span>
        </div>
      </section>

      <section class="card delivery-checklist">
        <span class="eyebrow"><Sparkles :size="12" /> Delivery checklist</span>
        <h3>交付前检查</h3>
        <ul>
          <li :class="{ 'is-done': project.sourceDocuments.length > 0 }">
            <Check :size="13" />
            原始 HTML 已独立保存
          </li>
          <li :class="{ 'is-done': Object.values(project.requirements.collections).flat().length > 0 }">
            <Check :size="13" />
            结构化需求带来源证据
          </li>
          <li :class="{ 'is-done': project.pages.length > 0 }">
            <Check :size="13" />
            原型页面可点击交互
          </li>
          <li :class="{ 'is-done': project.annotations.length > 0 }">
            <Check :size="13" />
            关键区域已添加标注
          </li>
          <li :class="{ 'is-done': project.versions.length > 0 }">
            <Check :size="13" />
            已保存可回滚版本
          </li>
        </ul>
      </section>
    </aside>
  </div>
</template>

<style scoped>
.delivery-panel {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 330px;
  gap: 18px;
  align-items: start;
}

.delivery-main {
  display: flex;
  flex-direction: column;
  gap: 18px;
  min-width: 0;
}

.export-section,
.version-section {
  padding: 20px;
}

.section-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
}

.section-head h2 {
  margin-top: 6px;
  font-size: 19px;
  letter-spacing: -0.025em;
}

.section-head p {
  max-width: 68ch;
  margin-top: 5px;
  color: var(--ink-500);
  font-size: 11px;
  line-height: 1.55;
}

.export-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  margin-top: 16px;
}

.export-card {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  min-height: 176px;
  padding: 14px;
  border: 1px solid var(--ink-100);
  border-radius: 11px;
  background: var(--surface-warm);
}

.export-card.is-accent {
  border-color: #ecd0c6;
  background: linear-gradient(145deg, #fffaf7, #fff1eb);
}

.export-card.is-disabled {
  opacity: 0.55;
}

.export-icon {
  display: grid;
  place-items: center;
  width: 35px;
  height: 35px;
  border-radius: 10px;
  background: var(--surface);
  color: var(--ink-600);
  box-shadow: var(--shadow-xs);
}

.export-card.is-accent .export-icon {
  background: var(--accent-500);
  color: #fff;
}

.export-card-copy {
  margin: 11px 0 13px;
}

.export-card-copy strong {
  font-size: 12px;
  font-weight: 720;
}

.export-card-copy p {
  margin-top: 4px;
  color: var(--ink-500);
  font-size: 9px;
  line-height: 1.5;
}

.export-card .action-button {
  min-height: 31px;
  margin-top: auto;
  padding: 0 10px;
  font-size: 10px;
}

.version-create {
  display: flex;
  align-items: flex-end;
  gap: 10px;
  margin-top: 16px;
  padding: 13px;
  border: 1px solid var(--ink-100);
  border-radius: 10px;
  background: var(--surface-warm);
}

.version-create-fields {
  display: grid;
  grid-template-columns: 0.8fr 1.2fr;
  gap: 9px;
  flex: 1;
}

.version-create .action-button {
  flex: none;
  min-height: 38px;
}

.version-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 190px;
  color: var(--ink-400);
  text-align: center;
}

.version-empty strong {
  margin-top: 9px;
  color: var(--ink-700);
  font-size: 12px;
}

.version-empty span {
  margin-top: 4px;
  font-size: 10px;
}

.version-list {
  display: flex;
  flex-direction: column;
  gap: 7px;
  margin-top: 14px;
}

.version-item {
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 11px;
  border: 1px solid var(--ink-100);
  border-radius: 10px;
  background: var(--surface);
}

.version-number {
  display: grid;
  place-items: center;
  width: 40px;
  height: 36px;
  flex: none;
  border-radius: 9px;
  background: var(--ink-950);
  color: #fff;
  font-size: 11px;
  font-weight: 700;
}

.version-copy {
  min-width: 0;
  flex: 1;
}

.version-copy strong {
  display: block;
  font-size: 11px;
  font-weight: 700;
}

.version-copy p {
  margin-top: 2px;
  color: var(--ink-500);
  font-size: 9px;
}

.version-copy span {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-top: 4px;
  color: var(--ink-400);
  font-size: 8px;
}

.version-restore {
  min-height: 30px;
  flex: none;
  padding: 0 9px;
  font-size: 10px;
}

.delivery-aside {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.share-card {
  padding: 17px;
}

.aside-title {
  display: flex;
  gap: 10px;
}

.share-icon {
  display: grid;
  place-items: center;
  width: 35px;
  height: 35px;
  flex: none;
  border-radius: 10px;
  background: var(--accent-50);
  color: var(--accent-600);
}

.aside-title strong,
.aside-title span {
  display: block;
}

.aside-title strong {
  font-size: 13px;
}

.aside-title span {
  margin-top: 3px;
  color: var(--ink-500);
  font-size: 9px;
  line-height: 1.45;
}

.share-status {
  display: flex;
  align-items: center;
  gap: 9px;
  margin-top: 15px;
  padding: 11px;
  border: 1px solid var(--ink-100);
  border-radius: 9px;
  background: var(--surface-warm);
}

.share-state-dot {
  width: 8px;
  height: 8px;
  flex: none;
  border-radius: 99px;
  background: var(--ink-300);
}

.share-state-dot.is-on {
  background: var(--good-500);
  box-shadow: 0 0 0 4px rgba(45, 138, 93, 0.13);
}

.share-status > div {
  min-width: 0;
  flex: 1;
}

.share-status strong,
.share-status span {
  display: block;
}

.share-status strong {
  font-size: 10px;
}

.share-status div span {
  margin-top: 2px;
  color: var(--ink-400);
  font-size: 8px;
  line-height: 1.4;
}

.share-url-box {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 10px;
  padding: 6px 7px 6px 9px;
  border: 1px solid var(--ink-100);
  border-radius: 8px;
  background: var(--surface);
  color: var(--ink-400);
}

.share-url-box input {
  min-width: 0;
  flex: 1;
  border: 0;
  background: transparent;
  color: var(--ink-600);
  font-family: var(--font-mono);
  font-size: 8px;
  outline: none;
}

.copy-btn {
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  flex: none;
  border: 0;
  border-radius: 6px;
  background: var(--ink-50);
  color: var(--ink-600);
  cursor: pointer;
}

.copy-btn:hover {
  background: var(--accent-50);
  color: var(--accent-700);
}

.share-open-button {
  width: 100%;
  margin-top: 9px;
}

.share-notes {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px solid var(--ink-100);
  color: var(--ink-400);
  font-size: 8px;
}

.share-notes span {
  display: flex;
  align-items: center;
  gap: 5px;
}

.share-notes svg {
  color: var(--good-500);
}

.delivery-checklist {
  padding: 17px;
}

.delivery-checklist h3 {
  margin-top: 6px;
  font-size: 14px;
  letter-spacing: -0.015em;
}

.delivery-checklist ul {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 13px;
}

.delivery-checklist li {
  display: flex;
  align-items: center;
  gap: 7px;
  color: var(--ink-400);
  font-size: 9px;
}

.delivery-checklist li svg {
  color: var(--ink-300);
}

.delivery-checklist li.is-done {
  color: var(--ink-700);
}

.delivery-checklist li.is-done svg {
  color: var(--good-500);
}

@media (max-width: 1100px) {
  .delivery-panel {
    grid-template-columns: 1fr;
  }

  .delivery-aside {
    display: grid;
    grid-template-columns: 1fr 1fr;
  }
}

@media (max-width: 720px) {
  .export-grid,
  .delivery-aside {
    grid-template-columns: 1fr;
  }

  .version-create {
    align-items: stretch;
    flex-direction: column;
  }

  .version-create-fields {
    grid-template-columns: 1fr;
  }

  .version-item {
    align-items: flex-start;
    flex-wrap: wrap;
  }
}
</style>

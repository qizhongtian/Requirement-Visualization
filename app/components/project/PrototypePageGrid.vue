<script setup lang="ts">
import { NModal, NSelect, useDialog, useMessage } from 'naive-ui'
import {
  ArrowRight,
  Eye,
  Layers3,
  MessageSquareText,
  Network,
  PanelsTopLeft,
  RefreshCw,
  Sparkles,
  WandSparkles,
} from 'lucide-vue-next'
import type { ProjectSnapshot } from '#shared/types/studio'
import { countRequirements } from '#shared/utils/studio'
import PrototypeRenderer from '~/components/prototype/PrototypeRenderer.vue'
import { useProjectsStore } from '~/stores/projects'

const props = defineProps<{
  project: ProjectSnapshot
}>()

const emit = defineEmits<{
  'open-editor': [pageId?: string]
  'open-flows': []
  'go-source': []
}>()

const projectsStore = useProjectsStore()
const message = useMessage()
const dialog = useDialog()

const generating = ref(false)
const showPreview = ref(false)
const previewPageId = ref('')
const gridRef = ref<HTMLElement | null>(null)
const gridWidth = ref(1000)
let resizeObserver: ResizeObserver | null = null

const requirementsCount = computed(() => countRequirements(props.project.requirements))
const previewPage = computed(() => props.project.pages.find((page) => page.id === previewPageId.value) ?? props.project.pages[0] ?? null)
const gridColumns = computed(() => (gridWidth.value < 760 ? 1 : 2))
const thumbnailScale = computed(() => {
  const gap = 14
  const cardWidth = Math.max(260, (gridWidth.value - gap * (gridColumns.value - 1)) / gridColumns.value)
  return Math.min(0.62, cardWidth / 1280)
})
const thumbnailHeight = computed(() => Math.ceil(900 * thumbnailScale.value))

function moduleName(moduleId?: string) {
  if (!moduleId) return '未归属模块'
  return props.project.requirements.collections.modules.find((item) => item.moduleRef === moduleId)?.title || '功能模块'
}

function pageAnnotationCount(pageId: string) {
  return props.project.annotations.filter((annotation) => annotation.pageId === pageId).length
}

function openPreview(pageId: string) {
  previewPageId.value = pageId
  showPreview.value = true
}

function navigatePreview(pageSlug: string) {
  const target = props.project.pages.find((page) => page.slug === pageSlug)
  if (target) previewPageId.value = target.id
}

async function executeGenerate() {
  generating.value = true
  try {
    const generated = await projectsStore.generatePrototype(props.project.id)
    message.success(`已生成 ${generated.pages.length} 个可交互页面原型`)
    emit('open-editor', generated.pages[0]?.id)
  } catch (error) {
    message.error(error instanceof Error ? error.message : '原型生成失败')
  } finally {
    generating.value = false
  }
}

function generatePrototype(regenerate = false) {
  if (requirementsCount.value === 0) {
    message.warning('请先解析 HTML 需求文档并生成结构化需求')
    return
  }
  if (!regenerate) {
    executeGenerate()
    return
  }
  dialog.warning({
    title: '重新生成页面原型？',
    content: '现有页面元素、交互配置与标注将被新的原型结构覆盖。已有历史版本仍会保留。',
    positiveText: '重新生成',
    negativeText: '取消',
    onPositiveClick: () => executeGenerate(),
  })
}

onMounted(() => {
  if (gridRef.value) {
    gridWidth.value = gridRef.value.clientWidth
    resizeObserver = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect.width
      if (width) gridWidth.value = width
    })
    resizeObserver.observe(gridRef.value)
  }
})

onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  resizeObserver = null
})
</script>

<template>
  <div class="prototype-grid-panel">
    <template v-if="project.pages.length === 0">
      <div class="card empty-state prototype-empty">
        <span class="empty-state-icon"><Layers3 :size="22" /></span>
        <h3>{{ requirementsCount === 0 ? '还没有可生成原型的需求' : '准备生成可交互页面原型' }}</h3>
        <p v-if="requirementsCount === 0">先导入 HTML 需求文档并完成结构化提炼，系统会根据页面、字段、按钮、规则和交互描述生成原型。</p>
        <p v-else>已识别 {{ requirementsCount }} 条结构化需求，可生成 JSON 配置驱动的 Vue 页面原型、Mock 表格、弹窗与抽屉交互。</p>
        <button
          v-if="requirementsCount === 0"
          type="button"
          class="action-button action-button-primary"
          @click="emit('go-source')"
        >
          前往导入 HTML
        </button>
        <button
          v-else
          type="button"
          class="action-button action-button-accent"
          :disabled="generating"
          @click="generatePrototype(false)"
        >
          <WandSparkles :size="15" />
          {{ generating ? '正在生成…' : '生成页面原型' }}
        </button>
      </div>
    </template>

    <template v-else>
      <section class="prototype-toolbar card">
        <div>
          <span class="eyebrow"><PanelsTopLeft :size="12" /> Interactive prototype</span>
          <h2>{{ project.pages.length }} 个可交互页面</h2>
          <p>页面由标准 JSON 结构和 Vue 动态组件渲染，不是静态图片；点击“预览”即可测试弹窗、抽屉、搜索与跳转。</p>
        </div>
        <div class="prototype-toolbar-stats">
          <div><strong class="mono">{{ project.interactions.length }}</strong><span>交互配置</span></div>
          <div><strong class="mono">{{ project.annotations.length }}</strong><span>区域标注</span></div>
          <div><strong class="mono">{{ project.flows.length }}</strong><span>业务流程图</span></div>
        </div>
        <div class="prototype-toolbar-actions">
          <button type="button" class="action-button" @click="emit('open-flows')">
            <Network :size="14" />
            业务流程
          </button>
          <button type="button" class="action-button" :disabled="generating" @click="generatePrototype(true)">
            <RefreshCw :size="14" />
            重新生成
          </button>
          <button type="button" class="action-button action-button-primary" @click="emit('open-editor')">
            <PanelsTopLeft :size="14" />
            打开可视化编辑器
          </button>
        </div>
      </section>

      <div
        ref="gridRef"
        class="page-grid"
        :style="{ gridTemplateColumns: `repeat(${gridColumns}, minmax(0, 1fr))` }"
      >
        <article v-for="page in project.pages" :key="page.id" class="page-card card">
          <div class="page-thumb" :style="{ height: `${thumbnailHeight}px` }" @click="openPreview(page.id)">
            <div
              class="page-thumb-scaler"
              :style="{ transform: `scale(${thumbnailScale})`, width: '1280px', height: '900px' }"
            >
              <PrototypeRenderer
                :page="page"
                :pages="project.pages"
                :interactions="project.interactions"
                mode="preview"
              />
            </div>
            <div class="page-thumb-shield" />
            <span class="thumb-open"><Eye :size="13" /> 点击预览交互</span>
          </div>
          <div class="page-card-body">
            <div class="page-card-title">
              <div>
                <strong>{{ page.name }}</strong>
                <span>{{ moduleName(page.moduleId) }} · {{ page.elements.length }} 个元素</span>
              </div>
              <span class="pill pill-neutral">{{ page.width }} × {{ page.height }}</span>
            </div>
            <p>{{ page.description }}</p>
            <div class="page-card-foot">
              <span><MessageSquareText :size="12" />{{ pageAnnotationCount(page.id) }} 条标注</span>
              <div class="page-card-actions">
                <button type="button" class="action-button small-button" @click="openPreview(page.id)">
                  <Eye :size="13" />
                  预览
                </button>
                <button type="button" class="action-button action-button-primary small-button" @click="emit('open-editor', page.id)">
                  编辑
                  <ArrowRight :size="13" />
                </button>
              </div>
            </div>
          </div>
        </article>
      </div>
    </template>

    <n-modal v-model:show="showPreview" :mask-closable="true">
      <div v-if="previewPage" class="preview-modal">
        <div class="preview-modal-head">
          <div>
            <span class="eyebrow"><Sparkles :size="12" /> Live preview</span>
            <h2>{{ previewPage.name }}</h2>
          </div>
          <div class="preview-modal-tools">
            <n-select
              v-model:value="previewPageId"
              size="small"
              :options="project.pages.map((page) => ({ label: page.name, value: page.id }))"
              style="width: 190px"
            />
            <button type="button" class="action-button" @click="showPreview = false">关闭预览</button>
          </div>
        </div>
        <div class="preview-modal-stage">
          <div
            class="preview-scaler"
            :style="{ width: `${previewPage.width * 0.7}px`, height: `${previewPage.height * 0.7}px` }"
          >
            <div :style="{ width: `${previewPage.width}px`, height: `${previewPage.height}px`, transform: 'scale(0.7)', transformOrigin: 'top left' }">
              <PrototypeRenderer
                :page="previewPage"
                :pages="project.pages"
                :interactions="project.interactions"
                mode="preview"
                @navigate="navigatePreview"
              />
            </div>
          </div>
        </div>
      </div>
    </n-modal>
  </div>
</template>

<style scoped>
.prototype-toolbar {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto auto;
  align-items: center;
  gap: 22px;
  padding: 20px 22px;
}

.prototype-toolbar h2 {
  margin-top: 6px;
  font-size: 20px;
  letter-spacing: -0.025em;
}

.prototype-toolbar p {
  max-width: 66ch;
  margin-top: 5px;
  color: var(--ink-500);
  font-size: 11px;
  line-height: 1.55;
}

.prototype-toolbar-stats {
  display: flex;
  gap: 18px;
}

.prototype-toolbar-stats div {
  min-width: 72px;
  padding-left: 12px;
  border-left: 1px solid var(--ink-100);
}

.prototype-toolbar-stats strong,
.prototype-toolbar-stats span {
  display: block;
}

.prototype-toolbar-stats strong {
  font-size: 20px;
  line-height: 1.1;
}

.prototype-toolbar-stats span {
  margin-top: 3px;
  color: var(--ink-400);
  font-size: 9px;
}

.prototype-toolbar-actions {
  display: flex;
  gap: 8px;
}

.page-grid {
  display: grid;
  gap: 14px;
  margin-top: 16px;
}

.page-card {
  overflow: hidden;
  transition: transform 160ms ease, box-shadow 160ms ease;
}

.page-card:hover {
  transform: translateY(-2px);
  box-shadow: var(--shadow-md);
}

.page-thumb {
  position: relative;
  overflow: hidden;
  background: #e9e6df;
  cursor: pointer;
}

.page-thumb-scaler {
  transform-origin: top left;
  pointer-events: none;
}

.page-thumb-shield {
  position: absolute;
  inset: 0;
  z-index: 2;
}

.thumb-open {
  position: absolute;
  right: 10px;
  bottom: 10px;
  z-index: 3;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 5px 8px;
  border-radius: 7px;
  background: rgba(23, 22, 20, 0.82);
  color: #fff;
  font-size: 9px;
  font-weight: 650;
  opacity: 0;
  transform: translateY(4px);
  transition: opacity 140ms ease, transform 140ms ease;
}

.page-thumb:hover .thumb-open {
  opacity: 1;
  transform: translateY(0);
}

.page-card-body {
  padding: 14px 15px 13px;
}

.page-card-title {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.page-card-title strong,
.page-card-title span {
  display: block;
}

.page-card-title strong {
  font-size: 14px;
  font-weight: 750;
}

.page-card-title span {
  margin-top: 2px;
  color: var(--ink-400);
  font-size: 9px;
}

.page-card-body > p {
  display: -webkit-box;
  margin-top: 7px;
  overflow: hidden;
  color: var(--ink-500);
  font-size: 10px;
  line-height: 1.5;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.page-card-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-top: 13px;
  padding-top: 11px;
  border-top: 1px solid var(--ink-100);
  color: var(--ink-400);
  font-size: 9px;
}

.page-card-foot > span {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.page-card-actions {
  display: flex;
  gap: 6px;
}

.small-button {
  min-height: 29px;
  padding: 0 9px;
  font-size: 10px;
}

.prototype-empty {
  min-height: 360px;
}

.prototype-empty .action-button {
  margin-top: 16px;
}

.preview-modal {
  width: min(1060px, calc(100vw - 28px));
  max-height: calc(100vh - 32px);
  display: flex;
  flex-direction: column;
  border-radius: 16px;
  background: var(--surface);
  box-shadow: var(--shadow-lg);
  overflow: hidden;
}

.preview-modal-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 16px 18px;
  border-bottom: 1px solid var(--ink-100);
}

.preview-modal-head h2 {
  margin-top: 4px;
  font-size: 17px;
  letter-spacing: -0.02em;
}

.preview-modal-tools {
  display: flex;
  align-items: center;
  gap: 8px;
}

.preview-modal-stage {
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding: 20px;
  background:
    radial-gradient(circle at 1px 1px, rgba(30, 29, 26, 0.12) 1px, transparent 0) 0 0 / 20px 20px,
    #e8e5de;
}

.preview-scaler {
  margin: 0 auto;
}

@media (max-width: 1100px) {
  .prototype-toolbar {
    grid-template-columns: 1fr;
    gap: 14px;
  }

  .prototype-toolbar-stats {
    justify-content: flex-start;
  }
}

@media (max-width: 640px) {
  .prototype-toolbar-actions {
    flex-direction: column;
  }

  .prototype-toolbar-actions .action-button {
    width: 100%;
  }

  .page-card-foot {
    align-items: flex-start;
    flex-direction: column;
  }

  .preview-modal-head {
    align-items: flex-start;
    flex-direction: column;
  }

  .preview-modal-tools {
    width: 100%;
    flex-wrap: wrap;
  }
}
</style>

<script setup lang="ts">
import {
  Eye,
  EyeOff,
  FileCode2,
  LockKeyhole,
  MapPin,
  RefreshCw,
  ShieldCheck,
} from 'lucide-vue-next'
import type { ProjectSnapshot, SharedProjectPayload } from '#shared/types/studio'
import { ANNOTATION_TYPE_LABELS, clamp } from '#shared/utils/studio'
import PrototypeRenderer from '~/components/prototype/PrototypeRenderer.vue'
import { apiRequest } from '~/utils/api'

definePageMeta({ layout: false })

const route = useRoute()
const token = computed(() => String(route.params.token || ''))
const loading = ref(true)
const error = ref<string | null>(null)
const project = ref<ProjectSnapshot | null>(null)
const sharedAt = ref('')
const activePageId = ref('')
const showAnnotations = ref(true)
const activeAnnotationId = ref<string | null>(null)
const stageRef = ref<HTMLElement | null>(null)
const stageWidth = ref(1200)
const stageHeight = ref(760)
let resizeObserver: ResizeObserver | null = null

const activePage = computed(() =>
  project.value?.pages.find((page) => page.id === activePageId.value) ?? project.value?.pages[0] ?? null,
)

const pageAnnotations = computed(() =>
  project.value && activePage.value
    ? project.value.annotations.filter((annotation) => annotation.pageId === activePage.value?.id && annotation.visible)
    : [],
)

const scale = computed(() => {
  if (!activePage.value) return 0.7
  const widthScale = (stageWidth.value - 48) / activePage.value.width
  const heightScale = (stageHeight.value - 42) / activePage.value.height
  return clamp(Math.min(widthScale, heightScale, 1), 0.3, 1)
})

const activeAnnotation = computed(() =>
  project.value?.annotations.find((annotation) => annotation.id === activeAnnotationId.value) ?? null,
)

async function loadSharedProject() {
  loading.value = true
  error.value = null
  try {
    const payload = await apiRequest<SharedProjectPayload>(`/api/share/${token.value}`)
    project.value = payload.project
    sharedAt.value = payload.sharedAt
    activePageId.value = payload.project.pages[0]?.id ?? ''
  } catch (requestError) {
    error.value = requestError instanceof Error ? requestError.message : '分享链接不可用'
  } finally {
    loading.value = false
  }
}

function navigateToPage(pageSlug: string) {
  const target = project.value?.pages.find((page) => page.slug === pageSlug)
  if (target) {
    activePageId.value = target.id
    activeAnnotationId.value = null
  }
}

function selectPage(pageId: string) {
  activePageId.value = pageId
  activeAnnotationId.value = null
}

onMounted(async () => {
  await loadSharedProject()
  await nextTick()
  if (stageRef.value) {
    stageWidth.value = stageRef.value.clientWidth
    stageHeight.value = stageRef.value.clientHeight
    resizeObserver = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect
      if (rect) {
        stageWidth.value = rect.width
        stageHeight.value = rect.height
      }
    })
    resizeObserver.observe(stageRef.value)
  }
})

onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  resizeObserver = null
})
</script>

<template>
  <div class="share-page">
    <header class="share-topbar">
      <div class="share-brand">
        <span class="share-brand-mark">P</span>
        <div>
          <strong>{{ project?.name || '只读原型预览' }}</strong>
          <span>AI Prototype Studio · 只读分享</span>
        </div>
      </div>
      <div v-if="project" class="share-top-pages" role="tablist" aria-label="原型页面">
        <button
          v-for="page in project.pages"
          :key="page.id"
          type="button"
          class="share-top-page"
          :class="{ 'is-active': activePage?.id === page.id }"
          @click="selectPage(page.id)"
        >
          {{ page.name }}
        </button>
      </div>
      <div class="share-top-actions">
        <span class="share-readonly"><LockKeyhole :size="13" />只读</span>
        <button
          v-if="project"
          type="button"
          class="share-button"
          @click="showAnnotations = !showAnnotations"
        >
          <Eye v-if="showAnnotations" :size="14" />
          <EyeOff v-else :size="14" />
          标注 {{ project.annotations.length }}
        </button>
      </div>
    </header>

    <main v-if="loading" class="share-loading">
      <div class="skeleton" style="width: 420px; height: 36px" />
      <div class="skeleton" style="width: min(980px, 86vw); aspect-ratio: 1.42; margin-top: 28px; border-radius: 16px" />
    </main>

    <main v-else-if="error" class="share-error">
      <span class="share-error-icon"><ShieldCheck :size="24" /></span>
      <h1>分享链接不可用</h1>
      <p>{{ error }}</p>
      <NuxtLink to="/login" class="share-error-link">
        <RefreshCw :size="14" />
        返回工作区登录
      </NuxtLink>
    </main>

    <main v-else-if="project && project.pages.length > 0" class="share-main">
      <div ref="stageRef" class="share-stage">
        <div
          v-if="activePage"
          class="share-page-sizer"
          :style="{
            width: `${activePage.width * scale}px`,
            height: `${activePage.height * scale}px`,
          }"
        >
          <div
            class="share-page-scaler"
            :style="{
              width: `${activePage.width}px`,
              height: `${activePage.height}px`,
              transform: `scale(${scale})`,
            }"
          >
            <PrototypeRenderer
              :page="activePage"
              :pages="project.pages"
              :interactions="project.interactions"
              mode="preview"
              :active-annotation-id="activeAnnotationId"
              @navigate="navigateToPage"
            >
              <template v-if="showAnnotations">
                <div class="share-annotation-layer">
                  <button
                    v-for="annotation in pageAnnotations"
                    :key="annotation.id"
                    type="button"
                    class="share-pin"
                    :class="[
                      `type-${annotation.type}`,
                      { 'is-active': activeAnnotationId === annotation.id },
                    ]"
                    :style="{
                      left: `${annotation.position.xPct}%`,
                      top: `${annotation.position.yPct}%`,
                    }"
                    :title="`${annotation.number}. ${annotation.title}`"
                    :aria-label="`标注 ${annotation.number}：${annotation.title}`"
                    @click.stop="activeAnnotationId = activeAnnotationId === annotation.id ? null : annotation.id"
                  >
                    {{ annotation.number }}
                  </button>
                </div>
              </template>
            </PrototypeRenderer>
          </div>
        </div>

        <aside v-if="showAnnotations && pageAnnotations.length > 0" class="share-note-panel">
          <div class="share-note-head">
            <div>
              <strong>页面标注</strong>
              <span>{{ activePage?.name }} · {{ pageAnnotations.length }} 条</span>
            </div>
            <MapPin :size="16" />
          </div>
          <div class="share-note-list">
            <button
              v-for="annotation in pageAnnotations"
              :key="annotation.id"
              type="button"
              class="share-note-item"
              :class="{ 'is-active': activeAnnotationId === annotation.id }"
              @click="activeAnnotationId = annotation.id"
            >
              <span class="share-note-num mono">{{ annotation.number }}</span>
              <span class="share-note-copy">
                <em>{{ ANNOTATION_TYPE_LABELS[annotation.type] }}</em>
                <strong>{{ annotation.title }}</strong>
                <p>{{ annotation.content || '暂无详细说明' }}</p>
              </span>
            </button>
          </div>
        </aside>

        <div v-if="activeAnnotation" class="share-active-note">
          <span class="mono">#{{ activeAnnotation.number }}</span>
          <strong>{{ activeAnnotation.title }}</strong>
          <p>{{ activeAnnotation.content || '暂无详细说明' }}</p>
          <button type="button" @click="activeAnnotationId = null">关闭</button>
        </div>
      </div>

      <footer class="share-footer">
        <span><FileCode2 :size="12" />{{ activePage?.name }} · {{ activePage?.width }} × {{ activePage?.height }}</span>
        <span>分享内容为只读快照，不包含原始 HTML、API Key 或历史版本</span>
      </footer>
    </main>

    <main v-else class="share-error">
      <span class="share-error-icon"><FileCode2 :size="24" /></span>
      <h1>暂无可预览的原型页面</h1>
      <p>项目所有者尚未为该项目生成页面原型。</p>
    </main>
  </div>
</template>

<style scoped>
.share-page {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  background: #ebe8e1;
}

.share-topbar {
  height: 58px;
  flex: none;
  display: flex;
  align-items: center;
  gap: 18px;
  padding: 0 18px;
  border-bottom: 1px solid var(--ink-200);
  background: rgba(251, 250, 247, 0.97);
  backdrop-filter: blur(14px);
  z-index: 10;
}

.share-brand {
  display: flex;
  align-items: center;
  gap: 9px;
  min-width: 200px;
}

.share-brand-mark {
  display: grid;
  place-items: center;
  width: 31px;
  height: 31px;
  border-radius: 9px;
  background: var(--ink-950);
  color: #fff;
  font-weight: 800;
  font-size: 13px;
}

.share-brand strong,
.share-brand span {
  display: block;
}

.share-brand strong {
  max-width: 210px;
  overflow: hidden;
  font-size: 12px;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.share-brand span {
  margin-top: 2px;
  color: var(--ink-400);
  font-size: 8px;
  font-weight: 650;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}

.share-top-pages {
  flex: 1;
  display: flex;
  justify-content: center;
  gap: 4px;
  overflow-x: auto;
}

.share-top-page {
  height: 30px;
  padding: 0 10px;
  border: 0;
  border-radius: 7px;
  background: transparent;
  color: var(--ink-500);
  font-size: 10px;
  font-weight: 650;
  white-space: nowrap;
  cursor: pointer;
}

.share-top-page.is-active {
  background: var(--surface);
  color: var(--ink-950);
  box-shadow: var(--shadow-xs);
}

.share-top-actions {
  display: flex;
  align-items: center;
  gap: 7px;
  flex: none;
}

.share-readonly,
.share-button {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 30px;
  padding: 0 9px;
  border: 1px solid var(--ink-100);
  border-radius: 7px;
  background: var(--surface);
  color: var(--ink-600);
  font-size: 9px;
  font-weight: 650;
}

.share-readonly svg {
  color: var(--good-500);
}

.share-button {
  cursor: pointer;
}

.share-button:hover {
  border-color: var(--ink-200);
  color: var(--ink-950);
}

.share-main {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.share-stage {
  position: relative;
  flex: 1;
  min-height: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 18px 22px;
  overflow: auto;
  background:
    radial-gradient(circle at 1px 1px, rgba(30, 29, 26, 0.13) 1px, transparent 0) 0 0 / 20px 20px,
    #e8e5de;
}

.share-page-sizer {
  position: relative;
  flex: none;
}

.share-page-scaler {
  transform-origin: top left;
}

.share-annotation-layer {
  position: absolute;
  inset: 0;
  z-index: 25;
  pointer-events: none;
}

.share-pin {
  position: absolute;
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  padding: 0;
  border: 2px solid #fff;
  border-radius: 50% 50% 50% 7px;
  background: var(--accent-500);
  color: #fff;
  font-family: var(--font-mono);
  font-size: 10px;
  font-weight: 800;
  box-shadow: 0 5px 14px rgba(23, 22, 20, 0.25);
  transform: translate(-50%, -50%);
  pointer-events: auto;
  cursor: pointer;
  transition: transform 120ms ease, box-shadow 120ms ease;
}

.share-pin:hover,
.share-pin.is-active {
  transform: translate(-50%, -50%) scale(1.1);
  box-shadow: 0 7px 18px rgba(23, 22, 20, 0.3), 0 0 0 4px rgba(214, 75, 42, 0.17);
}

.share-pin.type-interaction { background: var(--good-500); }
.share-pin.type-business_rule { background: var(--warn-500); }
.share-pin.type-question { background: var(--violet-600); }
.share-pin.type-field { background: var(--ink-700); }

.share-note-panel {
  position: absolute;
  top: 18px;
  right: 18px;
  z-index: 30;
  width: 258px;
  max-height: calc(100% - 36px);
  display: flex;
  flex-direction: column;
  border: 1px solid var(--ink-100);
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.96);
  box-shadow: var(--shadow-md);
  overflow: hidden;
  backdrop-filter: blur(10px);
}

.share-note-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 11px 12px;
  border-bottom: 1px solid var(--ink-100);
}

.share-note-head strong,
.share-note-head span {
  display: block;
}

.share-note-head strong {
  font-size: 11px;
}

.share-note-head span {
  margin-top: 2px;
  color: var(--ink-400);
  font-size: 8px;
}

.share-note-head svg {
  color: var(--accent-500);
}

.share-note-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 6px;
  overflow: auto;
}

.share-note-item {
  display: flex;
  gap: 8px;
  padding: 7px;
  border: 1px solid transparent;
  border-radius: 8px;
  background: transparent;
  text-align: left;
  cursor: pointer;
}

.share-note-item:hover,
.share-note-item.is-active {
  border-color: var(--ink-100);
  background: var(--surface-warm);
}

.share-note-num {
  display: grid;
  place-items: center;
  width: 21px;
  height: 21px;
  flex: none;
  border-radius: 50%;
  background: var(--accent-500);
  color: #fff;
  font-size: 8px;
  font-weight: 700;
}

.share-note-copy {
  min-width: 0;
}

.share-note-copy em {
  display: block;
  color: var(--accent-600);
  font-size: 8px;
  font-style: normal;
  font-weight: 700;
}

.share-note-copy strong {
  display: block;
  margin-top: 2px;
  font-size: 10px;
}

.share-note-copy p {
  display: -webkit-box;
  margin-top: 2px;
  overflow: hidden;
  color: var(--ink-500);
  font-size: 9px;
  line-height: 1.45;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
}

.share-active-note {
  position: absolute;
  left: 22px;
  bottom: 22px;
  z-index: 31;
  width: min(300px, calc(100% - 44px));
  padding: 12px 13px;
  border-radius: 11px;
  background: var(--ink-950);
  color: #fff;
  box-shadow: var(--shadow-lg);
}

.share-active-note > span {
  color: var(--accent-400);
  font-size: 9px;
  font-weight: 700;
}

.share-active-note strong {
  display: block;
  margin-top: 3px;
  font-size: 12px;
}

.share-active-note p {
  margin-top: 4px;
  color: #c9c4ba;
  font-size: 10px;
  line-height: 1.5;
}

.share-active-note button {
  margin-top: 8px;
  padding: 0;
  border: 0;
  background: transparent;
  color: #fff;
  font-size: 9px;
  font-weight: 650;
  text-decoration: underline;
  cursor: pointer;
}

.share-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  min-height: 31px;
  padding: 0 14px;
  border-top: 1px solid var(--ink-200);
  background: rgba(246, 244, 239, 0.96);
  color: var(--ink-400);
  font-size: 8px;
}

.share-footer span {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.share-loading,
.share-error {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 28px;
  text-align: center;
}

.share-error-icon {
  display: grid;
  place-items: center;
  width: 52px;
  height: 52px;
  border-radius: 15px;
  background: var(--ink-100);
  color: var(--ink-600);
}

.share-error h1 {
  margin-top: 15px;
  font-size: 23px;
  letter-spacing: -0.025em;
}

.share-error p {
  max-width: 44ch;
  margin-top: 7px;
  color: var(--ink-500);
  font-size: 12px;
}

.share-error-link {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  margin-top: 16px;
  padding: 8px 11px;
  border: 1px solid var(--ink-200);
  border-radius: 8px;
  background: var(--surface);
  font-size: 10px;
  font-weight: 650;
}

@media (max-width: 860px) {
  .share-topbar {
    height: auto;
    min-height: 58px;
    flex-wrap: wrap;
    padding: 8px 12px;
  }

  .share-top-pages {
    order: 3;
    flex-basis: 100%;
    justify-content: flex-start;
  }

  .share-note-panel {
    display: none;
  }

  .share-footer {
    display: none;
  }

  .share-stage {
    padding: 12px;
  }
}
</style>

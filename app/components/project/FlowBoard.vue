<script setup lang="ts">
import {
  ArrowUpRight,
  GitBranch,
  MousePointerClick,
  Network,
  RefreshCw,
  Route,
  Workflow,
} from 'lucide-vue-next'
import type { BusinessFlow, BusinessFlowKind, ProjectSnapshot } from '#shared/types/studio'
import { buildMermaidFromFlow, FLOW_KIND_LABELS } from '#shared/utils/studio'

const props = defineProps<{
  project: ProjectSnapshot
}>()

const emit = defineEmits<{
  'open-page': [pageId: string]
  'open-prototype': []
}>()

const selectedFlowId = ref('')
const diagramSvg = ref('')
const diagramError = ref<string | null>(null)
const rendering = ref(false)

const flowIcons: Record<BusinessFlowKind, typeof GitBranch> = {
  business: GitBranch,
  navigation: Route,
  user_action: MousePointerClick,
  state: Workflow,
}

const selectedFlow = computed<BusinessFlow | null>(() =>
  props.project.flows.find((flow) => flow.id === selectedFlowId.value) ?? props.project.flows[0] ?? null,
)
const mermaidSource = computed(() => {
  const flow = selectedFlow.value
  if (!flow) return ''
  return flow.nodes.length > 0 ? buildMermaidFromFlow(flow) : flow.mermaid
})

const flowNodes = computed(() => selectedFlow.value?.nodes ?? [])
const requirementMap = computed(() =>
  new Map(
    Object.values(props.project.requirements.collections)
      .flat()
      .map((item) => [item.id, item]),
  ),
)
const pageMap = computed(() => new Map(props.project.pages.map((page) => [page.id, page])))

watch(
  () => props.project.flows.map((flow) => flow.id).join(','),
  () => {
    if (!props.project.flows.some((flow) => flow.id === selectedFlowId.value)) {
      selectedFlowId.value = props.project.flows[0]?.id ?? ''
    }
    renderDiagram()
  },
  { immediate: true },
)

watch(
  () => mermaidSource.value,
  () => renderDiagram(),
)

async function renderDiagram() {
  const flow = selectedFlow.value
  if (!flow) {
    diagramSvg.value = ''
    return
  }
  rendering.value = true
  diagramError.value = null
  try {
    const mermaidModule = await import('mermaid')
    const mermaid = mermaidModule.default
    mermaid.initialize({
      startOnLoad: false,
      securityLevel: 'strict',
      theme: 'base',
      fontFamily: '"Manrope Variable", "Segoe UI", "PingFang SC", sans-serif',
      themeVariables: {
        primaryColor: '#ffffff',
        primaryTextColor: '#201f1c',
        primaryBorderColor: '#d9d5cb',
        lineColor: '#a7a298',
        secondaryColor: '#f7f6f2',
        tertiaryColor: '#fff4ef',
        clusterBkg: '#fbfaf7',
        clusterBorder: '#e4e0d7',
        fontSize: '13px',
      },
      flowchart: {
        curve: 'basis',
        padding: 18,
        nodeSpacing: 34,
        rankSpacing: 56,
        useMaxWidth: false,
      },
    })
    const renderId = `studio-flow-${Date.now()}-${Math.floor(Math.random() * 1000)}`
    const { svg } = await mermaid.render(renderId, mermaidSource.value)
    diagramSvg.value = svg
  } catch (error) {
    diagramSvg.value = ''
    diagramError.value = error instanceof Error ? error.message : '流程图渲染失败'
  } finally {
    rendering.value = false
  }
}

function flowKindLabel(kind: BusinessFlowKind) {
  return FLOW_KIND_LABELS[kind]
}

function nodeTypeLabel(type: string) {
  const map: Record<string, string> = {
    start: '起点',
    page: '页面',
    action: '操作',
    decision: '判断',
    end: '终点',
  }
  return map[type] || type
}

function openNodePage(node: (typeof flowNodes.value)[number]) {
  if (node.pageId && pageMap.value.has(node.pageId)) emit('open-page', node.pageId)
}
</script>

<template>
  <div class="flow-board">
    <template v-if="project.flows.length > 0">
      <section class="flow-header card">
        <div>
          <span class="eyebrow"><Network :size="12" /> Business flow</span>
          <h2>业务流程与页面关系</h2>
          <p>由结构化需求和原型页面生成的四类流程视图。节点保留页面与需求引用，便于从流程回到原型定位。</p>
        </div>
        <div class="flow-header-actions">
          <button type="button" class="action-button flow-back-button" @click="emit('open-prototype')">
            查看原型页面
          </button>
          <div class="flow-tabs" role="tablist" aria-label="流程类型">
          <button
            v-for="flow in project.flows"
            :key="flow.id"
            type="button"
            class="flow-tab"
            :class="{ 'is-active': selectedFlow?.id === flow.id }"
            @click="selectedFlowId = flow.id"
          >
            <component :is="flowIcons[flow.kind]" :size="14" />
            {{ flowKindLabel(flow.kind) }}
          </button>
          </div>
        </div>
      </section>

      <div class="flow-layout">
        <section class="flow-diagram-card card">
          <div class="diagram-head">
            <div>
              <strong>{{ selectedFlow?.name }}</strong>
              <span>{{ selectedFlow?.description }}</span>
            </div>
            <button type="button" class="icon-button" title="重新渲染" aria-label="重新渲染流程图" @click="renderDiagram">
              <RefreshCw :size="14" :class="{ spin: rendering }" />
            </button>
          </div>

          <div v-if="rendering" class="diagram-loading">
            <div class="skeleton" style="width: 58%; height: 24px" />
            <div class="skeleton" style="width: 42%; height: 24px" />
            <div class="skeleton" style="width: 52%; height: 24px" />
          </div>
          <div v-else-if="diagramError" class="diagram-error">
            <strong>流程图渲染失败</strong>
            <span>{{ diagramError }}</span>
            <pre class="mono">{{ mermaidSource }}</pre>
          </div>
          <!-- eslint-disable-next-line vue/no-v-html -- Mermaid runs with securityLevel: strict -->
          <div v-else class="mermaid-canvas" v-html="diagramSvg" />
        </section>

        <aside class="flow-node-panel card">
          <div class="node-panel-head">
            <div>
              <strong>节点映射</strong>
              <span>{{ flowNodes.length }} 个节点 · {{ selectedFlow?.edges.length || 0 }} 条连线</span>
            </div>
          </div>
          <div class="flow-node-list">
            <button
              v-for="node in flowNodes"
              :key="node.id"
              type="button"
              class="flow-node-item"
              :class="{ 'is-linkable': Boolean(node.pageId) }"
              :disabled="!node.pageId"
              @click="openNodePage(node)"
            >
              <span class="node-type-dot" :class="`node-${node.type}`" />
              <span class="node-copy">
                <strong>{{ node.label }}</strong>
                <small>{{ nodeTypeLabel(node.type) }}<template v-if="node.description"> · {{ node.description }}</template></small>
              </span>
              <span v-if="node.pageId" class="node-link">
                {{ pageMap.get(node.pageId)?.name || '关联页面' }}
                <ArrowUpRight :size="12" />
              </span>
              <span v-else-if="node.requirementId" class="node-requirement">
                {{ requirementMap.get(node.requirementId)?.title || '关联需求' }}
              </span>
            </button>
          </div>

          <div class="flow-legend">
            <span><i class="legend-page" />页面节点</span>
            <span><i class="legend-action" />操作节点</span>
            <span><i class="legend-decision" />判断节点</span>
          </div>
        </aside>
      </div>
    </template>

    <div v-else class="card empty-state flow-empty">
      <span class="empty-state-icon"><Network :size="22" /></span>
      <h3>还没有业务流程</h3>
      <p>先生成页面原型，系统会同步生成业务流程图、页面跳转图、用户操作流程和状态流转图。</p>
    </div>
  </div>
</template>

<style scoped>
.flow-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 22px;
  padding: 18px 20px;
}

.flow-header h2 {
  margin-top: 6px;
  font-size: 19px;
  letter-spacing: -0.025em;
}

.flow-header p {
  max-width: 68ch;
  margin-top: 5px;
  color: var(--ink-500);
  font-size: 11px;
  line-height: 1.55;
}

.flow-header-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 10px;
}

.flow-back-button {
  min-height: 34px;
  font-size: 10px;
}

.flow-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  padding: 4px;
  border: 1px solid var(--ink-100);
  border-radius: 10px;
  background: var(--surface-warm);
}

.flow-tab {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 30px;
  padding: 0 9px;
  border: 0;
  border-radius: 7px;
  background: transparent;
  color: var(--ink-500);
  font-size: 10px;
  font-weight: 650;
  white-space: nowrap;
  cursor: pointer;
}

.flow-tab.is-active {
  background: var(--surface);
  color: var(--ink-950);
  box-shadow: var(--shadow-xs);
}

.flow-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 300px;
  gap: 16px;
  margin-top: 16px;
  align-items: start;
}

.flow-diagram-card {
  min-height: 520px;
  overflow: hidden;
}

.diagram-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 14px 16px;
  border-bottom: 1px solid var(--ink-100);
}

.diagram-head strong,
.diagram-head span {
  display: block;
}

.diagram-head strong {
  font-size: 13px;
}

.diagram-head span {
  margin-top: 3px;
  color: var(--ink-500);
  font-size: 10px;
}

.mermaid-canvas {
  display: flex;
  justify-content: center;
  max-height: 640px;
  padding: 26px;
  overflow: auto;
  background:
    radial-gradient(circle at 1px 1px, rgba(32, 31, 28, 0.09) 1px, transparent 0) 0 0 / 20px 20px,
    #fdfcf9;
}

.mermaid-canvas :deep(svg) {
  max-width: none;
  height: auto;
}

.mermaid-canvas :deep(.node rect),
.mermaid-canvas :deep(.node polygon),
.mermaid-canvas :deep(.node circle) {
  stroke-width: 1.4px;
}

.mermaid-canvas :deep(.edgePath path) {
  stroke-width: 1.5px;
}

.diagram-loading {
  min-height: 430px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 14px;
}

.diagram-error {
  display: flex;
  flex-direction: column;
  gap: 7px;
  margin: 22px;
  padding: 16px;
  border: 1px solid #efc8c2;
  border-radius: 10px;
  background: #fff5f3;
  color: var(--danger-700);
  font-size: 11px;
}

.diagram-error pre {
  margin: 5px 0 0;
  padding: 10px;
  overflow: auto;
  border-radius: 7px;
  background: rgba(255, 255, 255, 0.7);
  color: var(--ink-600);
  font-size: 9px;
  white-space: pre-wrap;
}

.flow-node-panel {
  padding: 14px;
}

.node-panel-head strong,
.node-panel-head span {
  display: block;
}

.node-panel-head strong {
  font-size: 12px;
  font-weight: 750;
}

.node-panel-head span {
  margin-top: 2px;
  color: var(--ink-400);
  font-size: 9px;
}

.flow-node-list {
  display: flex;
  flex-direction: column;
  gap: 5px;
  margin-top: 12px;
}

.flow-node-item {
  display: flex;
  align-items: center;
  gap: 7px;
  width: 100%;
  padding: 8px 7px;
  border: 1px solid transparent;
  border-radius: 8px;
  background: transparent;
  color: var(--ink-700);
  text-align: left;
  cursor: default;
}

.flow-node-item.is-linkable {
  cursor: pointer;
}

.flow-node-item.is-linkable:hover {
  border-color: var(--ink-100);
  background: var(--surface-warm);
}

.node-type-dot {
  width: 7px;
  height: 7px;
  flex: none;
  border-radius: 99px;
  background: var(--ink-300);
}

.node-type-dot.node-page { background: var(--accent-500); }
.node-type-dot.node-action { background: var(--good-500); }
.node-type-dot.node-decision { background: var(--warn-500); }
.node-type-dot.node-start,
.node-type-dot.node-end { background: var(--ink-700); }

.node-copy {
  min-width: 0;
  flex: 1;
}

.node-copy strong,
.node-copy small {
  display: block;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.node-copy strong {
  font-size: 10px;
  font-weight: 650;
}

.node-copy small {
  margin-top: 1px;
  color: var(--ink-400);
  font-size: 8px;
}

.node-link {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  max-width: 92px;
  overflow: hidden;
  color: var(--accent-600);
  font-size: 8px;
  font-weight: 650;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.node-requirement {
  max-width: 90px;
  overflow: hidden;
  color: var(--ink-400);
  font-size: 8px;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.flow-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 7px 12px;
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px solid var(--ink-100);
  color: var(--ink-400);
  font-size: 8px;
}

.flow-legend span {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.flow-legend i {
  width: 6px;
  height: 6px;
  border-radius: 99px;
}

.legend-page { background: var(--accent-500); }
.legend-action { background: var(--good-500); }
.legend-decision { background: var(--warn-500); }

.flow-empty {
  min-height: 360px;
}

.spin {
  animation: spin 800ms linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

@media (max-width: 1100px) {
  .flow-header {
    align-items: flex-start;
    flex-direction: column;
  }

  .flow-header-actions {
    justify-content: flex-start;
  }

  .flow-layout {
    grid-template-columns: 1fr;
  }
}
</style>

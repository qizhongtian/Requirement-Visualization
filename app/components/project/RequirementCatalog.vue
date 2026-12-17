<script setup lang="ts">
import { NInput, NModal, NSelect, useMessage } from 'naive-ui'
import {
  CheckCircle2,
  CircleAlert,
  Edit3,
  FileCode2,
  Filter,
  Link2,
  Search,
  Sparkles,
  TriangleAlert,
} from 'lucide-vue-next'
import type {
  FlattenedRequirement,
  ProjectSnapshot,
  RequirementEntry,
  RequirementKind,
  RequirementStatus,
  StructuredRequirementSet,
} from '#shared/types/studio'
import {
  deepClone,
  flattenRequirements,
  REQUIREMENT_KIND_LABELS,
} from '#shared/utils/studio'
import { useProjectsStore } from '~/stores/projects'

const props = defineProps<{
  project: ProjectSnapshot
}>()

const emit = defineEmits<{
  'go-source': []
}>()

const projectsStore = useProjectsStore()
const message = useMessage()

const searchQuery = ref('')
const selectedKind = ref<'all' | RequirementKind>('all')
const showEditModal = ref(false)
const savingEdit = ref(false)
const editingId = ref<string | null>(null)
const editForm = reactive({
  title: '',
  description: '',
  status: 'confirmed' as RequirementStatus,
  notes: '',
})

const flatRequirements = computed(() => flattenRequirements(props.project.requirements))

const kindCounts = computed(() => {
  const counts = new Map<string, number>()
  for (const item of flatRequirements.value) {
    counts.set(item.kind, (counts.get(item.kind) ?? 0) + 1)
  }
  return counts
})

const kindFilters = computed(() => [
  { value: 'all' as const, label: '全部', count: flatRequirements.value.length },
  ...Object.entries(REQUIREMENT_KIND_LABELS)
    .filter(([kind]) => (kindCounts.value.get(kind) ?? 0) > 0)
    .map(([value, label]) => ({
      value: value as RequirementKind,
      label,
      count: kindCounts.value.get(value) ?? 0,
    })),
])

const filteredRequirements = computed(() => {
  const query = searchQuery.value.trim().toLowerCase()
  return flatRequirements.value.filter((item) => {
    const matchesKind = selectedKind.value === 'all' || item.kind === selectedKind.value
    const matchesQuery =
      !query ||
      item.title.toLowerCase().includes(query) ||
      item.description.toLowerCase().includes(query) ||
      item.evidence.some((evidence) => evidence.quote.toLowerCase().includes(query))
    return matchesKind && matchesQuery
  })
})

const stats = computed(() => ({
  total: flatRequirements.value.length,
  confirmed: flatRequirements.value.filter((item) => item.status === 'confirmed').length,
  pending: flatRequirements.value.filter((item) => item.status === 'needs_confirmation').length,
  rules: props.project.requirements.collections.rules.length,
  questions: props.project.requirements.collections.questions.length,
}))

const filteredOutSummary = computed(() =>
  props.project.requirements.filteredOut
    .filter((item) => item.count > 0)
    .map((item) => `${item.reason} ${item.count}`)
    .join(' · ') || '未发现明显冗余内容',
)

function relatedAnnotationCount(requirementId: string) {
  return props.project.annotations.filter((annotation) => annotation.requirementId === requirementId).length
}

function relatedElementCount(requirementId: string) {
  return props.project.pages.reduce(
    (sum, page) => sum + page.elements.filter((element) => element.requirementIds.includes(requirementId)).length,
    0,
  )
}

function kindPillClass(kind: RequirementKind) {
  const map: Record<RequirementKind, string> = {
    module: 'pill-accent',
    page: 'pill-violet',
    layout: 'pill-neutral',
    element: 'pill-neutral',
    table_field: 'pill-neutral',
    form_field: 'pill-neutral',
    button: 'pill-accent',
    rule: 'pill-warn',
    interaction: 'pill-good',
    navigation: 'pill-violet',
    exception: 'pill-danger',
    question: 'pill-violet',
  }
  return map[kind]
}

function openEdit(item: FlattenedRequirement) {
  editingId.value = item.id
  editForm.title = item.title
  editForm.description = item.description
  editForm.status = item.status
  editForm.notes = item.notes || ''
  showEditModal.value = true
}

function locateRequirementEntry(
  requirements: StructuredRequirementSet,
  requirementId: string,
): RequirementEntry | null {
  const collectionLists: RequirementEntry[][] = Object.values(requirements.collections)
  for (const list of collectionLists) {
    const found = list.find((entry) => entry.id === requirementId)
    if (found) return found
  }
  return null
}

async function persistRequirementUpdate(
  requirementId: string,
  patch: Partial<Pick<RequirementEntry, 'title' | 'description' | 'status' | 'notes'>>,
) {
  const next = deepClone(props.project)
  const entry = locateRequirementEntry(next.requirements, requirementId)
  if (!entry) {
    message.error('未找到对应需求')
    return false
  }
  Object.assign(entry, patch)
  try {
    await projectsStore.saveCurrent(next)
    return true
  } catch (error) {
    message.error(error instanceof Error ? error.message : '需求保存失败')
    return false
  }
}

async function saveEdit() {
  if (!editingId.value) return
  if (!editForm.title.trim()) {
    message.warning('标题不能为空')
    return
  }
  savingEdit.value = true
  const ok = await persistRequirementUpdate(editingId.value, {
    title: editForm.title.trim(),
    description: editForm.description.trim(),
    status: editForm.status,
    notes: editForm.notes.trim() || undefined,
  })
  savingEdit.value = false
  if (ok) {
    showEditModal.value = false
    message.success('AI 提取结果已人工更新')
  }
}

async function quickConfirm(item: FlattenedRequirement) {
  const ok = await persistRequirementUpdate(item.id, { status: 'confirmed' })
  if (ok) message.success('已标记为已确认')
}
</script>

<template>
  <div class="requirement-panel">
    <template v-if="flatRequirements.length > 0">
      <section class="requirement-overview card">
        <div class="overview-copy">
          <span class="eyebrow"><Sparkles :size="12" /> Structured requirements</span>
          <h2>{{ project.requirements.projectInfo.name || project.name }}</h2>
          <p>{{ project.requirements.projectInfo.summary || '结构化需求已生成。' }}</p>
          <div v-if="project.requirements.projectInfo.goals.length" class="goal-list">
            <span v-for="goal in project.requirements.projectInfo.goals.slice(0, 4)" :key="goal">{{ goal }}</span>
          </div>
        </div>
        <div class="overview-stats">
          <div class="overview-stat">
            <span>已识别需求</span>
            <strong class="mono">{{ stats.total }}</strong>
          </div>
          <div class="overview-stat is-good">
            <span>已确认</span>
            <strong class="mono">{{ stats.confirmed }}</strong>
          </div>
          <div class="overview-stat is-warn">
            <span>待确认</span>
            <strong class="mono">{{ stats.pending }}</strong>
          </div>
          <div class="overview-stat">
            <span>业务规则</span>
            <strong class="mono">{{ stats.rules }}</strong>
          </div>
        </div>
        <div class="overview-footer">
          <span class="pill" :class="project.requirements.generator === 'local' ? 'pill-neutral' : 'pill-accent'">
            {{ project.requirements.generator === 'local' ? '本地解析引擎' : project.requirements.generator === 'openai' ? 'OpenAI 结构化输出' : '兼容模型结构化输出' }}
          </span>
          <span>已过滤：{{ filteredOutSummary }}</span>
          <span>每条需求均保留原始 HTML 证据位置或内容引用</span>
        </div>
      </section>

      <div class="requirements-toolbar">
        <label class="req-search">
          <Search :size="15" />
          <input v-model="searchQuery" type="search" placeholder="搜索标题、说明或原始证据" aria-label="搜索结构化需求" />
        </label>
        <div class="kind-filter" aria-label="按需求类型筛选">
          <Filter :size="13" class="filter-icon" />
          <button
            v-for="filter in kindFilters"
            :key="filter.value"
            type="button"
            class="kind-filter-btn"
            :class="{ 'is-active': selectedKind === filter.value }"
            @click="selectedKind = filter.value"
          >
            {{ filter.label }}
            <span class="mono">{{ filter.count }}</span>
          </button>
        </div>
      </div>

      <div v-if="filteredRequirements.length === 0" class="card empty-state">
        <span class="empty-state-icon"><Search :size="22" /></span>
        <h3>没有匹配的需求</h3>
        <p>尝试更换关键词或选择其他需求类型。</p>
      </div>

      <div v-else class="requirement-grid">
        <article v-for="item in filteredRequirements" :key="item.id" class="requirement-card card">
          <div class="requirement-card-head">
            <div class="requirement-badges">
              <span class="pill" :class="kindPillClass(item.kind)">{{ item.kindLabel }}</span>
              <span class="status-badge" :class="item.status === 'confirmed' ? 'is-confirmed' : 'is-pending'">
                <component :is="item.status === 'confirmed' ? CheckCircle2 : TriangleAlert" :size="12" />
                {{ item.status === 'confirmed' ? '已确认' : '待确认' }}
              </span>
            </div>
            <button type="button" class="edit-requirement-btn" title="人工修改 AI 提取结果" @click="openEdit(item)">
              <Edit3 :size="13" />
              编辑
            </button>
          </div>

          <h3>{{ item.title }}</h3>
          <p class="requirement-description">{{ item.description }}</p>

          <div v-if="item.evidence[0]" class="evidence-block">
            <div class="evidence-head">
              <span><FileCode2 :size="12" />{{ item.evidence[0].label }}</span>
              <code v-if="item.evidence[0].selector">{{ item.evidence[0].selector }}</code>
            </div>
            <blockquote>{{ item.evidence[0].quote }}</blockquote>
          </div>

          <div class="requirement-card-foot">
            <div class="relation-counts">
              <span><Link2 :size="12" />{{ relatedElementCount(item.id) }} 个元素</span>
              <span>{{ relatedAnnotationCount(item.id) }} 条标注</span>
              <span>置信度 {{ Math.round(item.confidence * 100) }}%</span>
            </div>
            <button
              v-if="item.status === 'needs_confirmation'"
              type="button"
              class="confirm-btn"
              @click="quickConfirm(item)"
            >
              <CheckCircle2 :size="12" />
              确认
            </button>
          </div>
        </article>
      </div>
    </template>

    <div v-else class="card empty-state requirement-empty">
      <span class="empty-state-icon"><CircleAlert :size="22" /></span>
      <h3>还没有结构化需求</h3>
      <p>导入原始 HTML 要求文档后，点击“AI 提炼需求”将内容转换为带来源证据的标准 JSON。</p>
      <button type="button" class="action-button action-button-primary" @click="emit('go-source')">
        <FileCode2 :size="15" />
        前往导入 HTML
      </button>
    </div>

    <n-modal v-model:show="showEditModal" :mask-closable="!savingEdit">
      <div class="requirement-edit-modal">
        <div class="edit-modal-head">
          <span class="eyebrow">Human in the loop</span>
          <h2>编辑 AI 提取结果</h2>
          <p>人工修改会直接写入结构化需求，并随项目一起持久化。</p>
        </div>
        <div class="edit-form">
          <label>
            <span class="field-label">需求标题</span>
            <n-input v-model:value="editForm.title" size="large" maxlength="120" />
          </label>
          <label>
            <span class="field-label">需求说明</span>
            <n-input
              v-model:value="editForm.description"
              type="textarea"
              :autosize="{ minRows: 4, maxRows: 8 }"
              maxlength="600"
            />
          </label>
          <div class="edit-row">
            <label>
              <span class="field-label">确认状态</span>
              <n-select
                v-model:value="editForm.status"
                size="large"
                :options="[
                  { label: '已确认', value: 'confirmed' },
                  { label: '待确认', value: 'needs_confirmation' },
                ]"
              />
            </label>
            <label>
              <span class="field-label">备注</span>
              <n-input v-model:value="editForm.notes" size="large" placeholder="补充评审说明或待确认原因" />
            </label>
          </div>
        </div>
        <div class="edit-actions">
          <button type="button" class="action-button" :disabled="savingEdit" @click="showEditModal = false">取消</button>
          <button type="button" class="action-button action-button-primary" :disabled="savingEdit" @click="saveEdit">
            {{ savingEdit ? '保存中…' : '保存修改' }}
          </button>
        </div>
      </div>
    </n-modal>
  </div>
</template>

<style scoped>
.requirement-overview {
  display: grid;
  grid-template-columns: minmax(0, 1.25fr) minmax(360px, 0.75fr);
  gap: 24px;
  padding: 22px;
}

.overview-copy h2 {
  margin-top: 7px;
  font-size: 21px;
  letter-spacing: -0.025em;
}

.overview-copy p {
  max-width: 72ch;
  margin-top: 7px;
  color: var(--ink-500);
  font-size: 12px;
  line-height: 1.62;
}

.goal-list {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 13px;
}

.goal-list span {
  padding: 4px 8px;
  border: 1px solid var(--ink-100);
  border-radius: 6px;
  background: var(--surface-warm);
  color: var(--ink-600);
  font-size: 10px;
}

.overview-stats {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 8px;
}

.overview-stat {
  padding: 12px;
  border: 1px solid var(--ink-100);
  border-radius: 10px;
  background: var(--surface-warm);
}

.overview-stat span,
.overview-stat strong {
  display: block;
}

.overview-stat span {
  color: var(--ink-500);
  font-size: 10px;
}

.overview-stat strong {
  margin-top: 4px;
  font-size: 24px;
  line-height: 1.1;
  letter-spacing: -0.04em;
}

.overview-stat.is-good strong { color: var(--good-700); }
.overview-stat.is-warn strong { color: var(--warn-700); }

.overview-footer {
  grid-column: 1 / -1;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px 14px;
  padding-top: 13px;
  border-top: 1px solid var(--ink-100);
  color: var(--ink-400);
  font-size: 9px;
}

.requirements-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  margin: 18px 0 12px;
}

.req-search {
  display: flex;
  align-items: center;
  gap: 7px;
  width: 260px;
  height: 36px;
  padding: 0 10px;
  border: 1px solid var(--ink-100);
  border-radius: 9px;
  background: var(--surface);
  color: var(--ink-400);
}

.req-search:focus-within {
  border-color: var(--accent-400);
  box-shadow: 0 0 0 3px rgba(214, 75, 42, 0.09);
}

.req-search input {
  width: 100%;
  border: 0;
  background: transparent;
  color: var(--ink-900);
  font-size: 11px;
  outline: none;
}

.kind-filter {
  display: flex;
  align-items: center;
  gap: 4px;
  max-width: 100%;
  overflow-x: auto;
  padding: 3px;
  border: 1px solid var(--ink-100);
  border-radius: 9px;
  background: var(--surface-warm);
}

.filter-icon {
  flex: none;
  margin: 0 4px;
  color: var(--ink-400);
}

.kind-filter-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 28px;
  padding: 0 8px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--ink-500);
  font-size: 10px;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
}

.kind-filter-btn span {
  color: var(--ink-400);
  font-size: 8px;
}

.kind-filter-btn.is-active {
  background: var(--surface);
  color: var(--ink-950);
  box-shadow: var(--shadow-xs);
}

.requirement-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 13px;
}

.requirement-card {
  display: flex;
  flex-direction: column;
  padding: 16px;
  transition: border-color 140ms ease, box-shadow 140ms ease;
}

.requirement-card:hover {
  border-color: var(--ink-200);
  box-shadow: var(--shadow-sm);
}

.requirement-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.requirement-badges {
  display: flex;
  align-items: center;
  gap: 6px;
}

.status-badge {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  font-size: 9px;
  font-weight: 650;
}

.status-badge.is-confirmed { color: var(--good-700); }
.status-badge.is-pending { color: var(--warn-700); }

.edit-requirement-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 26px;
  padding: 0 7px;
  border: 1px solid transparent;
  border-radius: 6px;
  background: transparent;
  color: var(--ink-400);
  font-size: 9px;
  cursor: pointer;
}

.edit-requirement-btn:hover {
  border-color: var(--ink-100);
  background: var(--ink-50);
  color: var(--ink-800);
}

.requirement-card h3 {
  margin-top: 11px;
  font-size: 14px;
  line-height: 1.35;
  letter-spacing: -0.01em;
}

.requirement-description {
  margin-top: 5px;
  color: var(--ink-500);
  font-size: 11px;
  line-height: 1.55;
}

.evidence-block {
  margin-top: 12px;
  padding: 9px 10px;
  border: 1px solid var(--ink-100);
  border-radius: 8px;
  background: var(--surface-warm);
}

.evidence-head {
  display: flex;
  align-items: center;
  gap: 5px;
  color: var(--ink-400);
  font-size: 8px;
  font-weight: 600;
}

.evidence-head span {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.evidence-head code {
  margin-left: auto;
  padding: 1px 4px;
  border-radius: 4px;
  background: var(--ink-100);
  font-size: 8px;
}

.evidence-block blockquote {
  margin: 6px 0 0;
  color: var(--ink-600);
  font-size: 10px;
  line-height: 1.5;
}

.requirement-card-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-top: auto;
  padding-top: 13px;
}

.relation-counts {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 9px;
  color: var(--ink-400);
  font-size: 8px;
}

.relation-counts span {
  display: inline-flex;
  align-items: center;
  gap: 3px;
}

.confirm-btn {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  height: 25px;
  padding: 0 7px;
  border: 1px solid #cde4d5;
  border-radius: 6px;
  background: var(--good-100);
  color: var(--good-700);
  font-size: 9px;
  font-weight: 650;
  cursor: pointer;
}

.requirement-empty {
  min-height: 360px;
}

.requirement-empty .action-button {
  margin-top: 16px;
}

.requirement-edit-modal {
  width: min(600px, calc(100vw - 28px));
  padding: 26px;
  border-radius: 16px;
  background: var(--surface);
  box-shadow: var(--shadow-lg);
}

.edit-modal-head h2 {
  margin-top: 7px;
  font-size: 21px;
  letter-spacing: -0.025em;
}

.edit-modal-head p {
  margin-top: 5px;
  color: var(--ink-500);
  font-size: 11px;
}

.edit-form {
  display: flex;
  flex-direction: column;
  gap: 14px;
  margin-top: 20px;
}

.edit-row {
  display: grid;
  grid-template-columns: 0.75fr 1.25fr;
  gap: 12px;
}

.edit-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 20px;
}

@media (max-width: 1120px) {
  .requirement-overview {
    grid-template-columns: 1fr;
  }

  .requirement-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 760px) {
  .requirements-toolbar {
    flex-direction: column;
    align-items: stretch;
  }

  .req-search {
    width: 100%;
  }

  .edit-row {
    grid-template-columns: 1fr;
  }
}
</style>

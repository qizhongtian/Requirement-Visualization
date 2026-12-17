<script setup lang="ts">
import { Check, ChevronRight, Code2, FileCheck2, Layers3, MapPin, PackageCheck } from 'lucide-vue-next'
import type { ProjectSnapshot, ProjectTab } from '#shared/types/studio'
import { countRequirements } from '#shared/utils/studio'

const props = defineProps<{
  project: ProjectSnapshot
  activeTab: ProjectTab
}>()

const emit = defineEmits<{
  'select-tab': [tab: ProjectTab]
  'open-editor': []
}>()

const requirementsCount = computed(() => countRequirements(props.project.requirements))

const steps = computed(() => [
  {
    key: 'source',
    label: '导入 HTML',
    detail: `${props.project.sourceDocuments.length} 份原始文档`,
    icon: Code2,
    complete: props.project.sourceDocuments.length > 0,
    active: props.activeTab === 'source',
    tab: 'source' as ProjectTab | null,
  },
  {
    key: 'requirements',
    label: '结构化需求',
    detail: `${requirementsCount.value} 条需求`,
    icon: FileCheck2,
    complete: requirementsCount.value > 0,
    active: props.activeTab === 'requirements',
    tab: 'requirements' as ProjectTab | null,
  },
  {
    key: 'prototype',
    label: '交互原型',
    detail: `${props.project.pages.length} 个页面`,
    icon: Layers3,
    complete: props.project.pages.length > 0,
    active: props.activeTab === 'prototype',
    tab: 'prototype' as ProjectTab | null,
  },
  {
    key: 'annotations',
    label: '标注与编辑',
    detail: `${props.project.annotations.length} 条标注`,
    icon: MapPin,
    complete: props.project.annotations.length > 0,
    active: false,
    tab: null,
  },
  {
    key: 'delivery',
    label: '版本与交付',
    detail: `${props.project.versions.length} 个版本`,
    icon: PackageCheck,
    complete: props.project.versions.length > 0 || props.project.share.enabled,
    active: props.activeTab === 'delivery',
    tab: 'delivery' as ProjectTab | null,
  },
])

function openStep(step: (typeof steps.value)[number]) {
  if (step.tab) emit('select-tab', step.tab)
  else if (props.project.pages.length > 0) emit('open-editor')
}
</script>

<template>
  <nav class="project-pipeline" aria-label="项目处理进度">
    <template v-for="(step, index) in steps" :key="step.key">
      <button
        type="button"
        class="pipeline-step"
        :class="{ 'is-active': step.active, 'is-complete': step.complete, 'is-disabled': !step.tab && project.pages.length === 0 }"
        :disabled="!step.tab && project.pages.length === 0"
        @click="openStep(step)"
      >
        <span class="step-index">
          <component :is="step.complete ? Check : step.icon" :size="15" />
        </span>
        <span class="step-copy">
          <strong>{{ step.label }}</strong>
          <small>{{ step.detail }}</small>
        </span>
        <ChevronRight :size="14" class="step-arrow" />
      </button>
      <span v-if="index < steps.length - 1" class="step-connector" :class="{ 'is-complete': step.complete }" />
    </template>
  </nav>
</template>

<style scoped>
.project-pipeline {
  display: flex;
  align-items: center;
  gap: 0;
  margin-bottom: 24px;
  padding: 7px;
  border: 1px solid var(--ink-100);
  border-radius: 13px;
  background: var(--surface);
  box-shadow: var(--shadow-xs);
  overflow-x: auto;
}

.pipeline-step {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: max-content;
  flex: 1;
  padding: 7px 8px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--ink-500);
  text-align: left;
  cursor: pointer;
  transition: background-color 130ms ease;
}

.pipeline-step:hover:not(:disabled) {
  background: var(--ink-50);
}

.pipeline-step.is-active {
  background: var(--accent-50);
  color: var(--accent-700);
}

.pipeline-step.is-disabled {
  cursor: default;
  opacity: 0.55;
}

.step-index {
  display: grid;
  place-items: center;
  width: 29px;
  height: 29px;
  flex: none;
  border: 1px solid var(--ink-100);
  border-radius: 8px;
  background: var(--surface-warm);
  color: var(--ink-500);
}

.pipeline-step.is-active .step-index {
  border-color: #efd2c8;
  background: var(--surface);
  color: var(--accent-600);
}

.pipeline-step.is-complete .step-index {
  border-color: #cde4d5;
  background: var(--good-100);
  color: var(--good-700);
}

.step-copy {
  min-width: 0;
}

.step-copy strong,
.step-copy small {
  display: block;
  white-space: nowrap;
}

.step-copy strong {
  color: var(--ink-800);
  font-size: 11px;
  font-weight: 700;
}

.pipeline-step.is-active .step-copy strong {
  color: var(--accent-700);
}

.step-copy small {
  margin-top: 2px;
  color: var(--ink-400);
  font-size: 9px;
}

.step-arrow {
  margin-left: auto;
  flex: none;
  color: var(--ink-300);
}

.step-connector {
  width: 12px;
  height: 2px;
  flex: none;
  border-radius: 99px;
  background: var(--ink-100);
}

.step-connector.is-complete {
  background: var(--good-500);
  opacity: 0.45;
}
</style>

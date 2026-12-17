import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import type {
  AnnotationPosition,
  AnnotationType,
  ElementLayout,
  ElementProps,
  InteractionType,
  ProjectSnapshot,
  PrototypeAnnotation,
  PrototypeElement,
  PrototypeElementType,
  PrototypeInteraction,
  PrototypePage,
} from '../../shared/types/studio'
import { clamp, deepClone, roundPct, slugify } from '../../shared/utils/studio'
import { useProjectsStore } from './projects'

export type EditorMode = 'edit' | 'preview'
export type EditorTool = 'select' | 'annotate' | 'pan'

const HISTORY_LIMIT = 30

function newId(): string {
  return crypto.randomUUID()
}

export const useEditorStore = defineStore('editor', () => {
  const project = ref<ProjectSnapshot | null>(null)
  const activePageId = ref('')
  const selectedElementId = ref<string | null>(null)
  const selectedAnnotationId = ref<string | null>(null)
  const selectedRequirementId = ref<string | null>(null)
  const mode = ref<EditorMode>('edit')
  const tool = ref<EditorTool>('select')
  const zoom = ref(0.76)
  const pan = ref({ x: 0, y: 0 })
  const dirty = ref(false)
  const saving = ref(false)
  const lastSavedAt = ref<string | null>(null)
  const saveError = ref<string | null>(null)
  const undoStack = ref<string[]>([])
  const redoStack = ref<string[]>([])
  const showAnnotations = ref(true)

  const pages = computed(() => project.value?.pages ?? [])
  const activePage = computed<PrototypePage | null>(
    () => project.value?.pages.find((page) => page.id === activePageId.value) ?? project.value?.pages[0] ?? null,
  )
  const pageAnnotations = computed<PrototypeAnnotation[]>(() =>
    activePage.value
      ? project.value?.annotations.filter((annotation) => annotation.pageId === activePage.value?.id) ?? []
      : [],
  )
  const selectedElement = computed<PrototypeElement | null>(() => {
    if (!activePage.value || !selectedElementId.value) return null
    return activePage.value.elements.find((element) => element.id === selectedElementId.value) ?? null
  })
  const selectedAnnotation = computed<PrototypeAnnotation | null>(() => {
    if (!selectedAnnotationId.value) return null
    return project.value?.annotations.find((annotation) => annotation.id === selectedAnnotationId.value) ?? null
  })
  const canUndo = computed(() => undoStack.value.length > 0)
  const canRedo = computed(() => redoStack.value.length > 0)
  const activeInteractions = computed<PrototypeInteraction[]>(() => {
    if (!project.value || !selectedElementId.value) return []
    return project.value.interactions.filter((interaction) => interaction.elementId === selectedElementId.value)
  })

  function initialize(snapshot: ProjectSnapshot): void {
    project.value = deepClone(snapshot)
    activePageId.value = snapshot.pages[0]?.id ?? ''
    selectedElementId.value = null
    selectedAnnotationId.value = null
    selectedRequirementId.value = null
    mode.value = 'edit'
    tool.value = 'select'
    zoom.value = 0.76
    pan.value = { x: 0, y: 0 }
    dirty.value = false
    saving.value = false
    lastSavedAt.value = snapshot.updatedAt
    saveError.value = null
    undoStack.value = []
    redoStack.value = []
    showAnnotations.value = snapshot.settings.showAnnotations
  }

  function createSnapshotString(): string {
    if (!project.value) return ''
    return JSON.stringify({
      name: project.value.name,
      description: project.value.description,
      status: project.value.status,
      currentPhase: project.value.currentPhase,
      tags: project.value.tags,
      accent: project.value.accent,
      settings: project.value.settings,
      requirements: project.value.requirements,
      pages: project.value.pages,
      interactions: project.value.interactions,
      annotations: project.value.annotations,
      flows: project.value.flows,
    })
  }

  function captureHistory(): void {
    if (!project.value) return
    undoStack.value.push(createSnapshotString())
    if (undoStack.value.length > HISTORY_LIMIT) undoStack.value.shift()
    redoStack.value = []
  }

  function mutate(mutator: (draft: ProjectSnapshot) => void, options: { history?: boolean } = {}): void {
    if (!project.value) return
    if (options.history !== false) captureHistory()
    mutator(project.value)
    project.value.lastEditedAt = new Date().toISOString()
    dirty.value = true
  }

  function restoreSnapshot(snapshotText: string): void {
    if (!snapshotText || !project.value) return
    const editable = JSON.parse(snapshotText) as Partial<ProjectSnapshot>
    project.value = { ...project.value, ...editable }
    if (!project.value.pages.some((page) => page.id === activePageId.value)) {
      activePageId.value = project.value.pages[0]?.id ?? ''
    }
    if (selectedElementId.value && !activePage.value?.elements.some((element) => element.id === selectedElementId.value)) {
      selectedElementId.value = null
    }
    if (selectedAnnotationId.value && !project.value.annotations.some((item) => item.id === selectedAnnotationId.value)) {
      selectedAnnotationId.value = null
    }
    dirty.value = true
  }

  function undo(): void {
    if (!project.value || undoStack.value.length === 0) return
    const current = createSnapshotString()
    const previous = undoStack.value.pop()
    if (!previous) return
    redoStack.value.push(current)
    if (redoStack.value.length > HISTORY_LIMIT) redoStack.value.shift()
    restoreSnapshot(previous)
  }

  function redo(): void {
    if (!project.value || redoStack.value.length === 0) return
    const current = createSnapshotString()
    const next = redoStack.value.pop()
    if (!next) return
    undoStack.value.push(current)
    if (undoStack.value.length > HISTORY_LIMIT) undoStack.value.shift()
    restoreSnapshot(next)
  }

  async function save(): Promise<ProjectSnapshot | null> {
    if (!project.value || saving.value) return null
    saving.value = true
    saveError.value = null
    try {
      const projectsStore = useProjectsStore()
      const saved = await projectsStore.saveCurrent(project.value)
      project.value = deepClone(saved)
      dirty.value = false
      lastSavedAt.value = saved.updatedAt
      return saved
    } catch (error) {
      saveError.value = error instanceof Error ? error.message : '保存失败'
      throw error
    } finally {
      saving.value = false
    }
  }

  function setActivePage(pageId: string): void {
    if (!project.value?.pages.some((page) => page.id === pageId)) return
    activePageId.value = pageId
    selectedElementId.value = null
    selectedAnnotationId.value = null
    pan.value = { x: 0, y: 0 }
  }

  function selectElement(elementId: string | null): void {
    selectedElementId.value = elementId
    if (elementId) {
      selectedAnnotationId.value = null
      selectedRequirementId.value = null
    }
  }

  function selectRequirement(requirementId: string | null): void {
    selectedRequirementId.value = requirementId
    if (requirementId) {
      selectedElementId.value = null
      selectedAnnotationId.value = null
      const related = project.value?.annotations.find((item) => item.requirementId === requirementId)
      if (related) {
        selectedAnnotationId.value = related.id
        if (related.pageId !== activePageId.value) activePageId.value = related.pageId
      }
    }
  }

  function selectAnnotation(annotationId: string | null): void {
    selectedAnnotationId.value = annotationId
    if (annotationId) {
      selectedElementId.value = null
      selectedRequirementId.value = null
      const annotation = project.value?.annotations.find((item) => item.id === annotationId)
      if (annotation && annotation.pageId !== activePageId.value) {
        setActivePage(annotation.pageId)
        selectedAnnotationId.value = annotationId
      }
    }
  }

  function toggleAnnotationVisibility(annotationId: string): void {
    mutate((draft) => {
      const annotation = draft.annotations.find((item) => item.id === annotationId)
      if (annotation) {
        annotation.visible = !annotation.visible
        annotation.updatedAt = new Date().toISOString()
      }
    })
  }

  function addAnnotation(
    position: AnnotationPosition,
    options: {
      type?: AnnotationType
      elementId?: string
      requirementId?: string
      title?: string
      content?: string
    } = {},
  ): PrototypeAnnotation | null {
    if (!project.value || !activePage.value) return null
    const pageId = activePage.value.id
    const maxNumber = project.value.annotations
      .filter((item) => item.pageId === pageId)
      .reduce((max, item) => Math.max(max, item.number), 0)
    const now = new Date().toISOString()
    const annotation: PrototypeAnnotation = {
      id: newId(),
      projectId: project.value.id,
      pageId,
      elementId: options.elementId,
      requirementId: options.requirementId,
      number: maxNumber + 1,
      type: options.type ?? 'functionality',
      title: options.title ?? `标注 ${maxNumber + 1}`,
      content: options.content ?? '',
      position: {
        xPct: roundPct(clamp(position.xPct, 0, 100)),
        yPct: roundPct(clamp(position.yPct, 0, 100)),
      },
      connector: { show: Boolean(options.elementId), style: 'straight' },
      visible: true,
      resolved: false,
      createdAt: now,
      updatedAt: now,
    }
    mutate((draft) => {
      draft.annotations.push(annotation)
      draft.currentPhase = 'annotations'
      draft.status = 'prototype_ready'
    })
    selectedAnnotationId.value = annotation.id
    selectedElementId.value = null
    return annotation
  }

  function moveAnnotation(annotationId: string, position: AnnotationPosition, recordHistory = false): void {
    mutate(
      (draft) => {
        const annotation = draft.annotations.find((item) => item.id === annotationId)
        if (!annotation) return
        annotation.position = {
          xPct: roundPct(clamp(position.xPct, 0, 100)),
          yPct: roundPct(clamp(position.yPct, 0, 100)),
        }
        annotation.updatedAt = new Date().toISOString()
      },
      { history: recordHistory },
    )
  }

  function updateAnnotation(annotationId: string, patch: Partial<PrototypeAnnotation>): void {
    mutate((draft) => {
      const annotation = draft.annotations.find((item) => item.id === annotationId)
      if (!annotation) return
      Object.assign(annotation, patch, { updatedAt: new Date().toISOString() })
    })
  }

  function deleteAnnotation(annotationId: string): void {
    mutate((draft) => {
      draft.annotations = draft.annotations.filter((item) => item.id !== annotationId)
    })
    if (selectedAnnotationId.value === annotationId) selectedAnnotationId.value = null
  }

  function updatePage(pageId: string, patch: Partial<Pick<PrototypePage, 'name' | 'description' | 'background' | 'moduleId'>>): void {
    mutate((draft) => {
      const page = draft.pages.find((item) => item.id === pageId)
      if (!page) return
      Object.assign(page, patch, { updatedAt: new Date().toISOString() })
      if (patch.name) page.slug = slugify(patch.name)
    })
  }

  function addPage(name = '新页面'): PrototypePage | null {
    if (!project.value) return null
    const pageId = newId()
    const now = new Date().toISOString()
    const page: PrototypePage = {
      id: pageId,
      projectId: project.value.id,
      name,
      slug: slugify(name),
      moduleId: project.value.requirements.collections.modules[0]?.moduleRef,
      description: '在原型编辑器中创建的自定义页面。',
      width: 1280,
      height: 900,
      background: 'paper',
      elements: [
        {
          id: newId(),
          pageId,
          name: '页面标题',
          type: 'page-header',
          layout: { x: 32, y: 32, width: 1216, height: 72, zIndex: 2 },
          props: { title: name, subtitle: '自定义原型页面', actions: [] },
          requirementIds: [],
          interactionIds: [],
        },
      ],
      sortOrder: project.value.pages.length,
      updatedAt: now,
    }
    mutate((draft) => {
      draft.pages.push(page)
    })
    setActivePage(pageId)
    return page
  }

  function deletePage(pageId: string): void {
    if (!project.value || project.value.pages.length <= 1) return
    mutate((draft) => {
      draft.pages = draft.pages.filter((page) => page.id !== pageId)
      draft.annotations = draft.annotations.filter((annotation) => annotation.pageId !== pageId)
      draft.interactions = draft.interactions.filter((interaction) => interaction.pageId !== pageId)
    })
    if (activePageId.value === pageId) {
      activePageId.value = project.value.pages[0]?.id ?? ''
      selectedElementId.value = null
      selectedAnnotationId.value = null
    }
  }

  function updateProjectMeta(patch: Partial<Pick<ProjectSnapshot, 'name' | 'description' | 'accent' | 'tags'>>): void {
    mutate((draft) => {
      Object.assign(draft, patch)
    })
  }

  function updateElement(elementId: string, patch: Partial<PrototypeElement>): void {
    mutate((draft) => {
      for (const page of draft.pages) {
        const element = page.elements.find((item) => item.id === elementId)
        if (element) {
          Object.assign(element, patch)
          return
        }
      }
    })
  }

  function updateElementProps(elementId: string, patch: Partial<ElementProps>): void {
    mutate((draft) => {
      for (const page of draft.pages) {
        const element = page.elements.find((item) => item.id === elementId)
        if (element) {
          element.props = { ...element.props, ...patch }
          return
        }
      }
    })
  }

  function updateElementLayout(elementId: string, patch: Partial<ElementLayout>, recordHistory = true): void {
    mutate(
      (draft) => {
        for (const page of draft.pages) {
          const element = page.elements.find((item) => item.id === elementId)
          if (element) {
            element.layout = { ...element.layout, ...patch }
            return
          }
        }
      },
      { history: recordHistory },
    )
  }

  function addElement(type: PrototypeElementType, pageId = activePageId.value): PrototypeElement | null {
    if (!project.value) return null
    const page = project.value.pages.find((item) => item.id === pageId)
    if (!page) return null
    const id = newId()
    const count = page.elements.length
    const defaultProps: ElementProps =
      type === 'button'
        ? { label: '新按钮', actions: [{ id: 'primary', label: '新按钮', tone: 'primary' }] }
        : type === 'text'
          ? { title: '文本标题', text: '在这里编辑说明文字。' }
          : type === 'status-badge'
            ? { label: '待处理' }
            : type === 'alert'
              ? { title: '提示', text: '这是一条原型提示。', tone: 'warning' }
              : type === 'form'
                ? {
                    title: '新表单',
                    submitLabel: '提交',
                    fields: [
                      { key: 'name', label: '名称', type: 'text', placeholder: '请输入名称', required: true },
                      { key: 'remark', label: '备注', type: 'textarea', placeholder: '请输入备注' },
                    ],
                  }
                : { title: '新组件' }
    const element: PrototypeElement = {
      id,
      pageId,
      name: type === 'button' ? '按钮' : type === 'text' ? '文本' : '新组件',
      type,
      layout: {
        x: 280 + (count % 4) * 18,
        y: 180 + (count % 6) * 18,
        width: type === 'button' || type === 'status-badge' ? 160 : 420,
        height: type === 'button' ? 48 : type === 'status-badge' ? 40 : type === 'alert' ? 64 : 180,
        zIndex: 4,
      },
      props: defaultProps,
      requirementIds: [],
      interactionIds: [],
    }
    mutate((draft) => {
      const target = draft.pages.find((item) => item.id === pageId)
      if (target) target.elements.push(element)
    })
    selectedElementId.value = id
    selectedAnnotationId.value = null
    return element
  }

  function deleteElement(elementId: string): void {
    mutate((draft) => {
      for (const page of draft.pages) {
        page.elements = page.elements.filter((item) => item.id !== elementId)
      }
      draft.interactions = draft.interactions.filter((item) => item.elementId !== elementId)
      for (const annotation of draft.annotations) {
        if (annotation.elementId === elementId) {
          annotation.elementId = undefined
          annotation.connector.show = false
        }
      }
    })
    if (selectedElementId.value === elementId) selectedElementId.value = null
  }

  function addInteraction(elementId: string, type: InteractionType = 'show-message'): PrototypeInteraction | null {
    if (!project.value || !activePage.value) return null
    const interaction: PrototypeInteraction = {
      id: newId(),
      projectId: project.value.id,
      pageId: activePage.value.id,
      elementId,
      type,
      config: {
        message: '操作已触发',
        targetPageId: project.value.pages.find((page) => page.id !== activePage.value?.id)?.id,
        visibility: 'toggle',
      },
      requirementIds: [],
    }
    mutate((draft) => {
      draft.interactions.push(interaction)
      for (const page of draft.pages) {
        const element = page.elements.find((item) => item.id === elementId)
        if (element && !element.interactionIds.includes(interaction.id)) {
          element.interactionIds.push(interaction.id)
        }
      }
    })
    return interaction
  }

  function updateInteraction(interactionId: string, patch: Partial<PrototypeInteraction>): void {
    mutate((draft) => {
      const interaction = draft.interactions.find((item) => item.id === interactionId)
      if (!interaction) return
      const { config, ...rest } = patch
      Object.assign(interaction, rest)
      if (config) {
        interaction.config = { ...interaction.config, ...config }
      }
    })
  }

  function deleteInteraction(interactionId: string): void {
    mutate((draft) => {
      draft.interactions = draft.interactions.filter((item) => item.id !== interactionId)
      for (const page of draft.pages) {
        for (const element of page.elements) {
          element.interactionIds = element.interactionIds.filter((id) => id !== interactionId)
        }
      }
    })
  }

  function setZoom(nextZoom: number): void {
    zoom.value = clamp(nextZoom, 0.4, 1.5)
  }

  function resetView(): void {
    zoom.value = 0.76
    pan.value = { x: 0, y: 0 }
  }

  return {
    project,
    activePageId,
    activePage,
    pages,
    pageAnnotations,
    selectedElementId,
    selectedElement,
    selectedAnnotationId,
    selectedAnnotation,
    selectedRequirementId,
    activeInteractions,
    mode,
    tool,
    zoom,
    pan,
    dirty,
    saving,
    lastSavedAt,
    saveError,
    canUndo,
    canRedo,
    showAnnotations,
    initialize,
    captureHistory,
    mutate,
    undo,
    redo,
    save,
    setActivePage,
    selectElement,
    selectRequirement,
    selectAnnotation,
    toggleAnnotationVisibility,
    addAnnotation,
    moveAnnotation,
    updateAnnotation,
    deleteAnnotation,
    updatePage,
    addPage,
    deletePage,
    updateProjectMeta,
    updateElement,
    updateElementProps,
    updateElementLayout,
    addElement,
    deleteElement,
    addInteraction,
    updateInteraction,
    deleteInteraction,
    setZoom,
    resetView,
  }
})

import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import type {
  DocumentOutline,
  ProjectSnapshot,
  ProjectSummary,
  SourceDocument,
  StructuredRequirementSet,
} from '#shared/types/studio'
import { apiRequest } from '~/utils/api'

interface UploadDocumentResponse {
  project: ProjectSnapshot
  document: SourceDocument
}

interface ParseDocumentResponse extends UploadDocumentResponse {
  usedAi: boolean
  warning: string | null
}

export const useProjectsStore = defineStore('projects', () => {
  const projects = ref<ProjectSummary[]>([])
  const current = ref<ProjectSnapshot | null>(null)
  const loading = ref(false)
  const saving = ref(false)
  const error = ref<string | null>(null)

  const hasProjects = computed(() => projects.value.length > 0)

  async function fetchProjects(): Promise<ProjectSummary[]> {
    loading.value = true
    error.value = null
    try {
      projects.value = await apiRequest<ProjectSummary[]>('/api/projects')
      return projects.value
    } catch (requestError) {
      error.value = requestError instanceof Error ? requestError.message : '项目列表加载失败'
      throw requestError
    } finally {
      loading.value = false
    }
  }

  async function createProject(input: {
    name: string
    description?: string
    accent?: 'ember' | 'moss' | 'ink'
    tags?: string[]
  }): Promise<ProjectSummary> {
    const created = await apiRequest<ProjectSummary>('/api/projects', {
      method: 'POST',
      body: input,
    })
    projects.value.unshift(created)
    return created
  }

  async function fetchProject(id: string): Promise<ProjectSnapshot> {
    loading.value = true
    error.value = null
    try {
      const project = await apiRequest<ProjectSnapshot>(`/api/projects/${id}`)
      current.value = project
      return project
    } catch (requestError) {
      error.value = requestError instanceof Error ? requestError.message : '项目加载失败'
      throw requestError
    } finally {
      loading.value = false
    }
  }

  async function saveCurrent(snapshot: ProjectSnapshot): Promise<ProjectSnapshot> {
    saving.value = true
    try {
      const saved = await apiRequest<ProjectSnapshot>(`/api/projects/${snapshot.id}`, {
        method: 'PUT',
        body: {
          name: snapshot.name,
          description: snapshot.description,
          status: snapshot.status,
          currentPhase: snapshot.currentPhase,
          tags: snapshot.tags,
          accent: snapshot.accent,
          settings: snapshot.settings,
          requirements: snapshot.requirements,
          pages: snapshot.pages,
          interactions: snapshot.interactions,
          annotations: snapshot.annotations,
          flows: snapshot.flows,
        },
      })
      current.value = saved
      const summaryIndex = projects.value.findIndex((item) => item.id === saved.id)
      const summary: ProjectSummary = {
        id: saved.id,
        name: saved.name,
        description: saved.description,
        status: saved.status,
        currentPhase: saved.currentPhase,
        tags: saved.tags,
        accent: saved.accent,
        pageCount: saved.pages.length,
        annotationCount: saved.annotations.length,
        documentCount: saved.sourceDocuments.length,
        requirementCount: Object.values(saved.requirements.collections).flat().length,
        updatedAt: saved.updatedAt,
        lastEditedAt: saved.lastEditedAt,
        ownerId: saved.ownerId,
      }
      if (summaryIndex >= 0) projects.value[summaryIndex] = summary
      else projects.value.unshift(summary)
      return saved
    } finally {
      saving.value = false
    }
  }

  async function deleteProject(id: string): Promise<void> {
    await apiRequest<{ id: string; deleted: boolean }>(`/api/projects/${id}`, { method: 'DELETE' })
    projects.value = projects.value.filter((project) => project.id !== id)
    if (current.value?.id === id) current.value = null
  }

  async function uploadDocument(
    projectId: string,
    payload: { filename: string; html: string; mimeType?: string },
  ): Promise<UploadDocumentResponse> {
    const result = await apiRequest<UploadDocumentResponse>(`/api/projects/${projectId}/documents`, {
      method: 'POST',
      body: {
        filename: payload.filename,
        html: payload.html,
        mimeType: payload.mimeType || 'text/html',
      },
    })
    if (current.value?.id === projectId) current.value = result.project
    return result
  }

  async function parseDocument(projectId: string, documentId: string): Promise<ParseDocumentResponse> {
    const result = await apiRequest<ParseDocumentResponse>(
      `/api/projects/${projectId}/documents/${documentId}/parse`,
      { method: 'POST' },
    )
    if (current.value?.id === projectId) current.value = result.project
    return result
  }

  async function generatePrototype(projectId: string): Promise<ProjectSnapshot> {
    const project = await apiRequest<ProjectSnapshot>(`/api/projects/${projectId}/generate-prototype`, {
      method: 'POST',
    })
    current.value = project
    return project
  }

  async function updateShare(projectId: string, enabled: boolean): Promise<{ project: ProjectSnapshot; url: string | null }> {
    const result = await apiRequest<{ project: ProjectSnapshot; url: string | null }>(
      `/api/projects/${projectId}/share`,
      { method: 'POST', body: { enabled } },
    )
    current.value = result.project
    return result
  }

  async function createVersion(projectId: string, input: { label: string; note: string }): Promise<ProjectSnapshot> {
    const result = await apiRequest<{ project: ProjectSnapshot }>(`/api/projects/${projectId}/versions`, {
      method: 'POST',
      body: input,
    })
    current.value = result.project
    return result.project
  }

  async function restoreVersion(projectId: string, versionId: string): Promise<ProjectSnapshot> {
    const result = await apiRequest<{ project: ProjectSnapshot }>(
      `/api/projects/${projectId}/versions/${versionId}/restore`,
      { method: 'POST' },
    )
    current.value = result.project
    return result.project
  }

  function getDocumentOutline(document: SourceDocument): DocumentOutline | null {
    return document.outline
  }

  function getRequirements(): StructuredRequirementSet | null {
    return current.value?.requirements ?? null
  }

  return {
    projects,
    current,
    loading,
    saving,
    error,
    hasProjects,
    fetchProjects,
    createProject,
    fetchProject,
    saveCurrent,
    deleteProject,
    uploadDocument,
    parseDocument,
    generatePrototype,
    updateShare,
    createVersion,
    restoreVersion,
    getDocumentOutline,
    getRequirements,
  }
})

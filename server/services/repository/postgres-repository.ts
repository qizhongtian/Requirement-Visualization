import { and, eq } from 'drizzle-orm'
import { getDatabase } from '../../database/client'
import {
  annotations,
  assets,
  businessFlows,
  projects,
  prototypeElements,
  prototypeInteractions,
  prototypePages,
  prototypeVersions,
  requirements,
  sourceDocuments,
  users,
} from '../../database/schema'
import type { ProjectSnapshot } from '../../../shared/types/studio'
import { flattenRequirements } from '../../../shared/utils/studio'
import type { StudioRepository, UserRecord } from './types'

function isUuid(value: string | undefined): value is string {
  return Boolean(value && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value))
}

function optionalUuid(value: string | undefined): string | null {
  return isUuid(value) ? value : null
}

function toUserRecord(row: typeof users.$inferSelect): UserRecord {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    role: row.role as UserRecord['role'],
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  }
}

export class PostgresStudioRepository implements StudioRepository {
  async upsertUser(input: { email: string; name: string }): Promise<UserRecord> {
    const db = getDatabase()
    const email = input.email.trim().toLowerCase()
    const name = input.name.trim() || email.split('@')[0] || 'Workspace owner'
    const now = new Date().toISOString()
    const [row] = await db
      .insert(users)
      .values({
        id: crypto.randomUUID(),
        email,
        name,
        role: 'owner',
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: users.email,
        set: { name, updatedAt: now },
      })
      .returning()
    if (!row) throw new Error('USER_UPSERT_FAILED')
    return toUserRecord(row)
  }

  async getUser(id: string): Promise<UserRecord | null> {
    if (!isUuid(id)) return null
    const db = getDatabase()
    const [row] = await db.select().from(users).where(eq(users.id, id)).limit(1)
    return row ? toUserRecord(row) : null
  }

  async listProjects(ownerId: string): Promise<ProjectSnapshot[]> {
    const db = getDatabase()
    const rows = await db
      .select({ snapshot: projects.snapshot })
      .from(projects)
      .where(eq(projects.ownerId, ownerId))
    return rows.map((row) => row.snapshot).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  }

  async getProject(ownerId: string, id: string): Promise<ProjectSnapshot | null> {
    if (!isUuid(id)) return null
    const db = getDatabase()
    const [row] = await db
      .select({ snapshot: projects.snapshot })
      .from(projects)
      .where(and(eq(projects.id, id), eq(projects.ownerId, ownerId)))
      .limit(1)
    return row?.snapshot ?? null
  }

  async createProject(ownerId: string, project: ProjectSnapshot): Promise<ProjectSnapshot> {
    const db = getDatabase()
    const next: ProjectSnapshot = {
      ...structuredClone(project),
      ownerId,
      updatedAt: new Date().toISOString(),
      lastEditedAt: new Date().toISOString(),
    }
    await db.transaction(async (tx) => {
      await tx.insert(projects).values({
        id: next.id,
        ownerId,
        name: next.name,
        description: next.description,
        status: next.status,
        currentPhase: next.currentPhase,
        tags: next.tags,
        accent: next.accent,
        settings: next.settings,
        shareToken: next.share.token ?? null,
        shareEnabled: next.share.enabled,
        snapshot: next,
        createdAt: next.createdAt,
        updatedAt: next.updatedAt,
        lastEditedAt: next.lastEditedAt,
      })
      await this.syncChildren(tx, next)
    })
    return next
  }

  async saveProject(ownerId: string, project: ProjectSnapshot): Promise<ProjectSnapshot> {
    const db = getDatabase()
    const existing = await this.getProject(ownerId, project.id)
    if (!existing) throw new Error('PROJECT_NOT_FOUND')
    const now = new Date().toISOString()
    const next: ProjectSnapshot = {
      ...structuredClone(project),
      ownerId,
      createdAt: existing.createdAt,
      updatedAt: now,
      lastEditedAt: now,
    }
    await db.transaction(async (tx) => {
      const updated = await tx
        .update(projects)
        .set({
          name: next.name,
          description: next.description,
          status: next.status,
          currentPhase: next.currentPhase,
          tags: next.tags,
          accent: next.accent,
          settings: next.settings,
          shareToken: next.share.token ?? null,
          shareEnabled: next.share.enabled,
          snapshot: next,
          updatedAt: now,
          lastEditedAt: now,
        })
        .where(and(eq(projects.id, next.id), eq(projects.ownerId, ownerId)))
        .returning({ id: projects.id })
      if (updated.length === 0) throw new Error('PROJECT_NOT_FOUND')
      await tx.delete(annotations).where(eq(annotations.projectId, next.id))
      await tx.delete(prototypeInteractions).where(eq(prototypeInteractions.projectId, next.id))
      await tx.delete(prototypeElements).where(eq(prototypeElements.projectId, next.id))
      await tx.delete(prototypePages).where(eq(prototypePages.projectId, next.id))
      await tx.delete(businessFlows).where(eq(businessFlows.projectId, next.id))
      await tx.delete(prototypeVersions).where(eq(prototypeVersions.projectId, next.id))
      await tx.delete(assets).where(eq(assets.projectId, next.id))
      await tx.delete(requirements).where(eq(requirements.projectId, next.id))
      await tx.delete(sourceDocuments).where(eq(sourceDocuments.projectId, next.id))
      await this.syncChildren(tx, next)
    })
    return next
  }

  async deleteProject(ownerId: string, id: string): Promise<boolean> {
    if (!isUuid(id)) return false
    const db = getDatabase()
    const deleted = await db
      .delete(projects)
      .where(and(eq(projects.id, id), eq(projects.ownerId, ownerId)))
      .returning({ id: projects.id })
    return deleted.length > 0
  }

  async findSharedProject(token: string): Promise<ProjectSnapshot | null> {
    const db = getDatabase()
    const [row] = await db
      .select({ snapshot: projects.snapshot })
      .from(projects)
      .where(and(eq(projects.shareToken, token), eq(projects.shareEnabled, true)))
      .limit(1)
    if (!row?.snapshot?.share.enabled || row.snapshot.share.token !== token) return null
    return row.snapshot
  }

  private async syncChildren(
    tx: Parameters<Parameters<ReturnType<typeof getDatabase>['transaction']>[0]>[0],
    project: ProjectSnapshot,
  ): Promise<void> {
    const firstDocumentId = project.sourceDocuments[0]?.id ?? null
    if (project.sourceDocuments.length > 0) {
      await tx.insert(sourceDocuments).values(
        project.sourceDocuments.map((document) => ({
          id: document.id,
          projectId: project.id,
          filename: document.filename,
          mimeType: document.mimeType,
          size: document.size,
          storageKey: document.storageKey,
          status: document.status,
          title: document.title,
          sanitizedHtml: document.sanitizedHtml,
          outline: document.outline,
          parserMode: document.parserMode,
          parseError: document.parseError ?? null,
          parsedAt: document.parsedAt ?? null,
          createdAt: document.createdAt,
          updatedAt: document.updatedAt,
        })),
      )
    }

    const flattened = flattenRequirements(project.requirements)
    if (flattened.length > 0) {
      await tx.insert(requirements).values(
        flattened.map((item, index) => ({
          id: item.id,
          projectId: project.id,
          documentId: optionalUuid(firstDocumentId ?? undefined),
          kind: item.kind,
          title: item.title,
          description: item.description,
          evidence: item.evidence,
          status: item.status,
          confidence: item.confidence,
          moduleRef: item.moduleRef ?? null,
          pageRef: item.pageRef ?? null,
          elementRef: item.elementRef ?? null,
          notes: item.notes ?? null,
          sortOrder: index,
          createdAt: project.createdAt,
          updatedAt: project.updatedAt,
        })),
      )
    }

    if (project.pages.length > 0) {
      await tx.insert(prototypePages).values(
        project.pages.map((page) => ({
          id: page.id,
          projectId: project.id,
          name: page.name,
          slug: page.slug,
          moduleId: page.moduleId ?? null,
          description: page.description,
          width: page.width,
          height: page.height,
          background: page.background,
          sortOrder: page.sortOrder,
          updatedAt: page.updatedAt,
        })),
      )
      const elements = project.pages.flatMap((page) =>
        page.elements.map((element, index) => ({
          id: element.id,
          projectId: project.id,
          pageId: page.id,
          name: element.name,
          type: element.type,
          layout: element.layout,
          props: element.props,
          requirementIds: element.requirementIds,
          sortOrder: index,
        })),
      )
      if (elements.length > 0) {
        await tx.insert(prototypeElements).values(elements)
      }
    }

    if (project.interactions.length > 0) {
      await tx.insert(prototypeInteractions).values(
        project.interactions.map((interaction) => ({
          id: interaction.id,
          projectId: project.id,
          pageId: interaction.pageId,
          elementId: interaction.elementId,
          type: interaction.type,
          config: interaction.config,
          requirementIds: interaction.requirementIds,
          createdAt: project.updatedAt,
        })),
      )
    }

    if (project.annotations.length > 0) {
      await tx.insert(annotations).values(
        project.annotations.map((annotation) => ({
          id: annotation.id,
          projectId: project.id,
          pageId: annotation.pageId,
          elementId: optionalUuid(annotation.elementId),
          requirementId: optionalUuid(annotation.requirementId),
          number: annotation.number,
          type: annotation.type,
          title: annotation.title,
          content: annotation.content,
          position: annotation.position,
          connector: annotation.connector,
          visible: annotation.visible,
          resolved: annotation.resolved,
          createdAt: annotation.createdAt,
          updatedAt: annotation.updatedAt,
        })),
      )
    }

    if (project.flows.length > 0) {
      await tx.insert(businessFlows).values(
        project.flows.map((flow) => ({
          id: flow.id,
          projectId: project.id,
          name: flow.name,
          kind: flow.kind,
          description: flow.description,
          nodes: flow.nodes,
          edges: flow.edges,
          mermaid: flow.mermaid,
          updatedAt: flow.updatedAt,
        })),
      )
    }

    if (project.versions.length > 0) {
      await tx.insert(prototypeVersions).values(
        project.versions.map((version) => ({
          id: version.id,
          projectId: project.id,
          number: version.number,
          label: version.label,
          note: version.note,
          snapshot: version.data,
          createdBy: isUuid(project.ownerId) ? project.ownerId : null,
          createdAt: version.createdAt,
        })),
      )
    }

    if (project.assets.length > 0) {
      await tx.insert(assets).values(
        project.assets.map((asset) => ({
          id: asset.id,
          projectId: project.id,
          name: asset.name,
          mimeType: asset.mimeType,
          size: asset.size,
          storageKey: asset.storageKey,
          url: asset.url ?? null,
          metadata: {},
          createdAt: asset.createdAt,
        })),
      )
    }
  }
}

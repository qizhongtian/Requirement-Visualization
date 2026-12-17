import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  real,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core'
import type {
  AnnotationConnector,
  AnnotationPosition,
  AnnotationType,
  BusinessFlowEdge,
  BusinessFlowKind,
  BusinessFlowNode,
  DocumentOutline,
  ElementLayout,
  ElementProps,
  FlowNodeType,
  InteractionConfig,
  InteractionType,
  ProjectSnapshot,
  ProjectSettings,
  ProjectStatus,
  PrototypeElementType,
  RequirementKind,
  RequirementStatus,
  SourceEvidence,
  SourceDocumentStatus,
  StructuredRequirementSet,
  VersionPayload,
} from '../../shared/types/studio'

const createdAt = timestamp('created_at', { withTimezone: true, mode: 'string' }).notNull().defaultNow()
const updatedAt = timestamp('updated_at', { withTimezone: true, mode: 'string' }).notNull().defaultNow()

export const users = pgTable('users', {
  id: uuid('id').primaryKey(),
  email: varchar('email', { length: 160 }).notNull().unique(),
  name: varchar('name', { length: 120 }).notNull(),
  role: varchar('role', { length: 24 }).notNull().default('owner'),
  createdAt,
  updatedAt,
})

export const projects = pgTable(
  'projects',
  {
    id: uuid('id').primaryKey(),
    ownerId: uuid('owner_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 120 }).notNull(),
    description: text('description').notNull().default(''),
    status: varchar('status', { length: 32 }).$type<ProjectStatus>().notNull().default('draft'),
    currentPhase: varchar('current_phase', { length: 32 }).notNull().default('source'),
    tags: jsonb('tags').$type<string[]>().notNull().default([]),
    accent: varchar('accent', { length: 24 }).notNull().default('ember'),
    settings: jsonb('settings').$type<ProjectSettings>(),
    shareToken: varchar('share_token', { length: 96 }).unique(),
    shareEnabled: boolean('share_enabled').notNull().default(false),
    snapshot: jsonb('snapshot').$type<ProjectSnapshot>().notNull(),
    createdAt,
    updatedAt,
    lastEditedAt: timestamp('last_edited_at', { withTimezone: true, mode: 'string' }).notNull().defaultNow(),
  },
  (table) => [
    index('projects_owner_idx').on(table.ownerId),
    index('projects_updated_idx').on(table.updatedAt),
  ],
)

export const sourceDocuments = pgTable(
  'source_documents',
  {
    id: uuid('id').primaryKey(),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    filename: varchar('filename', { length: 200 }).notNull(),
    mimeType: varchar('mime_type', { length: 100 }).notNull(),
    size: integer('size').notNull(),
    storageKey: varchar('storage_key', { length: 300 }).notNull(),
    status: varchar('status', { length: 24 }).$type<SourceDocumentStatus>().notNull(),
    title: varchar('title', { length: 240 }).notNull().default(''),
    sanitizedHtml: text('sanitized_html').notNull().default(''),
    outline: jsonb('outline').$type<DocumentOutline | null>(),
    parserMode: varchar('parser_mode', { length: 24 }),
    parseError: text('parse_error'),
    parsedAt: timestamp('parsed_at', { withTimezone: true, mode: 'string' }),
    createdAt,
    updatedAt,
  },
  (table) => [index('source_documents_project_idx').on(table.projectId)],
)

export const requirements = pgTable(
  'requirements',
  {
    id: uuid('id').primaryKey(),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    documentId: uuid('document_id').references(() => sourceDocuments.id, { onDelete: 'set null' }),
    kind: varchar('kind', { length: 32 }).$type<RequirementKind>().notNull(),
    title: varchar('title', { length: 240 }).notNull(),
    description: text('description').notNull(),
    evidence: jsonb('evidence').$type<SourceEvidence[]>().notNull().default([]),
    status: varchar('status', { length: 32 }).$type<RequirementStatus>().notNull(),
    confidence: real('confidence').notNull().default(0),
    moduleRef: varchar('module_ref', { length: 120 }),
    pageRef: varchar('page_ref', { length: 120 }),
    elementRef: varchar('element_ref', { length: 120 }),
    notes: text('notes'),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt,
    updatedAt,
  },
  (table) => [
    index('requirements_project_idx').on(table.projectId),
    index('requirements_kind_idx').on(table.kind),
  ],
)

export const prototypePages = pgTable(
  'prototype_pages',
  {
    id: uuid('id').primaryKey(),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 160 }).notNull(),
    slug: varchar('slug', { length: 160 }).notNull(),
    moduleId: varchar('module_id', { length: 120 }),
    description: text('description').notNull().default(''),
    width: integer('width').notNull().default(1280),
    height: integer('height').notNull().default(800),
    background: varchar('background', { length: 24 }).notNull().default('paper'),
    sortOrder: integer('sort_order').notNull().default(0),
    updatedAt,
  },
  (table) => [index('prototype_pages_project_idx').on(table.projectId)],
)

export const prototypeElements = pgTable(
  'prototype_elements',
  {
    id: uuid('id').primaryKey(),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    pageId: uuid('page_id')
      .notNull()
      .references(() => prototypePages.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 200 }).notNull(),
    type: varchar('type', { length: 40 }).$type<PrototypeElementType>().notNull(),
    layout: jsonb('layout').$type<ElementLayout>().notNull(),
    props: jsonb('props').$type<ElementProps>().notNull().default({}),
    requirementIds: jsonb('requirement_ids').$type<string[]>().notNull().default([]),
    sortOrder: integer('sort_order').notNull().default(0),
  },
  (table) => [
    index('prototype_elements_project_idx').on(table.projectId),
    index('prototype_elements_page_idx').on(table.pageId),
  ],
)

export const prototypeInteractions = pgTable(
  'prototype_interactions',
  {
    id: uuid('id').primaryKey(),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    pageId: uuid('page_id')
      .notNull()
      .references(() => prototypePages.id, { onDelete: 'cascade' }),
    elementId: uuid('element_id')
      .notNull()
      .references(() => prototypeElements.id, { onDelete: 'cascade' }),
    type: varchar('type', { length: 40 }).$type<InteractionType>().notNull(),
    config: jsonb('config').$type<InteractionConfig>().notNull().default({}),
    requirementIds: jsonb('requirement_ids').$type<string[]>().notNull().default([]),
    createdAt,
  },
  (table) => [
    index('prototype_interactions_project_idx').on(table.projectId),
    index('prototype_interactions_page_idx').on(table.pageId),
  ],
)

export const annotations = pgTable(
  'annotations',
  {
    id: uuid('id').primaryKey(),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    pageId: uuid('page_id')
      .notNull()
      .references(() => prototypePages.id, { onDelete: 'cascade' }),
    elementId: uuid('element_id').references(() => prototypeElements.id, { onDelete: 'set null' }),
    requirementId: uuid('requirement_id').references(() => requirements.id, { onDelete: 'set null' }),
    number: integer('number').notNull(),
    type: varchar('type', { length: 32 }).$type<AnnotationType>().notNull(),
    title: varchar('title', { length: 200 }).notNull(),
    content: text('content').notNull().default(''),
    position: jsonb('position').$type<AnnotationPosition>().notNull(),
    connector: jsonb('connector').$type<AnnotationConnector>().notNull(),
    visible: boolean('visible').notNull().default(true),
    resolved: boolean('resolved').notNull().default(false),
    createdAt,
    updatedAt,
  },
  (table) => [
    index('annotations_project_idx').on(table.projectId),
    index('annotations_page_idx').on(table.pageId),
    uniqueIndex('annotations_page_number_idx').on(table.pageId, table.number),
  ],
)

export const businessFlows = pgTable(
  'business_flows',
  {
    id: uuid('id').primaryKey(),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 160 }).notNull(),
    kind: varchar('kind', { length: 32 }).$type<BusinessFlowKind>().notNull(),
    description: text('description').notNull().default(''),
    nodes: jsonb('nodes').$type<Array<BusinessFlowNode & { type: FlowNodeType }>>().notNull().default([]),
    edges: jsonb('edges').$type<BusinessFlowEdge[]>().notNull().default([]),
    mermaid: text('mermaid').notNull(),
    updatedAt,
  },
  (table) => [index('business_flows_project_idx').on(table.projectId)],
)

export const prototypeVersions = pgTable(
  'prototype_versions',
  {
    id: uuid('id').primaryKey(),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    number: integer('number').notNull(),
    label: varchar('label', { length: 120 }).notNull(),
    note: text('note').notNull().default(''),
    snapshot: jsonb('snapshot').$type<VersionPayload>().notNull(),
    createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt,
  },
  (table) => [
    index('prototype_versions_project_idx').on(table.projectId),
    uniqueIndex('prototype_versions_project_number_idx').on(table.projectId, table.number),
  ],
)

export const assets = pgTable(
  'assets',
  {
    id: uuid('id').primaryKey(),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 220 }).notNull(),
    mimeType: varchar('mime_type', { length: 100 }).notNull(),
    size: integer('size').notNull(),
    storageKey: varchar('storage_key', { length: 300 }).notNull(),
    url: text('url'),
    metadata: jsonb('metadata').$type<Record<string, string | number | boolean>>().notNull().default({}),
    createdAt,
  },
  (table) => [index('assets_project_idx').on(table.projectId)],
)

export type ProjectRow = typeof projects.$inferSelect
export type NewProjectRow = typeof projects.$inferInsert
export type RequirementSnapshot = StructuredRequirementSet

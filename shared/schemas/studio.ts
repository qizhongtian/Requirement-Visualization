import { z } from 'zod'

export const projectAccentSchema = z.enum(['ember', 'moss', 'ink'])
export const projectStatusSchema = z.enum(['draft', 'imported', 'analyzed', 'prototype_ready', 'review'])
export const projectPhaseSchema = z.enum(['source', 'requirements', 'prototype', 'annotations', 'delivery'])

export const sourceEvidenceSchema = z.object({
  label: z.string().min(1),
  selector: z.string().optional(),
  quote: z.string(),
  blockIndex: z.number().int().nonnegative().optional(),
})

export const requirementEntrySchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  description: z.string(),
  evidence: z.array(sourceEvidenceSchema).min(1),
  status: z.enum(['confirmed', 'needs_confirmation']),
  confidence: z.number().min(0).max(1),
  moduleRef: z.string().optional(),
  pageRef: z.string().optional(),
  elementRef: z.string().optional(),
  notes: z.string().optional(),
})

export const requirementCollectionSchema = z.object({
  modules: z.array(requirementEntrySchema),
  pages: z.array(requirementEntrySchema),
  layouts: z.array(requirementEntrySchema),
  elements: z.array(requirementEntrySchema),
  tableFields: z.array(requirementEntrySchema),
  formFields: z.array(requirementEntrySchema),
  buttons: z.array(requirementEntrySchema),
  rules: z.array(requirementEntrySchema),
  interactions: z.array(requirementEntrySchema),
  navigations: z.array(requirementEntrySchema),
  exceptions: z.array(requirementEntrySchema),
  questions: z.array(requirementEntrySchema),
})

export const requirementsAiSchema = z.object({
  version: z.number().int().positive(),
  projectInfo: z.object({
    name: z.string(),
    summary: z.string(),
    goals: z.array(z.string()),
  }),
  collections: requirementCollectionSchema,
  filteredOut: z.array(z.object({ reason: z.string(), count: z.number().int().nonnegative() })),
})

export const structuredRequirementsSchema = requirementsAiSchema.extend({
  generatedAt: z.string(),
  generator: z.enum(['openai', 'compatible', 'local']),
})

const elementLayoutSchema = z.object({
  x: z.number(),
  y: z.number(),
  width: z.number().positive(),
  height: z.number().positive().optional(),
  zIndex: z.number().int().optional(),
  hidden: z.boolean().optional(),
})

const elementPropsSchema = z.object({
  title: z.string().optional(),
  subtitle: z.string().optional(),
  label: z.string().optional(),
  text: z.string().optional(),
  placeholder: z.string().optional(),
  tone: z.enum(['neutral', 'positive', 'warning', 'danger', 'accent']).optional(),
  activeId: z.string().optional(),
  items: z
    .array(
      z.object({
        id: z.string(),
        label: z.string(),
        description: z.string().optional(),
        value: z.string().optional(),
      }),
    )
    .optional(),
  metrics: z
    .array(
      z.object({
        label: z.string(),
        value: z.string(),
        delta: z.string().optional(),
        tone: z.enum(['neutral', 'positive', 'warning', 'danger']).optional(),
      }),
    )
    .optional(),
  columns: z
    .array(
      z.object({
        key: z.string(),
        title: z.string(),
        width: z.number().positive().optional(),
        align: z.enum(['left', 'center', 'right']).optional(),
        format: z.enum(['text', 'status', 'currency', 'date']).optional(),
      }),
    )
    .optional(),
  rows: z.array(z.record(z.string(), z.union([z.string(), z.number()]))).optional(),
  actions: z
    .array(
      z.object({
        id: z.string(),
        label: z.string(),
        tone: z.enum(['primary', 'neutral', 'danger']).optional(),
        interactionId: z.string().optional(),
      }),
    )
    .optional(),
  tabs: z
    .array(
      z.object({
        id: z.string(),
        label: z.string(),
        content: z.string().optional(),
      }),
    )
    .optional(),
  fields: z
    .array(
      z.object({
        key: z.string(),
        label: z.string(),
        type: z.enum(['text', 'textarea', 'select', 'date', 'number']),
        placeholder: z.string().optional(),
        required: z.boolean().optional(),
        options: z.array(z.string()).optional(),
      }),
    )
    .optional(),
  data: z.array(z.object({ label: z.string(), value: z.number() })).optional(),
  content: z.string().optional(),
  targetId: z.string().optional(),
  submitLabel: z.string().optional(),
})

export const prototypeElementSchema = z.object({
  id: z.string(),
  pageId: z.string(),
  name: z.string(),
  type: z.enum([
    'navigation',
    'page-header',
    'stat-group',
    'search-form',
    'data-table',
    'button',
    'form',
    'tabs',
    'modal',
    'drawer',
    'detail-panel',
    'chart',
    'status-badge',
    'card',
    'text',
    'alert',
    'divider',
  ]),
  layout: elementLayoutSchema,
  props: elementPropsSchema,
  requirementIds: z.array(z.string()),
  interactionIds: z.array(z.string()),
})

export const prototypePageSchema = z.object({
  id: z.string(),
  projectId: z.string(),
  name: z.string(),
  slug: z.string(),
  moduleId: z.string().optional(),
  description: z.string(),
  width: z.number(),
  height: z.number(),
  background: z.enum(['paper', 'muted']),
  elements: z.array(prototypeElementSchema),
  sortOrder: z.number().int(),
  updatedAt: z.string(),
})

export const interactionSchema = z.object({
  id: z.string(),
  projectId: z.string(),
  pageId: z.string(),
  elementId: z.string(),
  type: z.enum([
    'open-modal',
    'open-drawer',
    'navigate',
    'switch-tab',
    'submit-form',
    'table-row-action',
    'set-status',
    'toggle-visibility',
    'show-message',
  ]),
  config: z.object({
    targetPageId: z.string().optional(),
    targetElementId: z.string().optional(),
    targetTabId: z.string().optional(),
    message: z.string().optional(),
    statusValue: z.string().optional(),
    rowActionLabel: z.string().optional(),
    visibility: z.enum(['show', 'hide', 'toggle']).optional(),
    resetForm: z.boolean().optional(),
  }),
  requirementIds: z.array(z.string()),
})

export const annotationSchema = z.object({
  id: z.string(),
  projectId: z.string(),
  pageId: z.string(),
  elementId: z.string().optional(),
  requirementId: z.string().optional(),
  number: z.number().int().positive(),
  type: z.enum(['functionality', 'interaction', 'business_rule', 'field', 'development', 'question']),
  title: z.string(),
  content: z.string(),
  position: z.object({
    xPct: z.number().min(0).max(100),
    yPct: z.number().min(0).max(100),
  }),
  connector: z.object({
    show: z.boolean(),
    style: z.enum(['straight', 'elbow']),
    anchor: z
      .object({
        xPct: z.number().min(0).max(100),
        yPct: z.number().min(0).max(100),
      })
      .optional(),
  }),
  visible: z.boolean(),
  resolved: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
})

export const businessFlowSchema = z.object({
  id: z.string(),
  projectId: z.string(),
  name: z.string(),
  kind: z.enum(['business', 'navigation', 'user_action', 'state']),
  description: z.string(),
  nodes: z.array(
    z.object({
      id: z.string(),
      label: z.string(),
      type: z.enum(['start', 'page', 'action', 'decision', 'end']),
      pageId: z.string().optional(),
      requirementId: z.string().optional(),
      description: z.string().optional(),
    }),
  ),
  edges: z.array(
    z.object({
      id: z.string(),
      source: z.string(),
      target: z.string(),
      label: z.string().optional(),
    }),
  ),
  mermaid: z.string(),
  updatedAt: z.string(),
})

export const projectSettingsSchema = z.object({
  gridSize: z.number().int().min(4).max(64),
  showAnnotations: z.boolean(),
  autoSave: z.boolean(),
  canvasBackground: z.enum(['paper', 'muted']),
})

export const saveProjectSchema = z.object({
  name: z.string().trim().min(1).max(80),
  description: z.string().max(400),
  status: projectStatusSchema,
  currentPhase: projectPhaseSchema,
  tags: z.array(z.string().trim().min(1).max(24)).max(12),
  accent: projectAccentSchema,
  settings: projectSettingsSchema,
  requirements: structuredRequirementsSchema,
  pages: z.array(prototypePageSchema).max(60),
  interactions: z.array(interactionSchema).max(500),
  annotations: z.array(annotationSchema).max(1000),
  flows: z.array(businessFlowSchema).max(30),
})

export const createProjectSchema = z.object({
  name: z.string().trim().min(1).max(80),
  description: z.string().trim().max(400).default(''),
  accent: projectAccentSchema.default('ember'),
  tags: z.array(z.string().trim().min(1).max(24)).max(8).default([]),
})

export const uploadDocumentSchema = z.object({
  filename: z.string().trim().min(1).max(160),
  html: z.string().min(1).max(2_500_000),
  mimeType: z.string().default('text/html'),
})

export const loginSchema = z.object({
  email: z.string().email().max(160),
  accessCode: z.string().min(1).max(200),
})

export const createVersionSchema = z.object({
  label: z.string().trim().min(1).max(60),
  note: z.string().trim().max(240).default(''),
})

export type SaveProjectInput = z.infer<typeof saveProjectSchema>
export type RequirementsAiInput = z.infer<typeof requirementsAiSchema>

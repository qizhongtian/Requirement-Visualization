export type ProjectAccent = 'ember' | 'moss' | 'ink'

export type ProjectStatus =
  | 'draft'
  | 'imported'
  | 'analyzed'
  | 'prototype_ready'
  | 'review'

export type ProjectPhase =
  | 'source'
  | 'requirements'
  | 'prototype'
  | 'annotations'
  | 'delivery'

export type ProjectTab = 'source' | 'requirements' | 'prototype' | 'flows' | 'delivery'

export type RequirementKind =
  | 'module'
  | 'page'
  | 'layout'
  | 'element'
  | 'table_field'
  | 'form_field'
  | 'button'
  | 'rule'
  | 'interaction'
  | 'navigation'
  | 'exception'
  | 'question'

export type RequirementStatus = 'confirmed' | 'needs_confirmation'

export interface SourceEvidence {
  label: string
  selector?: string
  quote: string
  blockIndex?: number
}

export interface RequirementEntry {
  id: string
  title: string
  description: string
  evidence: SourceEvidence[]
  status: RequirementStatus
  confidence: number
  moduleRef?: string
  pageRef?: string
  elementRef?: string
  notes?: string
}

export interface RequirementCollection {
  modules: RequirementEntry[]
  pages: RequirementEntry[]
  layouts: RequirementEntry[]
  elements: RequirementEntry[]
  tableFields: RequirementEntry[]
  formFields: RequirementEntry[]
  buttons: RequirementEntry[]
  rules: RequirementEntry[]
  interactions: RequirementEntry[]
  navigations: RequirementEntry[]
  exceptions: RequirementEntry[]
  questions: RequirementEntry[]
}

export interface StructuredRequirementSet {
  version: number
  projectInfo: {
    name: string
    summary: string
    goals: string[]
  }
  collections: RequirementCollection
  filteredOut: Array<{ reason: string; count: number }>
  generatedAt: string
  generator: 'openai' | 'compatible' | 'local'
}

export interface FlattenedRequirement extends RequirementEntry {
  kind: RequirementKind
  kindLabel: string
}

export interface DocumentEvidenceBlock {
  blockIndex: number
  selector: string
  tag: string
  text: string
  htmlExcerpt: string
}

export interface DocumentOutline {
  title: string
  summary: string
  headings: Array<{ level: number; text: string; selector: string }>
  images: Array<{ alt: string; src: string }>
  tables: Array<{ caption: string; columns: string[]; rowCount: number; selector: string }>
  lists: Array<{ type: 'ordered' | 'unordered'; count: number; sample: string[] }>
  forms: Array<{ label: string; fieldCount: number; fields: string[]; selector: string }>
  buttons: Array<{ label: string; selector: string }>
  links: Array<{ label: string; href: string }>
  textBlocks: string[]
  evidenceBlocks: DocumentEvidenceBlock[]
}

export type SourceDocumentStatus = 'uploaded' | 'parsed' | 'failed'

export interface SourceDocument {
  id: string
  projectId: string
  filename: string
  mimeType: string
  size: number
  storageKey: string
  status: SourceDocumentStatus
  title: string
  sanitizedHtml: string
  outline: DocumentOutline | null
  parserMode: 'openai' | 'compatible' | 'local' | null
  parseError?: string
  createdAt: string
  updatedAt: string
  parsedAt?: string
}

export type PrototypeElementType =
  | 'navigation'
  | 'page-header'
  | 'stat-group'
  | 'search-form'
  | 'data-table'
  | 'button'
  | 'form'
  | 'tabs'
  | 'modal'
  | 'drawer'
  | 'detail-panel'
  | 'chart'
  | 'status-badge'
  | 'card'
  | 'text'
  | 'alert'
  | 'divider'

export interface ElementLayout {
  x: number
  y: number
  width: number
  height?: number
  zIndex?: number
  hidden?: boolean
}

export interface ElementMetric {
  label: string
  value: string
  delta?: string
  tone?: 'neutral' | 'positive' | 'warning' | 'danger'
}

export interface ElementColumn {
  key: string
  title: string
  width?: number
  align?: 'left' | 'center' | 'right'
  format?: 'text' | 'status' | 'currency' | 'date'
}

export interface ElementAction {
  id: string
  label: string
  tone?: 'primary' | 'neutral' | 'danger'
  interactionId?: string
}

export interface ElementTab {
  id: string
  label: string
  content?: string
}

export interface ElementField {
  key: string
  label: string
  type: 'text' | 'textarea' | 'select' | 'date' | 'number'
  placeholder?: string
  required?: boolean
  options?: string[]
}

export interface ElementChartPoint {
  label: string
  value: number
}

export interface ElementProps {
  title?: string
  subtitle?: string
  label?: string
  text?: string
  placeholder?: string
  tone?: 'neutral' | 'positive' | 'warning' | 'danger' | 'accent'
  activeId?: string
  items?: Array<{ id: string; label: string; description?: string; value?: string }>
  metrics?: ElementMetric[]
  columns?: ElementColumn[]
  rows?: Array<Record<string, string | number>>
  actions?: ElementAction[]
  tabs?: ElementTab[]
  fields?: ElementField[]
  data?: ElementChartPoint[]
  content?: string
  targetId?: string
  submitLabel?: string
}

export interface PrototypeElement {
  id: string
  pageId: string
  name: string
  type: PrototypeElementType
  layout: ElementLayout
  props: ElementProps
  requirementIds: string[]
  interactionIds: string[]
}

export type InteractionType =
  | 'open-modal'
  | 'open-drawer'
  | 'navigate'
  | 'switch-tab'
  | 'submit-form'
  | 'table-row-action'
  | 'set-status'
  | 'toggle-visibility'
  | 'show-message'

export interface InteractionConfig {
  targetPageId?: string
  targetElementId?: string
  targetTabId?: string
  message?: string
  statusValue?: string
  rowActionLabel?: string
  visibility?: 'show' | 'hide' | 'toggle'
  resetForm?: boolean
}

export interface PrototypeInteraction {
  id: string
  projectId: string
  pageId: string
  elementId: string
  type: InteractionType
  config: InteractionConfig
  requirementIds: string[]
}

export interface PrototypePage {
  id: string
  projectId: string
  name: string
  slug: string
  moduleId?: string
  description: string
  width: number
  height: number
  background: 'paper' | 'muted'
  elements: PrototypeElement[]
  sortOrder: number
  updatedAt: string
}

export type AnnotationType =
  | 'functionality'
  | 'interaction'
  | 'business_rule'
  | 'field'
  | 'development'
  | 'question'

export interface AnnotationPosition {
  xPct: number
  yPct: number
}

export interface AnnotationConnector {
  show: boolean
  style: 'straight' | 'elbow'
  anchor?: AnnotationPosition
}

export interface PrototypeAnnotation {
  id: string
  projectId: string
  pageId: string
  elementId?: string
  requirementId?: string
  number: number
  type: AnnotationType
  title: string
  content: string
  position: AnnotationPosition
  connector: AnnotationConnector
  visible: boolean
  resolved: boolean
  createdAt: string
  updatedAt: string
}

export type FlowNodeType = 'start' | 'page' | 'action' | 'decision' | 'end'

export interface BusinessFlowNode {
  id: string
  label: string
  type: FlowNodeType
  pageId?: string
  requirementId?: string
  description?: string
}

export interface BusinessFlowEdge {
  id: string
  source: string
  target: string
  label?: string
}

export type BusinessFlowKind = 'business' | 'navigation' | 'user_action' | 'state'

export interface BusinessFlow {
  id: string
  projectId: string
  name: string
  kind: BusinessFlowKind
  description: string
  nodes: BusinessFlowNode[]
  edges: BusinessFlowEdge[]
  mermaid: string
  updatedAt: string
}

export interface ProjectSettings {
  gridSize: number
  showAnnotations: boolean
  autoSave: boolean
  canvasBackground: 'paper' | 'muted'
}

export interface VersionPayload {
  requirements: StructuredRequirementSet
  pages: PrototypePage[]
  interactions: PrototypeInteraction[]
  annotations: PrototypeAnnotation[]
  flows: BusinessFlow[]
  settings: ProjectSettings
}

export interface ProjectVersion {
  id: string
  projectId: string
  number: number
  label: string
  note: string
  createdAt: string
  createdBy: string
  pageCount: number
  annotationCount: number
  data: VersionPayload
}

export interface AssetMeta {
  id: string
  projectId: string
  name: string
  mimeType: string
  size: number
  storageKey: string
  url?: string
  createdAt: string
}

export interface ProjectShare {
  enabled: boolean
  token?: string
  createdAt?: string
}

export interface ProjectSnapshot {
  id: string
  ownerId: string
  name: string
  description: string
  status: ProjectStatus
  currentPhase: ProjectPhase
  tags: string[]
  accent: ProjectAccent
  createdAt: string
  updatedAt: string
  lastEditedAt: string
  settings: ProjectSettings
  sourceDocuments: SourceDocument[]
  requirements: StructuredRequirementSet
  pages: PrototypePage[]
  interactions: PrototypeInteraction[]
  annotations: PrototypeAnnotation[]
  flows: BusinessFlow[]
  versions: ProjectVersion[]
  assets: AssetMeta[]
  share: ProjectShare
}

export interface ProjectSummary {
  id: string
  name: string
  description: string
  status: ProjectStatus
  currentPhase: ProjectPhase
  tags: string[]
  accent: ProjectAccent
  pageCount: number
  annotationCount: number
  documentCount: number
  requirementCount: number
  updatedAt: string
  lastEditedAt: string
  ownerId: string
}

export interface AuthUser {
  id: string
  email: string
  name: string
  role: 'owner' | 'editor' | 'viewer'
}

export interface AuthSession {
  authenticated: boolean
  user: AuthUser | null
}

export interface ApiEnvelope<T> {
  data: T
}

export interface ApiErrorEnvelope {
  error: {
    code: string
    message: string
    details?: unknown
  }
}

export interface SharedProjectPayload {
  project: ProjectSnapshot
  sharedAt: string
}

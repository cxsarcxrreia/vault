export type TeamRole = "owner" | "admin" | "member";
export type ClientRole = "client_owner" | "client_collaborator";
/** The single project lifecycle. `projects.status` is the source of truth. */
export type ProjectStatus =
  | "draft"
  | "proposal_sent"
  | "proposal_approved"
  | "payment_confirmed"
  | "active"
  | "paused"
  | "complete"
  | "archived";
export type ArchiveReason = "completed" | "cancelled" | "duplicate" | "expired";
export type PhaseStatus = "not_started" | "active" | "complete";
export type DeliverableStatus =
  | "planned"
  | "in_progress"
  | "editing"
  | "ready_for_review"
  | "revision_requested"
  | "approved"
  | "delivered";
export type ResponsibilityOwner = "agency" | "client" | "external" | "shared";
export type DocumentPhaseKey = string;

export type TemplatePhaseDefinition = {
  name: string;
  phaseKey: string;
  allowsDocuments: boolean;
  isStandard?: boolean;
};

export type ProjectPhase = {
  id: string;
  name: string;
  phaseKey: string;
  allowsDocuments: boolean;
  status: PhaseStatus;
  position: number;
};

export type Deliverable = {
  id: string;
  title: string;
  type: string;
  status: DeliverableStatus;
  expectedDeliveryDate: string | null;
  expectedDeliveryDateChangedForRevision: boolean;
  revisionLimit: number;
  revisionsRemaining: number;
  externalUrl: string | null;
  internalNotes?: string | null;
  comments?: DeliverableComment[];
  updatedAt?: string;
};

export type DeliverableComment = {
  id: string;
  body: string;
  authorName: string | null;
  type: "comment" | "revision_request";
  createdAt: string;
};

export type ProjectDocument = {
  id: string;
  title: string;
  type: string;
  phaseKey: DocumentPhaseKey;
  externalUrl: string;
  visibleToClient: boolean;
};

export type ResponsibilityPreset = {
  title: string;
  owner: ResponsibilityOwner;
};

export type ResponsibilityItem = {
  id: string;
  title: string;
  owner: ResponsibilityOwner;
  notes?: string;
  /** Optional named person, e.g. the contractor behind an External row. */
  assigneeName?: string;
};

export type Client = {
  id: string;
  name: string;
  primaryContactEmail: string | null;
  status: "lead" | "active" | "archived";
  activeProjectId?: string | null;
};

export type ProjectTemplate = {
  id: string;
  name: string;
  slug: string;
  supportsCalendar: boolean;
  isCustom?: boolean;
  phaseDefinitions: TemplatePhaseDefinition[];
  defaultPhases: string[];
  deliverableTypeSuggestions: string[];
  responsibilityPresets: ResponsibilityPreset[];
};

export type Project = {
  id: string;
  organizationId?: string;
  name: string;
  clientName: string;
  clientEmail?: string;
  summary: string;
  status: ProjectStatus;
  archiveReason?: ArchiveReason | null;
  /** Set when the client portal was first activated; stays set through pause/archive. */
  activatedAt: string | null;
  /** Agreed budget in euros, if set. */
  budget: number | null;
  clientId?: string | null;
  currentPhase: string;
  templateName: string;
  templateSlug?: string | null;
  /** Responsibility suggestions for this project's template (already resolved). */
  responsibilityPresets: ResponsibilityPreset[];
  createdAt?: string;
  updatedAt?: string;
  startsOn: string | null;
  endsOn: string | null;
  phases: ProjectPhase[];
  deliverables: Deliverable[];
  documents: ProjectDocument[];
  responsibilities: ResponsibilityItem[];
  supportsCalendar: boolean;
};

export type WorkArea = "fotovideo" | "limpeza" | "arquitrafego" | "casa" | "outros" | "software";

/** One invoiced job or payment (income). Team-only. */
export type WorkEntry = {
  id: string;
  date: string;
  description: string;
  area: WorkArea;
  amount: number;
  paid: boolean;
  clientId: string | null;
  clientName: string | null;
  projectId: string | null;
  projectName: string | null;
};

export type RevenueGoals = {
  /** Which revenue the goals track: everything, or one area (the panel tracked Foto & Vídeo). */
  scope: WorkArea | "all";
  monthlyDefault: number;
  annualDefault: number;
  /** Keyed "YYYY-MM". */
  monthlyOverrides: Record<string, number>;
  /** Keyed "YYYY". */
  annualOverrides: Record<string, number>;
};

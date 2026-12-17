export type UserRole = 'Admin' | 'Partner' | 'Co-Founder' | 'Investor' | 'Advisor';

export type StorageBackend = 'local-e2ee' | 'neon-e2ee' | 'cloudflare-e2ee';

export type AnswerStatus = 'confirmed' | 'estimated' | 'researching' | 'not_decided';

export type MemorySectionId =
  | 'business_identity'
  | 'people_participation'
  | 'capital_funding'
  | 'property_assets'
  | 'renovation_development'
  | 'market_customers'
  | 'operations_staffing'
  | 'financials'
  | 'timeline_risks';

export type QuestionType =
  | 'long_text'
  | 'capital_php'
  | 'participation'
  | 'investor_check'
  | 'property_takeover'
  | 'property_condition'
  | 'renovation_budget'
  | 'market_position'
  | 'operations_team'
  | 'financial_projection'
  | 'timeline_risks'
  | 'timeline';

export type ProposalStatus = 'draft' | 'needs_input' | 'in_review' | 'aligned';

export interface Coordinates {
  lat: number;
  lng: number;
}

export interface LocationAttachment {
  label: string;
  lat: number;
  lng: number;
  sharedAt: string;
}

export interface LinkAttachment {
  id: string;
  url: string;
  title: string;
  kind: 'website' | 'google_drive' | 'document';
}

export interface ImageAttachment {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  dataUrl: string;
  addedBy: string;
  addedAt: string;
}

export interface StructuredAnswerDetails {
  // Generic selectable / Other / text fields
  selectedSingle?: Record<string, string>;
  selectedMulti?: Record<string, string[]>;
  otherTexts?: Record<string, string>;
  textValues?: Record<string, string>;
  numericValues?: Record<string, number>;

  // Q2 Capital & Funding
  capitalAllocatedPhp?: number;
  additionalCapitalRequiredPhp?: number;
  otherInvestors?: boolean;
  investorSummary?: string;

  // Q3 Role & Participation
  participationRole?: string;
  weeklyHours?: number;

  // Q4 Property Takeover
  establishmentName?: string;
  propertyAddress?: string;
  landlordOrOwner?: string;
  askingPriceOrLeasePhp?: number;
  monthlyRentPhp?: number;
  existingDepositsPhp?: number;
  negotiationStatus?: string;

  // Q5 Property Condition
  conditionChecklist?: string[];
  outstandingLiabilitiesPhp?: number;

  // Q6 Renovation & Reopening
  renovationBudgetPhp?: number;
  equipmentBudgetPhp?: number;
  renovationDurationWeeks?: number;

  // Q7 Market
  targetSegments?: string[];
  averageCheckPhp?: number;

  // Q8 Operations
  operatingHours?: string;
  headcountEstimate?: number;
  staffingRoles?: string;

  // Q9 Financial Projections
  monthlyOperatingCostPhp?: number;
  monthlyRevenuePhp?: number;
  monthlyNetProfitPhp?: number;
  dailyCustomersEstimate?: number;
  breakEvenMonths?: number;

  // Q10 Timeline & Risks
  targetTakeoverDate?: string;
  renovationCompletionDate?: string;
  targetOpeningDate?: string;
  initialRunwayMonths?: number;
  contingencyFundPhp?: number;
  threeYearGoal?: string;
}

export interface AnswerRevision {
  version: number;
  editedAt: string;
  editedByUserId: string;
  editedByName: string;
  status: AnswerStatus;
  selectedOptions: string[];
  otherText: string;
  numericValues: Record<string, number>;
  textValues: Record<string, string>;
  notes: string;
  body: string;
  structured?: StructuredAnswerDetails;
}

export interface CommentItem {
  id: string;
  authorName: string;
  authorRole: UserRole;
  authorSite?: string;
  body: string;
  createdAt: string;
  links: LinkAttachment[];
  location?: LocationAttachment;
  images: ImageAttachment[];
}

export interface AnswerItem {
  id: string;
  proposalId: string;
  userId: string;
  questionId: string;
  questionTitle: string;
  memorySection: MemorySectionId;
  authorName: string;
  authorRole: UserRole;
  authorLocation?: string;
  status: AnswerStatus;
  selectedOptions: string[];
  otherText: string;
  numericValues: Record<string, number>;
  textValues: Record<string, string>;
  notes: string;
  body: string;
  capitalAmountPhp?: number;
  participationChoice?: string;
  hasOtherInvestors?: boolean;
  investorNotes?: string;
  structured?: StructuredAnswerDetails;
  version: number;
  revisions: AnswerRevision[];
  createdAt: string;
  updatedAt: string;
  links: LinkAttachment[];
  location?: LocationAttachment;
  images: ImageAttachment[];
}

export interface QuestionItem {
  id: string;
  order: number;
  sectionGroup?: string;
  memorySection: MemorySectionId;
  prompt: string;
  category: string;
  type: QuestionType;
  helperTip: string;
  required: boolean;
  answers: AnswerItem[];
  comments: CommentItem[];
}

export interface PartnerExpectationEntry {
  id: string;
  proposalId: string;
  userId: string;
  authorName: string;
  authorRole: UserRole;
  status: AnswerStatus;
  content: string;
  version: number;
  revisions: Array<{
    version: number;
    content: string;
    status: AnswerStatus;
    editedAt: string;
    editedByName: string;
  }>;
  createdAt: string;
  updatedAt: string;
}

export interface ProposalApproval {
  submittedAt?: string;
  submittedBy?: string;
  submittedByUserId?: string;
  approvedAt?: string;
  approvedBy?: string;
  approvedByUserId?: string;
  locked?: boolean;
  unlockedAt?: string;
  unlockedBy?: string;
}

export interface Proposal {
  id: string;
  ownerUserId: string;
  title: string;
  businessType: string;
  templateKind?: 'hospitality_10q' | 'quick_4q' | 'custom';
  summary: string;
  status: ProposalStatus;
  targetCapitalPhp: number;
  allocatedCapitalPhp: number;
  location?: LocationAttachment;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  collaborators: string[];
  questions: QuestionItem[];
  partnerExpectations?: PartnerExpectationEntry[];
  approval?: ProposalApproval;
}

export interface ActivityNotification {
  id: string;
  proposalId: string;
  proposalTitle: string;
  actorName: string;
  actionText: string;
  createdAt: string;
  read: boolean;
  kind: 'answer' | 'comment' | 'media' | 'proposal' | 'sync';
}

export interface UserProfile {
  id: string;
  name: string;
  role: UserRole;
  email: string;
  websiteUrl: string;
  locationLabel: string;
  coordinates?: Coordinates;
  notificationsEnabled: boolean;
  pushGranted: boolean;
  currencyPrimary: 'PHP';
  themePreference: 'light' | 'dark';
  storageBackend: StorageBackend;
  vaultId: string;
  onboardingCompleted: boolean;
  createdAt: string;
}

export interface WorkspaceVaultData {
  profile: UserProfile;
  proposals: Proposal[];
  notifications: ActivityNotification[];
  lastSyncedAt?: string;
  /** Shared secret used to encrypt cross-device sync payloads (never the local lock key). */
  syncPassphrase?: string;
}

export interface StoredUserSummary {
  userId: string;
  name: string;
  role: UserRole;
  locationLabel: string;
  vaultId: string;
  updatedAt: string;
}

export interface EncryptedVaultEnvelope {
  version: 1;
  vaultId: string;
  userId?: string;
  algorithm: 'AES-GCM-256';
  kdf: 'PBKDF2-SHA256';
  salt: string;
  iv: string;
  ciphertext: string;
  updatedAt: string;
}

export interface ServerCapabilities {
  ok: boolean;
  openRouterConfigured: boolean;
  neonConfigured: boolean;
  cloudflareConfigured: boolean;
  allowedModels: string[];
}

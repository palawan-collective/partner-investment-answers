import type {
  AnswerItem,
  AnswerRevision,
  AnswerStatus,
  MemorySectionId,
  PartnerExpectationEntry,
  Proposal,
  QuestionItem,
  UserProfile,
} from '../types/app';

export const MEMORY_SECTIONS: Array<{ id: MemorySectionId; order: number; title: string }> = [
  { id: 'business_identity', order: 1, title: 'Business identity' },
  { id: 'people_participation', order: 2, title: 'People and participation' },
  { id: 'capital_funding', order: 3, title: 'Capital and funding' },
  { id: 'property_assets', order: 4, title: 'Property and assets' },
  { id: 'renovation_development', order: 5, title: 'Renovation and development' },
  { id: 'market_customers', order: 6, title: 'Market and customers' },
  { id: 'operations_staffing', order: 7, title: 'Operations and staffing' },
  { id: 'financials', order: 8, title: 'Financials' },
  { id: 'timeline_risks', order: 9, title: 'Timeline and risks' },
];

export const ANSWER_STATUS_LABELS: Record<
  AnswerStatus,
  { label: string; description: string }
> = {
  confirmed: {
    label: 'Confirmed',
    description: 'Information has been verified.',
  },
  estimated: {
    label: 'Estimated',
    description: 'Based on an estimate or projection.',
  },
  researching: {
    label: 'Researching',
    description: 'Still gathering information.',
  },
  not_decided: {
    label: 'Not decided',
    description: 'No decision made yet.',
  },
};

export function inferMemorySection(q: Pick<QuestionItem, 'order' | 'type' | 'memorySection'>): MemorySectionId {
  if (q.memorySection) return q.memorySection;
  switch (q.type) {
    case 'capital_php':
    case 'investor_check':
      return 'capital_funding';
    case 'participation':
      return 'people_participation';
    case 'property_takeover':
    case 'property_condition':
      return 'property_assets';
    case 'renovation_budget':
      return 'renovation_development';
    case 'market_position':
      return 'market_customers';
    case 'operations_team':
      return 'operations_staffing';
    case 'financial_projection':
      return 'financials';
    case 'timeline_risks':
    case 'timeline':
      return 'timeline_risks';
    default:
      return q.order === 1 ? 'business_identity' : 'business_identity';
  }
}

export function isAnswerSubstantivelyComplete(ans: AnswerItem | undefined): boolean {
  if (!ans) return false;
  if (ans.status === 'not_decided' || ans.status === 'researching') {
    return false;
  }
  // Do not mark complete if user ONLY picked an "Unknown" or "Not yet determined" / "Undecided" option without specifics
  const unknownOnly =
    ans.selectedOptions.length > 0 &&
    ans.selectedOptions.every((opt) =>
      /^(unknown|not yet determined|undecided|not yet calculated)$/i.test(opt.trim())
    );

  const hasNumeric = Object.values(ans.numericValues || {}).some(
    (n) => typeof n === 'number' && !Number.isNaN(n) && n > 0
  );
  const hasText =
    Object.values(ans.textValues || {}).some((t) => String(t).trim().length > 0) ||
    ans.body.trim().length > 0 ||
    ans.otherText.trim().length > 0 ||
    ans.notes.trim().length > 0;
  const hasConcreteSelection =
    ans.selectedOptions.some(
      (opt) => !/^(unknown|not yet determined|undecided|not yet calculated)$/i.test(opt.trim())
    );

  if (unknownOnly && !hasNumeric && !hasText) {
    return false;
  }

  return hasConcreteSelection || hasNumeric || hasText || ans.images.length > 0 || ans.links.length > 0;
}

export interface QuestionProgressItem {
  questionId: string;
  order: number;
  category: string;
  prompt: string;
  state: 'completed' | 'researching' | 'undecided' | 'awaiting_response';
  latestStatus?: AnswerStatus;
  version: number;
}

export interface ProposalProgressSummary {
  totalQuestions: number;
  completedQuestions: number;
  confirmedCount: number;
  estimatedCount: number;
  researchingCount: number;
  notDecidedCount: number;
  awaitingResponseCount: number;
  completionPercent: number;
  lastUpdatedAt: string;
  items: QuestionProgressItem[];
  questionsNeedingAttention: QuestionProgressItem[];
}

export function calculateProposalProgress(proposal: Proposal): ProposalProgressSummary {
  let confirmedCount = 0;
  let estimatedCount = 0;
  let researchingCount = 0;
  let notDecidedCount = 0;
  let awaitingResponseCount = 0;
  let completedQuestions = 0;

  const items: QuestionProgressItem[] = proposal.questions.map((q) => {
    const latest = q.answers.length > 0 ? q.answers[q.answers.length - 1] : undefined;
    if (!latest) {
      awaitingResponseCount += 1;
      return {
        questionId: q.id,
        order: q.order,
        category: q.category,
        prompt: q.prompt,
        state: 'awaiting_response',
        version: 0,
      };
    }

    if (latest.status === 'researching') {
      researchingCount += 1;
      return {
        questionId: q.id,
        order: q.order,
        category: q.category,
        prompt: q.prompt,
        state: 'researching',
        latestStatus: latest.status,
        version: latest.version || 1,
      };
    }

    if (latest.status === 'not_decided' || !isAnswerSubstantivelyComplete(latest)) {
      notDecidedCount += 1;
      return {
        questionId: q.id,
        order: q.order,
        category: q.category,
        prompt: q.prompt,
        state: 'undecided',
        latestStatus: latest.status,
        version: latest.version || 1,
      };
    }

    completedQuestions += 1;
    if (latest.status === 'confirmed') confirmedCount += 1;
    else estimatedCount += 1;

    return {
      questionId: q.id,
      order: q.order,
      category: q.category,
      prompt: q.prompt,
      state: 'completed',
      latestStatus: latest.status,
      version: latest.version || 1,
    };
  });

  const totalQuestions = proposal.questions.length;
  const completionPercent =
    totalQuestions > 0 ? Math.round((completedQuestions / totalQuestions) * 100) : 0;

  const questionsNeedingAttention = items.filter((item) => item.state !== 'completed');

  return {
    totalQuestions,
    completedQuestions,
    confirmedCount,
    estimatedCount,
    researchingCount,
    notDecidedCount,
    awaitingResponseCount,
    completionPercent,
    lastUpdatedAt: proposal.updatedAt,
    items,
    questionsNeedingAttention,
  };
}

export function saveOrUpdateAnswerWithRevision(
  question: QuestionItem,
  proposalId: string,
  profile: UserProfile,
  payload: Omit<
    AnswerItem,
    | 'id'
    | 'proposalId'
    | 'userId'
    | 'questionId'
    | 'questionTitle'
    | 'memorySection'
    | 'authorName'
    | 'authorRole'
    | 'authorLocation'
    | 'version'
    | 'revisions'
    | 'createdAt'
    | 'updatedAt'
  >,
  editingAnswerId?: string
): QuestionItem {
  const nowIso = new Date().toISOString();
  const memorySection = inferMemorySection(question);

  if (editingAnswerId) {
    const existing = question.answers.find((a) => a.id === editingAnswerId);
    if (existing) {
      const priorSnapshot: AnswerRevision = {
        version: existing.version || 1,
        editedAt: existing.updatedAt || existing.createdAt,
        editedByUserId: existing.userId || profile.id,
        editedByName: existing.authorName,
        status: existing.status || 'estimated',
        selectedOptions: [...(existing.selectedOptions || [])],
        otherText: existing.otherText || '',
        numericValues: { ...(existing.numericValues || {}) },
        textValues: { ...(existing.textValues || {}) },
        notes: existing.notes || '',
        body: existing.body || '',
        structured: existing.structured,
      };

      const updated: AnswerItem = {
        ...existing,
        ...payload,
        proposalId,
        userId: profile.id,
        questionId: question.id,
        questionTitle: question.prompt,
        memorySection,
        authorName: profile.name,
        authorRole: profile.role,
        authorLocation: profile.locationLabel,
        version: (existing.version || 1) + 1,
        revisions: [priorSnapshot, ...(existing.revisions || [])],
        updatedAt: nowIso,
      };

      return {
        ...question,
        answers: question.answers.map((a) => (a.id === editingAnswerId ? updated : a)),
      };
    }
  }

  const created: AnswerItem = {
    ...payload,
    id: `ans_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    proposalId,
    userId: profile.id,
    questionId: question.id,
    questionTitle: question.prompt,
    memorySection,
    authorName: profile.name,
    authorRole: profile.role,
    authorLocation: profile.locationLabel,
    version: 1,
    revisions: [],
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  return {
    ...question,
    answers: [...question.answers, created],
  };
}

export function saveOrUpdatePartnerExpectation(
  proposal: Proposal,
  profile: UserProfile,
  content: string,
  status: AnswerStatus,
  editingId?: string
): Proposal {
  const nowIso = new Date().toISOString();
  const list = proposal.partnerExpectations || [];

  if (editingId) {
    const existing = list.find((item) => item.id === editingId);
    if (existing) {
      const updatedEntry: PartnerExpectationEntry = {
        ...existing,
        content,
        status,
        version: existing.version + 1,
        revisions: [
          {
            version: existing.version,
            content: existing.content,
            status: existing.status,
            editedAt: existing.updatedAt,
            editedByName: existing.authorName,
          },
          ...existing.revisions,
        ],
        updatedAt: nowIso,
      };
      return {
        ...proposal,
        partnerExpectations: list.map((item) => (item.id === editingId ? updatedEntry : item)),
        updatedAt: nowIso,
      };
    }
  }

  const created: PartnerExpectationEntry = {
    id: `exp_${Date.now()}`,
    proposalId: proposal.id,
    userId: profile.id,
    authorName: profile.name,
    authorRole: profile.role,
    status,
    content,
    version: 1,
    revisions: [],
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  return {
    ...proposal,
    partnerExpectations: [...list, created],
    updatedAt: nowIso,
  };
}

export interface StructuredProposalMemory {
  proposalId: string;
  proposalTitle: string;
  ownerUserId: string;
  sections: Array<{
    id: MemorySectionId;
    order: number;
    title: string;
    records: AnswerItem[];
  }>;
  partnerExpectations: PartnerExpectationEntry[];
}

export function getProposalMemoryById(
  proposals: Proposal[],
  proposalId: string
): StructuredProposalMemory | null {
  const proposal = proposals.find((p) => p.id === proposalId);
  if (!proposal) return null;

  const allAnswers: AnswerItem[] = proposal.questions.flatMap((q) =>
    q.answers.map((a) => ({
      ...a,
      proposalId: a.proposalId || proposal.id,
      questionId: a.questionId || q.id,
      questionTitle: a.questionTitle || q.prompt,
      memorySection: inferMemorySection({
        order: q.order,
        type: q.type,
        memorySection: a.memorySection || q.memorySection,
      }),
    }))
  );

  const sections = MEMORY_SECTIONS.map((sec) => ({
    ...sec,
    records: allAnswers.filter((a) => a.memorySection === sec.id),
  }));

  return {
    proposalId: proposal.id,
    proposalTitle: proposal.title,
    ownerUserId: proposal.ownerUserId,
    sections,
    partnerExpectations: proposal.partnerExpectations || [],
  };
}

export interface CalculatedFinancials {
  enteredExpenseCount: number;
  calculatedTotalMonthlyCostsPhp: number | null;
  calculatedMonthlyProfitPhp: number | null;
  calculatedBreakEvenRevenuePhp: number | null;
}

export function calculateQ9Financials(numericValues: Record<string, number>): CalculatedFinancials {
  const expenseKeys = [
    'monthlyRentPhp',
    'monthlyPayrollPhp',
    'monthlyInventoryPhp',
    'monthlyUtilitiesPhp',
    'monthlyMarketingPhp',
    'monthlyOtherExpensesPhp',
  ];

  const enteredExpenses = expenseKeys
    .map((k) => numericValues[k])
    .filter((v) => typeof v === 'number' && !Number.isNaN(v) && v >= 0);

  const enteredExpenseCount = enteredExpenses.length;
  const hasCosts = enteredExpenseCount > 0;
  const totalCosts = hasCosts ? enteredExpenses.reduce((sum, v) => sum + v, 0) : null;

  const rev = numericValues.monthlyRevenuePhp;
  const hasRevenue = typeof rev === 'number' && !Number.isNaN(rev) && rev >= 0;

  return {
    enteredExpenseCount,
    calculatedTotalMonthlyCostsPhp: totalCosts,
    calculatedMonthlyProfitPhp: hasRevenue && totalCosts !== null ? rev - totalCosts : null,
    calculatedBreakEvenRevenuePhp: totalCosts,
  };
}

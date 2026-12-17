import type { Proposal, QuestionItem } from '../types/app';
import { formatPhp } from './format';
import { calculateProposalProgress, calculateQ9Financials } from './memoryStore';

export function buildHospitality10Questions(prefix = 'hq'): QuestionItem[] {
  return [
    {
      id: `${prefix}_q1`,
      order: 1,
      sectionGroup: '01–03. Concept, Capital & Partnership',
      memorySection: 'business_identity',
      prompt: 'What kind of business are we building, and who is the primary customer?',
      category: 'Business Concept',
      type: 'long_text',
      helperTip:
        'Select the business type, primary customers, and positioning first. Additional concept details appear automatically.',
      required: true,
      answers: [],
      comments: [],
    },
    {
      id: `${prefix}_q2`,
      order: 2,
      sectionGroup: '01–03. Concept, Capital & Partnership',
      memorySection: 'capital_funding',
      prompt: 'How much capital is already allocated, and how much additional funding is required?',
      category: 'Capital Allocated',
      type: 'capital_php',
      helperTip:
        'Enter available capital and funding sources in PHP, and mark whether capital is available now or still being raised.',
      required: true,
      answers: [],
      comments: [],
    },
    {
      id: `${prefix}_q3`,
      order: 3,
      sectionGroup: '01–03. Concept, Capital & Partnership',
      memorySection: 'people_participation',
      prompt: 'What level of participation do you want in this business?',
      category: 'Role & Participation',
      type: 'participation',
      helperTip:
        'Pick your preferred role and time commitment, plus responsibilities and equity expectations if known.',
      required: true,
      answers: [],
      comments: [],
    },
    {
      id: `${prefix}_q4`,
      order: 4,
      sectionGroup: '04–06. Property & Development',
      memorySection: 'property_assets',
      prompt:
        'Which closed establishment are you interested in taking over, and what are the proposed takeover terms?',
      category: 'Property Acquisition & Takeover',
      type: 'property_takeover',
      helperTip:
        'Indicate if a property is identified yet. When selected, provide venue name, location, lease or takeover terms in PHP, and attachments.',
      required: true,
      answers: [],
      comments: [],
    },
    {
      id: `${prefix}_q5`,
      order: 5,
      sectionGroup: '04–06. Property & Development',
      memorySection: 'property_assets',
      prompt:
        'What is the current condition of the property, and what needs to be resolved before reopening?',
      category: 'Property Condition & Due Diligence',
      type: 'property_condition',
      helperTip:
        'Select condition, existing assets, and permit status, then note any liabilities, structural issues, or ownership concerns.',
      required: true,
      answers: [],
      comments: [],
    },
    {
      id: `${prefix}_q6`,
      order: 6,
      sectionGroup: '04–06. Property & Development',
      memorySection: 'renovation_development',
      prompt:
        'What renovations, improvements, and equipment are needed to transform the property into the proposed business?',
      category: 'Renovation & Reopening',
      type: 'renovation_budget',
      helperTip:
        'Choose renovation level and required scopes, then enter PHP renovation/equipment budgets and reference photos.',
      required: true,
      answers: [],
      comments: [],
    },
    {
      id: `${prefix}_q7`,
      order: 7,
      sectionGroup: '07–10. Operations & Financial Viability',
      memorySection: 'market_customers',
      prompt:
        'Why would customers choose this establishment over other bars and restaurants in El Nido?',
      category: 'Market & Competition',
      type: 'market_position',
      helperTip:
        'Select target markets and competitive advantages, then note competitors, seasonal demand, and unique selling proposition.',
      required: true,
      answers: [],
      comments: [],
    },
    {
      id: `${prefix}_q8`,
      order: 8,
      sectionGroup: '07–10. Operations & Financial Viability',
      memorySection: 'operations_staffing',
      prompt:
        'How will the business operate on a day-to-day basis, and who will be responsible for running it?',
      category: 'Management & Operations',
      type: 'operations_team',
      helperTip:
        'Choose management arrangement and required staff roles, plus operating hours, suppliers, and hospitality experience.',
      required: true,
      answers: [],
      comments: [],
    },
    {
      id: `${prefix}_q9`,
      order: 9,
      sectionGroup: '07–10. Operations & Financial Viability',
      memorySection: 'financials',
      prompt:
        'What are the expected monthly operating costs, revenue, and potential profit once the business is established?',
      category: 'Financial Projections & Profitability',
      type: 'financial_projection',
      helperTip:
        'Enter monthly revenue and expense figures in PHP and select your confidence level. Totals are calculated only from what you enter.',
      required: true,
      answers: [],
      comments: [],
    },
    {
      id: `${prefix}_q10`,
      order: 10,
      sectionGroup: '07–10. Operations & Financial Viability',
      memorySection: 'timeline_risks',
      prompt:
        'What is your proposed timeline for taking over, renovating, reopening, and growing the business?',
      category: 'Timeline, Risks & Long-Term Goals',
      type: 'timeline_risks',
      helperTip:
        'Set target takeover, renovation, and opening dates, operating runway, main risks, and 3-year vision.',
      required: true,
      answers: [],
      comments: [],
    },
  ];
}

export function applyHospitalityTemplatePreservingAnswers(proposal: Proposal): Proposal {
  const template = buildHospitality10Questions(`ht_${proposal.id.slice(-6)}`);
  const existingByOrder = new Map<number, QuestionItem>();
  proposal.questions.forEach((q) => existingByOrder.set(q.order, q));

  const mergedQuestions: QuestionItem[] = template.map((tpl) => {
    const existing = existingByOrder.get(tpl.order);
    if (!existing) return tpl;
    const isLegacyQ4 = existing.order === 4 && existing.type === 'investor_check';
    if (isLegacyQ4) return tpl;
    return {
      ...tpl,
      id: existing.id,
      answers: existing.answers,
      comments: existing.comments,
    };
  });

  const extras = proposal.questions.filter((q) => q.order > 10);
  const collaborators = proposal.collaborators.includes('Junjie')
    ? proposal.collaborators
    : [...proposal.collaborators, 'Junjie'];

  return {
    ...proposal,
    templateKind: 'hospitality_10q',
    collaborators,
    questions: [...mergedQuestions, ...extras],
  };
}

export interface OpportunityBriefData {
  answeredCount: number;
  totalCount: number;
  isComplete: boolean;
  sections: Array<{
    number: number;
    title: string;
    statusLabel: string;
    highlights: string[];
    body: string;
    missing: boolean;
  }>;
  financialSummary: {
    allocatedPhp: number;
    additionalRequiredPhp: number;
    targetCapitalPhp: number;
    takeoverCostPhp: number;
    renovationAndEquipPhp: number;
    estimatedTotalStartupPhp: number;
    fundingGapPhp: number;
    monthlyCostPhp: number | null;
    monthlyRevenuePhp: number | null;
    monthlyNetProfitPhp: number | null;
  };
}

export function buildBusinessOpportunityBrief(proposal: Proposal): OpportunityBriefData {
  const byOrder = new Map<number, QuestionItem>();
  proposal.questions.forEach((q) => byOrder.set(q.order, q));

  const latestAnswer = (order: number) => {
    const q = byOrder.get(order);
    if (!q || q.answers.length === 0) return undefined;
    return q.answers[q.answers.length - 1];
  };

  const a1 = latestAnswer(1);
  const a2 = latestAnswer(2);
  const a3 = latestAnswer(3);
  const a4 = latestAnswer(4);
  const a5 = latestAnswer(5);
  const a6 = latestAnswer(6);
  const a7 = latestAnswer(7);
  const a8 = latestAnswer(8);
  const a9 = latestAnswer(9);
  const a10 = latestAnswer(10);

  const n2 = a2?.numericValues || {};
  const allocatedPhp = n2.totalAvailableCapitalPhp ?? a2?.capitalAmountPhp ?? proposal.allocatedCapitalPhp ?? 0;
  const additionalRequiredPhp = n2.additionalCapitalRequiredPhp ?? 0;

  const n4 = a4?.numericValues || {};
  const takeoverCostPhp = (n4.askingPriceOrLeasePhp || 0) + (n4.monthlyRentPhp || 0);

  const n6 = a6?.numericValues || {};
  const renovationAndEquipPhp = (n6.renovationBudgetPhp || 0) + (n6.equipmentBudgetPhp || 0);

  const computedStartup = takeoverCostPhp + renovationAndEquipPhp;
  const estimatedTotalStartupPhp =
    computedStartup > 0 ? computedStartup : allocatedPhp + additionalRequiredPhp || proposal.targetCapitalPhp;
  const fundingGapPhp =
    additionalRequiredPhp > 0
      ? additionalRequiredPhp
      : Math.max(0, estimatedTotalStartupPhp - allocatedPhp);

  const n9 = a9?.numericValues || {};
  const calc9 = calculateQ9Financials(n9);
  const monthlyRevenuePhp =
    typeof n9.monthlyRevenuePhp === 'number' ? n9.monthlyRevenuePhp : null;
  const monthlyCostPhp = calc9.calculatedTotalMonthlyCostsPhp;
  const monthlyNetProfitPhp =
    typeof n9.expectedNetProfitPhp === 'number'
      ? n9.expectedNetProfitPhp
      : calc9.calculatedMonthlyProfitPhp;

  const progress = calculateProposalProgress(proposal);
  const attentionList = progress.questionsNeedingAttention.map(
    (item) => `Q${item.order} (${item.category}) — ${item.state.replace('_', ' ')}`
  );

  const statusText = (ans?: ReturnType<typeof latestAnswer>) => {
    if (!ans) return 'Awaiting response';
    return ans.status === 'confirmed'
      ? 'Confirmed'
      : ans.status === 'estimated'
      ? 'Estimated'
      : ans.status === 'researching'
      ? 'Researching'
      : 'Not decided';
  };

  const sections = [
    {
      number: 1,
      title: '1. Business Concept & Opportunity',
      statusLabel: statusText(a1),
      highlights: [
        a1?.selectedOptions?.length ? `Selections: ${a1.selectedOptions.join(', ')}` : '',
        a1?.numericValues?.averageSpendPhp
          ? `Avg Spend: ${formatPhp(a1.numericValues.averageSpendPhp)}`
          : '',
      ].filter(Boolean),
      body:
        [a1?.textValues?.conceptDescription || a1?.body, a1?.textValues?.fbOffering, a7?.textValues?.usp || a7?.body]
          .filter(Boolean)
          .join('\n\n') || 'Awaiting concept & El Nido market positioning.',
      missing: !a1 && !a7,
    },
    {
      number: 2,
      title: '2. Property Takeover Requirements',
      statusLabel: statusText(a4),
      highlights: [
        a4?.textValues?.previousBusinessName ? `Venue: ${a4.textValues.previousBusinessName}` : '',
        a4?.textValues?.propertyLocation ? `Location: ${a4.textValues.propertyLocation}` : '',
        n4.askingPriceOrLeasePhp ? `Asking / Lease: ${formatPhp(n4.askingPriceOrLeasePhp)}` : '',
        n4.monthlyRentPhp ? `Monthly Rent: ${formatPhp(n4.monthlyRentPhp)}` : '',
      ].filter(Boolean),
      body:
        [a4?.notes || a4?.body, a5?.textValues?.structuralIssues, a5?.notes || a5?.body]
          .filter(Boolean)
          .join('\n\n') || 'Awaiting property takeover details & due diligence.',
      missing: !a4 && !a5,
    },
    {
      number: 3,
      title: '3. Total Estimated Startup Investment',
      statusLabel: statusText(a2),
      highlights: [
        `Est. Startup Investment: ${formatPhp(estimatedTotalStartupPhp)}`,
        `Available Capital: ${formatPhp(allocatedPhp)}`,
        `Takeover / Lease: ${formatPhp(takeoverCostPhp)}`,
      ],
      body:
        a2?.notes || a2?.body ||
        `Total startup estimate is ${formatPhp(estimatedTotalStartupPhp)} with ${formatPhp(allocatedPhp)} available.`,
      missing: !a2,
    },
    {
      number: 4,
      title: '4. Renovation & Reopening Budget',
      statusLabel: statusText(a6),
      highlights: [
        n6.renovationBudgetPhp ? `Renovation: ${formatPhp(n6.renovationBudgetPhp)}` : '',
        n6.equipmentBudgetPhp ? `Equipment: ${formatPhp(n6.equipmentBudgetPhp)}` : '',
        a6?.textValues?.targetDuration ? `Duration: ${a6.textValues.targetDuration}` : '',
      ].filter(Boolean),
      body: a6?.notes || a6?.body || 'Awaiting renovation scope and PHP equipment estimates.',
      missing: !a6,
    },
    {
      number: 5,
      title: '5. Operating & Staffing Plan',
      statusLabel: statusText(a8),
      highlights: [
        a8?.selectedOptions?.length ? `Model & Staff: ${a8.selectedOptions.join(', ')}` : '',
        a8?.textValues?.operatingHours ? `Hours: ${a8.textValues.operatingHours}` : '',
      ].filter(Boolean),
      body:
        [a8?.textValues?.managementResponsibilities, a8?.textValues?.hospitalityExperience, a8?.notes || a8?.body]
          .filter(Boolean)
          .join('\n\n') || 'Awaiting staffing roster and daily operations plan.',
      missing: !a8,
    },
    {
      number: 6,
      title: '6. Revenue & Profitability Projections',
      statusLabel: statusText(a9),
      highlights: [
        monthlyRevenuePhp !== null ? `Entered Monthly Revenue: ${formatPhp(monthlyRevenuePhp)}` : '',
        monthlyCostPhp !== null ? `Calculated Monthly Costs: ${formatPhp(monthlyCostPhp)}` : '',
        monthlyNetProfitPhp !== null ? `Projected Net Profit: ${formatPhp(monthlyNetProfitPhp)}` : '',
      ].filter(Boolean),
      body:
        a9?.notes || a9?.body ||
        'Awaiting monthly PHP revenue and operating expense assumptions.',
      missing: !a9,
    },
    {
      number: 7,
      title: '7. Funding Gap & Partnership Structure',
      statusLabel: statusText(a3),
      highlights: [
        `Funding Gap: ${formatPhp(fundingGapPhp)}`,
        a3?.selectedOptions?.length ? `Participation: ${a3.selectedOptions.join(', ')}` : '',
        a3?.textValues?.equityExpectations ? `Equity: ${a3.textValues.equityExpectations}` : '',
      ].filter(Boolean),
      body:
        [a3?.textValues?.responsibilities, a3?.notes || a3?.body]
          .filter(Boolean)
          .join('\n\n') || 'Awaiting partner role commitments and funding gap agreement.',
      missing: !a3 && !a2,
    },
    {
      number: 8,
      title: '8. Key Risks & Outstanding Questions',
      statusLabel: statusText(a10),
      highlights: [
        a10?.textValues?.targetTakeoverDate ? `Takeover: ${a10.textValues.targetTakeoverDate}` : '',
        a10?.textValues?.targetOpeningDate ? `Opening: ${a10.textValues.targetOpeningDate}` : '',
      ].filter(Boolean),
      body: [
        a10?.textValues?.threeYearVision || a10?.notes || a10?.body || 'Awaiting timeline & 3-year vision.',
        attentionList.length > 0
          ? `Open Questions (${attentionList.length}):\n- ${attentionList.join('\n- ')}`
          : 'All questions have confirmed or estimated answers.',
      ].join('\n\n'),
      missing: !a10 && attentionList.length > 0,
    },
  ];

  return {
    answeredCount: progress.completedQuestions,
    totalCount: progress.totalQuestions,
    isComplete: progress.questionsNeedingAttention.length === 0 && progress.totalQuestions >= 10,
    sections,
    financialSummary: {
      allocatedPhp,
      additionalRequiredPhp,
      targetCapitalPhp: proposal.targetCapitalPhp,
      takeoverCostPhp,
      renovationAndEquipPhp,
      estimatedTotalStartupPhp,
      fundingGapPhp,
      monthlyCostPhp,
      monthlyRevenuePhp,
      monthlyNetProfitPhp,
    },
  };
}

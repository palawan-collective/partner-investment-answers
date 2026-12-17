import React, { useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Database,
  Edit3,
  FileSpreadsheet,
  History,
  Lock,
  MapPin,
  MessageSquare,
  Plus,
  Send,
  ShieldCheck,
  Trash2,
  Unlock,
} from 'lucide-react';
import type {
  AnswerItem,
  AnswerStatus,
  CommentItem,
  ImageAttachment,
  LinkAttachment,
  LocationAttachment,
  Proposal,
  ProposalStatus,
  QuestionItem,
  QuestionType,
  ServerCapabilities,
  UserProfile,
} from '../types/app';
import { formatDateTime, formatPhp } from '../lib/format';
import { applyHospitalityTemplatePreservingAnswers } from '../lib/hospitalityTemplate';
import {
  ANSWER_STATUS_LABELS,
  calculateProposalProgress,
  calculateQ9Financials,
  inferMemorySection,
  saveOrUpdateAnswerWithRevision,
  saveOrUpdatePartnerExpectation,
} from '../lib/memoryStore';
import { TooltipHint } from './BrandMark';
import { AttachmentComposer } from './AttachmentComposer';
import { AttachmentViewer } from './AttachmentViewer';
import { BusinessOpportunityBrief } from './BusinessOpportunityBrief';
import { ProposalMemoryView } from './ProposalMemoryView';
import { QuestionAnswerForm } from './QuestionAnswerForm';
import { ProposalSummaryModal, type ProposalSummaryMode } from './ProposalSummaryModal';

interface QuestionWorkspaceProps {
  proposal: Proposal;
  profile: UserProfile;
  capabilities?: ServerCapabilities | null;
  searchQuery: string;
  onBackToDashboard: () => void;
  onUpdateProposal: (
    updated: Proposal,
    activity?: { actionText: string; kind: 'answer' | 'comment' | 'media' | 'proposal' }
  ) => void;
}

export const QuestionWorkspace: React.FC<QuestionWorkspaceProps> = ({
  proposal,
  profile,
  searchQuery,
  onBackToDashboard,
  onUpdateProposal,
}) => {
  const [subView, setSubView] = useState<'questions' | 'brief' | 'memory'>('questions');

  // Manual Question Builder (no AI in questionnaire workflow per spec)
  const [showBuilder, setShowBuilder] = useState(false);
  const [manualPrompt, setManualPrompt] = useState('');
  const [manualCategory, setManualCategory] = useState('Custom Alignment');
  const [manualType, setManualType] = useState<QuestionType>('long_text');
  const [manualTip, setManualTip] = useState('');

  // Active answer composer / editor
  const [answeringQuestionId, setAnsweringQuestionId] = useState<string | null>(null);
  const [editingAnswer, setEditingAnswer] = useState<AnswerItem | undefined>(undefined);
  const [expandedHistoryIds, setExpandedHistoryIds] = useState<Record<string, boolean>>({});

  // Review / approval workflow
  const [summaryMode, setSummaryMode] = useState<ProposalSummaryMode | null>(null);

  // Active comment composer state
  const [commentingQuestionId, setCommentingQuestionId] = useState<string | null>(null);
  const [commentBody, setCommentBody] = useState('');
  const [commentImages, setCommentImages] = useState<ImageAttachment[]>([]);
  const [commentLinks, setCommentLinks] = useState<LinkAttachment[]>([]);
  const [commentLocation, setCommentLocation] = useState<LocationAttachment | undefined>(undefined);

  // Junjie / Partner Open Expectations section state
  const existingExpectation = (proposal.partnerExpectations || []).find(
    (e) => e.userId === profile.id || e.authorName.toLowerCase() === profile.name.toLowerCase()
  );
  const [expectationText, setExpectationText] = useState(existingExpectation?.content || '');
  const [expectationStatus, setExpectationStatus] = useState<AnswerStatus>(
    existingExpectation?.status || 'estimated'
  );
  const [editingExpectationId, setEditingExpectationId] = useState<string | undefined>(
    existingExpectation?.id
  );
  const [expectationSavedNotice, setExpectationSavedNotice] = useState('');

  if (subView === 'brief') {
    return (
      <BusinessOpportunityBrief
        proposal={proposal}
        onBackToQuestions={() => setSubView('questions')}
      />
    );
  }

  if (subView === 'memory') {
    return (
      <ProposalMemoryView
        proposal={proposal}
        onBackToQuestions={() => setSubView('questions')}
      />
    );
  }

  const progress = calculateProposalProgress(proposal);
  const approval = proposal.approval || {};
  const isAdmin = profile.role === 'Admin';
  const isSubmitted = Boolean(approval.submittedAt);
  const isApproved = Boolean(approval.approvedAt);
  const isLocked = isApproved && approval.locked !== false;
  const hasAll10Hospitality =
    proposal.questions.length >= 10 &&
    proposal.questions.some((q) => q.type === 'property_takeover');

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const visibleQuestions = proposal.questions.filter((q) => {
    if (!normalizedQuery) return true;
    const inPrompt =
      q.prompt.toLowerCase().includes(normalizedQuery) ||
      q.category.toLowerCase().includes(normalizedQuery) ||
      (q.sectionGroup?.toLowerCase().includes(normalizedQuery) ?? false);
    const inAnswers = q.answers.some(
      (a) =>
        a.body.toLowerCase().includes(normalizedQuery) ||
        a.notes?.toLowerCase().includes(normalizedQuery) ||
        a.authorName.toLowerCase().includes(normalizedQuery) ||
        a.links.some(
          (l) =>
            l.title.toLowerCase().includes(normalizedQuery) ||
            l.url.toLowerCase().includes(normalizedQuery)
        )
    );
    const inComments = q.comments.some(
      (c) =>
        c.body.toLowerCase().includes(normalizedQuery) ||
        c.authorName.toLowerCase().includes(normalizedQuery)
    );
    return inPrompt || inAnswers || inComments;
  });

  const handleApplyHospitality10 = () => {
    const upgraded = applyHospitalityTemplatePreservingAnswers(proposal);
    onUpdateProposal(
      { ...upgraded, updatedAt: new Date().toISOString() },
      { actionText: 'applied the 10-question Hospitality Opportunity Template', kind: 'proposal' }
    );
  };

  const handleStatusChange = (status: ProposalStatus) => {
    onUpdateProposal(
      { ...proposal, status, updatedAt: new Date().toISOString() },
      { actionText: `updated proposal stage to ${status.replace('_', ' ')}`, kind: 'proposal' }
    );
  };

  const handleAddManualQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    if (manualPrompt.trim().length < 4) return;
    const nextOrder = proposal.questions.length + 1;
    const nextQ: QuestionItem = {
      id: `q_${Date.now()}`,
      order: nextOrder,
      sectionGroup: 'Custom Questions',
      memorySection: inferMemorySection({ order: nextOrder, type: manualType, memorySection: 'business_identity' }),
      prompt: manualPrompt.trim(),
      category: manualCategory.trim() || 'General',
      type: manualType,
      helperTip:
        manualTip.trim() || 'Provide concrete PHP figures, links, or project photos.',
      required: true,
      answers: [],
      comments: [],
    };
    onUpdateProposal(
      {
        ...proposal,
        questions: [...proposal.questions, nextQ],
        updatedAt: new Date().toISOString(),
      },
      { actionText: `added question "${nextQ.prompt.slice(0, 48)}"`, kind: 'proposal' }
    );
    setManualPrompt('');
    setManualTip('');
    setShowBuilder(false);
  };

  const handleSaveQuestionAnswer = (
    q: QuestionItem,
    payload: {
      status: AnswerStatus;
      selectedOptions: string[];
      otherText: string;
      numericValues: Record<string, number>;
      textValues: Record<string, string>;
      notes: string;
      body: string;
      capitalAmountPhp?: number;
      participationChoice?: string;
      links: LinkAttachment[];
      location?: LocationAttachment;
      images: ImageAttachment[];
    }
  ) => {
    const updatedQ = saveOrUpdateAnswerWithRevision(
      q,
      proposal.id,
      profile,
      payload,
      editingAnswer?.id
    );

    const nextCollaborators = proposal.collaborators.includes(profile.name)
      ? proposal.collaborators
      : [...proposal.collaborators, profile.name];

    const capVal = payload.numericValues.totalAvailableCapitalPhp;
    const updatedAllocated =
      capVal !== undefined ? Math.max(proposal.allocatedCapitalPhp, capVal) : proposal.allocatedCapitalPhp;

    const updatedQuestions = proposal.questions.map((item) =>
      item.id === q.id ? updatedQ : item
    );

    const hasMedia = payload.images.length > 0;
    const wasEditing = Boolean(editingAnswer);
    const visibleIndex = visibleQuestions.findIndex((item) => item.id === q.id);
    const nextVisibleQuestion = visibleIndex >= 0 ? visibleQuestions[visibleIndex + 1] : undefined;
    const scrollTargetId = wasEditing || !nextVisibleQuestion ? q.id : nextVisibleQuestion.id;

    onUpdateProposal(
      {
        ...proposal,
        allocatedCapitalPhp: updatedAllocated,
        collaborators: nextCollaborators,
        questions: updatedQuestions,
        updatedAt: new Date().toISOString(),
      },
      {
        actionText: editingAnswer
          ? `updated Q${q.order} (${q.category}) [${ANSWER_STATUS_LABELS[payload.status].label}]`
          : hasMedia
          ? `answered Q${q.order} (${q.category}) with ${payload.images.length} image(s)`
          : `answered Q${q.order} (${q.category}) [${ANSWER_STATUS_LABELS[payload.status].label}]`,
        kind: hasMedia ? 'media' : 'answer',
      }
    );

    setAnsweringQuestionId(null);
    setEditingAnswer(undefined);

    // After the (often very tall) answer form collapses, keep the user on the
    // next question instead of letting the viewport drift to the page bottom.
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        document
          .getElementById(`question-card-${scrollTargetId}`)
          ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });
  };

  const handleSubmitComment = (q: QuestionItem) => {
    if (!commentBody.trim() && commentImages.length === 0 && commentLinks.length === 0) return;
    const nowIso = new Date().toISOString();
    const newComment: CommentItem = {
      id: `cmt_${Date.now()}`,
      authorName: profile.name,
      authorRole: profile.role,
      authorSite: profile.websiteUrl,
      body: commentBody.trim(),
      createdAt: nowIso,
      links: commentLinks,
      location: commentLocation,
      images: commentImages,
    };
    const updatedQuestions = proposal.questions.map((item) =>
      item.id === q.id ? { ...item, comments: [...item.comments, newComment] } : item
    );
    onUpdateProposal(
      {
        ...proposal,
        questions: updatedQuestions,
        updatedAt: nowIso,
      },
      {
        actionText: `commented on Q${q.order}: "${commentBody.trim().slice(0, 40)}"`,
        kind: commentImages.length > 0 ? 'media' : 'comment',
      }
    );
    setCommentingQuestionId(null);
    setCommentBody('');
    setCommentImages([]);
    setCommentLinks([]);
    setCommentLocation(undefined);
  };

  const handleDeleteQuestion = (questionId: string) => {
    const remaining = proposal.questions
      .filter((q) => q.id !== questionId)
      .map((q, idx) => ({ ...q, order: idx + 1 }));
    onUpdateProposal(
      { ...proposal, questions: remaining, updatedAt: new Date().toISOString() },
      { actionText: 'removed a question from the proposal', kind: 'proposal' }
    );
  };

  const handleSaveExpectations = (e: React.FormEvent) => {
    e.preventDefault();
    if (!expectationText.trim()) return;
    const updated = saveOrUpdatePartnerExpectation(
      proposal,
      profile,
      expectationText.trim(),
      expectationStatus,
      editingExpectationId
    );
    const savedRecord = (updated.partnerExpectations || []).find(
      (item) => item.userId === profile.id || item.authorName === profile.name
    );
    setEditingExpectationId(savedRecord?.id);
    onUpdateProposal(updated, {
      actionText: 'saved partner expectations and long-term partnership notes',
      kind: 'answer',
    });
    setExpectationSavedNotice('Saved to persistent proposal memory.');
    setTimeout(() => setExpectationSavedNotice(''), 3000);
  };

  const handleSubmitForApproval = () => {
    const now = new Date().toISOString();
    onUpdateProposal(
      {
        ...proposal,
        status: 'in_review',
        approval: {
          ...approval,
          submittedAt: now,
          submittedBy: profile.name,
          submittedByUserId: profile.id,
        },
        updatedAt: now,
      },
      { actionText: 'submitted the proposal for admin approval', kind: 'proposal' }
    );
    setSummaryMode(null);
  };

  const handleApproveProposal = () => {
    if (!isAdmin) return;
    const now = new Date().toISOString();
    onUpdateProposal(
      {
        ...proposal,
        status: 'aligned',
        approval: {
          ...approval,
          approvedAt: now,
          approvedBy: profile.name,
          approvedByUserId: profile.id,
          locked: true,
        },
        updatedAt: now,
      },
      { actionText: 'approved and completed the proposal', kind: 'proposal' }
    );
    setSummaryMode(null);
    setAnsweringQuestionId(null);
    setEditingAnswer(undefined);
    setCommentingQuestionId(null);
  };

  const handleToggleApprovalLock = () => {
    if (!isAdmin || !isApproved) return;
    const now = new Date().toISOString();
    const nextLocked = !isLocked;
    onUpdateProposal(
      {
        ...proposal,
        approval: {
          ...approval,
          locked: nextLocked,
          unlockedAt: nextLocked ? approval.unlockedAt : now,
          unlockedBy: nextLocked ? approval.unlockedBy : profile.name,
        },
        updatedAt: now,
      },
      {
        actionText: nextLocked
          ? 'locked the approved proposal'
          : 'unlocked the approved proposal for edits',
        kind: 'proposal',
      }
    );
  };

  let lastSection = '';

  return (
    <div className="space-y-6">
      {/* Proposal Context & Progress Header */}
      <div className="rounded-xl border border-[#E2D9CB] dark:border-[#3B424B] bg-[#FFFDF9] dark:bg-[#1B1F24] p-4 sm:p-6 space-y-5">
        <div className="flex flex-col gap-3 border-b border-[#E2D9CB] dark:border-[#3B424B] pb-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={onBackToDashboard}
              className="inline-flex min-h-[40px] items-center gap-2 text-xs font-semibold text-[#4A4E54] dark:text-[#B8B4AC] hover:text-[#B60212] transition-colors"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>All Proposals</span>
            </button>

            <select
              aria-label="Proposal stage"
              value={proposal.status}
              disabled={isLocked}
              onChange={(e) => handleStatusChange(e.target.value as ProposalStatus)}
              className="min-h-[40px] sm:min-h-[38px] rounded-lg border border-[#D8CFC0] dark:border-[#3B424B] bg-[#F7F2EA] dark:bg-[#24292F] px-3 py-1.5 text-base sm:text-xs font-semibold lg:hidden"
            >
              <option value="draft">Draft</option>
              <option value="needs_input">Needs Partner Input</option>
              <option value="in_review">In Review</option>
              <option value="aligned">Aligned &amp; Ready</option>
            </select>
          </div>

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap sm:items-center gap-2">
            <select
              aria-label="Proposal stage"
              value={proposal.status}
              disabled={isLocked}
              onChange={(e) => handleStatusChange(e.target.value as ProposalStatus)}
              className="hidden lg:inline-flex min-h-[38px] rounded-lg border border-[#D8CFC0] dark:border-[#3B424B] bg-[#F7F2EA] dark:bg-[#24292F] px-3 py-1.5 text-xs font-semibold"
            >
              <option value="draft">Draft</option>
              <option value="needs_input">Needs Partner Input</option>
              <option value="in_review">In Review</option>
              <option value="aligned">Aligned &amp; Ready</option>
            </select>

            {!hasAll10Hospitality && !isLocked && (
              <button
                type="button"
                onClick={handleApplyHospitality10}
                className="col-span-2 sm:col-span-1 inline-flex min-h-[42px] sm:min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-[#B60212] px-3 py-1.5 text-xs font-semibold text-[#B60212] dark:text-[#E7CCB1]"
              >
                <Plus className="h-3.5 w-3.5 shrink-0" />
                <span>Load Q1–Q10 Template</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setSubView('memory')}
              className="inline-flex min-h-[42px] sm:min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-[#D8CFC0] dark:border-[#3B424B] px-3 py-1.5 text-xs font-semibold hover:border-[#B60212]"
            >
              <Database className="h-3.5 w-3.5 shrink-0 text-[#CD7C32]" />
              <span>Memory (9)</span>
            </button>

            <button
              type="button"
              onClick={() => setSubView('brief')}
              className="inline-flex min-h-[42px] sm:min-h-[38px] items-center justify-center gap-1.5 rounded-lg bg-[#151719] dark:bg-[#E7CCB1] px-3.5 py-1.5 text-xs font-semibold text-white dark:text-[#151719]"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 shrink-0" />
              <span>Opportunity Brief</span>
            </button>

            {!isLocked && (
              <button
                type="button"
                onClick={() => setShowBuilder((v) => !v)}
                className="col-span-2 sm:col-span-1 inline-flex min-h-[42px] sm:min-h-[38px] items-center justify-center gap-1.5 rounded-lg bg-[#B60212] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#96020F]"
              >
                <Plus className="h-3.5 w-3.5 shrink-0" />
                <span>{showBuilder ? 'Close Builder' : 'Add Question'}</span>
              </button>
            )}
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <p className="text-xs font-medium text-[#CD7C32] dark:text-[#E7CCB1]">
              {proposal.businessType} · Created by {proposal.createdBy} · Updated{' '}
              <span className="font-mono-tabular">{formatDateTime(progress.lastUpdatedAt)}</span>
            </p>
            <h1 className="mt-1 font-display-condensed text-3xl text-[#151719] dark:text-[#F7F2EA] text-balance">
              {proposal.title}
            </h1>
            <p className="mt-2 text-sm text-[#4A4E54] dark:text-[#B8B4AC] leading-relaxed">
              {proposal.summary}
            </p>
            {proposal.location && (
              <a
                href={`https://www.openstreetmap.org/?mlat=${proposal.location.lat}&mlon=${proposal.location.lng}#map=14/${proposal.location.lat}/${proposal.location.lng}`}
                target="_blank"
                rel="noreferrer"
                className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-medium text-[#4A4E54] dark:text-[#B8B4AC] hover:text-[#B60212]"
              >
                <MapPin className="h-3.5 w-3.5 text-[#B60212]" />
                <span>{proposal.location.label}</span>
              </a>
            )}
          </div>

          {/* Progress Visibility Card */}
          <div className="rounded-lg border border-[#E2D9CB] dark:border-[#3B424B] bg-[#F7F2EA] dark:bg-[#24292F] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold">Proposal Completion</span>
              <span className="font-mono-tabular text-sm font-bold text-[#B60212] dark:text-[#E7CCB1]">
                {progress.completionPercent}% ({progress.completedQuestions}/{progress.totalQuestions})
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-[#E7CCB1]/50 dark:bg-[#1B1F24]">
              <div
                className="h-full bg-[#B60212] transition-all duration-200"
                style={{ width: `${progress.completionPercent}%` }}
              />
            </div>
            <div className="grid grid-cols-2 gap-2 text-[11px] font-mono-tabular">
              <span>Confirmed: {progress.confirmedCount}</span>
              <span>Estimated: {progress.estimatedCount}</span>
              <span className="text-[#CD7C32] dark:text-[#E7CCB1]">
                Researching: {progress.researchingCount}
              </span>
              <span className="text-[#B60212] dark:text-[#E7CCB1]">
                Awaiting / Undecided: {progress.awaitingResponseCount + progress.notDecidedCount}
              </span>
            </div>
          </div>
        </div>

      </div>

      {isApproved && (
        <div
          className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 ${
            isLocked
              ? 'border-emerald-300 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950/30'
              : 'border-[#CD7C32]/40 bg-[#E7CCB1]/20 dark:border-[#CD7C32]/40 dark:bg-[#24292F]'
          }`}
        >
          <div>
            <p
              className={`inline-flex items-center gap-2 text-sm font-bold ${
                isLocked
                  ? 'text-emerald-800 dark:text-emerald-400'
                  : 'text-[#CD7C32] dark:text-[#E7CCB1]'
              }`}
            >
              {isLocked ? <Lock className="h-4 w-4" /> : <Unlock className="h-4 w-4" />}
              {isLocked ? 'Approved & locked' : 'Approved but unlocked for edits'}
            </p>
            <p className="mt-1 text-xs text-[#4A4E54] dark:text-[#B8B4AC]">
              Approved by {approval.approvedBy} on{' '}
              {approval.approvedAt ? formatDateTime(approval.approvedAt) : 'an earlier date'}.
              {isLocked
                ? ' The proposal is read-only for everyone.'
                : ' Edits are allowed until it is locked again.'}
            </p>
          </div>
          {isAdmin && (
            <button
              type="button"
              onClick={handleToggleApprovalLock}
              className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-[#D8CFC0] dark:border-[#3B424B] bg-[#FFFDF9] dark:bg-[#1B1F24] px-3.5 py-2 text-xs font-semibold hover:border-[#B60212] transition-colors"
            >
              {isLocked ? <Unlock className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
              <span>{isLocked ? 'Unlock to edit' : 'Lock proposal'}</span>
            </button>
          )}
        </div>
      )}

      {/* Custom Question Builder */}
      {showBuilder && (
        <section className="rounded-xl border border-[#E2D9CB] dark:border-[#3B424B] bg-[#FFFDF9] dark:bg-[#1B1F24] p-4 sm:p-6">
          <form onSubmit={handleAddManualQuestion} className="space-y-3.5 max-w-2xl">
            <div className="flex items-center justify-between">
              <h2 className="font-display-condensed text-xl">Add Custom Question</h2>
              <TooltipHint tip="Customize questions for any opportunity beyond the standard 10-question template." />
            </div>
            <input
              type="text"
              value={manualPrompt}
              onChange={(e) => setManualPrompt(e.target.value)}
              placeholder="e.g. Who holds the liquor license and barangay clearance?"
              className="min-h-[44px] w-full rounded-lg border border-[#D8CFC0] dark:border-[#3B424B] bg-[#F7F2EA] dark:bg-[#24292F] px-3.5 py-2.5 text-base sm:text-sm"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={manualCategory}
                onChange={(e) => setManualCategory(e.target.value)}
                placeholder="Category"
                className="min-h-[44px] rounded-lg border border-[#D8CFC0] dark:border-[#3B424B] bg-[#F7F2EA] dark:bg-[#24292F] px-3.5 py-2.5 text-base sm:text-sm"
              />
              <select
                value={manualType}
                onChange={(e) => setManualType(e.target.value as QuestionType)}
                className="min-h-[44px] rounded-lg border border-[#D8CFC0] dark:border-[#3B424B] bg-[#F7F2EA] dark:bg-[#24292F] px-3.5 py-2.5 text-base sm:text-sm"
              >
                <option value="long_text">Business Concept / Open</option>
                <option value="capital_php">Capital &amp; Funding (PHP)</option>
                <option value="participation">Role &amp; Participation</option>
                <option value="property_takeover">Property Takeover</option>
                <option value="property_condition">Property Condition</option>
                <option value="renovation_budget">Renovation Budget (PHP)</option>
                <option value="market_position">Market &amp; Competition</option>
                <option value="operations_team">Management &amp; Operations</option>
                <option value="financial_projection">Monthly Financials (PHP)</option>
                <option value="timeline_risks">Timeline, Risks &amp; Goals</option>
              </select>
            </div>
            <input
              type="text"
              value={manualTip}
              onChange={(e) => setManualTip(e.target.value)}
              placeholder="Helpful tip shown to partner (optional)"
              className="min-h-[44px] w-full rounded-lg border border-[#D8CFC0] dark:border-[#3B424B] bg-[#F7F2EA] dark:bg-[#24292F] px-3.5 py-2.5 text-base sm:text-sm"
            />
            <button
              type="submit"
              className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-1.5 rounded-lg bg-[#151719] dark:bg-[#E7CCB1] px-5 py-2.5 text-xs sm:text-sm font-semibold text-white dark:text-[#151719]"
            >
              <Plus className="h-4 w-4" />
              <span>Add Question</span>
            </button>
          </form>
        </section>
      )}

      {/* Questions List */}
      {visibleQuestions.length === 0 ? (
        <div className="rounded-xl border border-[#E2D9CB] dark:border-[#3B424B] bg-[#FFFDF9] dark:bg-[#1B1F24] p-8 text-center">
          <p className="text-sm font-semibold">No questions match "{searchQuery}".</p>
        </div>
      ) : (
        <div className="space-y-5">
          {visibleQuestions.map((q) => {
            const isAnsweringThis = answeringQuestionId === q.id;
            const isCommenting = commentingQuestionId === q.id;
            const showSectionHeader = q.sectionGroup && q.sectionGroup !== lastSection;
            if (q.sectionGroup) lastSection = q.sectionGroup;

            const qProgress = progress.items.find((i) => i.questionId === q.id);

            return (
              <React.Fragment key={q.id}>
                {showSectionHeader && (
                  <div className="pt-3 pb-1 border-b border-[#D8CFC0] dark:border-[#3B424B]">
                    <h2 className="font-display-condensed text-lg text-[#B60212] dark:text-[#E7CCB1]">
                      {q.sectionGroup}
                    </h2>
                  </div>
                )}

                <article
                  id={`question-card-${q.id}`}
                  className="scroll-mt-24 rounded-xl border border-[#E2D9CB] dark:border-[#3B424B] bg-[#FFFDF9] dark:bg-[#1B1F24] p-4 sm:p-6"
                >
                  {/* Question Header */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#4A4E54] dark:text-[#B8B4AC]">
                        <span className="font-mono-tabular font-semibold text-[#B60212] dark:text-[#E7CCB1]">
                          Q{q.order}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{q.category}</span>
                        <span aria-hidden="true">·</span>
                        {qProgress?.state === 'completed' ? (
                          <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-semibold">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            {ANSWER_STATUS_LABELS[qProgress.latestStatus || 'estimated'].label}
                          </span>
                        ) : qProgress?.state === 'researching' ? (
                          <span className="inline-flex items-center gap-1 text-[#CD7C32] font-semibold">
                            <Clock className="h-3.5 w-3.5" />
                            Researching
                          </span>
                        ) : qProgress?.state === 'undecided' ? (
                          <span className="text-[#B60212] dark:text-[#E7CCB1] font-semibold">
                            Not decided yet
                          </span>
                        ) : (
                          <span className="text-[#CD7C32] font-medium">Awaiting response</span>
                        )}
                      </div>
                      <h3 className="font-display-condensed text-xl sm:text-2xl leading-snug text-[#151719] dark:text-[#F7F2EA]">
                        {q.prompt}
                      </h3>
                      <p className="text-xs leading-relaxed text-[#4A4E54] dark:text-[#B8B4AC]">
                        Tip: {q.helperTip}
                      </p>
                    </div>

                    {proposal.questions.length > 1 && !isLocked && (
                      <button
                        type="button"
                        onClick={() => handleDeleteQuestion(q.id)}
                        aria-label={`Delete question ${q.order}`}
                        className="flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-lg text-[#4A4E54] hover:text-[#B60212] transition-colors"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>

                  {/* Submitted Answers */}
                  {q.answers.length > 0 && (
                    <div className="mt-5 space-y-4">
                      {q.answers.map((ans) => {
                        const ansStatus = ans.status || 'estimated';
                        const historyOpen = Boolean(expandedHistoryIds[ans.id]);
                        const q9Calc =
                          q.type === 'financial_projection' && ans.numericValues
                            ? calculateQ9Financials(ans.numericValues)
                            : null;

                        return (
                          <div
                            key={ans.id}
                            className="rounded-lg border border-[#E2D9CB] dark:border-[#3B424B] bg-[#F7F2EA]/70 dark:bg-[#24292F] p-4 space-y-3"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#4A4E54] dark:text-[#B8B4AC]">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-semibold text-[#151719] dark:text-[#F7F2EA]">
                                  {ans.authorName}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span>{ans.authorRole}</span>
                                <span aria-hidden="true">·</span>
                                <span
                                  className={`font-semibold ${
                                    ansStatus === 'confirmed'
                                      ? 'text-emerald-700 dark:text-emerald-400'
                                      : ansStatus === 'estimated'
                                      ? 'text-[#CD7C32] dark:text-[#E7CCB1]'
                                      : 'text-[#B60212] dark:text-[#E7CCB1]'
                                  }`}
                                >
                                  {ANSWER_STATUS_LABELS[ansStatus].label}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono-tabular">v{ans.version || 1}</span>
                              </div>

                              <div className="flex items-center gap-3">
                                <span className="font-mono-tabular">
                                  {formatDateTime(ans.updatedAt || ans.createdAt)}
                                </span>
                                {!isLocked && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setAnsweringQuestionId(q.id);
                                      setEditingAnswer(ans);
                                    }}
                                    className="inline-flex items-center gap-1 font-semibold text-[#B60212] dark:text-[#E7CCB1] hover:underline"
                                  >
                                    <Edit3 className="h-3 w-3" />
                                    <span>Edit</span>
                                  </button>
                                )}
                                {(ans.revisions || []).length > 0 && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setExpandedHistoryIds((prev) => ({
                                        ...prev,
                                        [ans.id]: !prev[ans.id],
                                      }))
                                    }
                                    className="inline-flex items-center gap-1 font-semibold hover:text-[#B60212]"
                                  >
                                    <History className="h-3 w-3" />
                                    <span>History ({ans.revisions.length})</span>
                                  </button>
                                )}
                              </div>
                            </div>

                            {ans.selectedOptions && ans.selectedOptions.length > 0 && (
                              <p className="text-xs font-semibold text-[#151719] dark:text-[#F7F2EA]">
                                Selections: {ans.selectedOptions.join(' · ')}
                                {ans.otherText ? ` (Other: ${ans.otherText})` : ''}
                              </p>
                            )}

                            {ans.numericValues && Object.keys(ans.numericValues).length > 0 && (
                              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4 rounded-md border border-[#E2D9CB] dark:border-[#3B424B] bg-[#FFFDF9] dark:bg-[#1B1F24] p-3 text-xs">
                                {Object.entries(ans.numericValues).map(([k, v]) => (
                                  <div key={k}>
                                    <span className="text-[#4A4E54] dark:text-[#B8B4AC] block capitalize">
                                      {k.replace(/Php$/, '').replace(/([A-Z])/g, ' $1')}
                                    </span>
                                    <span className="font-mono-tabular font-bold text-[#151719] dark:text-[#F7F2EA]">
                                      {k.endsWith('Php') ? formatPhp(v) : v}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            )}

                            {q9Calc && q9Calc.calculatedTotalMonthlyCostsPhp !== null && (
                              <div className="rounded-md border border-[#E2D9CB] dark:border-[#3B424B] bg-[#E7CCB1]/20 dark:bg-[#1B1F24] p-3 text-xs">
                                <span className="font-semibold text-[#CD7C32] dark:text-[#E7CCB1] block mb-1">
                                  Calculated from entered figures (not confirmed commitments):
                                </span>
                                <div className="flex flex-wrap gap-x-5 gap-y-1 font-mono-tabular">
                                  <span>
                                    Est. Costs: <strong>{formatPhp(q9Calc.calculatedTotalMonthlyCostsPhp)}</strong>
                                  </span>
                                  {q9Calc.calculatedMonthlyProfitPhp !== null && (
                                    <span>
                                      Est. Operating Profit:{' '}
                                      <strong>{formatPhp(q9Calc.calculatedMonthlyProfitPhp)}</strong>
                                    </span>
                                  )}
                                  {q9Calc.calculatedBreakEvenRevenuePhp !== null && (
                                    <span>
                                      Break-Even Revenue:{' '}
                                      <strong>{formatPhp(q9Calc.calculatedBreakEvenRevenuePhp)}</strong>
                                    </span>
                                  )}
                                </div>
                              </div>
                            )}

                            {ans.textValues &&
                              Object.entries(ans.textValues).some(
                                ([k, val]) =>
                                  val.trim() &&
                                  !['businessType', 'positioning', 'capitalStatus', 'role', 'timeCommitment', 'propertyIdentified', 'propertyType', 'takeoverArrangement', 'condition', 'permitStatus', 'renovationLevel', 'managementArrangement', 'financialConfidence', 'operatingRunway', 'longTermGoal'].includes(k)
                              ) && (
                                <div className="space-y-1 text-xs">
                                  {Object.entries(ans.textValues)
                                    .filter(
                                      ([k, val]) =>
                                        val.trim() &&
                                        !['businessType', 'positioning', 'capitalStatus', 'role', 'timeCommitment', 'propertyIdentified', 'propertyType', 'takeoverArrangement', 'condition', 'permitStatus', 'renovationLevel', 'managementArrangement', 'financialConfidence', 'operatingRunway', 'longTermGoal'].includes(k)
                                    )
                                    .map(([k, val]) => (
                                      <p key={k}>
                                        <span className="font-semibold capitalize text-[#4A4E54] dark:text-[#B8B4AC]">
                                          {k.replace(/([A-Z])/g, ' $1')}:{' '}
                                        </span>
                                        <span className="text-[#151719] dark:text-[#F7F2EA]">{val}</span>
                                      </p>
                                    ))}
                                </div>
                              )}

                            {ans.notes && (
                              <p className="text-xs leading-relaxed text-[#4A4E54] dark:text-[#B8B4AC]">
                                <span className="font-semibold text-[#151719] dark:text-[#F7F2EA]">
                                  Notes:
                                </span>{' '}
                                {ans.notes}
                              </p>
                            )}

                            <AttachmentViewer
                              images={ans.images}
                              links={ans.links}
                              location={ans.location}
                            />

                            {/* Revision History List */}
                            {historyOpen && (ans.revisions || []).length > 0 && (
                              <div className="mt-3 border-t border-[#E2D9CB] dark:border-[#3B424B] pt-3 space-y-2">
                                <p className="text-xs font-bold text-[#4A4E54] dark:text-[#B8B4AC]">
                                  Revision History (Preserved Snapshots)
                                </p>
                                {ans.revisions.map((rev) => (
                                  <div
                                    key={rev.version}
                                    className="rounded-md border border-[#E2D9CB] dark:border-[#3B424B] bg-[#FFFDF9] dark:bg-[#1B1F24] p-2.5 text-xs space-y-1"
                                  >
                                    <div className="flex items-center justify-between font-mono-tabular text-[11px] text-[#4A4E54] dark:text-[#B8B4AC]">
                                      <span>
                                        v{rev.version} · {rev.editedByName} ·{' '}
                                        {ANSWER_STATUS_LABELS[rev.status].label}
                                      </span>
                                      <span>{formatDateTime(rev.editedAt)}</span>
                                    </div>
                                    {rev.selectedOptions.length > 0 && (
                                      <p>Selected: {rev.selectedOptions.join(', ')}</p>
                                    )}
                                    {rev.notes && <p>Notes: {rev.notes}</p>}
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Action Row — Uniform Touch Targets */}
                  {!isLocked && (
                  <div className="mt-5 grid grid-cols-2 sm:flex sm:flex-wrap sm:items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        if (isAnsweringThis && !editingAnswer) {
                          setAnsweringQuestionId(null);
                        } else {
                          setEditingAnswer(undefined);
                          setAnsweringQuestionId(q.id);
                        }
                      }}
                      className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg bg-[#B60212] px-4 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-[#96020F] transition-colors"
                    >
                      <Send className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">
                        {isAnsweringThis && !editingAnswer
                          ? 'Close Form'
                          : q.answers.length > 0
                          ? 'Add Response'
                          : 'Answer Question'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setCommentingQuestionId(isCommenting ? null : q.id)}
                      className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-[#D8CFC0] dark:border-[#3B424B] px-4 py-2.5 text-xs sm:text-sm font-semibold hover:border-[#B60212] transition-colors"
                    >
                      <MessageSquare className="h-3.5 w-3.5 shrink-0 text-[#CD7C32]" />
                      <span>Comments ({q.comments.length})</span>
                    </button>
                  </div>
                  )}

                  {/* Answer / Edit Composer */}
                  {isAnsweringThis && !isLocked && (
                    <QuestionAnswerForm
                      question={q}
                      authorName={profile.name}
                      initialAnswer={editingAnswer}
                      onCancel={() => {
                        setAnsweringQuestionId(null);
                        setEditingAnswer(undefined);
                      }}
                      onSave={(payload) => handleSaveQuestionAnswer(q, payload)}
                    />
                  )}

                  {/* Comments Thread + Composer */}
                  {(q.comments.length > 0 || isCommenting) && (
                    <div className="mt-4 border-t border-[#E2D9CB] dark:border-[#3B424B] pt-4 space-y-3">
                      {q.comments.map((cmt) => (
                        <div
                          key={cmt.id}
                          className="rounded-lg border border-[#E2D9CB] dark:border-[#3B424B] bg-[#FFFDF9] dark:bg-[#1B1F24] p-3.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#4A4E54] dark:text-[#B8B4AC]">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-semibold text-[#151719] dark:text-[#F7F2EA]">
                                {cmt.authorName}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>{cmt.authorRole}</span>
                              {cmt.authorSite && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <a
                                    href={cmt.authorSite}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="underline hover:text-[#B60212]"
                                  >
                                    {cmt.authorSite.replace(/^https?:\/\//, '').replace(/\/$/, '')}
                                  </a>
                                </>
                              )}
                            </div>
                            <span className="font-mono-tabular">{formatDateTime(cmt.createdAt)}</span>
                          </div>
                          {cmt.body && (
                            <p className="mt-1.5 text-sm leading-relaxed text-[#151719] dark:text-[#F7F2EA]">
                              {cmt.body}
                            </p>
                          )}
                          <AttachmentViewer
                            images={cmt.images}
                            links={cmt.links}
                            location={cmt.location}
                          />
                        </div>
                      ))}

                      {isCommenting && (
                        <div className="border-t border-[#E2D9CB] dark:border-[#3B424B] pt-3.5 space-y-3">
                          <textarea
                            rows={2}
                            value={commentBody}
                            onChange={(e) => setCommentBody(e.target.value)}
                            placeholder="Add a comment with links, Google Drive docs, location, or images..."
                            className="w-full rounded-lg border border-[#D8CFC0] dark:border-[#3B424B] bg-[#F7F2EA]/75 dark:bg-[#24292F] px-3.5 py-2.5 text-base sm:text-sm focus:border-[#B60212] focus:outline-none"
                          />
                          <AttachmentComposer
                            authorName={profile.name}
                            images={commentImages}
                            onChangeImages={setCommentImages}
                            links={commentLinks}
                            onChangeLinks={setCommentLinks}
                            location={commentLocation}
                            onChangeLocation={setCommentLocation}
                            compact
                          />
                          <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setCommentingQuestionId(null)}
                              className="min-h-[44px] w-full sm:w-auto rounded-lg border border-[#D8CFC0] dark:border-[#3B424B] px-4 py-2 text-xs font-semibold text-[#4A4E54] dark:text-[#B8B4AC]"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSubmitComment(q)}
                              className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-1.5 rounded-lg bg-[#151719] dark:bg-[#E7CCB1] px-4 py-2 text-xs font-semibold text-white dark:text-[#151719]"
                            >
                              <Send className="h-3.5 w-3.5" />
                              <span>Post Comment</span>
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </article>
              </React.Fragment>
            );
          })}
        </div>
      )}

      {/* Final Section After Questions: Junjie's Open Expectations & Partnership Notes */}
      <section className="rounded-xl border border-[#E2D9CB] dark:border-[#3B424B] bg-[#FFFDF9] dark:bg-[#1B1F24] p-4 sm:p-6 lg:p-8 space-y-5">
        <div className="border-b border-[#E2D9CB] dark:border-[#3B424B] pb-4">
          <p className="text-xs font-semibold text-[#B60212] dark:text-[#E7CCB1]">
            Final Section · Partner Expectations
          </p>
          <h2 className="mt-1 font-display-condensed text-2xl sm:text-3xl text-[#151719] dark:text-[#F7F2EA]">
            Junjie — what are your expectations from me, and what are you looking for?
          </h2>
          <p className="mt-1.5 text-sm text-[#4A4E54] dark:text-[#B8B4AC]">
            Take all the space you need here. Share what you expect from me as your partner, what kind of working relationship you want, and what matters most to you before we move forward.
          </p>
        </div>

        {/* Previously Saved Partner Expectations */}
        {(proposal.partnerExpectations || []).length > 0 && (
          <div className="space-y-3">
            {(proposal.partnerExpectations || []).map((exp) => (
              <div
                key={exp.id}
                className="rounded-lg border border-[#E2D9CB] dark:border-[#3B424B] bg-[#F7F2EA]/70 dark:bg-[#24292F] p-4 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#4A4E54] dark:text-[#B8B4AC]">
                  <span className="font-semibold text-[#151719] dark:text-[#F7F2EA]">
                    {exp.authorName} · {exp.authorRole} · {ANSWER_STATUS_LABELS[exp.status].label} · v
                    {exp.version}
                  </span>
                  <span className="font-mono-tabular">{formatDateTime(exp.updatedAt)}</span>
                </div>
                <p className="text-sm leading-relaxed text-[#151719] dark:text-[#F7F2EA] whitespace-pre-line">
                  {exp.content}
                </p>
              </div>
            ))}
          </div>
        )}

        {!isLocked && (
        <form onSubmit={handleSaveExpectations} className="space-y-4">
          <div className="space-y-2">
            <span className="block text-xs font-semibold">Status</span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {(['confirmed', 'estimated', 'researching', 'not_decided'] as AnswerStatus[]).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setExpectationStatus(st)}
                  className={`min-h-[44px] w-full rounded-lg border px-3 py-2 text-center text-xs font-semibold transition-colors ${
                    expectationStatus === st
                      ? 'border-[#B60212] bg-[#B60212] text-white'
                      : 'border-[#D8CFC0] dark:border-[#3B424B] bg-[#F7F2EA]/70 dark:bg-[#24292F] hover:border-[#B60212]'
                  }`}
                >
                  {ANSWER_STATUS_LABELS[st].label}
                </button>
              ))}
            </div>
          </div>

          <textarea
            rows={7}
            value={expectationText}
            onChange={(e) => setExpectationText(e.target.value)}
            placeholder="Write freely as long as you want — expectations around funding, communication, decision-making, trust, ownership, lifestyle, or long-term goals..."
            className="w-full rounded-lg border border-[#D8CFC0] dark:border-[#3B424B] bg-[#F7F2EA]/75 dark:bg-[#24292F] p-3.5 sm:p-4 text-base sm:text-sm leading-relaxed focus:border-[#B60212] focus:outline-none"
          />

          <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3">
            <span className="text-xs text-emerald-700 dark:text-emerald-400">
              {expectationSavedNotice}
            </span>
            <button
              type="submit"
              disabled={!expectationText.trim()}
              className="inline-flex min-h-[48px] w-full sm:w-auto items-center justify-center gap-2 rounded-lg bg-[#B60212] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#96020F] disabled:opacity-45"
            >
              <Send className="h-4 w-4" />
              <span>{editingExpectationId ? 'Update Expectations' : 'Save Expectations'}</span>
            </button>
          </div>
        </form>
        )}

        {/* Review / Submit / Approve */}
        <div className="border-t border-[#E2D9CB] dark:border-[#3B424B] pt-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#B60212] dark:text-[#E7CCB1]">
                Final step
              </p>
              <h3 className="mt-1 font-display-condensed text-xl text-[#151719] dark:text-[#F7F2EA]">
                {isApproved ? 'Approved & finished' : isSubmitted ? 'Submitted for approval' : 'Review & completion'}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[#4A4E54] dark:text-[#B8B4AC]">
                {isApproved ? (
                  <>
                    Completed by {approval.approvedBy} on{' '}
                    {approval.approvedAt ? formatDateTime(approval.approvedAt) : 'an earlier date'}.
                  </>
                ) : isSubmitted ? (
                  <>
                    Submitted by {approval.submittedBy} on{' '}
                    {approval.submittedAt ? formatDateTime(approval.submittedAt) : 'an earlier date'}.
                    {isAdmin
                      ? ' Review the summary and approve when ready.'
                      : ' Waiting for admin approval.'}
                  </>
                ) : (
                  'Review the summary of everything filled out, then submit it for admin approval.'
                )}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {!isSubmitted && !isApproved && (
                <button
                  type="button"
                  onClick={() => setSummaryMode('submit')}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg bg-[#B60212] px-4 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-[#96020F] transition-colors"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>Review &amp; Submit</span>
                </button>
              )}

              {isSubmitted && !isApproved && isAdmin && (
                <button
                  type="button"
                  onClick={() => setSummaryMode('approve')}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg bg-[#B60212] px-4 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-[#96020F] transition-colors"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>Review &amp; Approve</span>
                </button>
              )}

              {isSubmitted && !isApproved && !isAdmin && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E7CCB1]/40 dark:bg-[#24292F] px-3 py-1.5 text-[11px] font-semibold text-[#CD7C32] dark:text-[#E7CCB1]">
                  <Clock className="h-3.5 w-3.5" />
                  Awaiting admin approval
                </span>
              )}

              {isApproved && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 dark:bg-emerald-950/40 px-3 py-1.5 text-[11px] font-semibold text-emerald-800 dark:text-emerald-400">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Finished
                </span>
              )}

              <button
                type="button"
                onClick={() => setSummaryMode('view')}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-[#D8CFC0] dark:border-[#3B424B] px-4 py-2.5 text-xs sm:text-sm font-semibold hover:border-[#B60212] transition-colors"
              >
                <Database className="h-3.5 w-3.5 text-[#CD7C32]" />
                <span>View Summary</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {summaryMode && (
        <ProposalSummaryModal
          proposal={proposal}
          profile={profile}
          mode={summaryMode}
          onClose={() => setSummaryMode(null)}
          onSubmit={summaryMode === 'submit' ? handleSubmitForApproval : undefined}
          onApprove={summaryMode === 'approve' ? handleApproveProposal : undefined}
        />
      )}
    </div>
  );
};

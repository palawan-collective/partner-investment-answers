import React from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  Download,
  Lock,
  Printer,
  Send,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { Proposal, UserProfile } from '../types/app';
import { formatDateTime, formatPhp, triggerFileDownload } from '../lib/format';
import { calculateProposalProgress } from '../lib/memoryStore';
import { buildProposalSummaryHtml, buildProposalSummaryMarkdown } from '../lib/proposalSummary';

export type ProposalSummaryMode = 'submit' | 'approve' | 'view';

interface ProposalSummaryModalProps {
  proposal: Proposal;
  profile: UserProfile;
  mode: ProposalSummaryMode;
  onClose: () => void;
  onSubmit?: () => void;
  onApprove?: () => void;
}

const STATE_LABELS: Record<string, string> = {
  awaiting_response: 'Awaiting answer',
  researching: 'Researching',
  undecided: 'Not decided',
  completed: 'Answered',
};

export const ProposalSummaryModal: React.FC<ProposalSummaryModalProps> = ({
  proposal,
  profile,
  mode,
  onClose,
  onSubmit,
  onApprove,
}) => {
  const progress = calculateProposalProgress(proposal);
  const approval = proposal.approval || {};
  const expectations = proposal.partnerExpectations || [];
  const openItems = progress.questionsNeedingAttention;

  const title =
    mode === 'submit'
      ? 'Review before submitting'
      : mode === 'approve'
      ? 'Approve this proposal'
      : 'Completion summary';

  const handleDownloadSummary = () => {
    const date = new Date().toISOString().slice(0, 10);
    triggerFileDownload(
      `merqato-align-summary-${date}.md`,
      buildProposalSummaryMarkdown(proposal),
      'text/markdown;charset=utf-8'
    );
  };

  const handlePrintSummary = () => {
    const frame = document.createElement('iframe');
    frame.style.position = 'fixed';
    frame.style.right = '0';
    frame.style.bottom = '0';
    frame.style.width = '0';
    frame.style.height = '0';
    frame.style.border = '0';
    document.body.appendChild(frame);
    const doc = frame.contentWindow?.document;
    if (!doc) {
      frame.remove();
      return;
    }
    doc.open();
    doc.write(buildProposalSummaryHtml(proposal));
    doc.close();
    frame.contentWindow?.focus();
    frame.contentWindow?.print();
    window.setTimeout(() => frame.remove(), 1500);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#151719]/60 p-0 sm:p-4 backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="summary-modal-title"
        className="flex max-h-[92vh] w-full max-w-2xl flex-col rounded-t-2xl sm:rounded-2xl border border-[#E2D9CB] dark:border-[#3B424B] bg-[#FFFDF9] dark:bg-[#1B1F24] shadow-xl"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#E2D9CB] dark:border-[#3B424B] p-4 sm:p-5">
          <div className="min-w-0">
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#B60212] dark:text-[#E7CCB1]">
              {mode === 'approve' ? (
                <ShieldCheck className="h-3.5 w-3.5" />
              ) : (
                <ClipboardCheck className="h-3.5 w-3.5" />
              )}
              <span>{mode === 'view' ? 'Final record' : 'Partner alignment'}</span>
            </p>
            <h2
              id="summary-modal-title"
              className="mt-1 font-display-condensed text-2xl text-[#151719] dark:text-[#F7F2EA]"
            >
              {title}
            </h2>
            <p className="mt-0.5 truncate text-xs text-[#4A4E54] dark:text-[#B8B4AC]">
              {proposal.title}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close summary"
            className="shrink-0 rounded p-1.5 text-[#4A4E54] dark:text-[#B8B4AC] hover:text-[#B60212]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4 sm:p-5">
          {/* Headline stats */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {[
              {
                label: 'Answered',
                value: `${progress.completedQuestions}/${progress.totalQuestions}`,
                sub: `${progress.completionPercent}%`,
              },
              { label: 'Confirmed', value: progress.confirmedCount, sub: 'final figures' },
              { label: 'Estimated', value: progress.estimatedCount, sub: 'best guess' },
              {
                label: 'Needs attention',
                value:
                  progress.researchingCount +
                  progress.notDecidedCount +
                  progress.awaitingResponseCount,
                sub: 'open items',
              },
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-lg border border-[#E2D9CB] dark:border-[#3B424B] bg-[#F7F2EA]/70 dark:bg-[#24292F] p-3"
              >
                <span className="block text-[11px] text-[#4A4E54] dark:text-[#B8B4AC]">
                  {stat.label}
                </span>
                <span className="font-mono-tabular text-lg font-bold text-[#151719] dark:text-[#F7F2EA]">
                  {stat.value}
                </span>
                <span className="block text-[10px] text-[#CD7C32] dark:text-[#E7CCB1]">
                  {stat.sub}
                </span>
              </div>
            ))}
          </div>

          {/* Capital */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E2D9CB] dark:border-[#3B424B] px-3.5 py-3 text-xs">
            <span className="font-semibold text-[#151719] dark:text-[#F7F2EA]">
              Capital allocated
            </span>
            <span className="font-mono-tabular">
              {formatPhp(proposal.allocatedCapitalPhp)}{' '}
              <span className="text-[#4A4E54] dark:text-[#B8B4AC]">
                of {formatPhp(proposal.targetCapitalPhp)} target
              </span>
            </span>
          </div>

          {/* Questions & answers */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-bold text-[#151719] dark:text-[#F7F2EA]">
                Questions &amp; answers ({progress.totalQuestions})
              </h3>
              <span className="text-[11px] text-[#4A4E54] dark:text-[#B8B4AC]">
                {progress.completedQuestions} answered · {openItems.length} open
              </span>
            </div>
            <div className="mt-2 space-y-2">
              {proposal.questions.map((q) => {
                const item = progress.items.find((i) => i.questionId === q.id);
                const latest = q.answers.length ? q.answers[q.answers.length - 1] : undefined;
                const selectedOptions = latest?.selectedOptions || [];
                const numericEntries = Object.entries(latest?.numericValues || {});
                const textEntries = Object.entries(latest?.textValues || {}).filter(
                  ([, value]) => value.trim()
                );
                const hasStructuredDetails =
                  selectedOptions.length > 0 ||
                  numericEntries.length > 0 ||
                  textEntries.length > 0 ||
                  Boolean(latest?.notes);
                const stateClass =
                  item?.state === 'completed'
                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-400'
                    : item?.state === 'researching'
                    ? 'bg-[#E7CCB1]/50 text-[#8A5A1F] dark:bg-[#24292F] dark:text-[#E7CCB1]'
                    : 'bg-[#B60212]/10 text-[#B60212] dark:bg-[#B60212]/20 dark:text-[#E7CCB1]';

                return (
                  <div
                    key={q.id}
                    className="rounded-md border border-[#E2D9CB] dark:border-[#3B424B] bg-[#F7F2EA]/60 dark:bg-[#24292F] p-3 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <span className="font-semibold text-[#151719] dark:text-[#F7F2EA]">
                        Q{q.order} · {q.category}
                      </span>
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${stateClass}`}>
                        {STATE_LABELS[item?.state || ''] || 'Open'}
                      </span>
                    </div>

                    <p className="mt-1 font-medium text-[#151719] dark:text-[#F7F2EA]">{q.prompt}</p>

                    {latest ? (
                      <div className="mt-1.5 space-y-1 text-[#4A4E54] dark:text-[#B8B4AC]">
                        <p className="text-[11px]">
                          {latest.authorName} ({latest.authorRole}) ·{' '}
                          {(latest.status || 'estimated').replace('_', ' ')} ·{' '}
                          {formatDateTime(latest.updatedAt || latest.createdAt)}
                        </p>

                        {selectedOptions.length > 0 && (
                          <p>
                            <span className="font-semibold">Selected:</span>{' '}
                            {selectedOptions.join(' · ')}
                          </p>
                        )}

                        {latest.otherText && (
                          <p>
                            <span className="font-semibold">Other:</span> {latest.otherText}
                          </p>
                        )}

                        {numericEntries.length > 0 && (
                          <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 sm:grid-cols-3">
                            {numericEntries.map(([key, value]) => (
                              <p key={key} className="font-mono-tabular">
                                <span className="capitalize">
                                  {key.replace(/Php$/, '').replace(/([A-Z])/g, ' $1')}:
                                </span>{' '}
                                {key.endsWith('Php') ? formatPhp(value) : value}
                              </p>
                            ))}
                          </div>
                        )}

                        {textEntries.length > 0 && (
                          <div className="space-y-0.5">
                            {textEntries.map(([key, value]) => (
                              <p key={key}>
                                <span className="font-semibold capitalize">
                                  {key.replace(/([A-Z])/g, ' $1')}:
                                </span>{' '}
                                {value}
                              </p>
                            ))}
                          </div>
                        )}

                        {latest.notes && (
                          <p>
                            <span className="font-semibold">Notes:</span> {latest.notes}
                          </p>
                        )}

                        {!hasStructuredDetails && latest.body && (
                          <p className="whitespace-pre-line text-[#151719] dark:text-[#F7F2EA]">
                            {latest.body}
                          </p>
                        )}
                      </div>
                    ) : (
                      <p className="mt-1 text-[11px] text-[#4A4E54] dark:text-[#B8B4AC]">
                        No answer yet.
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
            {openItems.length > 0 && (
              <p className="mt-1.5 text-[11px] text-[#4A4E54] dark:text-[#B8B4AC]">
                You can still submit with open questions, but they will be visible to the admin
                reviewing this proposal.
              </p>
            )}
          </div>

          {/* Partner expectations */}
          <div>
            <h3 className="text-xs font-bold text-[#151719] dark:text-[#F7F2EA]">
              Partner expectations ({expectations.length})
            </h3>
            {expectations.length === 0 ? (
              <p className="mt-1.5 text-xs text-[#4A4E54] dark:text-[#B8B4AC]">
                No partner expectations saved yet.
              </p>
            ) : (
              <div className="mt-2 space-y-2">
                {expectations.map((exp) => (
                  <div
                    key={exp.id}
                    className="rounded-md border border-[#E2D9CB] dark:border-[#3B424B] bg-[#F7F2EA]/60 dark:bg-[#24292F] p-3 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px] text-[#4A4E54] dark:text-[#B8B4AC]">
                      <span className="font-semibold text-[#151719] dark:text-[#F7F2EA]">
                        {exp.authorName} · {exp.authorRole}
                      </span>
                      <span className="font-mono-tabular">{formatDateTime(exp.updatedAt)}</span>
                    </div>
                    <p className="mt-1 whitespace-pre-line leading-relaxed text-[#151719] dark:text-[#F7F2EA]">
                      {exp.content}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Approval trail */}
          {(approval.submittedAt || approval.approvedAt) && (
            <div className="space-y-1.5 rounded-lg border border-[#E2D9CB] dark:border-[#3B424B] p-3.5 text-xs">
              {approval.submittedAt && (
                <p>
                  <span className="font-semibold">Submitted</span> by {approval.submittedBy} ·{' '}
                  <span className="font-mono-tabular">
                    {formatDateTime(approval.submittedAt)}
                  </span>
                </p>
              )}
              {approval.approvedAt && (
                <p className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Approved by {approval.approvedBy} ·{' '}
                  <span className="font-mono-tabular font-normal">
                    {formatDateTime(approval.approvedAt)}
                  </span>
                </p>
              )}
            </div>
          )}

          {mode === 'approve' && (
            <p className="flex items-start gap-1.5 text-[11px] text-[#4A4E54] dark:text-[#B8B4AC]">
              <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#CD7C32]" />
              Approving marks the proposal finished and locks it read-only. As admin you can unlock
              it later if something needs to change.
            </p>
          )}
        </div>

        {/* Footer */}
        <div className="space-y-3 border-t border-[#E2D9CB] dark:border-[#3B424B] p-4">
          <div className="grid grid-cols-2 gap-2 sm:flex sm:justify-end">
            <button
              type="button"
              onClick={handleDownloadSummary}
              className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-[#D8CFC0] dark:border-[#3B424B] px-3 py-2 text-[11px] sm:text-xs font-semibold text-[#4A4E54] dark:text-[#B8B4AC] hover:border-[#B60212] transition-colors"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Download .md</span>
            </button>
            <button
              type="button"
              onClick={handlePrintSummary}
              className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-[#D8CFC0] dark:border-[#3B424B] px-3 py-2 text-[11px] sm:text-xs font-semibold text-[#4A4E54] dark:text-[#B8B4AC] hover:border-[#B60212] transition-colors"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Print / PDF</span>
            </button>
          </div>

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] w-full rounded-lg border border-[#D8CFC0] dark:border-[#3B424B] px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#4A4E54] dark:text-[#B8B4AC] hover:border-[#B60212] transition-colors sm:w-auto"
            >
              {mode === 'submit' ? 'Keep Editing' : 'Close'}
            </button>

            {mode === 'submit' && onSubmit && (
              <button
                type="button"
                onClick={onSubmit}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#B60212] px-5 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-[#96020F] transition-colors sm:w-auto"
              >
                <Send className="h-4 w-4" />
                <span>Submit for Approval</span>
              </button>
            )}

            {mode === 'approve' && onApprove && (
              <button
                type="button"
                onClick={onApprove}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#B60212] px-5 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-[#96020F] transition-colors sm:w-auto"
              >
                <ShieldCheck className="h-4 w-4" />
                <span>Approve &amp; Complete</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

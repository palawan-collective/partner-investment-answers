import React from 'react';
import { ArrowLeft, Database, History } from 'lucide-react';
import type { Proposal } from '../types/app';
import { formatDateTime, formatPhp } from '../lib/format';
import { ANSWER_STATUS_LABELS, getProposalMemoryById } from '../lib/memoryStore';

interface ProposalMemoryViewProps {
  proposal: Proposal;
  onBackToQuestions: () => void;
}

export const ProposalMemoryView: React.FC<ProposalMemoryViewProps> = ({
  proposal,
  onBackToQuestions,
}) => {
  const memory = getProposalMemoryById([proposal], proposal.id);
  if (!memory) return null;

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-[#E2D9CB] dark:border-[#3B424B] bg-[#FFFDF9] dark:bg-[#1B1F24] p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E2D9CB] dark:border-[#3B424B] pb-4">
          <button
            type="button"
            onClick={onBackToQuestions}
            className="inline-flex items-center gap-2 text-xs font-semibold text-[#4A4E54] dark:text-[#B8B4AC] hover:text-[#B60212]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Questions</span>
          </button>

          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#B60212] dark:text-[#E7CCB1]">
            <Database className="h-4 w-4" />
            <span>Persistent Business Memory · 9 Structured Sections</span>
          </span>
        </div>

        <h1 className="mt-4 font-display-condensed text-3xl">{proposal.title}</h1>
        <p className="mt-1 text-xs text-[#4A4E54] dark:text-[#B8B4AC]">
          Proposal ID <span className="font-mono-tabular">{proposal.id}</span> · Owner ID{' '}
          <span className="font-mono-tabular">{proposal.ownerUserId}</span> · Reusable source of truth for briefs, financial models, and partner handoffs.
        </p>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        {memory.sections.map((sec) => (
          <section
            key={sec.id}
            className="rounded-xl border border-[#E2D9CB] dark:border-[#3B424B] bg-[#FFFDF9] dark:bg-[#1B1F24] p-5 space-y-3"
          >
            <div className="flex items-center justify-between border-b border-[#E2D9CB] dark:border-[#3B424B] pb-2.5">
              <h2 className="font-display-condensed text-lg">
                {sec.order}. {sec.title}
              </h2>
              <span className="font-mono-tabular text-xs text-[#4A4E54] dark:text-[#B8B4AC]">
                {sec.records.length} record{sec.records.length === 1 ? '' : 's'}
              </span>
            </div>

            {sec.records.length === 0 ? (
              <p className="text-xs text-[#4A4E54] dark:text-[#B8B4AC]">
                No saved answers in this memory section yet.
              </p>
            ) : (
              <div className="space-y-3">
                {sec.records.map((rec) => (
                  <div
                    key={rec.id}
                    className="rounded-lg border border-[#E2D9CB] dark:border-[#3B424B] bg-[#F7F2EA]/70 dark:bg-[#24292F] p-3 text-xs space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-[#151719] dark:text-[#F7F2EA]">
                        {rec.authorName} · {ANSWER_STATUS_LABELS[rec.status || 'estimated'].label}
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono-tabular text-[11px] text-[#4A4E54] dark:text-[#B8B4AC]">
                        <History className="h-3 w-3" />
                        v{rec.version || 1} · {formatDateTime(rec.updatedAt)}
                      </span>
                    </div>

                    <p className="font-medium text-[#4A4E54] dark:text-[#B8B4AC]">
                      {rec.questionTitle}
                    </p>

                    {rec.selectedOptions && rec.selectedOptions.length > 0 && (
                      <p>
                        <span className="font-semibold">Selected:</span>{' '}
                        {rec.selectedOptions.join(', ')}
                        {rec.otherText ? ` (Other: ${rec.otherText})` : ''}
                      </p>
                    )}

                    {rec.numericValues && Object.keys(rec.numericValues).length > 0 && (
                      <div className="flex flex-wrap gap-x-4 gap-y-1 font-mono-tabular">
                        {Object.entries(rec.numericValues).map(([k, v]) => (
                          <span key={k}>
                            {k.replace(/Php$/, '').replace(/([A-Z])/g, ' $1')}:{' '}
                            <strong>{k.endsWith('Php') ? formatPhp(v) : v}</strong>
                          </span>
                        ))}
                      </div>
                    )}

                    {rec.notes && (
                      <p className="text-[#4A4E54] dark:text-[#B8B4AC]">
                        <span className="font-semibold">Notes:</span> {rec.notes}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        ))}
      </div>
    </div>
  );
};

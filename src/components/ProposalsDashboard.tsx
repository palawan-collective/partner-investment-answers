import React, { useState } from 'react';
import {
  ArrowUpRight,
  CheckCircle2,
  Clock,
  FolderKanban,
  LayoutGrid,
  List,
  MapPin,
  MessageSquare,
  Plus,
  Trash2,
} from 'lucide-react';
import type { Proposal, ProposalStatus } from '../types/app';
import { formatDateTime, formatPhp } from '../lib/format';
import { calculateProposalProgress } from '../lib/memoryStore';

interface ProposalsDashboardProps {
  proposals: Proposal[];
  searchQuery: string;
  onSelectProposal: (proposalId: string) => void;
  onOpenNewProposal: () => void;
  onDeleteProposal: (proposalId: string) => void;
}

const STATUS_LABELS: Record<ProposalStatus, string> = {
  draft: 'Draft',
  needs_input: 'Needs Input',
  in_review: 'In Review',
  aligned: 'Aligned',
};

export const ProposalsDashboard: React.FC<ProposalsDashboardProps> = ({
  proposals,
  searchQuery,
  onSelectProposal,
  onOpenNewProposal,
  onDeleteProposal,
}) => {
  const [filter, setFilter] = useState<'all' | ProposalStatus>('all');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');

  const query = searchQuery.trim().toLowerCase();

  const filtered = proposals.filter((p) => {
    if (filter !== 'all' && p.status !== filter) return false;
    if (!query) return true;
    const inMeta =
      p.title.toLowerCase().includes(query) ||
      p.businessType.toLowerCase().includes(query) ||
      p.summary.toLowerCase().includes(query) ||
      p.collaborators.some((c) => c.toLowerCase().includes(query)) ||
      (p.location?.label.toLowerCase().includes(query) ?? false);
    const inQA = p.questions.some(
      (q) =>
        q.prompt.toLowerCase().includes(query) ||
        q.answers.some(
          (a) =>
            a.body.toLowerCase().includes(query) ||
            a.notes?.toLowerCase().includes(query) ||
            a.authorName.toLowerCase().includes(query)
        ) ||
        q.comments.some((c) => c.body.toLowerCase().includes(query))
    );
    return inMeta || inQA;
  });

  const totalAllocated = proposals.reduce((acc, p) => acc + (p.allocatedCapitalPhp || 0), 0);
  const progressList = proposals.map((p) => calculateProposalProgress(p));
  const totalQuestions = progressList.reduce((acc, pr) => acc + pr.totalQuestions, 0);
  const totalCompleted = progressList.reduce((acc, pr) => acc + pr.completedQuestions, 0);
  const totalResearching = progressList.reduce((acc, pr) => acc + pr.researchingCount, 0);
  const totalAwaiting = progressList.reduce(
    (acc, pr) => acc + pr.awaitingResponseCount + pr.notDecidedCount,
    0
  );

  return (
    <div className="space-y-6">
      {/* 4-Column Progress & Capital Summary Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-[#E2D9CB] dark:border-[#3B424B] bg-[#FFFDF9] dark:bg-[#1B1F24] p-4 sm:p-5">
          <p className="text-xs text-[#4A4E54] dark:text-[#B8B4AC]">Completed Questions</p>
          <p className="mt-2 font-mono-tabular text-2xl font-bold text-[#151719] dark:text-[#F7F2EA]">
            {totalCompleted} / {totalQuestions}
          </p>
          <p className="mt-1 text-xs text-[#4A4E54] dark:text-[#B8B4AC] tabular-nums">
            {totalQuestions > 0 ? Math.round((totalCompleted / totalQuestions) * 100) : 0}% confirmed or estimated
          </p>
        </div>

        <div className="rounded-xl border border-[#E2D9CB] dark:border-[#3B424B] bg-[#FFFDF9] dark:bg-[#1B1F24] p-4 sm:p-5">
          <p className="text-xs text-[#4A4E54] dark:text-[#B8B4AC]">Awaiting / Not Decided</p>
          <p className="mt-2 font-mono-tabular text-2xl font-bold text-[#B60212] dark:text-[#E7CCB1]">
            {totalAwaiting}
          </p>
          <p className="mt-1 text-xs text-[#4A4E54] dark:text-[#B8B4AC]">
            Questions needing decisions
          </p>
        </div>

        <div className="rounded-xl border border-[#E2D9CB] dark:border-[#3B424B] bg-[#FFFDF9] dark:bg-[#1B1F24] p-4 sm:p-5">
          <p className="text-xs text-[#4A4E54] dark:text-[#B8B4AC]">Being Researched</p>
          <p className="mt-2 font-mono-tabular text-2xl font-bold text-[#CD7C32] dark:text-[#E7CCB1]">
            {totalResearching}
          </p>
          <p className="mt-1 text-xs text-[#4A4E54] dark:text-[#B8B4AC]">
            In-progress due diligence
          </p>
        </div>

        <div className="rounded-xl border border-[#E2D9CB] dark:border-[#3B424B] bg-[#FFFDF9] dark:bg-[#1B1F24] p-4 sm:p-5">
          <p className="text-xs text-[#4A4E54] dark:text-[#B8B4AC]">Capital Allocated (PHP)</p>
          <p className="mt-2 font-mono-tabular text-2xl font-bold text-[#151719] dark:text-[#F7F2EA]">
            {formatPhp(totalAllocated)}
          </p>
          <p className="mt-1 text-xs text-[#4A4E54] dark:text-[#B8B4AC]">
            Across {proposals.length} proposal{proposals.length === 1 ? '' : 's'}
          </p>
        </div>
      </section>

      {/* Filter Tabs & View Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1 rounded-lg border border-[#E2D9CB] dark:border-[#3B424B] bg-[#FFFDF9] dark:bg-[#1B1F24] p-1">
          {[
            { id: 'all' as const, label: 'All Proposals' },
            { id: 'needs_input' as const, label: 'Needs Input' },
            { id: 'in_review' as const, label: 'In Review' },
            { id: 'aligned' as const, label: 'Aligned' },
            { id: 'draft' as const, label: 'Drafts' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                filter === tab.id
                  ? 'bg-[#B60212] text-white'
                  : 'text-[#4A4E54] dark:text-[#B8B4AC] hover:text-[#151719] dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center rounded-lg border border-[#E2D9CB] dark:border-[#3B424B] bg-[#FFFDF9] dark:bg-[#1B1F24] p-1">
          <button
            type="button"
            onClick={() => setViewMode('grid')}
            aria-label="Card grid view"
            className={`rounded p-1.5 ${
              viewMode === 'grid'
                ? 'bg-[#F7F2EA] dark:bg-[#24292F] text-[#B60212]'
                : 'text-[#4A4E54] dark:text-[#B8B4AC]'
            }`}
          >
            <LayoutGrid className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setViewMode('table')}
            aria-label="Table ledger view"
            className={`rounded p-1.5 ${
              viewMode === 'table'
                ? 'bg-[#F7F2EA] dark:bg-[#24292F] text-[#B60212]'
                : 'text-[#4A4E54] dark:text-[#B8B4AC]'
            }`}
          >
            <List className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Empty State */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-[#E2D9CB] dark:border-[#3B424B] bg-[#FFFDF9] dark:bg-[#1B1F24] p-10 text-center">
          <FolderKanban className="mx-auto h-8 w-8 text-[#CD7C32]" />
          <h2 className="mt-3 font-display-condensed text-2xl">No proposals match your filter</h2>
          <p className="mt-1 text-sm text-[#4A4E54] dark:text-[#B8B4AC]">
            Create a new opportunity or clear your search query.
          </p>
          <button
            type="button"
            onClick={onOpenNewProposal}
            className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#B60212] px-4 py-2 text-xs font-semibold text-white hover:bg-[#96020F]"
          >
            <Plus className="h-4 w-4" />
            <span>New Proposal</span>
          </button>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid gap-5 md:grid-cols-2">
          {filtered.map((p) => {
            const prog = calculateProposalProgress(p);
            const commentCount = p.questions.reduce((sum, q) => sum + q.comments.length, 0);

            return (
              <article
                key={p.id}
                className="flex flex-col justify-between rounded-xl border border-[#E2D9CB] dark:border-[#3B424B] bg-[#FFFDF9] dark:bg-[#1B1F24] p-4 sm:p-6 transition-colors hover:border-[#B60212]"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#4A4E54] dark:text-[#B8B4AC]">
                    <span>
                      {p.businessType} · {STATUS_LABELS[p.status]}
                    </span>
                    <span className="font-mono-tabular">{formatDateTime(p.updatedAt)}</span>
                  </div>

                  <h2
                    onClick={() => onSelectProposal(p.id)}
                    className="mt-2 cursor-pointer font-display-condensed text-2xl text-[#151719] dark:text-[#F7F2EA] hover:text-[#B60212] dark:hover:text-[#E7CCB1] transition-colors"
                  >
                    {p.title}
                  </h2>

                  <p className="mt-2 text-sm text-[#4A4E54] dark:text-[#B8B4AC] line-clamp-2 leading-relaxed">
                    {p.summary}
                  </p>

                  {p.location && (
                    <p className="mt-3 inline-flex items-center gap-1.5 text-xs text-[#4A4E54] dark:text-[#B8B4AC]">
                      <MapPin className="h-3.5 w-3.5 text-[#B60212]" />
                      <span>{p.location.label}</span>
                    </p>
                  )}
                </div>

                <div className="mt-5 space-y-4 border-t border-[#E2D9CB] dark:border-[#3B424B] pt-4">
                  <div className="grid grid-cols-3 gap-2 text-xs">
                    <div>
                      <span className="block text-[#4A4E54] dark:text-[#B8B4AC]">Completed</span>
                      <span className="font-mono-tabular font-bold">
                        {prog.completedQuestions}/{prog.totalQuestions} ({prog.completionPercent}%)
                      </span>
                    </div>
                    <div>
                      <span className="block text-[#4A4E54] dark:text-[#B8B4AC]">Researching</span>
                      <span className="font-mono-tabular font-semibold text-[#CD7C32]">
                        {prog.researchingCount}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[#4A4E54] dark:text-[#B8B4AC]">Awaiting</span>
                      <span className="font-mono-tabular font-semibold text-[#B60212] dark:text-[#E7CCB1]">
                        {prog.awaitingResponseCount + prog.notDecidedCount}
                      </span>
                    </div>
                  </div>

                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E7CCB1]/40 dark:bg-[#2D333B]">
                    <div
                      className="h-full bg-[#B60212]"
                      style={{ width: `${prog.completionPercent}%` }}
                    />
                  </div>

                  <div className="text-xs">
                    {p.approval?.approvedAt ? (
                      <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-400">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Completed by {p.approval.approvedBy} ·{' '}
                        {formatDateTime(p.approval.approvedAt)}
                      </span>
                    ) : p.approval?.submittedAt ? (
                      <span className="inline-flex items-center gap-1.5 font-semibold text-[#CD7C32] dark:text-[#E7CCB1]">
                        <Clock className="h-3.5 w-3.5" />
                        Submitted by {p.approval.submittedBy} · awaiting approval
                      </span>
                    ) : (
                      <span className="text-[#4A4E54] dark:text-[#B8B4AC]">
                        Not submitted for approval
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 text-xs text-[#4A4E54] dark:text-[#B8B4AC]">
                      <span className="inline-flex items-center gap-1">
                        <MessageSquare className="h-3.5 w-3.5" />
                        <span className="tabular-nums">{commentCount} comments</span>
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="truncate max-w-[160px]">{p.collaborators.join(', ')}</span>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {proposals.length > 1 && (
                        <button
                          type="button"
                          onClick={() => onDeleteProposal(p.id)}
                          aria-label={`Delete ${p.title}`}
                          className="rounded-md p-1.5 text-[#4A4E54] hover:text-[#B60212] transition-colors"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onSelectProposal(p.id)}
                        className="inline-flex items-center gap-1.5 rounded-md bg-[#151719] dark:bg-[#E7CCB1] px-3.5 py-2 text-xs font-semibold text-white dark:text-[#151719] hover:opacity-90 transition-opacity whitespace-nowrap"
                      >
                        <span>Continue</span>
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-[#E2D9CB] dark:border-[#3B424B] bg-[#FFFDF9] dark:bg-[#1B1F24]">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[#E2D9CB] dark:border-[#3B424B] text-xs text-[#4A4E54] dark:text-[#B8B4AC]">
                <th className="px-4 py-3 font-semibold">Proposal</th>
                <th className="px-4 py-3 font-semibold">Stage</th>
                <th className="px-4 py-3 font-semibold">Approval</th>
                <th className="px-4 py-3 font-semibold text-right">Answered</th>
                <th className="px-4 py-3 font-semibold text-right">Researching</th>
                <th className="px-4 py-3 font-semibold text-right">Awaiting</th>
                <th className="px-4 py-3 font-semibold text-right">Updated</th>
                <th className="px-4 py-3 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2D9CB] dark:divide-[#3B424B]">
              {filtered.map((p) => {
                const prog = calculateProposalProgress(p);
                return (
                  <tr
                    key={p.id}
                    className="hover:bg-[#F7F2EA]/70 dark:hover:bg-[#24292F]/70 transition-colors"
                  >
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#151719] dark:text-[#F7F2EA]">{p.title}</p>
                      <p className="text-xs text-[#4A4E54] dark:text-[#B8B4AC]">{p.businessType}</p>
                    </td>
                    <td className="px-4 py-3 text-xs font-medium">{STATUS_LABELS[p.status]}</td>
                    <td className="px-4 py-3 text-xs">
                      {p.approval?.approvedAt ? (
                        <>
                          <span className="block font-semibold text-emerald-700 dark:text-emerald-400">
                            Completed
                          </span>
                          <span className="block text-[11px] text-[#4A4E54] dark:text-[#B8B4AC]">
                            {p.approval.approvedBy} · {formatDateTime(p.approval.approvedAt)}
                          </span>
                        </>
                      ) : p.approval?.submittedAt ? (
                        <>
                          <span className="block font-semibold text-[#CD7C32] dark:text-[#E7CCB1]">
                            Awaiting approval
                          </span>
                          <span className="block text-[11px] text-[#4A4E54] dark:text-[#B8B4AC]">
                            {p.approval.submittedBy} · {formatDateTime(p.approval.submittedAt)}
                          </span>
                        </>
                      ) : (
                        <span className="text-[#4A4E54] dark:text-[#B8B4AC]">Not submitted</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-mono-tabular font-semibold">
                      {prog.completedQuestions}/{prog.totalQuestions} ({prog.completionPercent}%)
                    </td>
                    <td className="px-4 py-3 text-right font-mono-tabular text-[#CD7C32]">
                      {prog.researchingCount}
                    </td>
                    <td className="px-4 py-3 text-right font-mono-tabular text-[#B60212] dark:text-[#E7CCB1]">
                      {prog.awaitingResponseCount + prog.notDecidedCount}
                    </td>
                    <td className="px-4 py-3 text-right font-mono-tabular text-xs text-[#4A4E54] dark:text-[#B8B4AC]">
                      {formatDateTime(p.updatedAt)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => onSelectProposal(p.id)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#B60212] dark:text-[#E7CCB1] hover:underline"
                      >
                        <span>Open</span>
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

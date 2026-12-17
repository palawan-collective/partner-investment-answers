import React from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  FileText,
  Printer,
} from 'lucide-react';
import type { Proposal } from '../types/app';
import { buildBusinessOpportunityBrief } from '../lib/hospitalityTemplate';
import { formatDateTime, formatPhp, triggerFileDownload } from '../lib/format';

interface BusinessOpportunityBriefProps {
  proposal: Proposal;
  onBackToQuestions: () => void;
}

export const BusinessOpportunityBrief: React.FC<BusinessOpportunityBriefProps> = ({
  proposal,
  onBackToQuestions,
}) => {
  const brief = buildBusinessOpportunityBrief(proposal);

  const handleExportBriefMarkdown = () => {
    const lines: string[] = [
      `# Business Opportunity Brief: ${proposal.title}`,
      `Generated: ${formatDateTime(new Date().toISOString())}`,
      `Collaborators: ${proposal.collaborators.join(', ')}`,
      `Completion: ${brief.answeredCount} / ${brief.totalCount} questions answered`,
      'Reference: https://merqato.digital/',
      '',
      '## Financial Snapshot (PHP)',
      `- Total Estimated Startup Investment: ${formatPhp(brief.financialSummary.estimatedTotalStartupPhp)}`,
      `- Capital Already Allocated: ${formatPhp(brief.financialSummary.allocatedPhp)}`,
      `- Estimated Funding Gap: ${formatPhp(brief.financialSummary.fundingGapPhp)}`,
      `- Takeover & Deposits: ${formatPhp(brief.financialSummary.takeoverCostPhp)}`,
      `- Renovation & Equipment: ${formatPhp(brief.financialSummary.renovationAndEquipPhp)}`,
      `- Projected Monthly Revenue: ${brief.financialSummary.monthlyRevenuePhp !== null ? formatPhp(brief.financialSummary.monthlyRevenuePhp) : 'Not entered'}`,
      `- Projected Monthly Costs: ${brief.financialSummary.monthlyCostPhp !== null ? formatPhp(brief.financialSummary.monthlyCostPhp) : 'Not entered'}`,
      `- Projected Monthly Net Profit: ${brief.financialSummary.monthlyNetProfitPhp !== null ? formatPhp(brief.financialSummary.monthlyNetProfitPhp) : 'Not entered'}`,
      '',
    ];

    for (const sec of brief.sections) {
      lines.push(`## ${sec.title}`);
      if (sec.highlights.length > 0) {
        sec.highlights.forEach((h) => lines.push(`- ${h}`));
        lines.push('');
      }
      lines.push(sec.body);
      lines.push('');
    }

    triggerFileDownload(
      `${proposal.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-opportunity-brief.md`,
      lines.join('\n'),
      'text/markdown;charset=utf-8'
    );
  };

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="rounded-xl border border-[#E2D9CB] dark:border-[#3B424B] bg-[#FFFDF9] dark:bg-[#1B1F24] p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E2D9CB] dark:border-[#3B424B] pb-4">
          <button
            type="button"
            onClick={onBackToQuestions}
            className="inline-flex items-center gap-2 text-xs font-semibold text-[#4A4E54] dark:text-[#B8B4AC] hover:text-[#B60212]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Questions</span>
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#D8CFC0] dark:border-[#3B424B] px-3 py-1.5 text-xs font-semibold hover:border-[#B60212]"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Print / PDF</span>
            </button>
            <button
              type="button"
              onClick={handleExportBriefMarkdown}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#B60212] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#96020F]"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export Brief (.md)</span>
            </button>
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs font-semibold text-[#B60212] dark:text-[#E7CCB1]">
              Business Opportunity Brief · {brief.answeredCount} of {brief.totalCount} Questions Answered
            </p>
            <h1 className="mt-1 font-display-condensed text-3xl sm:text-4xl text-balance">
              {proposal.title}
            </h1>
            <p className="mt-1 text-xs text-[#4A4E54] dark:text-[#B8B4AC]">
              {proposal.businessType} · Collaborators: {proposal.collaborators.join(', ')}
            </p>
          </div>

          <div className="inline-flex items-center gap-2 text-xs font-semibold">
            {brief.isComplete ? (
              <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="h-4 w-4" />
                <span>Complete 10/10 Brief Ready</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-[#CD7C32] dark:text-[#E7CCB1]">
                <FileText className="h-4 w-4" />
                <span>Live Draft — updates as answers are added</span>
              </span>
            )}
          </div>
        </div>

        {/* 4-Column PHP Executive Summary Strip */}
        <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4 border-t border-[#E2D9CB] dark:border-[#3B424B] pt-5">
          <div>
            <p className="text-xs text-[#4A4E54] dark:text-[#B8B4AC]">Est. Startup Investment</p>
            <p className="mt-1 font-mono-tabular text-xl font-bold text-[#151719] dark:text-[#F7F2EA]">
              {formatPhp(brief.financialSummary.estimatedTotalStartupPhp)}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#4A4E54] dark:text-[#B8B4AC]">Capital Allocated</p>
            <p className="mt-1 font-mono-tabular text-xl font-bold text-[#151719] dark:text-[#F7F2EA]">
              {formatPhp(brief.financialSummary.allocatedPhp)}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#4A4E54] dark:text-[#B8B4AC]">Funding Gap</p>
            <p className="mt-1 font-mono-tabular text-xl font-bold text-[#B60212] dark:text-[#E7CCB1]">
              {formatPhp(brief.financialSummary.fundingGapPhp)}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#4A4E54] dark:text-[#B8B4AC]">Proj. Monthly Net Profit</p>
            <p className="mt-1 font-mono-tabular text-xl font-bold text-emerald-700 dark:text-emerald-400">
              {brief.financialSummary.monthlyNetProfitPhp !== null
                ? formatPhp(brief.financialSummary.monthlyNetProfitPhp)
                : 'Not entered'}
            </p>
          </div>
        </div>
      </div>

      {/* 8 Structured Sections */}
      <div className="grid gap-5 md:grid-cols-2">
        {brief.sections.map((sec) => (
          <section
            key={sec.number}
            className="rounded-xl border border-[#E2D9CB] dark:border-[#3B424B] bg-[#FFFDF9] dark:bg-[#1B1F24] p-4 sm:p-6"
          >
            <div className="flex items-start justify-between gap-3 border-b border-[#E2D9CB] dark:border-[#3B424B] pb-3">
              <h2 className="font-display-condensed text-xl text-[#151719] dark:text-[#F7F2EA]">
                {sec.title}
              </h2>
              <span
                className={`text-[11px] font-semibold whitespace-nowrap ${
                  sec.missing
                    ? 'text-[#CD7C32] dark:text-[#E7CCB1]'
                    : 'text-emerald-700 dark:text-emerald-400'
                }`}
              >
                {sec.missing ? 'Needs input' : 'Populated'}
              </span>
            </div>

            {sec.highlights.length > 0 && (
              <div className="mt-3 space-y-1 text-xs font-mono-tabular text-[#4A4E54] dark:text-[#B8B4AC]">
                {sec.highlights.map((h) => (
                  <p key={h}>{h}</p>
                ))}
              </div>
            )}

            <p className="mt-3 text-sm leading-relaxed text-[#151719] dark:text-[#F7F2EA] whitespace-pre-line">
              {sec.body}
            </p>
          </section>
        ))}
      </div>
    </div>
  );
};

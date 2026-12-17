import type { Proposal } from '../types/app';
import { formatDateTime, formatPhp } from './format';
import { calculateProposalProgress } from './memoryStore';

const STATE_LABELS: Record<string, string> = {
  awaiting_response: 'Awaiting answer',
  researching: 'Researching',
  undecided: 'Not decided',
  completed: 'Answered',
};

function approvalLines(proposal: Proposal): string[] {
  const approval = proposal.approval || {};
  const lines: string[] = [];
  if (approval.submittedAt) {
    lines.push(`- Submitted by ${approval.submittedBy} on ${formatDateTime(approval.submittedAt)}`);
  }
  if (approval.approvedAt) {
    lines.push(`- Approved by ${approval.approvedBy} on ${formatDateTime(approval.approvedAt)}`);
  }
  if (!lines.length) lines.push('- Not submitted for approval yet');
  return lines;
}

export function buildProposalSummaryMarkdown(proposal: Proposal): string {
  const progress = calculateProposalProgress(proposal);
  const expectations = proposal.partnerExpectations || [];
  const lines: string[] = [];

  lines.push(`# MerQato Align - Proposal Summary`);
  lines.push('');
  lines.push(`**Proposal:** ${proposal.title}`);
  lines.push(`**Business type:** ${proposal.businessType}`);
  lines.push(`**Stage:** ${proposal.status.replace('_', ' ')}`);
  lines.push(`**Generated:** ${formatDateTime(new Date().toISOString())}`);
  lines.push('');

  lines.push('## Completion');
  lines.push(`- Answered: ${progress.completedQuestions}/${progress.totalQuestions} (${progress.completionPercent}%)`);
  lines.push(`- Confirmed: ${progress.confirmedCount}`);
  lines.push(`- Estimated: ${progress.estimatedCount}`);
  lines.push(`- Researching: ${progress.researchingCount}`);
  lines.push(`- Not decided: ${progress.notDecidedCount}`);
  lines.push(`- Awaiting answer: ${progress.awaitingResponseCount}`);
  lines.push('');

  lines.push('## Capital');
  lines.push(`- Allocated: ${formatPhp(proposal.allocatedCapitalPhp)}`);
  lines.push(`- Target: ${formatPhp(proposal.targetCapitalPhp)}`);
  lines.push('');

  lines.push('## Approval');
  lines.push(...approvalLines(proposal));
  lines.push('');

  lines.push('## Questions & answers');
  for (const q of proposal.questions) {
    const item = progress.items.find((i) => i.questionId === q.id);
    const latest = q.answers.length ? q.answers[q.answers.length - 1] : undefined;
    lines.push('');
    lines.push(`### Q${q.order} - ${q.category} - ${STATE_LABELS[item?.state || ''] || 'Open'}`);
    lines.push(`${q.prompt}`);
    if (!latest) {
      lines.push('');
      lines.push('_No answer yet._');
      continue;
    }
    lines.push('');
    lines.push(
      `_${latest.authorName} (${latest.authorRole}) - ${(latest.status || 'estimated').replace('_', ' ')} - ${formatDateTime(latest.updatedAt || latest.createdAt)}_`
    );
    if ((latest.selectedOptions || []).length) lines.push(`- Selected: ${(latest.selectedOptions || []).join(', ')}`);
    if (latest.otherText) lines.push(`- Other: ${latest.otherText}`);
    for (const [key, value] of Object.entries(latest.numericValues || {})) {
      lines.push(`- ${key}: ${key.endsWith('Php') ? formatPhp(value) : value}`);
    }
    for (const [key, value] of Object.entries(latest.textValues || {})) {
      if (value.trim()) lines.push(`- ${key}: ${value}`);
    }
    if (latest.notes) lines.push(`- Notes: ${latest.notes}`);
    lines.push('');
    lines.push(latest.body);
  }

  lines.push('');
  lines.push('## Partner expectations');
  if (!expectations.length) {
    lines.push('_None saved yet._');
  } else {
    for (const exp of expectations) {
      lines.push('');
      lines.push(`### ${exp.authorName} (${exp.authorRole}) - ${(exp.status || 'estimated').replace('_', ' ')} - ${formatDateTime(exp.updatedAt)}`);
      lines.push(exp.content);
    }
  }

  lines.push('');
  return lines.join('\n');
}

function esc(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildProposalSummaryHtml(proposal: Proposal): string {
  const progress = calculateProposalProgress(proposal);
  const expectations = proposal.partnerExpectations || [];
  const approval = proposal.approval || {};

  const questionBlocks = proposal.questions
    .map((q) => {
      const item = progress.items.find((i) => i.questionId === q.id);
      const latest = q.answers.length ? q.answers[q.answers.length - 1] : undefined;
      const details: string[] = [];
      if (latest) {
        if ((latest.selectedOptions || []).length) {
          details.push(`<li><strong>Selected:</strong> ${esc((latest.selectedOptions || []).join(', '))}</li>`);
        }
        for (const [key, value] of Object.entries(latest.numericValues || {})) {
          details.push(
            `<li><strong>${esc(key)}:</strong> ${esc(key.endsWith('Php') ? formatPhp(value) : String(value))}</li>`
          );
        }
        for (const [key, value] of Object.entries(latest.textValues || {})) {
          if (value.trim()) details.push(`<li><strong>${esc(key)}:</strong> ${esc(value)}</li>`);
        }
        if (latest.notes) details.push(`<li><strong>Notes:</strong> ${esc(latest.notes)}</li>`);
      }
      return `
        <section class="q">
          <h3>Q${q.order} &middot; ${esc(q.category)} &middot; ${esc(STATE_LABELS[item?.state || ''] || 'Open')}</h3>
          <p class="prompt">${esc(q.prompt)}</p>
          ${
            latest
              ? `<p class="meta">${esc(latest.authorName)} (${esc(latest.authorRole)}) &middot; ${esc(
                  (latest.status || 'estimated').replace('_', ' ')
                )} &middot; ${esc(formatDateTime(latest.updatedAt || latest.createdAt))}</p>
                 ${details.length ? `<ul>${details.join('')}</ul>` : ''}
                 <p class="answer">${esc(latest.body)}</p>`
              : '<p class="meta">No answer yet.</p>'
          }
        </section>`;
    })
    .join('');

  const expectationBlocks = expectations.length
    ? expectations
        .map(
          (exp) => `
        <section class="q">
          <h3>${esc(exp.authorName)} (${esc(exp.authorRole)}) &middot; ${esc(
            (exp.status || 'estimated').replace('_', ' ')
          )}</h3>
          <p class="meta">${esc(formatDateTime(exp.updatedAt))}</p>
          <p class="answer">${esc(exp.content)}</p>
        </section>`
        )
        .join('')
    : '<p class="meta">None saved yet.</p>';

  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<title>MerQato Align - ${esc(proposal.title)}</title>
<style>
  @page { margin: 18mm; }
  * { box-sizing: border-box; }
  body { font-family: Georgia, 'Times New Roman', serif; color: #151719; margin: 0; line-height: 1.5; }
  h1 { font-size: 26px; margin: 0 0 4px; color: #B60212; }
  h2 { font-size: 18px; margin: 28px 0 8px; border-bottom: 1px solid #E2D9CB; padding-bottom: 4px; }
  h3 { font-size: 14px; margin: 18px 0 4px; }
  .sub { color: #4A4E54; font-size: 12px; margin: 0 0 18px; }
  .stats { display: flex; flex-wrap: wrap; gap: 8px; }
  .stat { border: 1px solid #E2D9CB; border-radius: 6px; padding: 8px 12px; min-width: 110px; }
  .stat span { display: block; font-size: 10px; text-transform: uppercase; letter-spacing: .06em; color: #4A4E54; }
  .stat strong { font-size: 16px; }
  .q { border-bottom: 1px solid #F0E8DC; padding-bottom: 10px; page-break-inside: avoid; }
  .prompt { font-weight: bold; margin: 4px 0; }
  .meta { color: #4A4E54; font-size: 11px; margin: 2px 0; }
  .answer { margin: 6px 0; white-space: pre-wrap; }
  ul { margin: 4px 0 6px 18px; padding: 0; font-size: 12px; }
  .approval { border: 1px solid #E2D9CB; border-radius: 6px; padding: 10px 12px; font-size: 12px; }
  .approved { color: #047857; font-weight: bold; }
</style>
</head>
<body>
  <h1>Proposal Summary</h1>
  <p class="sub">${esc(proposal.title)} &middot; ${esc(proposal.businessType)} &middot; generated ${esc(
    formatDateTime(new Date().toISOString())
  )}</p>

  <div class="stats">
    <div class="stat"><span>Answered</span><strong>${progress.completedQuestions}/${progress.totalQuestions} (${progress.completionPercent}%)</strong></div>
    <div class="stat"><span>Confirmed</span><strong>${progress.confirmedCount}</strong></div>
    <div class="stat"><span>Estimated</span><strong>${progress.estimatedCount}</strong></div>
    <div class="stat"><span>Researching</span><strong>${progress.researchingCount}</strong></div>
    <div class="stat"><span>Not decided</span><strong>${progress.notDecidedCount}</strong></div>
    <div class="stat"><span>Awaiting</span><strong>${progress.awaitingResponseCount}</strong></div>
  </div>

  <h2>Capital</h2>
  <p>Allocated <strong>${esc(formatPhp(proposal.allocatedCapitalPhp))}</strong> of ${esc(
    formatPhp(proposal.targetCapitalPhp)
  )} target.</p>

  <h2>Approval</h2>
  <div class="approval">
    ${
      approval.submittedAt
        ? `<p>Submitted by <strong>${esc(approval.submittedBy || '')}</strong> on ${esc(
            formatDateTime(approval.submittedAt)
          )}</p>`
        : '<p>Not submitted for approval yet.</p>'
    }
    ${
      approval.approvedAt
        ? `<p class="approved">Approved by ${esc(approval.approvedBy || '')} on ${esc(
            formatDateTime(approval.approvedAt)
          )}</p>`
        : ''
    }
  </div>

  <h2>Questions &amp; answers</h2>
  ${questionBlocks}

  <h2>Partner expectations</h2>
  ${expectationBlocks}
</body>
</html>`;
}

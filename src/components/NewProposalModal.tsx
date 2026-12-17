import React, { useState } from 'react';
import { MapPin, Plus, X } from 'lucide-react';
import type { LocationAttachment, Proposal, QuestionItem } from '../types/app';
import { formatPhp } from '../lib/format';
import { buildHospitality10Questions } from '../lib/hospitalityTemplate';

interface NewProposalModalProps {
  authorName: string;
  ownerUserId: string;
  onClose: () => void;
  onCreate: (proposal: Proposal) => void;
}

export const NewProposalModal: React.FC<NewProposalModalProps> = ({
  authorName,
  ownerUserId,
  onClose,
  onCreate,
}) => {
  const [templateKind, setTemplateKind] = useState<'hospitality_10q' | 'quick_4q'>('hospitality_10q');
  const [title, setTitle] = useState('');
  const [businessType, setBusinessType] = useState('');
  const [collaboratorsText, setCollaboratorsText] = useState('Junjie');
  const [summary, setSummary] = useState('');
  const [targetCapitalPhp, setTargetCapitalPhp] = useState('1500000');
  const [allocatedCapitalPhp, setAllocatedCapitalPhp] = useState('0');
  const [locationLabel, setLocationLabel] = useState('El Nido, Palawan');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (title.trim().length < 3 || businessType.trim().length < 2) {
      setError('Enter both a proposal title and business type.');
      return;
    }

    const nowIso = new Date().toISOString();
    const questions: QuestionItem[] =
      templateKind === 'hospitality_10q'
        ? buildHospitality10Questions(`p_${Date.now()}`)
        : [
            {
              id: `q_${Date.now()}_1`,
              order: 1,
              sectionGroup: '01–04. Core Alignment',
              memorySection: 'business_identity',
              prompt: 'What kind of business are we building, and who is the primary customer?',
              category: 'Business Concept',
              type: 'long_text',
              helperTip: 'Describe the core offer, unit pricing in PHP, and target launch market.',
              required: true,
              answers: [],
              comments: [],
            },
            {
              id: `q_${Date.now()}_2`,
              order: 2,
              sectionGroup: '01–04. Core Alignment',
              memorySection: 'capital_funding',
              prompt: 'How much capital is already allocated in (PHP), and are there other investors?',
              category: 'Capital & Investors',
              type: 'capital_php',
              helperTip: 'Show PHP amounts first and disclose any other investors.',
              required: true,
              answers: [],
              comments: [],
            },
            {
              id: `q_${Date.now()}_3`,
              order: 3,
              sectionGroup: '01–04. Core Alignment',
              memorySection: 'people_participation',
              prompt: 'What participation do you want to be in?',
              category: 'Role & Participation',
              type: 'participation',
              helperTip: 'Clarify active management, technical delivery, or silent partner expectations.',
              required: true,
              answers: [],
              comments: [],
            },
            {
              id: `q_${Date.now()}_4`,
              order: 4,
              sectionGroup: '01–04. Core Alignment',
              memorySection: 'timeline_risks',
              prompt: 'What is the target timeline, key risks, and 3-year goal?',
              category: 'Timeline & Risks',
              type: 'timeline_risks',
              helperTip: 'Share target dates, runway, and contingency funds in PHP.',
              required: true,
              answers: [],
              comments: [],
            },
          ];

    const extraPartners = collaboratorsText
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s.length > 0 && s !== authorName);

    const location: LocationAttachment | undefined = locationLabel.trim()
      ? {
          label: locationLabel.trim(),
          lat: 11.1956,
          lng: 119.4173,
          sharedAt: nowIso,
        }
      : undefined;

    onCreate({
      id: `prop_${Date.now()}`,
      ownerUserId,
      title: title.trim(),
      businessType: businessType.trim(),
      templateKind,
      summary:
        summary.trim() ||
        'Shared opportunity workspace ready for structured answers, property photos, links, and financial projections.',
      status: 'needs_input',
      targetCapitalPhp: Math.max(0, Number(targetCapitalPhp) || 0),
      allocatedCapitalPhp: Math.max(0, Number(allocatedCapitalPhp) || 0),
      location,
      createdBy: authorName,
      createdAt: nowIso,
      updatedAt: nowIso,
      collaborators: [authorName, ...extraPartners],
      questions,
      partnerExpectations: [],
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-xl border border-[#E2D9CB] dark:border-[#3B424B] bg-[#FFFDF9] dark:bg-[#1B1F24] p-6 my-8"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#E2D9CB] dark:border-[#3B424B] pb-3">
          <h2 className="font-display-condensed text-2xl">New Opportunity Proposal</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded p-1 text-[#4A4E54] hover:text-[#B60212]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {/* Template Picker */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold">Question Template</label>
            <div className="grid gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setTemplateKind('hospitality_10q')}
                className={`rounded-lg border p-3 text-left transition-colors ${
                  templateKind === 'hospitality_10q'
                    ? 'border-[#B60212] bg-[#F7F2EA] dark:bg-[#24292F]'
                    : 'border-[#E2D9CB] dark:border-[#3B424B]'
                }`}
              >
                <p className="text-xs font-bold">Standard 10-Q Hospitality Template</p>
                <p className="mt-1 text-[11px] text-[#4A4E54] dark:text-[#B8B4AC]">
                  Property takeover, due diligence, renovation, ops, PHP financials + Brief.
                </p>
              </button>
              <button
                type="button"
                onClick={() => setTemplateKind('quick_4q')}
                className={`rounded-lg border p-3 text-left transition-colors ${
                  templateKind === 'quick_4q'
                    ? 'border-[#B60212] bg-[#F7F2EA] dark:bg-[#24292F]'
                    : 'border-[#E2D9CB] dark:border-[#3B424B]'
                }`}
              >
                <p className="text-xs font-bold">Quick 4-Q General Alignment</p>
                <p className="mt-1 text-[11px] text-[#4A4E54] dark:text-[#B8B4AC]">
                  Fast concept, capital, role &amp; timeline check (customizable anytime).
                </p>
              </button>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold">Proposal Title *</label>
              <input
                type="text"
                autoFocus
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. El Nido Bar & Kitchen Takeover"
                className="w-full rounded-lg border border-[#D8CFC0] dark:border-[#3B424B] bg-[#F7F2EA] dark:bg-[#24292F] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Business Type *</label>
              <input
                type="text"
                value={businessType}
                onChange={(e) => setBusinessType(e.target.value)}
                placeholder="e.g. Bar & Restaurant"
                className="w-full rounded-lg border border-[#D8CFC0] dark:border-[#3B424B] bg-[#F7F2EA] dark:bg-[#24292F] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Target Capital (PHP)</label>
              <input
                type="number"
                min={0}
                value={targetCapitalPhp}
                onChange={(e) => setTargetCapitalPhp(e.target.value)}
                className="w-full rounded-lg border border-[#D8CFC0] dark:border-[#3B424B] bg-[#F7F2EA] dark:bg-[#24292F] px-3 py-2 text-sm font-mono-tabular"
              />
              <span className="mt-1 block text-[11px] text-[#4A4E54] dark:text-[#B8B4AC]">
                {formatPhp(Number(targetCapitalPhp) || 0)}
              </span>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Allocated Capital (PHP)</label>
              <input
                type="number"
                min={0}
                value={allocatedCapitalPhp}
                onChange={(e) => setAllocatedCapitalPhp(e.target.value)}
                className="w-full rounded-lg border border-[#D8CFC0] dark:border-[#3B424B] bg-[#F7F2EA] dark:bg-[#24292F] px-3 py-2 text-sm font-mono-tabular"
              />
              <span className="mt-1 block text-[11px] text-[#4A4E54] dark:text-[#B8B4AC]">
                {formatPhp(Number(allocatedCapitalPhp) || 0)}
              </span>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold">Location</label>
              <div className="relative">
                <MapPin className="absolute left-3 top-2.5 h-4 w-4 text-[#B60212]" />
                <input
                  type="text"
                  value={locationLabel}
                  onChange={(e) => setLocationLabel(e.target.value)}
                  placeholder="El Nido, Palawan"
                  className="w-full rounded-lg border border-[#D8CFC0] dark:border-[#3B424B] bg-[#F7F2EA] dark:bg-[#24292F] pl-9 pr-3 py-2 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Partner(s)</label>
              <input
                type="text"
                value={collaboratorsText}
                onChange={(e) => setCollaboratorsText(e.target.value)}
                placeholder="e.g. Junjie, Mara"
                className="w-full rounded-lg border border-[#D8CFC0] dark:border-[#3B424B] bg-[#F7F2EA] dark:bg-[#24292F] px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold">Proposal Summary</label>
            <textarea
              rows={2}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Brief overview of the opportunity and key goals..."
              className="w-full rounded-lg border border-[#D8CFC0] dark:border-[#3B424B] bg-[#F7F2EA] dark:bg-[#24292F] px-3 py-2 text-sm"
            />
          </div>

          {error && <p className="text-xs text-[#B60212]">{error}</p>}

          <div className="flex items-center justify-end gap-3 border-t border-[#E2D9CB] dark:border-[#3B424B] pt-4">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-[#4A4E54] dark:text-[#B8B4AC]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#B60212] px-4 py-2 text-xs font-semibold text-white hover:bg-[#96020F]"
            >
              <Plus className="h-4 w-4" />
              <span>Create &amp; Open Q&amp;A</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

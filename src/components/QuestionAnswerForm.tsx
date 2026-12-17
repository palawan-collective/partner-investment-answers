import React, { useState } from 'react';
import { Check, Send } from 'lucide-react';
import type {
  AnswerItem,
  AnswerStatus,
  ImageAttachment,
  LinkAttachment,
  LocationAttachment,
  QuestionItem,
} from '../types/app';
import { formatPhp } from '../lib/format';
import { ANSWER_STATUS_LABELS, calculateQ9Financials } from '../lib/memoryStore';
import { AttachmentComposer } from './AttachmentComposer';

interface QuestionAnswerFormProps {
  question: QuestionItem;
  authorName: string;
  initialAnswer?: AnswerItem;
  onCancel: () => void;
  onSave: (payload: {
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
  }) => void;
}

const Q1_TYPES = ['Restaurant', 'Bar', 'Restaurant & Bar', 'Cafe', 'Beach Club', 'Other'];
const Q1_CUSTOMERS = ['International tourists', 'Domestic tourists', 'Expats', 'Local residents', 'Mixed customers', 'Other'];
const Q1_POSITIONS = ['Budget', 'Mid-range', 'Premium', 'Luxury'];

const Q2_STATUSES = [
  'Available now',
  'Partially available',
  'Committed but not yet transferred',
  'Seeking additional funding',
  'Not yet determined',
];

const Q3_ROLES = [
  'Active operating partner',
  'General manager',
  'Business owner',
  'Investor',
  'Silent partner',
  'Technical or development partner',
  'Other',
];
const Q3_COMMITMENTS = ['Full-time', 'Part-time', 'Advisory', 'Passive'];

const Q4_IDENTIFIED = ['Yes', 'No', 'Exploring options'];
const Q4_PROPERTY_TYPES = ['Closed business', 'Operating business', 'Vacant commercial property', 'Other'];
const Q4_ARRANGEMENTS = ['Business acquisition', 'Lease takeover', 'New lease', 'Property purchase', 'Negotiating', 'Undecided'];

const Q5_CONDITIONS = ['Excellent', 'Good', 'Needs renovation', 'Major renovation', 'Unknown'];
const Q5_ASSETS = ['Kitchen', 'Bar', 'Furniture', 'Equipment', 'Air conditioning', 'Electrical', 'Plumbing', 'Utilities', 'Other'];
const Q5_PERMITS = ['Existing and valid', 'Existing but expired', 'New applications required', 'Unknown'];

const Q6_LEVELS = ['Cosmetic', 'Moderate', 'Major reconstruction', 'Complete fit-out'];
const Q6_REQUIREMENTS = ['Interior design', 'Kitchen', 'Bar', 'Furniture', 'Electrical', 'Plumbing', 'Signage', 'Branding', 'Equipment', 'Other'];

const Q7_MARKETS = ['International tourists', 'Domestic tourists', 'Expats', 'Local residents', 'Mixed'];
const Q7_ADVANTAGES = ['Location', 'Concept', 'Food', 'Drinks', 'Atmosphere', 'Price', 'Service', 'Entertainment', 'Other'];

const Q8_MANAGEMENT = ['Owner-operated', 'Dedicated manager', 'Operating partner', 'Hired management team', 'Other'];
const Q8_STAFF = ['Manager', 'Chef', 'Kitchen staff', 'Bartenders', 'Servers', 'Cleaning staff', 'Other'];

const Q9_CONFIDENCE = ['Estimated', 'Based on experience', 'Based on existing records', 'Not yet calculated'];

const Q10_RUNWAY = ['Under 3 months', '3–6 months', '6–12 months', 'Over 12 months', 'Unknown'];
const Q10_RISKS = ['Funding', 'Property', 'Permits', 'Construction', 'Staffing', 'Seasonality', 'Competition', 'Other'];
const Q10_GOALS = ['Single location', 'Multiple locations', 'Hospitality brand', 'Eventually sell', 'Other'];

const INPUT_CLASS =
  'min-h-[44px] w-full rounded-lg border border-[#D8CFC0] dark:border-[#3B424B] bg-[#F7F2EA]/75 dark:bg-[#24292F] px-3.5 py-2.5 text-base sm:text-sm text-[#151719] dark:text-[#F7F2EA] placeholder:text-[#4A4E54]/60 dark:placeholder:text-[#B8B4AC]/50 focus:border-[#B60212] focus:outline-none';

const NUM_INPUT_CLASS = `${INPUT_CLASS} font-mono-tabular`;

const LABEL_CLASS = 'mb-1.5 block text-xs font-semibold text-[#151719] dark:text-[#F7F2EA]';

function getGridClass(count: number): string {
  if (count === 3) return 'grid-cols-1 min-[420px]:grid-cols-3';
  if (count === 4) return 'grid-cols-2 sm:grid-cols-4';
  return 'grid-cols-2 sm:grid-cols-3';
}

function SingleChoiceChips({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: string[];
  value: string;
  onChange: (val: string) => void;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-[#151719] dark:text-[#F7F2EA]">{label}</span>
        <span className="text-[11px] text-[#4A4E54] dark:text-[#B8B4AC]">Choose one</span>
      </div>
      <div className={`grid gap-2 ${getGridClass(options.length)}`}>
        {options.map((opt) => {
          const active = value === opt;
          return (
            <button
              key={opt}
              type="button"
              onClick={() => onChange(active ? '' : opt)}
              className={`flex min-h-[44px] w-full items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-xs sm:text-[13px] font-medium leading-snug transition-colors ${
                active
                  ? 'border-[#B60212] bg-[#B60212] text-white'
                  : 'border-[#D8CFC0] dark:border-[#3B424B] bg-[#F7F2EA]/70 dark:bg-[#24292F] text-[#151719] dark:text-[#F7F2EA] hover:border-[#B60212]'
              }`}
            >
              <span className="min-w-0">{opt}</span>
              <span
                aria-hidden="true"
                className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                  active
                    ? 'border-white bg-white text-[#B60212]'
                    : 'border-[#4A4E54]/40 dark:border-[#B8B4AC]/40'
                }`}
              >
                {active && <Check className="h-2.5 w-2.5 stroke-[3]" />}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function MultiChoiceChips({
  label,
  options,
  values,
  onToggle,
}: {
  label: string;
  options: string[];
  values: string[];
  onToggle: (val: string) => void;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-[#151719] dark:text-[#F7F2EA]">{label}</span>
        <span className="text-[11px] text-[#4A4E54] dark:text-[#B8B4AC]">Select all that apply</span>
      </div>
      <div className={`grid gap-2 ${getGridClass(options.length)}`}>
        {options.map((opt) => {
          const active = values.includes(opt);
          return (
            <button
              key={opt}
              type="button"
              onClick={() => onToggle(opt)}
              className={`flex min-h-[44px] w-full items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-xs sm:text-[13px] font-medium leading-snug transition-colors ${
                active
                  ? 'border-[#151719] dark:border-[#E7CCB1] bg-[#151719] dark:bg-[#E7CCB1] text-white dark:text-[#151719]'
                  : 'border-[#D8CFC0] dark:border-[#3B424B] bg-[#F7F2EA]/70 dark:bg-[#24292F] text-[#151719] dark:text-[#F7F2EA] hover:border-[#B60212]'
              }`}
            >
              <span className="min-w-0">{opt}</span>
              <span
                aria-hidden="true"
                className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                  active
                    ? 'border-white dark:border-[#151719] bg-white dark:bg-[#151719] text-[#151719] dark:text-[#E7CCB1]'
                    : 'border-[#4A4E54]/40 dark:border-[#B8B4AC]/40'
                }`}
              >
                {active && <Check className="h-2.5 w-2.5 stroke-[3]" />}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export const QuestionAnswerForm: React.FC<QuestionAnswerFormProps> = ({
  question,
  authorName,
  initialAnswer,
  onCancel,
  onSave,
}) => {
  const initText = initialAnswer?.textValues || {};
  const initNum = initialAnswer?.numericValues || {};
  const initSelected = initialAnswer?.selectedOptions || [];

  const pickInitialSingle = (options: string[], fallback = '') =>
    initSelected.find((s) => options.includes(s)) || fallback;
  const pickInitialMulti = (options: string[]) =>
    initSelected.filter((s) => options.includes(s));

  const [status, setStatus] = useState<AnswerStatus>(initialAnswer?.status || 'estimated');
  const [otherText, setOtherText] = useState(initialAnswer?.otherText || '');
  const [notes, setNotes] = useState(initialAnswer?.notes || '');
  const [showNotes, setShowNotes] = useState(Boolean(initialAnswer?.notes));

  const [singleA, setSingleA] = useState<string>(() => {
    if (question.type === 'long_text') return initText.businessType || pickInitialSingle(Q1_TYPES);
    if (question.type === 'capital_php') return initText.capitalStatus || pickInitialSingle(Q2_STATUSES);
    if (question.type === 'participation') return initText.role || pickInitialSingle(Q3_ROLES);
    if (question.type === 'property_takeover') return initText.propertyIdentified || pickInitialSingle(Q4_IDENTIFIED);
    if (question.type === 'property_condition') return initText.condition || pickInitialSingle(Q5_CONDITIONS);
    if (question.type === 'renovation_budget') return initText.renovationLevel || pickInitialSingle(Q6_LEVELS);
    if (question.type === 'operations_team') return initText.managementArrangement || pickInitialSingle(Q8_MANAGEMENT);
    if (question.type === 'financial_projection') return initText.financialConfidence || pickInitialSingle(Q9_CONFIDENCE);
    if (question.type === 'timeline_risks') return initText.operatingRunway || pickInitialSingle(Q10_RUNWAY);
    return '';
  });

  const [singleB, setSingleB] = useState<string>(() => {
    if (question.type === 'long_text') return initText.positioning || pickInitialSingle(Q1_POSITIONS);
    if (question.type === 'participation') return initText.timeCommitment || pickInitialSingle(Q3_COMMITMENTS);
    if (question.type === 'property_takeover') return initText.propertyType || pickInitialSingle(Q4_PROPERTY_TYPES);
    if (question.type === 'property_condition') return initText.permitStatus || pickInitialSingle(Q5_PERMITS);
    if (question.type === 'timeline_risks') return initText.longTermGoal || pickInitialSingle(Q10_GOALS);
    return '';
  });

  const [singleC, setSingleC] = useState<string>(() => {
    if (question.type === 'property_takeover') return initText.takeoverArrangement || pickInitialSingle(Q4_ARRANGEMENTS);
    return '';
  });

  const [multiA, setMultiA] = useState<string[]>(() => {
    if (question.type === 'long_text') return pickInitialMulti(Q1_CUSTOMERS);
    if (question.type === 'property_condition') return pickInitialMulti(Q5_ASSETS);
    if (question.type === 'renovation_budget') return pickInitialMulti(Q6_REQUIREMENTS);
    if (question.type === 'market_position') return pickInitialMulti(Q7_MARKETS);
    if (question.type === 'operations_team') return pickInitialMulti(Q8_STAFF);
    if (question.type === 'timeline_risks') return pickInitialMulti(Q10_RISKS);
    return [];
  });

  const [multiB, setMultiB] = useState<string[]>(() => {
    if (question.type === 'market_position') return pickInitialMulti(Q7_ADVANTAGES);
    return [];
  });

  const [textValues, setTextValues] = useState<Record<string, string>>({ ...initText });
  const [numericValues, setNumericValues] = useState<Record<string, number>>({ ...initNum });

  const [images, setImages] = useState<ImageAttachment[]>(initialAnswer?.images || []);
  const [links, setLinks] = useState<LinkAttachment[]>(initialAnswer?.links || []);
  const [location, setLocation] = useState<LocationAttachment | undefined>(initialAnswer?.location);

  const toggleMultiA = (val: string) =>
    setMultiA((prev) => (prev.includes(val) ? prev.filter((i) => i !== val) : [...prev, val]));
  const toggleMultiB = (val: string) =>
    setMultiB((prev) => (prev.includes(val) ? prev.filter((i) => i !== val) : [...prev, val]));

  const setNum = (key: string, raw: string) => {
    setNumericValues((prev) => {
      const next = { ...prev };
      if (raw.trim() === '') {
        delete next[key];
      } else {
        const parsed = Number(raw);
        if (!Number.isNaN(parsed)) next[key] = parsed;
      }
      return next;
    });
  };

  const setText = (key: string, val: string) =>
    setTextValues((prev) => ({ ...prev, [key]: val }));

  const q9Calc = question.type === 'financial_projection' ? calculateQ9Financials(numericValues) : null;

  const hasOtherSelected =
    singleA === 'Other' ||
    singleB === 'Other' ||
    singleC === 'Other' ||
    multiA.includes('Other') ||
    multiB.includes('Other');

  const handleMarkUnknown = () => {
    setStatus('not_decided');
    if (question.type === 'capital_php') setSingleA('Not yet determined');
    if (question.type === 'property_takeover') {
      setSingleA('No');
      setSingleC('Undecided');
    }
    if (question.type === 'property_condition') {
      setSingleA('Unknown');
      setSingleB('Unknown');
    }
    if (question.type === 'financial_projection') setSingleA('Not yet calculated');
    if (question.type === 'timeline_risks') setSingleA('Unknown');
  };

  const handleSave = () => {
    const selectedOptions = Array.from(
      new Set([singleA, singleB, singleC, ...multiA, ...multiB].filter((v) => Boolean(v)))
    );

    const mergedTexts: Record<string, string> = { ...textValues };
    if (question.type === 'long_text') {
      if (singleA) mergedTexts.businessType = singleA;
      if (singleB) mergedTexts.positioning = singleB;
    } else if (question.type === 'capital_php') {
      if (singleA) mergedTexts.capitalStatus = singleA;
    } else if (question.type === 'participation') {
      if (singleA) mergedTexts.role = singleA;
      if (singleB) mergedTexts.timeCommitment = singleB;
    } else if (question.type === 'property_takeover') {
      if (singleA) mergedTexts.propertyIdentified = singleA;
      if (singleB) mergedTexts.propertyType = singleB;
      if (singleC) mergedTexts.takeoverArrangement = singleC;
    } else if (question.type === 'property_condition') {
      if (singleA) mergedTexts.condition = singleA;
      if (singleB) mergedTexts.permitStatus = singleB;
    } else if (question.type === 'renovation_budget') {
      if (singleA) mergedTexts.renovationLevel = singleA;
    } else if (question.type === 'operations_team') {
      if (singleA) mergedTexts.managementArrangement = singleA;
    } else if (question.type === 'financial_projection') {
      if (singleA) mergedTexts.financialConfidence = singleA;
    } else if (question.type === 'timeline_risks') {
      if (singleA) mergedTexts.operatingRunway = singleA;
      if (singleB) mergedTexts.longTermGoal = singleB;
    }

    const summaryParts: string[] = [];
    if (selectedOptions.length > 0) summaryParts.push(selectedOptions.join(' · '));
    if (otherText.trim()) summaryParts.push(`Other: ${otherText.trim()}`);
    Object.entries(mergedTexts).forEach(([k, v]) => {
      if (
        v.trim() &&
        !['businessType', 'positioning', 'capitalStatus', 'role', 'timeCommitment', 'propertyIdentified', 'propertyType', 'takeoverArrangement', 'condition', 'permitStatus', 'renovationLevel', 'managementArrangement', 'financialConfidence', 'operatingRunway', 'longTermGoal'].includes(k)
      ) {
        summaryParts.push(v.trim());
      }
    });
    if (notes.trim()) summaryParts.push(notes.trim());

    onSave({
      status,
      selectedOptions,
      otherText: otherText.trim(),
      numericValues,
      textValues: mergedTexts,
      notes: notes.trim(),
      body: summaryParts.join('\n') || 'Saved selection.',
      capitalAmountPhp: numericValues.totalAvailableCapitalPhp,
      participationChoice:
        question.type === 'participation' && singleA
          ? `${singleA}${singleB ? ` (${singleB})` : ''}`
          : undefined,
      links,
      location,
      images,
    });
  };

  return (
    <div className="mt-5 border-t-2 border-[#B60212]/30 pt-5 space-y-6">
      {/* Answer Status Selector — Uniform 2x2 Mobile / 4-Col Desktop Grid */}
      <div className="space-y-2.5 border-b border-[#E2D9CB] dark:border-[#3B424B] pb-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold text-[#151719] dark:text-[#F7F2EA]">
            Answer Status
          </span>
          <button
            type="button"
            onClick={handleMarkUnknown}
            className="min-h-[36px] rounded-md border border-[#D8CFC0] dark:border-[#3B424B] px-3 py-1 text-xs font-medium text-[#4A4E54] dark:text-[#B8B4AC] hover:border-[#B60212] hover:text-[#B60212] transition-colors"
          >
            Mark Unknown / Undecided
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {(['confirmed', 'estimated', 'researching', 'not_decided'] as AnswerStatus[]).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatus(st)}
              title={ANSWER_STATUS_LABELS[st].description}
              className={`min-h-[44px] w-full rounded-lg border px-3 py-2 text-center text-xs font-semibold transition-colors ${
                status === st
                  ? 'border-[#B60212] bg-[#B60212] text-white'
                  : 'border-[#D8CFC0] dark:border-[#3B424B] bg-[#F7F2EA]/70 dark:bg-[#24292F] text-[#151719] dark:text-[#F7F2EA] hover:border-[#B60212]'
              }`}
            >
              {ANSWER_STATUS_LABELS[st].label}
            </button>
          ))}
        </div>
      </div>

      {/* Q1: Business Concept */}
      {question.type === 'long_text' && (
        <div className="space-y-5">
          <SingleChoiceChips
            label="Business Type"
            options={Q1_TYPES}
            value={singleA}
            onChange={setSingleA}
          />
          <MultiChoiceChips
            label="Primary Customers"
            options={Q1_CUSTOMERS}
            values={multiA}
            onToggle={toggleMultiA}
          />
          <SingleChoiceChips
            label="Business Positioning"
            options={Q1_POSITIONS}
            value={singleB}
            onChange={setSingleB}
          />

          {singleA && (
            <div className="grid gap-3.5 sm:grid-cols-2 border-t border-[#E2D9CB] dark:border-[#3B424B] pt-4">
              <div className="sm:col-span-2">
                <label className={LABEL_CLASS}>Business Concept Description</label>
                <input
                  type="text"
                  value={textValues.conceptDescription || ''}
                  onChange={(e) => setText('conceptDescription', e.target.value)}
                  placeholder="Short description of the venue atmosphere & concept..."
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>Food &amp; Beverage Offering</label>
                <input
                  type="text"
                  value={textValues.fbOffering || ''}
                  onChange={(e) => setText('fbOffering', e.target.value)}
                  placeholder="e.g. Coastal grill, cocktails, sunset lounge"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>Average Customer Spending (PHP)</label>
                <input
                  type="number"
                  inputMode="decimal"
                  min={0}
                  value={numericValues.averageSpendPhp ?? ''}
                  onChange={(e) => setNum('averageSpendPhp', e.target.value)}
                  placeholder="e.g. 650"
                  className={NUM_INPUT_CLASS}
                />
              </div>
              <div className="sm:col-span-2">
                <label className={LABEL_CLASS}>Target Launch Market</label>
                <input
                  type="text"
                  value={textValues.targetLaunchMarket || ''}
                  onChange={(e) => setText('targetLaunchMarket', e.target.value)}
                  placeholder="e.g. El Nido Town & Corong-Corong"
                  className={INPUT_CLASS}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Q2: Capital Allocated */}
      {question.type === 'capital_php' && (
        <div className="space-y-5">
          <SingleChoiceChips
            label="Capital Status"
            options={Q2_STATUSES}
            value={singleA}
            onChange={setSingleA}
          />
          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4 border-t border-[#E2D9CB] dark:border-[#3B424B] pt-4">
            {[
              { key: 'totalAvailableCapitalPhp', label: 'Total Available Capital (PHP)' },
              { key: 'additionalCapitalRequiredPhp', label: 'Additional Capital Required (PHP)' },
              { key: 'personalSavingsPhp', label: 'Personal Savings (PHP)' },
              { key: 'partnerContributionsPhp', label: 'Partner Contributions (PHP)' },
              { key: 'investorCommitmentsPhp', label: 'Investor Commitments (PHP)' },
              { key: 'loansFinancingPhp', label: 'Loans or Financing (PHP)' },
              { key: 'equipmentAssetsPhp', label: 'Equipment / Existing Assets (PHP)' },
              { key: 'depositsPaidPhp', label: 'Deposits Already Paid (PHP)' },
            ].map((fld) => (
              <div key={fld.key}>
                <label className={LABEL_CLASS}>{fld.label}</label>
                <input
                  type="number"
                  inputMode="decimal"
                  min={0}
                  value={numericValues[fld.key] ?? ''}
                  onChange={(e) => setNum(fld.key, e.target.value)}
                  placeholder="0"
                  className={NUM_INPUT_CLASS}
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Q3: Role & Participation */}
      {question.type === 'participation' && (
        <div className="space-y-5">
          <SingleChoiceChips
            label="Preferred Role"
            options={Q3_ROLES}
            value={singleA}
            onChange={setSingleA}
          />
          <SingleChoiceChips
            label="Time Commitment"
            options={Q3_COMMITMENTS}
            value={singleB}
            onChange={setSingleB}
          />
          {(singleA || singleB) && (
            <div className="grid gap-3.5 sm:grid-cols-2 border-t border-[#E2D9CB] dark:border-[#3B424B] pt-4">
              <div>
                <label className={LABEL_CLASS}>Key Responsibilities</label>
                <input
                  type="text"
                  value={textValues.responsibilities || ''}
                  onChange={(e) => setText('responsibilities', e.target.value)}
                  placeholder="Day-to-day duties you will lead"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>Relevant Experience</label>
                <input
                  type="text"
                  value={textValues.experience || ''}
                  onChange={(e) => setText('experience', e.target.value)}
                  placeholder="Past bars, hospitality, or management work"
                  className={INPUT_CLASS}
                />
              </div>
              <div className="sm:col-span-2">
                <label className={LABEL_CLASS}>
                  Desired Ownership or Equity Expectations (if known)
                </label>
                <input
                  type="text"
                  value={textValues.equityExpectations || ''}
                  onChange={(e) => setText('equityExpectations', e.target.value)}
                  placeholder="e.g. 50/50 split or salary + profit share"
                  className={INPUT_CLASS}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Q4: Property Acquisition & Takeover */}
      {question.type === 'property_takeover' && (
        <div className="space-y-5">
          <SingleChoiceChips
            label="Property Identified?"
            options={Q4_IDENTIFIED}
            value={singleA}
            onChange={setSingleA}
          />
          {singleA && singleA !== 'No' && (
            <>
              <SingleChoiceChips
                label="Property Type"
                options={Q4_PROPERTY_TYPES}
                value={singleB}
                onChange={setSingleB}
              />
              <SingleChoiceChips
                label="Takeover Arrangement"
                options={Q4_ARRANGEMENTS}
                value={singleC}
                onChange={setSingleC}
              />
              <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3 border-t border-[#E2D9CB] dark:border-[#3B424B] pt-4">
                <div>
                  <label className={LABEL_CLASS}>Previous Business Name</label>
                  <input
                    type="text"
                    value={textValues.previousBusinessName || ''}
                    onChange={(e) => setText('previousBusinessName', e.target.value)}
                    placeholder="Closed venue name"
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>Property Location</label>
                  <input
                    type="text"
                    value={textValues.propertyLocation || ''}
                    onChange={(e) => setText('propertyLocation', e.target.value)}
                    placeholder="Street / Barangay, El Nido"
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>Owner or Landlord Details</label>
                  <input
                    type="text"
                    value={textValues.landlordDetails || ''}
                    onChange={(e) => setText('landlordDetails', e.target.value)}
                    placeholder="Contact name / broker"
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>Asking Price / Takeover Fee (PHP)</label>
                  <input
                    type="number"
                    inputMode="decimal"
                    min={0}
                    value={numericValues.askingPriceOrLeasePhp ?? ''}
                    onChange={(e) => setNum('askingPriceOrLeasePhp', e.target.value)}
                    placeholder="0"
                    className={NUM_INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>Monthly Rent (PHP)</label>
                  <input
                    type="number"
                    inputMode="decimal"
                    min={0}
                    value={numericValues.monthlyRentPhp ?? ''}
                    onChange={(e) => setNum('monthlyRentPhp', e.target.value)}
                    placeholder="0"
                    className={NUM_INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>Lease Duration</label>
                  <input
                    type="text"
                    value={textValues.leaseDuration || ''}
                    onChange={(e) => setText('leaseDuration', e.target.value)}
                    placeholder="e.g. 5 years + 5 year renewal"
                    className={INPUT_CLASS}
                  />
                </div>
                <div className="sm:col-span-2 lg:col-span-3">
                  <label className={LABEL_CLASS}>Property or Listing URL</label>
                  <input
                    type="url"
                    value={textValues.listingUrl || ''}
                    onChange={(e) => setText('listingUrl', e.target.value)}
                    placeholder="https://..."
                    className={INPUT_CLASS}
                  />
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* Q5: Property Condition & Due Diligence */}
      {question.type === 'property_condition' && (
        <div className="space-y-5">
          <SingleChoiceChips
            label="Overall Property Condition"
            options={Q5_CONDITIONS}
            value={singleA}
            onChange={setSingleA}
          />
          <MultiChoiceChips
            label="Existing Assets Present"
            options={Q5_ASSETS}
            values={multiA}
            onToggle={toggleMultiA}
          />
          <SingleChoiceChips
            label="Permit Status"
            options={Q5_PERMITS}
            value={singleB}
            onChange={setSingleB}
          />
          <div className="grid gap-3.5 sm:grid-cols-2 border-t border-[#E2D9CB] dark:border-[#3B424B] pt-4">
            <div>
              <label className={LABEL_CLASS}>Outstanding Liabilities</label>
              <input
                type="text"
                value={textValues.outstandingLiabilities || ''}
                onChange={(e) => setText('outstandingLiabilities', e.target.value)}
                placeholder="Unpaid rent, utility arrears, staff obligations"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Structural Issues</label>
              <input
                type="text"
                value={textValues.structuralIssues || ''}
                onChange={(e) => setText('structuralIssues', e.target.value)}
                placeholder="Roofing, drainage, plumbing, electrical load"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Existing Equipment Inventory</label>
              <input
                type="text"
                value={textValues.equipmentInventory || ''}
                onChange={(e) => setText('equipmentInventory', e.target.value)}
                placeholder="Fridges, stoves, POS, tables, chairs"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Ownership or Lease Concerns</label>
              <input
                type="text"
                value={textValues.ownershipConcerns || ''}
                onChange={(e) => setText('ownershipConcerns', e.target.value)}
                placeholder="Title clarity, sublease restrictions, HOA rules"
                className={INPUT_CLASS}
              />
            </div>
          </div>
        </div>
      )}

      {/* Q6: Renovation & Reopening */}
      {question.type === 'renovation_budget' && (
        <div className="space-y-5">
          <SingleChoiceChips
            label="Renovation Level"
            options={Q6_LEVELS}
            value={singleA}
            onChange={setSingleA}
          />
          <MultiChoiceChips
            label="Renovation & Fit-Out Requirements"
            options={Q6_REQUIREMENTS}
            values={multiA}
            onToggle={toggleMultiA}
          />
          <div className="grid gap-3.5 sm:grid-cols-3 border-t border-[#E2D9CB] dark:border-[#3B424B] pt-4">
            <div>
              <label className={LABEL_CLASS}>Estimated Renovation Budget (PHP)</label>
              <input
                type="number"
                inputMode="decimal"
                min={0}
                value={numericValues.renovationBudgetPhp ?? ''}
                onChange={(e) => setNum('renovationBudgetPhp', e.target.value)}
                placeholder="0"
                className={NUM_INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Equipment Budget (PHP)</label>
              <input
                type="number"
                inputMode="decimal"
                min={0}
                value={numericValues.equipmentBudgetPhp ?? ''}
                onChange={(e) => setNum('equipmentBudgetPhp', e.target.value)}
                placeholder="0"
                className={NUM_INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Target Renovation Duration</label>
              <input
                type="text"
                value={textValues.targetDuration || ''}
                onChange={(e) => setText('targetDuration', e.target.value)}
                placeholder="e.g. 8–10 weeks"
                className={INPUT_CLASS}
              />
            </div>
          </div>
        </div>
      )}

      {/* Q7: Market & Competition */}
      {question.type === 'market_position' && (
        <div className="space-y-5">
          <MultiChoiceChips
            label="Target Market"
            options={Q7_MARKETS}
            values={multiA}
            onToggle={toggleMultiA}
          />
          <MultiChoiceChips
            label="Competitive Advantage"
            options={Q7_ADVANTAGES}
            values={multiB}
            onToggle={toggleMultiB}
          />
          <div className="grid gap-3.5 sm:grid-cols-2 border-t border-[#E2D9CB] dark:border-[#3B424B] pt-4">
            <div>
              <label className={LABEL_CLASS}>Known Competitors</label>
              <input
                type="text"
                value={textValues.knownCompetitors || ''}
                onChange={(e) => setText('knownCompetitors', e.target.value)}
                placeholder="Nearby bars & restaurants in El Nido"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Location Advantages</label>
              <input
                type="text"
                value={textValues.locationAdvantages || ''}
                onChange={(e) => setText('locationAdvantages', e.target.value)}
                placeholder="Foot traffic, beach access, parking, sunset view"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Seasonal Considerations</label>
              <input
                type="text"
                value={textValues.seasonalConsiderations || ''}
                onChange={(e) => setText('seasonalConsiderations', e.target.value)}
                placeholder="Amihan peak vs Habagat low-season plan"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Unique Selling Proposition</label>
              <input
                type="text"
                value={textValues.usp || ''}
                onChange={(e) => setText('usp', e.target.value)}
                placeholder="What makes guests pick us over nearby spots"
                className={INPUT_CLASS}
              />
            </div>
          </div>
        </div>
      )}

      {/* Q8: Management & Operations */}
      {question.type === 'operations_team' && (
        <div className="space-y-5">
          <SingleChoiceChips
            label="Management Arrangement"
            options={Q8_MANAGEMENT}
            value={singleA}
            onChange={setSingleA}
          />
          <MultiChoiceChips
            label="Required Staff"
            options={Q8_STAFF}
            values={multiA}
            onToggle={toggleMultiA}
          />
          <div className="grid gap-3.5 sm:grid-cols-2 border-t border-[#E2D9CB] dark:border-[#3B424B] pt-4">
            <div>
              <label className={LABEL_CLASS}>Previous Hospitality Experience</label>
              <input
                type="text"
                value={textValues.hospitalityExperience || ''}
                onChange={(e) => setText('hospitalityExperience', e.target.value)}
                placeholder="Relevant venues managed or launched"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Expected Operating Hours</label>
              <input
                type="text"
                value={textValues.operatingHours || ''}
                onChange={(e) => setText('operatingHours', e.target.value)}
                placeholder="e.g. 8:00 AM – 1:00 AM daily"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Supplier Arrangements</label>
              <input
                type="text"
                value={textValues.suppliers || ''}
                onChange={(e) => setText('suppliers', e.target.value)}
                placeholder="Seafood, produce, beverage distributors in Palawan"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Staffing Estimates &amp; Headcount</label>
              <input
                type="text"
                value={textValues.staffingEstimates || ''}
                onChange={(e) => setText('staffingEstimates', e.target.value)}
                placeholder="e.g. 10 total staff across 2 shifts"
                className={INPUT_CLASS}
              />
            </div>
            <div className="sm:col-span-2">
              <label className={LABEL_CLASS}>Management Responsibilities</label>
              <input
                type="text"
                value={textValues.managementResponsibilities || ''}
                onChange={(e) => setText('managementResponsibilities', e.target.value)}
                placeholder="Who handles inventory, payroll, quality control, and POS reconciliation"
                className={INPUT_CLASS}
              />
            </div>
          </div>
        </div>
      )}

      {/* Q9: Financial Projections & Profitability */}
      {question.type === 'financial_projection' && (
        <div className="space-y-5">
          <SingleChoiceChips
            label="Financial Confidence"
            options={Q9_CONFIDENCE}
            value={singleA}
            onChange={setSingleA}
          />
          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4 border-t border-[#E2D9CB] dark:border-[#3B424B] pt-4">
            {[
              { key: 'monthlyRevenuePhp', label: 'Expected Monthly Revenue (PHP)' },
              { key: 'monthlyRentPhp', label: 'Expected Monthly Rent (PHP)' },
              { key: 'monthlyPayrollPhp', label: 'Expected Payroll (PHP)' },
              { key: 'monthlyInventoryPhp', label: 'Inventory & Supplies (PHP)' },
              { key: 'monthlyUtilitiesPhp', label: 'Utilities (PHP)' },
              { key: 'monthlyMarketingPhp', label: 'Marketing (PHP)' },
              { key: 'monthlyOtherExpensesPhp', label: 'Other Operating Expenses (PHP)' },
              { key: 'expectedNetProfitPhp', label: 'Expected Monthly Net Profit (PHP)' },
            ].map((fld) => (
              <div key={fld.key}>
                <label className={LABEL_CLASS}>{fld.label}</label>
                <input
                  type="number"
                  inputMode="decimal"
                  value={numericValues[fld.key] ?? ''}
                  onChange={(e) => setNum(fld.key, e.target.value)}
                  placeholder="Enter PHP"
                  className={NUM_INPUT_CLASS}
                />
              </div>
            ))}
          </div>

          {q9Calc && q9Calc.calculatedTotalMonthlyCostsPhp !== null && (
            <div className="rounded-lg border border-[#E2D9CB] dark:border-[#3B424B] bg-[#F7F2EA]/75 dark:bg-[#24292F] p-4">
              <p className="text-xs font-semibold text-[#CD7C32] dark:text-[#E7CCB1]">
                Calculated Figures (derived strictly from your entered PHP items above)
              </p>
              <div className="mt-2.5 grid gap-3 sm:grid-cols-3 text-xs">
                <div>
                  <span className="block text-[#4A4E54] dark:text-[#B8B4AC]">
                    Calculated Monthly Operating Costs
                  </span>
                  <span className="font-mono-tabular text-sm font-bold">
                    {formatPhp(q9Calc.calculatedTotalMonthlyCostsPhp)}
                  </span>
                </div>
                <div>
                  <span className="block text-[#4A4E54] dark:text-[#B8B4AC]">
                    Calculated Operating Profit
                  </span>
                  <span className="font-mono-tabular text-sm font-bold text-[#B60212] dark:text-[#E7CCB1]">
                    {q9Calc.calculatedMonthlyProfitPhp !== null
                      ? formatPhp(q9Calc.calculatedMonthlyProfitPhp)
                      : 'Enter revenue to calculate'}
                  </span>
                </div>
                <div>
                  <span className="block text-[#4A4E54] dark:text-[#B8B4AC]">
                    Calculated Break-Even Revenue
                  </span>
                  <span className="font-mono-tabular text-sm font-bold">
                    {q9Calc.calculatedBreakEvenRevenuePhp !== null
                      ? formatPhp(q9Calc.calculatedBreakEvenRevenuePhp)
                      : '—'}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Q10: Timeline, Risks & Long-Term Goals */}
      {question.type === 'timeline_risks' && (
        <div className="space-y-5">
          <div className="grid gap-3.5 sm:grid-cols-3">
            <div>
              <label className={LABEL_CLASS}>Target Takeover Date</label>
              <input
                type="date"
                value={textValues.targetTakeoverDate || ''}
                onChange={(e) => setText('targetTakeoverDate', e.target.value)}
                className={NUM_INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Renovation Completion</label>
              <input
                type="date"
                value={textValues.renovationCompletionDate || ''}
                onChange={(e) => setText('renovationCompletionDate', e.target.value)}
                className={NUM_INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Target Opening Date</label>
              <input
                type="date"
                value={textValues.targetOpeningDate || ''}
                onChange={(e) => setText('targetOpeningDate', e.target.value)}
                className={NUM_INPUT_CLASS}
              />
            </div>
          </div>

          <SingleChoiceChips
            label="Operating Runway"
            options={Q10_RUNWAY}
            value={singleA}
            onChange={setSingleA}
          />
          <MultiChoiceChips
            label="Main Risks"
            options={Q10_RISKS}
            values={multiA}
            onToggle={toggleMultiA}
          />
          <SingleChoiceChips
            label="Long-Term Goals"
            options={Q10_GOALS}
            value={singleB}
            onChange={setSingleB}
          />

          <div className="grid gap-3.5 sm:grid-cols-2 border-t border-[#E2D9CB] dark:border-[#3B424B] pt-4">
            <div>
              <label className={LABEL_CLASS}>Three-Year Vision</label>
              <input
                type="text"
                value={textValues.threeYearVision || ''}
                onChange={(e) => setText('threeYearVision', e.target.value)}
                placeholder="Where this venue should stand in 3 years"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Contingency Plans</label>
              <input
                type="text"
                value={textValues.contingencyPlans || ''}
                onChange={(e) => setText('contingencyPlans', e.target.value)}
                placeholder="Backup reserve or cost-cut triggers"
                className={INPUT_CLASS}
              />
            </div>
            <div className="sm:col-span-2">
              <label className={LABEL_CLASS}>Key Milestones</label>
              <input
                type="text"
                value={textValues.keyMilestones || ''}
                onChange={(e) => setText('keyMilestones', e.target.value)}
                placeholder="Lease signed -> Permits cleared -> Soft launch"
                className={INPUT_CLASS}
              />
            </div>
          </div>
        </div>
      )}

      {/* Progressive Disclosure: Other text field when "Other" is selected */}
      {hasOtherSelected && (
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-[#B60212] dark:text-[#E7CCB1]">
            Specify "Other" Details
          </label>
          <input
            type="text"
            value={otherText}
            onChange={(e) => setOtherText(e.target.value)}
            placeholder="Describe your custom option..."
            className="min-h-[44px] w-full rounded-lg border border-[#B60212]/50 bg-[#F7F2EA]/75 dark:bg-[#24292F] px-3.5 py-2.5 text-base sm:text-sm focus:border-[#B60212] focus:outline-none"
          />
        </div>
      )}

      {/* Optional Add Notes Area */}
      <div>
        {!showNotes ? (
          <button
            type="button"
            onClick={() => setShowNotes(true)}
            className="min-h-[40px] rounded-lg border border-dashed border-[#D8CFC0] dark:border-[#3B424B] px-3.5 py-2 text-xs font-semibold text-[#4A4E54] dark:text-[#B8B4AC] hover:border-[#B60212] hover:text-[#B60212] transition-colors"
          >
            + Add Notes or Explanations
          </button>
        ) : (
          <div>
            <label className={LABEL_CLASS}>Optional Notes &amp; Assumptions</label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Add explanations, assumptions, or context for your partner..."
              className="w-full rounded-lg border border-[#D8CFC0] dark:border-[#3B424B] bg-[#F7F2EA]/75 dark:bg-[#24292F] px-3.5 py-2.5 text-base sm:text-sm focus:border-[#B60212] focus:outline-none"
            />
          </div>
        )}
      </div>

      {/* Media, URL & Location Attachments */}
      <AttachmentComposer
        authorName={authorName}
        images={images}
        onChangeImages={setImages}
        links={links}
        onChangeLinks={setLinks}
        location={location}
        onChangeLocation={setLocation}
      />

      {/* Save / Cancel Bar — Thumb-Friendly Full-Width Mobile Buttons */}
      <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5 border-t border-[#E2D9CB] dark:border-[#3B424B] pt-4">
        <button
          type="button"
          onClick={onCancel}
          className="min-h-[44px] w-full sm:w-auto rounded-lg border border-[#D8CFC0] dark:border-[#3B424B] px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#4A4E54] dark:text-[#B8B4AC] hover:border-[#B60212] transition-colors"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={handleSave}
          className="inline-flex min-h-[48px] w-full sm:w-auto items-center justify-center gap-2 rounded-lg bg-[#B60212] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#96020F] transition-colors"
        >
          <Send className="h-4 w-4" />
          <span>{initialAnswer ? 'Save Revision' : 'Save & Continue'}</span>
        </button>
      </div>
    </div>
  );
};

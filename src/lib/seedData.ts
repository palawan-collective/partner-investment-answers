import type {
  ActivityNotification,
  Proposal,
  UserProfile,
  WorkspaceVaultData,
} from '../types/app';
import { generateVaultId } from './crypto';
import {
  applyHospitalityTemplatePreservingAnswers,
  buildHospitality10Questions,
} from './hospitalityTemplate';

export function createDefaultProfile(overrides?: Partial<UserProfile>): UserProfile {
  return {
    id: 'usr_admin_1',
    name: 'MerQato Admin',
    role: 'Admin',
    email: 'agent@merqato.digital',
    websiteUrl: 'https://merqato.digital/',
    locationLabel: 'Palawan, PH',
    notificationsEnabled: true,
    pushGranted: false,
    currencyPrimary: 'PHP',
    themePreference: 'light',
    storageBackend: 'local-e2ee',
    vaultId: generateVaultId(),
    onboardingCompleted: false,
    createdAt: new Date().toISOString(),
    ...overrides,
  };
}

export function createStarterProposals(adminName: string, ownerUserId = 'usr_admin_1'): Proposal[] {
  const nowIso = new Date().toISOString();
  const hospitality10 = buildHospitality10Questions('elnido');

  return [
    {
      id: 'prop_el_nido_hospitality',
      ownerUserId,
      title: 'El Nido Hospitality Takeover — Junjie & Partners',
      businessType: 'Restaurant & Bar',
      templateKind: 'hospitality_10q',
      summary:
        'Evaluation and reopening plan for a closed bar/restaurant establishment in El Nido, covering property takeover, due diligence, renovation budget, staffing, and PHP profitability.',
      status: 'needs_input',
      targetCapitalPhp: 0,
      allocatedCapitalPhp: 0,
      location: {
        label: 'El Nido, Palawan',
        lat: 11.1956,
        lng: 119.4173,
        sharedAt: nowIso,
      },
      createdBy: adminName,
      createdAt: nowIso,
      updatedAt: nowIso,
      collaborators: [adminName],
      questions: hospitality10,
      partnerExpectations: [],
    },
  ];
}

export function createStarterNotifications(): ActivityNotification[] {
  return [];
}

const MOCK_ANSWER_IDS = new Set(['ans_1', 'ans_2', 'ans_3', 'ans_b2']);
const MOCK_COMMENT_IDS = new Set(['cmt_1']);

/**
 * Purges legacy mock starter proposals/answers ("El Nido Specialty Coffee" and
 * "Bangka Fleet Booking") from saved local vaults while preserving any real
 * user-authored proposals, answers, or comments.
 */
export function sanitizeVaultWithoutMockData(data: WorkspaceVaultData): {
  cleaned: WorkspaceVaultData;
  changed: boolean;
} {
  let changed = false;

  const nonStarterRealProposals: Proposal[] = [];
  let salvagedStarter: Proposal | null = null;
  let emptyStarterPresent = false;

  for (const p of data.proposals) {
    const isLegacyFleetMock =
      p.id === 'prop_bangka_dispatch' ||
      /bangka fleet booking/i.test(p.title);

    if (isLegacyFleetMock) {
      changed = true;
      continue;
    }

    const isLegacyOrSeedStarter =
      p.id === 'prop_palawan_roastery' ||
      p.id === 'prop_el_nido_hospitality' ||
      /specialty coffee|roastery/i.test(p.title);

    if (isLegacyOrSeedStarter) {
      const upgraded =
        p.questions.length < 10 ? applyHospitalityTemplatePreservingAnswers(p) : p;

      const cleanedQuestions = upgraded.questions.map((q) => ({
        ...q,
        answers: q.answers.filter((a) => !MOCK_ANSWER_IDS.has(a.id)),
        comments: q.comments.filter((c) => !MOCK_COMMENT_IDS.has(c.id)),
      }));

      const hadMockItems =
        p.id === 'prop_palawan_roastery' ||
        /specialty coffee|roastery/i.test(p.title) ||
        upgraded.questions.some(
          (q) =>
            q.answers.some((a) => MOCK_ANSWER_IDS.has(a.id)) ||
            q.comments.some((c) => MOCK_COMMENT_IDS.has(c.id))
        );

      if (hadMockItems) {
        changed = true;
      }

      const hasRealContent =
        cleanedQuestions.some((q) => q.answers.length > 0 || q.comments.length > 0) ||
        (upgraded.partnerExpectations?.length || 0) > 0;

      if (hasRealContent) {
        salvagedStarter = {
          ...upgraded,
          id: p.id === 'prop_palawan_roastery' ? 'prop_el_nido_hospitality' : upgraded.id,
          title: /specialty coffee|roastery/i.test(upgraded.title)
            ? 'El Nido Hospitality Takeover — Junjie & Partners'
            : upgraded.title,
          businessType: /coffee|roastery/i.test(upgraded.businessType)
            ? 'Restaurant & Bar'
            : upgraded.businessType,
          summary: /coffee|roastery/i.test(upgraded.summary)
            ? 'Evaluation and reopening plan for a closed bar/restaurant establishment in El Nido, covering property takeover, due diligence, renovation budget, staffing, and PHP profitability.'
            : upgraded.summary,
          questions: cleanedQuestions,
        };
      } else {
        emptyStarterPresent = true;
      }
      continue;
    }

    nonStarterRealProposals.push(p);
  }

  // If the user already has their own real proposal(s) (e.g. "Junjie"),
  // do NOT keep an empty starter duplicate alongside it.
  let finalProposals: Proposal[] = [...nonStarterRealProposals];
  if (salvagedStarter) {
    finalProposals = [salvagedStarter, ...finalProposals];
  } else if (finalProposals.length === 0) {
    finalProposals = createStarterProposals(data.profile.name, data.profile.id);
    changed = true;
  } else if (emptyStarterPresent) {
    changed = true;
  }

  const filteredNotifs = data.notifications.filter(
    (n) => n.id !== 'notif_1' && n.proposalId !== 'prop_bangka_dispatch'
  );
  if (filteredNotifs.length !== data.notifications.length) {
    changed = true;
  }

  return {
    cleaned: changed
      ? {
          ...data,
          proposals: finalProposals,
          notifications: filteredNotifs,
        }
      : data,
    changed,
  };
}

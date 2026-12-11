// src/lib/analysisWorkspaceEngine.ts
// Pure, offline-first state engine for AnalysisWorkspace inside ManhadjiyaView:
// - Organizes methodology cards extracted from exercise texts across 3 BAC SVT stages:
//   1. stage_problem   (تفكيك التعليمة والمشكل العلمي)
//   2. stage_evidence  (استغلال السندات والمعطيات)
//   3. stage_synthesis (الربط والتركيب والاستنتاج)
// - Supports drag-and-drop between tray and stages, within-stage reordering,
//   student reasoning notes, 1-click smart auto-organization, outline composition,
//   and resilient localStorage persistence.

import type {
  DraggableKeywordItem,
  KeywordSelectionType,
} from './textSelectionHighlights';

export type WorkspaceStageId =
  | 'stage_problem'
  | 'stage_evidence'
  | 'stage_synthesis';

export type WorkspaceLocationId = WorkspaceStageId | 'tray';
export type WorkspaceCardCategory = KeywordSelectionType; // 'verb' | 'subject' | 'data' | 'constraint'

export interface WorkspaceStageMeta {
  id: WorkspaceStageId;
  stepNum: number;
  droppableId: string;
  titleAr: string;
  subtitleAr: string;
  emptyHintAr: string;
  recommendedCategories: readonly WorkspaceCardCategory[];
}

export const WORKSPACE_TRAY_DROPPABLE_ID = 'workspace-tray';

export const WORKSPACE_STAGES: readonly WorkspaceStageMeta[] = [
  {
    id: 'stage_problem',
    stepNum: 1,
    droppableId: 'workspace-stage-problem',
    titleAr: 'تفكيك التعليمة والمشكل',
    subtitleAr: 'الأفعال الأدائية، القيود، وصياغة المشكل العلمي',
    emptyHintAr: 'اسحب الأفعال الأدائية والقيود المنهجية هنا لتحديد المطلوب بدقة.',
    recommendedCategories: ['verb', 'constraint'],
  },
  {
    id: 'stage_evidence',
    stepNum: 2,
    droppableId: 'workspace-stage-evidence',
    titleAr: 'استغلال السندات والمعطيات',
    subtitleAr: 'المفاهيم العلمية، القيم التجريبية، ودلالة كل وثيقة',
    emptyHintAr: 'اسحب المفاهيم والسندات والمعطيات المستخرجة من النص هنا.',
    recommendedCategories: ['data', 'subject'],
  },
  {
    id: 'stage_synthesis',
    stepNum: 3,
    droppableId: 'workspace-stage-synthesis',
    titleAr: 'الربط والتركيب والاستنتاج',
    subtitleAr: 'الآلية المفسّرة، الاستنتاج النهائي، والمصادقة على الفرضيات',
    emptyHintAr: 'رتّب هنا أفكار الربط والاستنتاج التي تجيب على المشكل المطروح.',
    recommendedCategories: ['data', 'verb'],
  },
] as const;

export const WORKSPACE_STAGE_MAP: Record<WorkspaceStageId, WorkspaceStageMeta> = {
  stage_problem: WORKSPACE_STAGES[0],
  stage_evidence: WORKSPACE_STAGES[1],
  stage_synthesis: WORKSPACE_STAGES[2],
};

export interface WorkspaceIdeaCard {
  id: string;
  text: string;
  category: WorkspaceCardCategory;
  location: WorkspaceLocationId;
  noteAr: string;
  source: 'extracted' | 'custom';
  createdAtIso: string;
}

export interface AnalysisWorkspaceState {
  titleAr: string;
  cards: WorkspaceIdeaCard[];
  updatedAtIso: string;
}

const DROPPABLE_TO_LOCATION: Record<string, WorkspaceLocationId> = {
  [WORKSPACE_TRAY_DROPPABLE_ID]: 'tray',
  'workspace-stage-problem': 'stage_problem',
  'workspace-stage-evidence': 'stage_evidence',
  'workspace-stage-synthesis': 'stage_synthesis',
};

const VALID_CATEGORIES = new Set<WorkspaceCardCategory>([
  'verb',
  'subject',
  'data',
  'constraint',
]);

const VALID_LOCATIONS = new Set<WorkspaceLocationId>([
  'tray',
  'stage_problem',
  'stage_evidence',
  'stage_synthesis',
]);

export function createEmptyAnalysisWorkspace(
  titleAr = 'مساحة تنظيم أفكار التمرين',
): AnalysisWorkspaceState {
  return {
    titleAr,
    cards: [],
    updatedAtIso: new Date().toISOString(),
  };
}

export function resolveWorkspaceDroppableLocation(
  droppableId: string,
): WorkspaceLocationId | null {
  return DROPPABLE_TO_LOCATION[droppableId] ?? null;
}

export function suggestStageForCategory(
  category: WorkspaceCardCategory,
): WorkspaceStageId {
  if (category === 'verb' || category === 'constraint') {
    return 'stage_problem';
  }
  return 'stage_evidence';
}

function makeCardDedupKey(category: WorkspaceCardCategory, text: string): string {
  return `${category}:${text.trim().replace(/\s+/g, ' ')}`;
}

/**
 * Merges methodology cards extracted from SmartTextHighlighter / exercise texts into the
 * workspace tray without duplicating existing cards or moving cards already organized by the user.
 */
export function syncExtractedKeywordsToWorkspace(
  state: AnalysisWorkspaceState,
  keywords: readonly DraggableKeywordItem[],
  nowMs: number = Date.now(),
): AnalysisWorkspaceState {
  if (keywords.length === 0) return state;

  const existingKeys = new Set(
    state.cards.map((c) => makeCardDedupKey(c.category, c.text)),
  );
  const additions: WorkspaceIdeaCard[] = [];

  keywords.forEach((kw, idx) => {
    const cleanText = kw.text.trim();
    if (!cleanText) return;
    const key = makeCardDedupKey(kw.type, cleanText);
    if (existingKeys.has(key)) return;
    existingKeys.add(key);

    additions.push({
      id: `wsc-${nowMs.toString(36)}-${state.cards.length + additions.length + idx + 1}`,
      text: cleanText,
      category: kw.type,
      location: 'tray',
      noteAr: '',
      source: 'extracted',
      createdAtIso: new Date(nowMs + idx).toISOString(),
    });
  });

  if (additions.length === 0) return state;

  return {
    ...state,
    cards: [...state.cards, ...additions],
    updatedAtIso: new Date(nowMs).toISOString(),
  };
}

/**
 * Adds a custom student idea card (or drops an external keyword) directly into a target location.
 * If an identical card already exists, moves it to the requested location instead of duplicating.
 */
export function upsertWorkspaceCard(
  state: AnalysisWorkspaceState,
  params: {
    text: string;
    category: WorkspaceCardCategory;
    location: WorkspaceLocationId;
    noteAr?: string;
    source?: 'extracted' | 'custom';
    nowMs?: number;
  },
): AnalysisWorkspaceState {
  const cleanText = params.text.trim();
  if (!cleanText) return state;
  const nowMs = params.nowMs ?? Date.now();
  const key = makeCardDedupKey(params.category, cleanText);

  const existing = state.cards.find(
    (c) => makeCardDedupKey(c.category, c.text) === key,
  );
  if (existing) {
    if (
      existing.location === params.location &&
      (params.noteAr === undefined || existing.noteAr === params.noteAr.trim())
    ) {
      return state;
    }
    return {
      ...state,
      cards: state.cards.map((c) =>
        c.id === existing.id
          ? {
              ...c,
              location: params.location,
              noteAr:
                params.noteAr !== undefined ? params.noteAr.trim() : c.noteAr,
            }
          : c,
      ),
      updatedAtIso: new Date(nowMs).toISOString(),
    };
  }

  const nextCard: WorkspaceIdeaCard = {
    id: `wsc-${nowMs.toString(36)}-${state.cards.length + 1}`,
    text: cleanText,
    category: params.category,
    location: params.location,
    noteAr: (params.noteAr ?? '').trim(),
    source: params.source ?? 'custom',
    createdAtIso: new Date(nowMs).toISOString(),
  };

  return {
    ...state,
    cards: [...state.cards, nextCard],
    updatedAtIso: new Date(nowMs).toISOString(),
  };
}

export function moveWorkspaceCard(
  state: AnalysisWorkspaceState,
  cardId: string,
  targetLocation: WorkspaceLocationId,
  nowMs: number = Date.now(),
): AnalysisWorkspaceState {
  const target = state.cards.find((c) => c.id === cardId);
  if (!target || target.location === targetLocation) return state;

  // Move card to the end of the target location while preserving relative order of others
  const withoutTarget = state.cards.filter((c) => c.id !== cardId);
  const moved: WorkspaceIdeaCard = { ...target, location: targetLocation };

  return {
    ...state,
    cards: [...withoutTarget, moved],
    updatedAtIso: new Date(nowMs).toISOString(),
  };
}

export function reorderWorkspaceCardInLocation(
  state: AnalysisWorkspaceState,
  cardId: string,
  direction: 'up' | 'down',
  nowMs: number = Date.now(),
): AnalysisWorkspaceState {
  const target = state.cards.find((c) => c.id === cardId);
  if (!target) return state;

  const sameLocIndices: number[] = [];
  state.cards.forEach((c, idx) => {
    if (c.location === target.location) {
      sameLocIndices.push(idx);
    }
  });

  const posInLoc = sameLocIndices.findIndex(
    (globalIdx) => state.cards[globalIdx].id === cardId,
  );
  if (posInLoc === -1) return state;

  const swapPos = direction === 'up' ? posInLoc - 1 : posInLoc + 1;
  if (swapPos < 0 || swapPos >= sameLocIndices.length) return state;

  const idxA = sameLocIndices[posInLoc];
  const idxB = sameLocIndices[swapPos];
  const nextCards = [...state.cards];
  [nextCards[idxA], nextCards[idxB]] = [nextCards[idxB], nextCards[idxA]];

  return {
    ...state,
    cards: nextCards,
    updatedAtIso: new Date(nowMs).toISOString(),
  };
}

export function updateWorkspaceCardNote(
  state: AnalysisWorkspaceState,
  cardId: string,
  noteAr: string,
  nowMs: number = Date.now(),
): AnalysisWorkspaceState {
  const exists = state.cards.some((c) => c.id === cardId);
  if (!exists) return state;
  return {
    ...state,
    cards: state.cards.map((c) =>
      c.id === cardId ? { ...c, noteAr } : c,
    ),
    updatedAtIso: new Date(nowMs).toISOString(),
  };
}

export function removeWorkspaceCard(
  state: AnalysisWorkspaceState,
  cardId: string,
  nowMs: number = Date.now(),
): AnalysisWorkspaceState {
  const nextCards = state.cards.filter((c) => c.id !== cardId);
  if (nextCards.length === state.cards.length) return state;
  return {
    ...state,
    cards: nextCards,
    updatedAtIso: new Date(nowMs).toISOString(),
  };
}

/**
 * Moves all currently unassigned tray cards into their recommended BAC SVT stage
 * while keeping any cards already arranged by the student intact.
 */
export function autoOrganizeTrayCards(
  state: AnalysisWorkspaceState,
  nowMs: number = Date.now(),
): AnalysisWorkspaceState {
  const hasTrayCards = state.cards.some((c) => c.location === 'tray');
  if (!hasTrayCards) return state;

  return {
    ...state,
    cards: state.cards.map((c) =>
      c.location === 'tray'
        ? { ...c, location: suggestStageForCategory(c.category) }
        : c,
    ),
    updatedAtIso: new Date(nowMs).toISOString(),
  };
}

export function countWorkspaceStats(state: AnalysisWorkspaceState): {
  totalCards: number;
  trayCount: number;
  organizedCount: number;
  byStage: Record<WorkspaceStageId, number>;
} {
  const byStage: Record<WorkspaceStageId, number> = {
    stage_problem: 0,
    stage_evidence: 0,
    stage_synthesis: 0,
  };
  let trayCount = 0;

  for (const card of state.cards) {
    if (card.location === 'tray') {
      trayCount += 1;
    } else {
      byStage[card.location] += 1;
    }
  }

  const organizedCount =
    byStage.stage_problem + byStage.stage_evidence + byStage.stage_synthesis;

  return {
    totalCards: state.cards.length,
    trayCount,
    organizedCount,
    byStage,
  };
}

/**
 * Generates a clean, numbered Arabic BAC methodology plan from all organized cards
 * across the 3 workspace stages (including student notes), ready to copy or push to draft.
 */
export function composeWorkspaceOutlineAr(state: AnalysisWorkspaceState): string {
  const blocks: string[] = [];

  for (const stage of WORKSPACE_STAGES) {
    const cards = state.cards.filter((c) => c.location === stage.id);
    if (cards.length === 0) continue;
    const lines = cards.map((card) => {
      const cleanNote = card.noteAr.trim();
      return cleanNote ? `  - ${card.text} ← ${cleanNote}` : `  - ${card.text}`;
    });
    blocks.push(`${stage.stepNum}. ${stage.titleAr}:\n${lines.join('\n')}`);
  }

  return blocks.join('\n\n');
}

export const ANALYSIS_WORKSPACE_STORAGE_KEY = 'kunz_analysis_workspace_v1';

function sanitizeWorkspaceState(raw: unknown): AnalysisWorkspaceState {
  if (!raw || typeof raw !== 'object') {
    return createEmptyAnalysisWorkspace();
  }
  const obj = raw as Record<string, unknown>;
  const titleAr =
    typeof obj.titleAr === 'string' && obj.titleAr.trim()
      ? obj.titleAr.trim()
      : 'مساحة تنظيم أفكار التمرين';

  const cards: WorkspaceIdeaCard[] = Array.isArray(obj.cards)
    ? obj.cards
        .filter((item): item is WorkspaceIdeaCard => {
          if (!item || typeof item !== 'object') return false;
          const rec = item as Record<string, unknown>;
          return (
            typeof rec.id === 'string' &&
            typeof rec.text === 'string' &&
            rec.text.trim().length > 0 &&
            typeof rec.category === 'string' &&
            VALID_CATEGORIES.has(rec.category as WorkspaceCardCategory) &&
            typeof rec.location === 'string' &&
            VALID_LOCATIONS.has(rec.location as WorkspaceLocationId)
          );
        })
        .map((c) => ({
          id: c.id,
          text: c.text.trim(),
          category: c.category,
          location: c.location,
          noteAr: typeof c.noteAr === 'string' ? c.noteAr : '',
          source: c.source === 'custom' ? 'custom' : 'extracted',
          createdAtIso:
            typeof c.createdAtIso === 'string' && c.createdAtIso.trim()
              ? c.createdAtIso
              : new Date().toISOString(),
        }))
    : [];

  return {
    titleAr,
    cards,
    updatedAtIso:
      typeof obj.updatedAtIso === 'string'
        ? obj.updatedAtIso
        : new Date().toISOString(),
  };
}

export function loadAnalysisWorkspace(
  scopeKey = 'default',
): AnalysisWorkspaceState {
  if (typeof window === 'undefined') return createEmptyAnalysisWorkspace();
  try {
    const raw = window.localStorage.getItem(ANALYSIS_WORKSPACE_STORAGE_KEY);
    if (!raw) return createEmptyAnalysisWorkspace();
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return createEmptyAnalysisWorkspace();
    const scoped = (parsed as Record<string, unknown>)[scopeKey];
    return sanitizeWorkspaceState(scoped);
  } catch {
    return createEmptyAnalysisWorkspace();
  }
}

export function saveAnalysisWorkspace(
  state: AnalysisWorkspaceState,
  scopeKey = 'default',
): void {
  if (typeof window === 'undefined') return;
  try {
    const raw = window.localStorage.getItem(ANALYSIS_WORKSPACE_STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : null;
    const store: Record<string, AnalysisWorkspaceState> =
      parsed && typeof parsed === 'object'
        ? (parsed as Record<string, AnalysisWorkspaceState>)
        : {};
    store[scopeKey] = state;
    window.localStorage.setItem(
      ANALYSIS_WORKSPACE_STORAGE_KEY,
      JSON.stringify(store),
    );
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

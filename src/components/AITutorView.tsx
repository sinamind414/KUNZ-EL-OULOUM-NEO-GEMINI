import { Fragment, useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Send,
  Sparkles,
  AlertCircle,
  Trash2,
  Target,
  Stethoscope,
  Swords,
  ClipboardList,
  Globe2,
  BookOpen,
  Download,
  Pin,
  ChevronDown,
  Search,
  Loader2,
  Volume2,
  VolumeX,
  BarChart3,
} from 'lucide-react';
import { ChatMessage } from '../types';
import { MORCHID_LOGO_URL } from '../data/brandAssets';
import Dictaphone from './Dictaphone';
import {
  computeSmartPreviewBlockCount,
  parseChatMarkdownBlocks,
} from '../utils/chatMarkdown';
import {
  playCaptainReaction,
  unlockCaptainAudioGesture,
  useArabicVoiceOver,
} from '../lib/arabicTts';
import { CAPITAINE_WELCOME_TEXT } from '../lib/ttsKey';

import {
  processStudentInput,
  getDailyMission,
  diagnosticCoach,
  ACTIONS_COACH,
  uniteParTitre,
  premiereLeconDeUnite,
  type TutorRewardDetails,
  type EngineResult,
} from '../smartTutorEngine';
import { useBasesTuteur } from '../data/useBasesTuteur';
import { DOMAINS } from '../data/smartBotData';
import { loadSession, loadSessionAsync, saveSession, resetSession, clearPendingInteractions, type BotSession } from '../utils/sessionManager';
// C9 (2026-11-15) : le moteur lit le glossaire bilingue via le POINTEUR — la
// donnée (143 paires) arrive en import DYNAMIQUE ci-dessous (chunk séparé,
// jamais dans le bundle d'entrée, plafond poidsEntree.verrou).
import { deposerChercheurTermes } from '../data/glossaireRuntime';
// C6 (audit Coach/Capitaine 2026-11-14) : l'historique du chat persiste (50
// derniers messages, épingles jamais évincées), se recherche et s'exporte.
import {
  chargerHistorique,
  chargerHistoriqueAsync,
  persisterHistorique,
  basculerEpingle,
  rechercherHistorique,
  texteExportAr,
  effacerHistorique,
} from '../utils/historiqueChat';
// C7 : « الثقة: 85 % » (lu comme une probabilité) → qualité de correspondance
// قوية/متوسطة/ضعيفة + info-bulle — 0 chiffre présenté comme une probabilité.
import {
  etiquetteCorrespondanceAr,
  INFOBULLE_CORRESPONDANCE_AR,
} from '../utils/qualiteCorrespondance';

import type { ChecklistId } from '../lib/methodoEngine';
import type { UnitId } from '../lib/curriculumEngine';
import type { DomainId, ProgramChapterId } from '../data/nationalProgramData';
import type { ProactiveOpeningGuidance } from '../lib/captainCoachLogic';

interface AITutorViewProps {
  onBackToDashboard?: () => void;
  /** Retour à la rubrique d'origine (sauf si la rubrique est 'chat'). */
  onBackToPreviousTab?: () => void;
  /** Propagation des XP gagnés dans le tutor vers le UserProgress global de l'App.
   *  details (3e paramètre) porte la fin d'activité → journalisation serveur (rec #2 de l'audit). */
  onXPGagné?: (xpGained: number, questionsAnswered: number, details?: TutorRewardDetails) => void;
  /** Point d'entrée contextuel (2026-10-11) : question formulée par la vue d'où
   *  vient l'élève — « اشرح لي هذه الوحدة » dans un cours, « لماذا إجابتي خاطئة؟ »
   *  après une erreur. Elle pré-remplit le champ SANS être envoyée : l'élève la
   *  relit, l'ajuste, puis valide. */
  questionInitiale?: string | null;
  /** Exact caller origine passed from BoutonMorchid for 1-to-1 experiment/activity/unit/exercise lookup. */
  questionOrigine?: string | null;
  /** Appelé une fois la question pré-remplie consommée (App remet à null). */
  onQuestionInitialeConsumed?: () => void;
  /** Audit Capitaine 2026-10-17 (§1) : le raccourci « اشرح <unité> » du
   *  diagnostic ouvre la 1re leçon de l'unité visée via App (mêmes handlers que
   *  مساري), au lieu d'obtenir une réponse libre générique. */
  onOuvrirLeconDuCoach?: (lessonKey: string, kind: 'html' | 'active', unitId: number) => void;
  liveDiagnosticAr?: string;
  /** Automatic opening guidance computed from live curriculumProgress & radar_scores (top 3 weakest skills) */
  proactiveGuidance?: ProactiveOpeningGuidance | null;
  onStartTargetedChecklist?: (checklistId: ChecklistId) => void;
  onOpenLessonChapter?: (domainId: DomainId, chapterId: ProgramChapterId) => void;
  onOpenPracticeUnit?: (unitId: UnitId) => void;
  onOpenStats?: () => void;
  onOpenGoldSummariesTab?: () => void;
}

// Curated 4 highest-impact progression tools (removes redundant diagnostics & navigation clutter).
const JOURNEY_BUTTONS = [
  {
    label: 'مهمة اليوم',
    subtitle: 'خطوة يومية مركّزة',
    icon: Target,
    testId: 'journey-daily-mission',
  },
  {
    label: 'تشخيص مستواي',
    subtitle: 'تحليل نقاط ضعفك',
    icon: Stethoscope,
    testId: 'journey-coach-diagnostic',
  },
  {
    label: 'راجع أخطائي السابقة',
    subtitle: 'تصحيح الفخاخ المتكرّرة',
    icon: ClipboardList,
    testId: 'journey-review-mistakes',
  },
  {
    label: 'تحدي BAC',
    subtitle: 'اختبار بمستوى البكالوريا',
    icon: Swords,
    testId: 'journey-boss-fight',
  },
];

/**
 * L'accueil du CAPITAINE.
 *
 * Ce n'est pas un texte de bienvenue : c'est la première leçon de méthode. Un
 * élève qui débarque n'a pas besoin qu'on lui vante l'outil, il a besoin de
 * savoir quoi faire DANS LA MINUTE. D'où les trois phrases : qui je suis, ce que
 * je ne ferai pas (donner la réponse), et le premier pas minuscule — la règle des
 * 2 minutes d'Atomic Habits appliquée à l'ouverture du chatbot.
 *
 * La règle pédagogique non négociable vient du §4 du cahier des charges :
 * pas de preuve visuelle → pas de validation complète. Le capitaine le dit
 * d'entrée, pour que l'élève ne s'attende pas à une machine à réponses.
 */
export const WELCOME_TEXT = CAPITAINE_WELCOME_TEXT;

const CONCISE_WELCOME_TEXT =
  'أنا **كوتش سينا** — مرشدك في علوم الطبيعة والحياة.\nاكتب سؤالك أو اختر خطوة مباشرةً.';

function buildWelcomeMessage(proactive?: ProactiveOpeningGuidance | null): ChatMessage {
  const ts = new Date().toLocaleTimeString('ar-EG', {
    hour: '2-digit',
    minute: '2-digit',
  });
  if (proactive) {
    return {
      id: `proactive_${proactive.signature}`,
      sender: 'ai',
      text: proactive.shortMessageAr,
      timestamp: ts,
    };
  }
  return {
    id: 'welcome',
    sender: 'ai',
    text: CONCISE_WELCOME_TEXT,
    timestamp: ts,
  };
}

export default function AITutorView({
  onXPGagné,
  questionInitiale,
  questionOrigine,
  onQuestionInitialeConsumed,
  onOuvrirLeconDuCoach,
  onBackToPreviousTab,
  liveDiagnosticAr,
  proactiveGuidance,
  onStartTargetedChecklist,
  onOpenLessonChapter,
  onOpenPracticeUnit,
  onOpenStats,
  onOpenGoldSummariesTab,
}: AITutorViewProps) {
  const [session, setSession] = useState<BotSession>(() => loadSession());
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    const historique = chargerHistorique();
    if (historique.some((m) => m.sender === 'user')) {
      return historique;
    }
    return [buildWelcomeMessage(proactiveGuidance)];
  });
  const [recherche, setRecherche] = useState('');
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toolsOpen, setToolsOpen] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [expandedReplyIds, setExpandedReplyIds] = useState<Record<string, boolean>>({});
  const tts = useArabicVoiceOver();
  // Phases A+B bundle : précharge les bases du tuteur (fetch) au montage — le
  // re-rendu à l'arrivée des données ré-active la recherche dans les leçons et
  // les opuscules + la porte KEO-104 sans toucher au flux du chat.
  // PATCH beta-rc2 Lot 2 : hook complet (erreur + retry) pour la bannière
  // dégradée explicite — jamais un faux « لم أجد » quand une base manque.
  const { pretes: basesPretes, erreur: erreurBases, reessayer: reessayerBases } = useBasesTuteur();

  // C9 (2026-11-15) : porte d'entrée bilingue du chat — le glossaire FR/AR
  // (143 paires ancrées) est chargé EN DYNAMIQUE puis déposé au moteur. Tant
  // que le dépôt n'a pas eu lieu, le moteur répond comme avant (dégradation
  // honnête, jamais un appairage fabriqué).
  useEffect(() => {
    let vivant = true;
    import('../data/glossaireFrAr').then((m) => {
      if (vivant) deposerChercheurTermes(m.termesDansTexte);
    });
    return () => {
      vivant = false;
    };
  }, []);

  const listRef = useRef<HTMLDivElement>(null);

  // Séquenceur d'ids — B7 (audit) : Date.now() seul collide en double-clic rapide.
  const idSeq = useRef(0);
  const nextId = (prefix: string) => `${prefix}_${Date.now()}_${idSeq.current++}`;

  const historyHydratedRef = useRef(false);
  const [isHydrated, setIsHydrated] = useState(false);

  // C6 : chaque changement de messages est persisté (≤ 50, épingles gardées),
  // après hydratation AES-256-GCM pour ne pas écraser l'historique chiffré au montage.
  useEffect(() => {
    if (!historyHydratedRef.current) return;
    persisterHistorique(messages);
  }, [messages]);

  // B1 (audit Morchid) : positionner le HAUT du dernier élément en tête de la zone
  // visible — la question reste à l'écran pendant que la correction se déroule
  // dessous. L'ancien scrollIntoView (fond de chat) poussait la question hors champ.
  // NB : offsetTop est relatif à l'offsetParent → le conteneur est en position:relative.
  // Keep the single opening card synchronized with live radar numbers without stacking extra walls of text
  useEffect(() => {
    if (!proactiveGuidance) return;
    const proactiveId = `proactive_${proactiveGuidance.signature}`;
    setMessages((prev) => {
      const hasUserTurn = prev.some((m) => m.sender === 'user');
      if (hasUserTurn) return prev;
      if (prev.length === 1 && prev[0].id === proactiveId) return prev;
      return [buildWelcomeMessage(proactiveGuidance)];
    });
  }, [proactiveGuidance]);

  useEffect(() => {
    const c = listRef.current;
    if (!c || typeof c.scrollTo !== 'function') return;
    const items = c.querySelectorAll<HTMLElement>('[data-message]');
    const last = items.length ? items[items.length - 1] : null;
    if (last) c.scrollTo({ top: Math.max(0, last.offsetTop - 8), behavior: 'auto' });
  }, [messages, isLoading]);

  // B3 + Web Crypto AES-256-GCM hydration: restore encrypted history & session on mount
  useEffect(() => {
    let active = true;
    const hydrate = async () => {
      const [storedHistory, storedSession] = await Promise.all([
        chargerHistoriqueAsync(),
        loadSessionAsync(),
      ]);
      if (!active) return;

      historyHydratedRef.current = true;

      if (storedHistory.some((m) => m.sender === 'user')) {
        setMessages((prev) => {
          // Never wipe out any user turn already dispatched during mount
          const existingIds = new Set(storedHistory.map((m) => m.id));
          const freshlyAdded = prev.filter(
            (m) =>
              !existingIds.has(m.id) &&
              m.id !== 'welcome' &&
              !m.id.startsWith('proactive_'),
          );
          return freshlyAdded.length > 0
            ? [...storedHistory, ...freshlyAdded]
            : storedHistory;
        });
      }

      if (!storedSession.currentQuiz && !storedSession.boss) {
        setSession(storedSession);
        setIsHydrated(true);
        return;
      }

      const cleaned = clearPendingInteractions(storedSession);
      saveSession(cleaned);
      setSession(cleaned);
      setMessages((prev) => [...prev, {
        id: nextId('ai_ghost'),
        sender: 'ai',
        text: 'ℹ️ وُجد اختبار غير مكتمل من جلسة سابقة — ألغيته حتى لا تُحتسب إجاباتك على أسئلة غير ظاهرة على الشاشة. ابدأ اختباراً جديداً متى شئت.',
        timestamp: new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }),
        action: { quickActions: DOMAINS.map((d) => d.title) },
      }]);
      setIsHydrated(true);
    };
    void hydrate();
    return () => {
      active = false;
    };
  }, []);

  const lastDispatchedInitialRef = useRef<string | null>(null);

  // Contextual entry point (<BoutonMorchid> from QCM, flashcards, experiments, lessons, activities, exercises):
  // Wait strictly until encrypted history & session hydration completes (`isHydrated === true`)
  // so old persisted messages NEVER overwrite the newly dispatched contextual explanation.
  useEffect(() => {
    if (!isHydrated) return;
    const q = questionInitiale?.trim();
    if (!q) {
      lastDispatchedInitialRef.current = null;
      return;
    }
    const sig = `${questionOrigine ?? ''}::${q}`;
    if (lastDispatchedInitialRef.current === sig) return;
    lastDispatchedInitialRef.current = sig;
    onQuestionInitialeConsumed?.();
    void dispatchToEngine(q, undefined, questionOrigine ? { origine: questionOrigine } : undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isHydrated, questionInitiale, questionOrigine]);

  const runEngine = (result: EngineResult) => {
    setSession(result.session);
    saveSession(result.session);
    const aiMsg: ChatMessage = {
      id: nextId('ai'),
      sender: 'ai',
      text: result.action.text,
      timestamp: new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }),
      action: {
        quickActions: result.action.quickActions,
        // B5 : QuizPrompt = { id, question, options } — la correction ne voyage plus dans le payload.
        quiz: result.action.quiz,
        sources: result.action.sources as NonNullable<ChatMessage['action']>['sources'],
        confidence: result.action.confidence,
        reward: result.action.reward,
      },
    };
    setMessages((prev) => [...prev, aiMsg]);
    // Automatic Captain voice reaction whenever a right/wrong quiz verdict bubble appears
    const replyText = result.action.text ?? '';
    if (replyText.includes('✅ إجابة صحيحة')) {
      void playCaptainReaction({
        outcome: 'success',
        dedupeKey: `tutor-ok-${aiMsg.id}`,
      });
    } else if (replyText.includes('❌ إجابة خاطئة')) {
      void playCaptainReaction({
        outcome: 'trap',
        dedupeKey: `tutor-err-${aiMsg.id}`,
      });
    }
    // Propagation XP vers le UserProgress global (badge header + stats).
    // questionsAnswered = 1 seulement quand le moteur clôture un quiz (reward présent).
    // B6 (audit Morchid 2026-09-25) : toute activité TERMINÉE est propagée, même
    // à 0 XP (quiz entièrement raté) — sinon la tentative n'était jamais
    // journalisée dans le suivi enseignant (/api/student/sync). L'incrément XP
    // n'est crédité que si > 0.
    if (result.action.reward) {
      onXPGagné?.(Math.max(0, result.action.reward.xpGained ?? 0), 1, {
        kind: result.action.reward.kind ?? 'quiz',
        score: result.action.reward.score ?? 0,
        total: result.action.reward.total ?? 0,
        domain: result.action.reward.domain ?? '',
      });
    }
  };

  /**
   * B4 (audit Morchid) : sépare l'entrée DU MOTEUR (engineInput) du texte AFFICHÉ
   * dans la bulle de l'élève (displayText). Un clic sur une option envoie la lettre
   * au moteur (contrat parseAnswer) mais affiche « إجابتي : X — <texte> » — la
   * boucle question↔réponse reste lisible à l'écran.
   */
  const dispatchToEngine = async (
    engineInput: string,
    displayText?: string,
    context?: { origine?: string },
  ) => {
    if (!engineInput.trim() || isLoading) return;

    setError(null);
    const userMsg: ChatMessage = {
      id: nextId('user'),
      sender: 'user',
      text: displayText ?? engineInput,
      timestamp: new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })
    };

    setMessages(prev => [...prev, userMsg]);
    // C6 : une question envoyée pendant une recherche referme le filtre — le
    // nouveau fil ne doit pas disparaître sous les yeux de l'élève.
    setRecherche('');
    setInput('');
    setIsLoading(true);

    try {
      // Moteur local offline — UNIQUE source (audit T3 : la route /api/chat
      // n'existe pas côté serveur ; le fetch mort renvoyait 404 à l'élève).
      // Quand le moteur ne sait pas, il le dit honnêtement dans son texte.
      const result = processStudentInput(session, engineInput, context);
      runEngine(result);
    } catch (err: unknown) {
      console.error(err);
      const message = err instanceof Error && err.message ? err.message : null;
      setError(message || "تعذر الحصول على إجابة من كوتش سينا. يرجى إعادة المحاولة.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleSend = (textToSend: string) => dispatchToEngine(textToSend);

  const handleJourneyClick = (label: string) => {
    // B5 (audit Morchid 2026-09-25) : « القائمة الرئيسية » passe par le MOTEUR
    // (et non par resetSession()) — le moteur préserve erreurs, completedBac
    // (anti-farm) et date de mission, ce que resetSession() effaçait.
    if (
      (label === 'افتح الملخصات الذهبية (74)' || label === 'الملخصات الذهبية (74)') &&
      onOpenGoldSummariesTab
    ) {
      onOpenGoldSummariesTab();
      return;
    }

    if (label === 'القائمة الرئيسية') {
      handleSend(label);
      return;
    }

    // Audit Capitaine §1 (2026-10-17) : « المهمة اليومية » (raccourci du
    // diagnostic) rejoint la MÊME route que « مهمة اليوم » — libellés émis et
    // routés via ACTIONS_COACH, plus jamais de texte libre générique.
    if (label === 'مهمة اليوم' || label === ACTIONS_COACH.missionQuotidienne) {
      setIsLoading(true);
      try {
        const userMsg: ChatMessage = {
          id: nextId('user'),
          sender: 'user',
          text: label,
          timestamp: new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }),
        };
        setMessages((prev) => [...prev, userMsg]);
        const result = getDailyMission(session);
        runEngine(result);
      } finally {
        setIsLoading(false);
      }
      return;
    }

    // 2026-10-12 — COACH : même chemin que la mission (réponse du moteur, session
    // conservée), mais le bouton dit ce qu'il fait. Pas de nouveau store : le
    // diagnostic lit le parcours de l'élève.
    if (label === 'تشخيص مستواي' || label === ACTIONS_COACH.actualiserDiagnostic) {
      setIsLoading(true);
      try {
        const userMsg: ChatMessage = {
          id: nextId('user'),
          sender: 'user',
          text: label,
          timestamp: new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }),
        };
        setMessages((prev) => [...prev, userMsg]);
        const diagResult = diagnosticCoach(session);
        if (liveDiagnosticAr) {
          runEngine({
            ...diagResult,
            action: {
              ...diagResult.action,
              text: `${liveDiagnosticAr}\n\n---\n\n${diagResult.action.text}`,
            },
          });
        } else {
          runEngine(diagResult);
        }
      } finally {
        setIsLoading(false);
      }
      return;
    }

    // Audit Capitaine §1 (2026-10-17) : « اشرح <unité> » ne demande PAS un
    // chat générique — il ouvre la 1re leçon de l'unité visée (mêmes handlers
    // que مساري). Le titre est résolu côté moteur (uniteParTitre, même règle
    // que diagnosticCoach) ; à défaut de leçon résoluble → texte libre (ancien
    // comportement, au pire identique à avant).
    if (label.startsWith(ACTIONS_COACH.expliquerUnite) && onOuvrirLeconDuCoach) {
      const unite = uniteParTitre(label);
      const lecon = unite ? premiereLeconDeUnite(unite.unitId) : null;
      if (unite && lecon) {
        setIsLoading(true);
        try {
          const userMsg: ChatMessage = {
            id: nextId('user'),
            sender: 'user',
            text: label,
            timestamp: new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }),
          };
          const ackMsg: ChatMessage = {
            id: nextId('ai'),
            sender: 'ai',
            text: `📖 فتحتُ لك الدرس الأول من الوحدة: ${unite.titre}. اقرأ الشرح فيه، ثم عد إليّ لنتحقق من فهمك بأسئلة سريعة.`,
            timestamp: new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }),
          };
          setMessages((prev) => [...prev, userMsg, ackMsg]);
          onOuvrirLeconDuCoach(lecon.lessonKey, lecon.lessonKind, lecon.unitId);
        } finally {
          setIsLoading(false);
        }
        return;
      }
    }

    // Les autres entrées du parcours passent par le moteur standard :
    // « اختبار تشخيصي » / « تحدي BAC » / « راجع أخطائي السابقة » sont
    // des commandes nativement reconnues par processStudentInput.
    handleSend(label);
  };

  // B4 : la lettre part au moteur, le texte de l'option s'affiche dans la bulle.
  const handleQuizAnswer = (letter: string, optionText: string) => {
    unlockCaptainAudioGesture();
    dispatchToEngine(letter, `إجابتي : ${letter} — ${optionText}`);
  };

  const handleClear = () => {
    tts.stop();
    const fresh = resetSession();
    setSession(fresh);
    setMessages([buildWelcomeMessage(proactiveGuidance)]);
    setRecherche('');
    // C6 : le bouton « مسح المحادثة » vide AUSSI l'historique persisté —
    // sans cela, la conversation effacée revenait au prochain refresh.
    effacerHistorique();
    setError(null);
    setConfirmClear(false);
  };

  // C6 : export TEXTE de la conversation (le PDF exigerait une dépendance
  // binaire incompatible avec l'usage hors ligne — voir historiqueChat.ts).
  const handleExport = () => {
    try {
      const blob = new Blob([texteExportAr(messages)], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `morchid-chat-${new Date().toISOString().slice(0, 10)}.txt`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      // Environnement sans Blob/createObjectURL (tests) : aucun crash, rien d'exporté.
    }
  };

  // 3 short, direct syllabus starters (no wall of verbose sentences)
  const suggestions = [
    'اشرح الاستنساخ باختصار',
    'الفرق بين حلّل وفسّر',
    'دور LT4 في المناعة',
  ];

  const hasConversation = messages.some((m) => m.sender === 'user');

  return (
    /* Hauteur : la vue REMPLIT son conteneur (feuille plein écran sur téléphone,
       carte 88vh sur écran large) sans double bordure ni barre de titre redondante. */
    <div className="flex h-full min-h-0 w-full flex-col overflow-hidden bg-[#ffffff] font-sans sm:rounded-2xl sm:border sm:border-[#e2dabf]/70 sm:shadow-sm">
      {/* PATCH beta-rc2 Lot 2 — Base(s) tuteur indisponible(s) : état dégradé
          explicite + nouvelle tentative (jamais de faux « لم أجد »). */}
      {erreurBases && !basesPretes && (
        <div
          role="alert"
          data-testid="tutor-bases-degraded"
          className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-amber-300/70 bg-amber-50 px-3 py-2.5 sm:px-5 dark:border-amber-500/40 dark:bg-amber-950/30"
        >
          <p className="min-w-0 text-xs font-bold text-amber-950 sm:text-sm dark:text-amber-100">
            قاعدة المعرفة غير متاحة حالياً
            <span className="mt-0.5 block text-xs font-semibold text-amber-800/80 dark:text-amber-200/80">
              {erreurBases}
            </span>
          </p>
          <button
            type="button"
            onClick={reessayerBases}
            data-testid="tutor-bases-retry"
            className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-amber-600 px-3.5 text-xs font-extrabold text-white transition-colors hover:bg-amber-700 dark:bg-amber-500 dark:text-slate-950 dark:hover:bg-amber-400"
          >
            <span>إعادة المحاولة</span>
          </button>
        </div>
      )}
      {/* Utility Bar (Search + Export + Clear) — shown ONLY once a real conversation starts */}
      {hasConversation && (
        <div className="flex shrink-0 items-center gap-1.5 border-b border-[#e2dabf]/60 bg-[#fff9ed]/80 px-2.5 py-1.5 sm:gap-2 sm:px-4 sm:py-2">
          <div className="relative min-w-0 flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#9aa3ad]"
              aria-hidden="true"
            />
            <input
              value={recherche}
              onChange={(e) => setRecherche(e.target.value)}
              placeholder="ابحث في المحادثة…"
              aria-label="ابحث في المحادثة"
              className="w-full min-w-0 rounded-xl border border-[#e2dabf]/70 bg-[#ffffff] py-1.5 pr-8 pl-2.5 text-xs text-[#1f1c0b] placeholder:text-[#9aa3ad] focus:border-[#006d37]/60 focus:outline-none sm:text-sm"
              data-testid="tutor-recherche"
            />
          </div>

          {recherche.trim() !== '' && (
            <span
              className="shrink-0 rounded-lg bg-[#006d37]/10 px-2 py-1 text-[10px] font-extrabold text-[#006d37] tabular-nums"
              data-testid="tutor-recherche-nb"
            >
              {rechercherHistorique(messages, recherche).length} نتيجة
            </span>
          )}

          <button
            type="button"
            onClick={handleExport}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#e2dabf]/60 bg-[#ffffff] text-[#006d37] transition-colors hover:bg-[#006d37]/10 cursor-pointer"
            title="تصدير المحادثة (نص)"
            aria-label="تصدير المحادثة"
            data-testid="tutor-export"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          {confirmClear ? (
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={handleClear}
                data-testid="tutor-clear-confirm"
                className="rounded-lg bg-[#ba1a1a] px-2 py-1 text-[11px] font-extrabold text-white transition-colors hover:bg-[#931313] cursor-pointer"
              >
                تأكيد المسح
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="rounded-lg border border-[#e2dabf] bg-white px-2 py-1 text-[11px] font-bold text-[#506072] hover:bg-stone-50 cursor-pointer"
              >
                إلغاء
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#e2dabf]/60 bg-[#ffffff] text-[#ba1a1a] transition-colors hover:bg-[#ba1a1a]/10 cursor-pointer"
              title="مسح المحادثة"
              aria-label="مسح المحادثة"
              data-testid="tutor-clear-btn"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      )}

      {/* Retour à la rubrique initiale (optionnel) */}
      {onBackToPreviousTab && (
        <button
          type="button"
          onClick={onBackToPreviousTab}
          className="flex w-full shrink-0 items-center justify-center gap-2 border-b border-[#e2dabf]/60 bg-[#fff9ed] px-4 py-2 text-xs font-bold text-[#006d37] transition-colors hover:bg-[#fed65b]/30 cursor-pointer"
        >
          <Globe2 className="h-4 w-4" aria-hidden="true" />
          <span>العودة إلى الدرس</span>
        </button>
      )}

      {/* Messages Scroll Area — strictly overflow-x-hidden so replies never narrow or cause horizontal scroll */}
      <div
        ref={listRef}
        className="relative min-w-0 flex-1 space-y-3 overflow-x-hidden overflow-y-auto bg-[#fdfcf7] px-2.5 py-3 sm:space-y-4 sm:px-5 sm:py-4"
        data-testid="tutor-messages"
      >
        <AnimatePresence initial={false}>
          {(recherche.trim() !== '' ? rechercherHistorique(messages, recherche) : messages).map((msg) => {
            const isUser = msg.sender === 'user';

            if (isUser) {
              return (
                <motion.div
                  key={msg.id}
                  data-message
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="mr-auto w-fit max-w-[88%] min-w-0 space-y-1 sm:max-w-[78%]"
                >
                  <div className="rounded-2xl rounded-tl-sm bg-[#006d37] px-3.5 py-2.5 text-[13.5px] leading-relaxed font-medium text-[#ffffff] shadow-2xs break-words [overflow-wrap:anywhere] sm:text-sm">
                    <div className="space-y-1.5">{renderMarkdownBlocks(msg.text, true)}</div>
                  </div>
                  <span className="block text-left text-[10px] text-[#506072] tabular-nums">
                    {msg.timestamp}
                  </span>
                </motion.div>
              );
            }

            return (
              <motion.div
                key={msg.id}
                data-message
                initial={msg.id.startsWith('proactive_') ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="ml-auto w-full max-w-full min-w-0 space-y-2 sm:max-w-[95%]"
              >
                {/* Full-Width Readable Captain Reply Card */}
                <div className="w-full min-w-0 rounded-2xl border border-[#e2dabf]/80 bg-[#ffffff] px-3.5 py-3 shadow-2xs sm:px-4 sm:py-3.5">
                  {/* Compact Inline Card Header (replaces width-stealing side avatar on mobile) */}
                  <div className="mb-2.5 flex items-center justify-between gap-2 border-b border-[#e2dabf]/45 pb-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <img
                        src={MORCHID_LOGO_URL}
                        alt="شعار كوتش سينا"
                        className="h-6 w-6 shrink-0 rounded-full border border-[#e2dabf]/60 bg-[#ffffff] object-contain p-0.5"
                        referrerPolicy="no-referrer"
                      />
                      <span className="truncate text-xs font-extrabold text-[#006d37]">
                        كوتش سينا
                      </span>
                      {msg.pinned === true && (
                        <span
                          className="shrink-0 rounded-full bg-[#fed65b]/35 px-2 py-0.5 text-[10px] font-bold text-[#944a00]"
                          data-testid="tutor-epingle-badge"
                        >
                          مثبّتة
                        </span>
                      )}
                      {msg.action?.reward && msg.action.reward.xpGained > 0 && (
                        <span
                          className="shrink-0 rounded-full bg-[#006d37]/10 px-2 py-0.5 text-[10px] font-extrabold text-[#006d37]"
                          data-testid="tutor-reward"
                        >
                          +{msg.action.reward.xpGained} XP
                        </span>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      {typeof msg.action?.confidence === 'number' && (
                        <span
                          className="rounded-full bg-[#f3f4f5] px-2 py-0.5 text-[10px] font-bold text-[#506072]"
                          title={INFOBULLE_CORRESPONDANCE_AR}
                          data-testid="tutor-correspondance"
                        >
                          {etiquetteCorrespondanceAr(msg.action.confidence)}
                        </span>
                      )}
                      <span className="text-[10px] font-medium text-[#506072] tabular-nums">
                        {msg.timestamp}
                      </span>
                      <button
                        type="button"
                        onClick={() => setMessages((prev) => basculerEpingle(prev, msg.id))}
                        className={`rounded-lg p-1 transition-colors cursor-pointer ${
                          msg.pinned
                            ? 'bg-[#fed65b]/40 text-[#944a00]'
                            : 'text-[#9aa3ad] hover:bg-[#fed65b]/20 hover:text-[#506072]'
                        }`}
                        title={msg.pinned ? 'إلغاء التثبيت' : 'تثبيت هذه الإجابة'}
                        aria-label={msg.pinned ? 'إلغاء التثبيت' : 'تثبيت هذه الإجابة'}
                        data-testid={`tutor-epingle-${msg.id}`}
                      >
                        <Pin className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  {/* Clean Structured Markdown Body (concise first, expand long replies on demand) */}
                  {(() => {
                    const isOpeningCard =
                      msg.id === 'welcome' || msg.id.startsWith('proactive_');
                    const parsedBlocks = parseChatMarkdownBlocks(msg.text);
                    const previewBlockCount = computeSmartPreviewBlockCount(parsedBlocks);
                    const isLongReply =
                      !isOpeningCard &&
                      msg.text.length > 420 &&
                      previewBlockCount < parsedBlocks.length;
                    const isExpanded = Boolean(expandedReplyIds[msg.id]);
                    return (
                      <div className="min-w-0 space-y-2 text-[13.5px] leading-[1.8] text-[#1f1c0b] break-words [overflow-wrap:anywhere] sm:text-[14px]">
                        {renderMarkdownBlocks(
                          msg.text,
                          false,
                          isLongReply && !isExpanded ? previewBlockCount : undefined,
                        )}
                        {isLongReply && (
                          <button
                            type="button"
                            data-testid={`tutor-expand-reply-${msg.id}`}
                            onClick={() =>
                              setExpandedReplyIds((prev) => ({
                                ...prev,
                                [msg.id]: !prev[msg.id],
                              }))
                            }
                            className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#fff9ed] px-2.5 py-1 text-[11px] font-extrabold text-[#006d37] transition-colors hover:bg-[#fed65b]/35"
                          >
                            <span>
                              {isExpanded ? 'اختصار الإجابة' : 'عرض التفاصيل كاملة'}
                            </span>
                            <ChevronDown
                              className={`h-3.5 w-3.5 transition-transform ${
                                isExpanded ? 'rotate-180' : ''
                              }`}
                              aria-hidden="true"
                            />
                          </button>
                        )}
                      </div>
                    );
                  })()}

                  {/* Interactive Quiz (A/B/C/D) */}
                  {msg.action?.quiz && (() => {
                    const lastQuizMsgId = [...messages]
                      .reverse()
                      .find((m) => m.sender === 'ai' && m.action?.quiz)?.id;
                    const isActiveQuiz = msg.id === lastQuizMsgId;
                    return (
                      <div
                        className="mt-3 space-y-2 border-t border-[#e2dabf]/50 pt-3"
                        data-testid={`tutor-quiz-${msg.action.quiz.id}`}
                      >
                        <p className="text-sm leading-relaxed font-extrabold text-[#1f1c0b] break-words">
                          ❓ {msg.action.quiz.question}
                        </p>
                        <p className="flex items-center gap-1.5 text-xs font-bold text-[#944a00]">
                          <Target className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>{isActiveQuiz ? 'اختر إجابتك:' : 'تمت الإجابة — السؤال الموالي أدناه'}</span>
                        </p>
                        {msg.action.quiz.options.map((opt, oIdx) => (
                          <button
                            key={oIdx}
                            type="button"
                            onClick={() => handleQuizAnswer(['A', 'B', 'C', 'D'][oIdx], opt)}
                            aria-label={`الخيار ${['A', 'B', 'C', 'D'][oIdx]}: ${opt}`}
                            disabled={!isActiveQuiz}
                            className={`flex w-full items-start gap-2.5 rounded-xl border px-3 py-2.5 text-right text-xs leading-relaxed font-bold transition-colors sm:text-[13px] ${
                              isActiveQuiz
                                ? 'border-[#e2dabf] bg-[#fff9ed] text-[#1f1c0b] hover:bg-[#fed65b]/30 cursor-pointer'
                                : 'border-[#e2dabf]/50 bg-[#f3f4f5] text-[#506072] opacity-60 cursor-not-allowed'
                            }`}
                            data-testid={`quiz-option-${oIdx}`}
                          >
                            <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#006d37] text-[10px] font-extrabold text-[#ffffff]">
                              {['A', 'B', 'C', 'D'][oIdx]}
                            </span>
                            <span className="min-w-0 flex-1 break-words">{opt}</span>
                          </button>
                        ))}
                      </div>
                    );
                  })()}

                  {/* Arabic Male Voice-Over TTS Action (shown on substantive explanations, omitted on tiny 2-line greeting) */}
                  {msg.id !== 'welcome' &&
                    !msg.id.startsWith('proactive_') &&
                    (() => {
                      const isThisLoading = tts.isLoading && tts.activeId === msg.id;
                      const isThisPlaying = tts.isPlaying && tts.activeId === msg.id;
                      const isThisError = Boolean(tts.error && tts.errorId === msg.id);
                      const speechPayload = msg.action?.quiz?.question
                        ? `${msg.text}، السؤال: ${msg.action.quiz.question}`
                        : msg.text;
                      return (
                        <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-[#e2dabf]/40 pt-2">
                          <button
                            type="button"
                            data-testid={`tutor-tts-${msg.id}`}
                            onClick={() => void tts.toggle(speechPayload, msg.id)}
                            aria-pressed={isThisPlaying}
                            className={`inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1 text-xs font-extrabold transition-colors ${
                              isThisPlaying
                                ? 'border-rose-300 bg-rose-50 text-rose-800 hover:bg-rose-100'
                                : 'border-[#006d37]/25 bg-[#fff9ed] text-[#006d37] hover:bg-[#fed65b]/30'
                            }`}
                          >
                            {isThisLoading ? (
                              <>
                                <Loader2
                                  className="h-3.5 w-3.5 animate-spin text-[#006d37]"
                                  aria-hidden="true"
                                />
                                <span>جاري تحضير الصوت...</span>
                              </>
                            ) : isThisPlaying ? (
                              <>
                                <VolumeX
                                  className="h-3.5 w-3.5 text-rose-600"
                                  aria-hidden="true"
                                />
                                <span>إيقاف الصوت</span>
                              </>
                            ) : (
                              <>
                                <Volume2
                                  className="h-3.5 w-3.5 text-[#006d37]"
                                  aria-hidden="true"
                                />
                                <span>استمع للتفسير</span>
                              </>
                            )}
                          </button>
                          {isThisError && (
                            <span className="text-[11px] font-bold text-[#ba1a1a]">
                              {tts.error}
                            </span>
                          )}
                        </div>
                      );
                    })()}

                  {/* Sources & Direct Lesson Deep-Link */}
                  {msg.action?.sources && msg.action.sources.length > 0 && (
                    <div
                      className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-[#e2dabf]/45 pt-2.5"
                      data-testid="tutor-sources"
                    >
                      {msg.action.sources.map((src, sIdx) => (
                        <Fragment key={sIdx}>
                          <span
                            key={`${sIdx}-chip`}
                            className={`max-w-full rounded-lg border px-2 py-0.5 text-[10px] leading-snug font-bold break-words ${
                              src.type === 'out_of_scope'
                                ? 'border-[#ba1a1a]/20 bg-[#ffdad6] text-[#ba1a1a]'
                                : 'border-[#e2dabf]/60 bg-[#fff9ed] text-[#506072]'
                            }`}
                          >
                            {SOURCE_LABELS[src.type] || 'المصدر'}: {src.title}
                          </span>
                          {src.type === 'lesson' &&
                            src.lessonKey &&
                            src.lessonKind &&
                            src.unitId != null &&
                            onOuvrirLeconDuCoach && (
                              <button
                                key={`${sIdx}-ouvrir`}
                                type="button"
                                onClick={() =>
                                  onOuvrirLeconDuCoach(src.lessonKey!, src.lessonKind!, src.unitId!)
                                }
                                className="max-w-full rounded-lg border border-teal-700 bg-teal-700 px-2.5 py-1 text-[11px] font-extrabold text-white transition-colors hover:bg-teal-800 cursor-pointer"
                                data-testid={`tutor-ouvrir-lecon-${sIdx}`}
                              >
                                عرض الملخص في الدرس ←
                              </button>
                            )}
                        </Fragment>
                      ))}
                    </div>
                  )}
                </div>

                {/* Live 4-Rubrique Central Guide controlled by Capitaine Coach */}
                {proactiveGuidance && msg.id === `proactive_${proactiveGuidance.signature}` && (
                  <div
                    data-testid="captain-rubrique-guide"
                    className="grid w-full grid-cols-1 gap-1.5 sm:grid-cols-2"
                  >
                    <button
                      type="button"
                      data-testid="captain-guide-manhadjiya"
                      onClick={() => {
                        const target = proactiveGuidance.rubriqueGuide.manhadjiya;
                        if (onStartTargetedChecklist) {
                          onStartTargetedChecklist(target.checklistId);
                        } else {
                          handleSend(`كيف أرفع مستواي في ${target.labelAr}؟`);
                        }
                      }}
                      className="inline-flex min-h-[38px] w-full items-center gap-2 rounded-xl border border-teal-700 bg-teal-700 px-3 py-2 text-right text-xs leading-snug font-extrabold text-white transition-colors hover:bg-teal-800 cursor-pointer"
                    >
                      <Target className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span className="truncate">{proactiveGuidance.rubriqueGuide.manhadjiya.labelAr}</span>
                    </button>

                    <button
                      type="button"
                      data-testid="captain-guide-lessons"
                      onClick={() => {
                        const target = proactiveGuidance.rubriqueGuide.lessons;
                        if (onOpenLessonChapter) {
                          onOpenLessonChapter(target.domainId, target.chapterId);
                        } else {
                          handleSend(`اشرح لي ${target.labelAr}`);
                        }
                      }}
                      className="inline-flex min-h-[38px] w-full items-center gap-2 rounded-xl border border-[#e2dabf] bg-white px-3 py-2 text-right text-xs leading-snug font-extrabold text-[#006d37] transition-colors hover:border-[#006d37]/40 hover:bg-[#fff9ed] cursor-pointer"
                    >
                      <BookOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span className="truncate">{proactiveGuidance.rubriqueGuide.lessons.labelAr}</span>
                    </button>

                    <button
                      type="button"
                      data-testid="captain-guide-taalam"
                      onClick={() => {
                        const target = proactiveGuidance.rubriqueGuide.taalam;
                        if (onOpenPracticeUnit) {
                          onOpenPracticeUnit(target.unitId);
                        } else {
                          handleJourneyClick('تحدي BAC');
                        }
                      }}
                      className="inline-flex min-h-[38px] w-full items-center gap-2 rounded-xl border border-[#e2dabf] bg-white px-3 py-2 text-right text-xs leading-snug font-extrabold text-[#006d37] transition-colors hover:border-[#006d37]/40 hover:bg-[#fff9ed] cursor-pointer"
                    >
                      <Swords className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span className="truncate">{proactiveGuidance.rubriqueGuide.taalam.labelAr}</span>
                    </button>

                    <button
                      type="button"
                      data-testid="captain-guide-takadoumi"
                      onClick={() => {
                        if (onOpenStats) {
                          onOpenStats();
                        } else {
                          handleJourneyClick('تشخيص مستواي');
                        }
                      }}
                      className="inline-flex min-h-[38px] w-full items-center gap-2 rounded-xl border border-[#e2dabf] bg-white px-3 py-2 text-right text-xs leading-snug font-extrabold text-[#006d37] transition-colors hover:border-[#006d37]/40 hover:bg-[#fff9ed] cursor-pointer"
                    >
                      <BarChart3 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span className="truncate">{proactiveGuidance.rubriqueGuide.takadoumi.labelAr}</span>
                    </button>
                  </div>
                )}

                {/* Engine Quick Actions */}
                {msg.action?.quickActions && msg.action.quickActions.length > 0 && (
                  <div className="flex w-full max-w-full flex-wrap gap-1.5" data-testid="tutor-quick-actions">
                    {msg.action.quickActions.map((qa, qIdx) => (
                      <button
                        key={qIdx}
                        type="button"
                        onClick={() => handleJourneyClick(qa)}
                        className="max-w-full whitespace-normal rounded-xl border border-[#e2dabf]/80 bg-[#fff9ed] px-2.5 py-1.5 text-right text-[11px] leading-snug font-bold text-[#006d37] break-words [overflow-wrap:anywhere] transition-colors hover:bg-[#fed65b]/40 cursor-pointer"
                        data-testid={`quick-action-${qIdx}`}
                      >
                        {qa}
                      </button>
                    ))}
                  </div>
                )}
              </motion.div>
            );
          })}
        </AnimatePresence>

        {/* Loading Indicator */}
        {isLoading && (
          <motion.div
            data-message
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="ml-auto inline-flex items-center gap-2 rounded-2xl border border-[#e2dabf]/70 bg-[#ffffff] px-4 py-3 shadow-2xs"
          >
            <img
              src={MORCHID_LOGO_URL}
              alt="شعار كوتش سينا"
              className="h-6 w-6 shrink-0 rounded-full border border-[#e2dabf]/50 bg-[#ffffff] object-contain p-0.5"
              referrerPolicy="no-referrer"
            />
            <div className="flex items-center gap-1.5">
              <span className="h-2 w-2 animate-bounce rounded-full bg-[#006d37] [animation-delay:-0.3s]" />
              <span className="h-2 w-2 animate-bounce rounded-full bg-[#006d37] [animation-delay:-0.15s]" />
              <span className="h-2 w-2 animate-bounce rounded-full bg-[#006d37]" />
            </div>
          </motion.div>
        )}

        {/* Error Notification */}
        {error && (
          <div className="mx-auto flex max-w-md items-center gap-2 rounded-2xl border border-[#ba1a1a]/15 bg-[#ffdad6] p-3 text-xs text-[#ba1a1a]">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="break-words">{error}</span>
          </div>
        )}
      </div>

      {/* Suggestion Chips Box (shown only before first exchange) */}
      {messages.length === 1 && (
        <div className="shrink-0 border-t border-[#e2dabf]/40 bg-[#fff9ed]/50 px-3 py-2.5 sm:px-4">
          <span className="mb-2 flex items-center gap-1 text-[11px] font-bold text-[#506072]">
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#944a00]" aria-hidden="true" />
            <span>أسئلة يمكنك طرحها مباشرةً:</span>
          </span>
          <div className="flex flex-wrap gap-1.5">
            {suggestions.map((sug, sIdx) => (
              <button
                key={sIdx}
                type="button"
                onClick={() => handleSend(sug)}
                className="max-w-full rounded-xl border border-[#e2dabf] bg-[#ffffff] px-2.5 py-1.5 text-right text-[11px] leading-snug font-bold text-[#006d37] transition-colors hover:bg-[#fed65b]/25 hover:text-[#00562b] cursor-pointer"
              >
                {sug}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Focused 4-Tool Progression Drawer (auto-collapses after selecting a tool) */}
      <div className="shrink-0 border-t border-[#e2dabf]/50 bg-[#fff9ed]/60">
        <button
          type="button"
          onClick={() => setToolsOpen((prev) => !prev)}
          aria-expanded={toolsOpen}
          data-testid="tutor-extra-tools-toggle"
          className="flex w-full items-center justify-between gap-3 px-3.5 py-2 text-xs font-extrabold text-[#006d37] transition-colors hover:bg-[#fff9ed] sm:px-4 cursor-pointer"
        >
          <span className="flex items-center gap-2">
            <BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>توجيه الأقسام وأدوات كوتش سينا</span>
          </span>
          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#506072]">
            <span>{toolsOpen ? 'إخفاء' : 'إظهار'}</span>
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform ${toolsOpen ? 'rotate-180' : ''}`}
              aria-hidden="true"
            />
          </span>
        </button>

        {toolsOpen && (
          <div
            data-testid="tutor-extra-tools-grid"
            className="space-y-2 border-t border-[#e2dabf]/40 px-3 py-2.5 sm:px-4"
          >
            {proactiveGuidance && (
              <div
                data-testid="tutor-tools-rubriques-row"
                className="grid grid-cols-2 gap-1.5 sm:grid-cols-4"
              >
                <button
                  type="button"
                  onClick={() => {
                    setToolsOpen(false);
                    const t = proactiveGuidance.rubriqueGuide.lessons;
                    onOpenLessonChapter?.(t.domainId, t.chapterId);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50/70 px-2.5 py-1.5 text-right text-[11px] font-extrabold text-teal-900 transition-colors hover:bg-teal-100 cursor-pointer"
                >
                  <BookOpen className="h-3.5 w-3.5 shrink-0 text-teal-700" aria-hidden="true" />
                  <span className="truncate">{proactiveGuidance.rubriqueGuide.lessons.labelAr}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setToolsOpen(false);
                    onOpenPracticeUnit?.(proactiveGuidance.rubriqueGuide.taalam.unitId);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50/70 px-2.5 py-1.5 text-right text-[11px] font-extrabold text-teal-900 transition-colors hover:bg-teal-100 cursor-pointer"
                >
                  <Swords className="h-3.5 w-3.5 shrink-0 text-teal-700" aria-hidden="true" />
                  <span className="truncate">{proactiveGuidance.rubriqueGuide.taalam.labelAr}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setToolsOpen(false);
                    onStartTargetedChecklist?.(proactiveGuidance.rubriqueGuide.manhadjiya.checklistId);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50/70 px-2.5 py-1.5 text-right text-[11px] font-extrabold text-teal-900 transition-colors hover:bg-teal-100 cursor-pointer"
                >
                  <Target className="h-3.5 w-3.5 shrink-0 text-teal-700" aria-hidden="true" />
                  <span className="truncate">{proactiveGuidance.rubriqueGuide.manhadjiya.labelAr}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setToolsOpen(false);
                    onOpenStats?.();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50/70 px-2.5 py-1.5 text-right text-[11px] font-extrabold text-teal-900 transition-colors hover:bg-teal-100 cursor-pointer"
                >
                  <BarChart3 className="h-3.5 w-3.5 shrink-0 text-teal-700" aria-hidden="true" />
                  <span className="truncate">{proactiveGuidance.rubriqueGuide.takadoumi.labelAr}</span>
                </button>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {JOURNEY_BUTTONS.map(({ label, subtitle, icon: Icon, testId }) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => {
                    setToolsOpen(false);
                    handleJourneyClick(label);
                  }}
                  className="flex items-start gap-2 rounded-xl border border-[#e2dabf] bg-[#ffffff] px-2.5 py-2 text-right transition-colors hover:border-[#006d37]/40 hover:bg-[#fed65b]/25 cursor-pointer"
                  data-testid={testId}
                >
                  <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#006d37]/10 text-[#006d37]">
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[11.5px] leading-tight font-extrabold text-[#006d37]">
                      {label}
                    </span>
                    <span className="mt-0.5 block text-[10px] leading-tight font-medium text-[#506072]">
                      {subtitle}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Compact Input Form Footer */}
      <div className="shrink-0 border-t border-[#e2dabf]/60 bg-[#ffffff] p-2.5 sm:p-3.5">
        <form
          data-testid="tutor-chat-form"
          onSubmit={(e) => {
            e.preventDefault();
            handleSend(input);
          }}
          className="flex items-center gap-2"
        >
          <input
            data-testid="tutor-chat-input"
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleSend(input);
              }
            }}
            placeholder="اكتب سؤالك لكوتش سينا في علوم الطبيعة والحياة..."
            aria-label="حقل السؤال إلى كوتش سينا"
            className="h-11 min-w-0 flex-1 rounded-xl border border-transparent bg-[#f3f4f5] px-3 text-sm text-[#1f1c0b] transition-all placeholder:text-[#506072]/65 focus:border-[#006d37] focus:bg-[#ffffff] focus:outline-none sm:h-12 sm:px-4"
            disabled={isLoading}
          />
          <Dictaphone
            zone="tutor-chat"
            onTranscript={(texte) => setInput((v) => (v.trim() ? `${v.trim()} ${texte}` : texte))}
            disabled={isLoading}
          />
          <button
            type="submit"
            disabled={!input.trim() || isLoading}
            aria-label="إرسال السؤال"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#006d37] text-[#ffffff] transition-colors hover:bg-[#00562b] disabled:opacity-40 sm:h-12 sm:w-12 cursor-pointer"
          >
            <Send className="h-4.5 w-4.5 rotate-180 sm:h-5 sm:w-5" aria-hidden="true" />
          </button>
        </form>
      </div>
    </div>
  );
}

const SOURCE_LABELS: Record<string, string> = {
  internal_card: 'بطاقة معرفة',
  legacy_card: 'بطاقة دراسة',
  book: 'بنك الأسئلة',
  opus: 'الدروس',
  methodology: 'المنهجية',
  guide: 'دليل الدراسة',
  domain: 'مجال',
  quiz: 'اختبار',
  lesson: 'الدرس',
  out_of_scope: 'خارج المقرر',
};

// B6 (audit) : rendu markdown par BLOCS structurés (titres, séparateurs, listes, paragraphes).
export function renderMarkdownBlocks(
  text: string,
  isUser = false,
  maxBlocks?: number,
) {
  const allBlocks = parseChatMarkdownBlocks(text);
  const blocks =
    typeof maxBlocks === 'number' ? allBlocks.slice(0, maxBlocks) : allBlocks;
  return blocks.map((b, i) => {
    if (b.type === 'hr') {
      return (
        <hr
          key={i}
          className={isUser ? 'my-2 border-white/25' : 'my-2.5 border-[#e2dabf]/75'}
        />
      );
    }
    if (b.type === 'heading') {
      return (
        <p
          key={i}
          className={
            isUser
              ? 'pt-0.5 text-[13.5px] font-extrabold sm:text-sm'
              : 'pt-1 text-[13.5px] font-extrabold text-[#00562b] sm:text-sm'
          }
        >
          {renderBoldText(b.text, isUser)}
        </p>
      );
    }
    if (b.type === 'ul') {
      return (
        <ul key={i} className="space-y-1.5 pr-1">
          {b.items.map((it, j) => (
            <li key={j} className="flex items-start gap-2">
              <span
                aria-hidden="true"
                className={`mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full ${
                  isUser ? 'bg-white/80' : 'bg-[#006d37]'
                }`}
              />
              <span className="min-w-0 flex-1">{renderBoldText(it, isUser)}</span>
            </li>
          ))}
        </ul>
      );
    }
    if (b.type === 'ol') {
      return (
        <ol key={i} className="space-y-1.5 pr-1">
          {b.items.map((it, j) => (
            <li key={j} className="flex items-start gap-2">
              <span
                className={`mt-0.5 inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-md px-1 text-[11px] font-extrabold tabular-nums ${
                  isUser ? 'bg-white/20 text-white' : 'bg-[#006d37]/10 text-[#006d37]'
                }`}
              >
                {it.num}
              </span>
              <span className="min-w-0 flex-1">{renderBoldText(it.text, isUser)}</span>
            </li>
          ))}
        </ol>
      );
    }
    return (
      <p key={i} className="leading-[1.85]">
        {renderBoldText(b.text, isUser)}
      </p>
    );
  });
}

function renderBoldText(text: string, isUser = false) {
  const parts = text.split('**');
  return parts.map((part, index) =>
    index % 2 === 1 ? (
      <strong
        key={index}
        className={isUser ? 'font-extrabold' : 'font-extrabold text-[#00562b]'}
      >
        {part}
      </strong>
    ) : (
      part
    ),
  );
}

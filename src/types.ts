export interface QuizQuestion {
  id: number;
  questionText: string;
  options: string[];
  correctAnswerIndex: number;
  explanation: string;
  diagramUrl?: string;
  unitId: number;
  /** 'fillBlank' = question à trou (micro-test S-C4) ; 'qcm' par défaut. */
  kind?: 'qcm' | 'fillBlank';
  /** Réponses acceptées (forme normale) quand kind === 'fillBlank'. */
  acceptedAnswers?: string[];
  /**
   * M3 (audit 8 axes 14/10/2026, « aucun étiquetage de difficulté ») : difficulté
   * d'apprentissage du QCM, dérivée de l'ORIGINE du segment (D1/D2/D3) au moment
   * de la composition du barrel — aucune donnée unitaire ajoutée dans les segments.
   * 1 = أساسي · 2 = متوسط · 3 = متقدم.
   */
  difficulte?: 1 | 2 | 3;
  /**
   * NOTION testée par le QCM (audit externe « claude 5.2 », axe 3 : « QCM sans
   * étiquette de notion : lacunes non détectées automatiquement »).
   * C'est le TITRE ARABE de la figure que le QCM interroge (550/550 QCM ont
   * une figure) — un contenu déjà relu, jamais inventé. Estampé au moment de
   * la composition du barrel, comme `difficulte` (source :
   * src/data/notionsQcm.ts, généré par scripts/build_notions_qcm.ts).
   */
  notion?: string;
}

export interface Unit {
  id: number;
  title: string;
  lessonsCount: number;
  description: string;
  progress: number; // 0 to 100
  isLocked: boolean;
  domain: string;
  lastStudiedTimestamp?: number;
  lastLessonTitle?: string;
}

export interface Flashcard {
  id: string;
  unitId: number;
  question: string;
  answerBullets: string[];
  diagramUrl?: string;
  difficultyState?: 'again' | 'hard' | 'good' | 'easy';
}

export interface DailyGoalConfig {
  type: 'minutes' | 'questions';
  targetMinutes: number;
  targetQuestions: number;
  /** Jour des compteurs affichés (AAAA-MM-JJ local) — pilote la remise à zéro. */
  lastActiveDate: string;
  todayMinutes: number;
  todayQuestions: number;
  streakDays: number;
  completedToday: boolean;
  /**
   * Dernier jour où une ACTIVITÉ a été enregistrée (AAAA-MM-JJ local) — pilote
   * la série de jours (H3, 2026-10-14).
   *
   * Champ distinct de `lastActiveDate` À DESSEIN : `lastActiveDate` est remis à
   * aujourd'hui dès l'OUVERTURE de l'app (sans aucun travail). L'utiliser comme
   * référence de série ferait qu'un élève qui ouvre l'app sans travailler
   * verrait sa série gelée, et qu'une série pourrait se construire sur des
   * ouvertures d'app au lieu de jours de travail.
   *
   * Optionnel pour la compatibilité des données déjà stockées sur les
   * téléphones : une progression sans ce champ redémarre sa série au premier
   * jour réellement travaillé après la mise à jour.
   */
  serieDernierJour?: string;
  /**
   * CUMUL des jours d'étude depuis le premier jour — jamais remis à zéro
   * (14/10/2026, « L'effet cumulé » de Darren Hardy).
   *
   * Champ distinct de `streakDays` À DESSEIN : `streakDays` est la série
   * consécutive, qui retombe à 0 dès qu'un jour est manqué (c'est son rôle). Un
   * élève qui avait travaillé 42 jours et rate une journée voyait alors « 0 »
   * partout — son travail semblait effacé. Ce champ-là ne redescend jamais.
   *
   * Optionnel : les progressions déjà stockées n'ont pas ce compteur. Elles
   * repartent de 0 (on n'invente pas un cumul rétroactif) et le compteur se
   * remplit à partir de la première activité suivante.
   */
  joursActifsTotal?: number;
  history?: {
    date: string;
    target: number;
    achieved: number;
    type: 'minutes' | 'questions';
    completed: boolean;
  }[];
}

export interface UserProgress {
  xp: number;
  streak: number;
  completedUnits: number[];
  completedQuestionsCount: number;
  studyMinutes: number;
  dailyGoals?: DailyGoalConfig;
  flashcardStats: {
    again: number;
    hard: number;
    good: number;
    easy: number;
  };
  quizScoreHistory: {
    date: string;
    score: number;
    total: number;
    unitTitle: string;
    /** Audit Capitaine §2 : provenance de la note — 'jalon' (QCM d'unité,
     *  défaut historique) ou 'livre' (chapitre de اختبار الكتاب). */
    source?: 'jalon' | 'livre';
    /** Uniquement source='livre' : chapitre du livre évalué. */
    chapitre?: number;
  }[];
}

export interface ChatMessage {
  id: string;
  sender: 'user' | 'ai';
  text: string;
  timestamp: string;
  /** Charge complète du moteur (quickActions, quiz, sources, reward) pour le rendu riche. */
  action?: {
    quickActions?: string[];
    quiz?: {
      id: string;
      question: string;
      options: string[];
    };
    sources?: {
      type: string;
      title: string;
      /** T5 (audit tuteur 2026-11-07) : deep-link « عرض الدرس complet » — renseignés
       *  quand la source est un chunk de leçon (type 'lesson'). */
      lessonKey?: string;
      lessonKind?: 'html' | 'active';
      unitId?: number;
    }[];
    confidence?: number;
    reward?: {
      xpGained: number;
      /** Nature de l'activité terminée (journalisation serveur). */
      kind?: 'quiz' | 'mission';
      score?: number;
      total?: number;
      /** Titre du domaine — part dans la file /api/student/sync. */
      domain?: string;
    };
  };
  /** C6 (2026-11-15) : réponse épinglée par l'élève (persistée, jamais évincée
   *  par la borne 50 de l'historique). Absent tant que non épinglé. */
  pinned?: boolean;
}

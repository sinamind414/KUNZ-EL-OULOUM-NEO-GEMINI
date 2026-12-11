// Dictaphone.tsx — le micro qui écrit (demande utilisateur 2026-10-16 :
// « ajouter microphone pour dicter et écrire le texte quand l'élève clique »).
//
// Technologie, par ordre de préférence :
//   1. MOTEUR NATIF (APK Android) — plugin `SpeechToText` : reconnaissance
//      SUR APPAREIL via le moteur du système, donc HORS LIGNE (rien ne
//      quitte le téléphone). C'est le seul moteur qui fonctionne dans la
//      WebView Android, où la Web Speech API n'existe pas (le bouton restait
//      désactivé sur l'APK) — cf. src/lib/microphone.ts.
//   2. Web Speech API du navigateur (Chrome, Edge, Android Chrome) — utile
//      sur le web ; selon le navigateur, la dictée peut exiger le réseau.
//
// CONTRAT avec les champs :
//   Seuls les textes FINAUX sont poussés via onTranscript (jamais les
//   fragments provisoires) — l'appelant colle le texte à la fin de son champ.
//   Un champ qui tremble à chaque syllabe est inutilisable pour réviser.
//
// Langue : ar-SA par défaut (فصحى — règle AGENTS n° 5 : jamais de dialecte ;
// c'est aussi la locale arabe la mieux couverte par les moteurs de dictée).
// Prop `lang` disponible si un jour une variante est justifiée.

import { useEffect, useRef, useState } from 'react';
import { Mic, MicOff } from 'lucide-react';
import {
  demarrerDicteeNative,
  moteurNatifDisponible,
  type SessionDicteeNative,
} from '../lib/microphone';

export interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string }; length: number }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
}

/** Moteur natif du navigateur, ou null si la dictée n'est pas supportée. */
export function moteurDeDictee(): (new () => SpeechRecognitionLike) | null {
  const w = window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown };
  return (w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null) as
    | (new () => SpeechRecognitionLike)
    | null;
}

interface DictaphoneProps {
  /** Colle le texte FINAL dicté — l'appelant l'ajoute à la fin de son champ. */
  onTranscript: (texte: string) => void;
  /** Identifiant unique de la zone (testids `dictaphone-${zone}` / `-vivant`). */
  zone: string;
  /** Locale de reconnaissance — défaut ar-SA (فصحى). */
  lang?: string;
  /** Champ verrouillé (réponse déjà validée, examen soumis…) → micro muet. */
  disabled?: boolean;
}

export default function Dictaphone({ onTranscript, zone, lang = 'ar-SA', disabled }: DictaphoneProps) {
  const [ecoute, setEcoute] = useState(false);
  const [messageAr, setMessageAr] = useState<string | null>(null);
  const recRef = useRef<SpeechRecognitionLike | null>(null);
  const nativeSessionRef = useRef<SessionDicteeNative | null>(null);
  const nativeTimeoutRef = useRef<number | null>(null);
  // La référence au callback vit TOUJOURS à jour : le moteur instancié au
  // clic appelle la closure du dernier rendu, jamais une vieille props.
  const cbRef = useRef(onTranscript);
  cbRef.current = onTranscript;

  // MOTEUR NATIF (APK) : la WebView Android n'a pas de Web Speech API, mais
  // le plugin maison donne la reconnaissance SUR APPAREIL (hors ligne).
  const [natifDispo, setNatifDispo] = useState(false);
  useEffect(() => {
    let vivant = true;
    void moteurNatifDisponible().then((info) => {
      if (vivant) setNatifDispo(Boolean(info));
    });
    return () => {
      vivant = false;
    };
  }, []);

  const supporteWeb = moteurDeDictee() != null;
  const supporte = supporteWeb || natifDispo;

  // Déplacement / démontage pendant l'écoute → on coupe, pas de micro resté
  // ouvert à l'insu de l'élève.
  useEffect(
    () => () => {
      if (nativeTimeoutRef.current !== null) {
        window.clearTimeout(nativeTimeoutRef.current);
        nativeTimeoutRef.current = null;
      }
      void nativeSessionRef.current?.cancel();
      nativeSessionRef.current = null;
      recRef.current?.abort();
    },
    [],
  );

  const stopNativeSession = async () => {
    if (nativeTimeoutRef.current !== null) {
      window.clearTimeout(nativeTimeoutRef.current);
      nativeTimeoutRef.current = null;
    }
    const session = nativeSessionRef.current;
    nativeSessionRef.current = null;
    if (!session) {
      setEcoute(false);
      return;
    }
    const resultat = await session.stop();
    setEcoute(false);
    if (resultat.texte) {
      cbRef.current(resultat.texte);
    } else if (resultat.message) {
      setMessageAr(resultat.message);
    }
  };

  const basculer = async () => {
    if (ecoute) {
      if (nativeSessionRef.current) {
        await stopNativeSession();
        return;
      }
      recRef.current?.stop();
      // Retour visuel immédiat (le moteur confirmera via onend/onerror).
      setEcoute(false);
      return;
    }
    setMessageAr(null);

    // 1) MOTEUR NATIF (APK) — prioritaire : hors ligne, dans l'appareil.
    if (natifDispo) {
      setEcoute(true);
      const { session, message } = await demarrerDicteeNative(lang.split('-')[0] ?? 'ar');
      if (!session) {
        setEcoute(false);
        if (message) setMessageAr(message);
        return;
      }
      nativeSessionRef.current = session;
      // Arrêt de sécurité automatique après 25 s si l'élève oublie de cliquer
      nativeTimeoutRef.current = window.setTimeout(() => {
        void stopNativeSession();
      }, 25_000);
      return;
    }

    // 2) Web Speech API (navigateur) — comportement historique inchangé.
    const Moteur = moteurDeDictee();
    if (!Moteur) return;
    const rec = new Moteur();
    rec.lang = lang;
    rec.continuous = true;
    rec.interimResults = true;
    rec.onresult = (e) => {
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal && r[0].transcript.trim()) cbRef.current(r[0].transcript.trim());
      }
    };
    rec.onerror = (e) => {
      setMessageAr(
        e.error === 'not-allowed'
          ? 'الميكروفون مرفوض — اسمح به من إعدادات المتصفح ثم أعد المحاولة'
          : 'تعذّر الاستماع — تحقّق من الاتصال ثم أعد المحاولة',
      );
      setEcoute(false);
      recRef.current = null;
    };
    rec.onend = () => {
      setEcoute(false);
    };
    recRef.current = rec;
    setMessageAr(null);
    setEcoute(true);
    try {
      rec.start();
    } catch {
      // start() jetant déjà si démarré (double-clic rapide) : état cohérent.
      setEcoute(false);
    }
  };

  return (
    <div className="inline-flex flex-col items-start gap-1">
      <button
        type="button"
        data-testid={`dictaphone-${zone}`}
        onClick={basculer}
        disabled={disabled || !supporte}
        aria-pressed={ecoute}
        title={
          !supporte
            ? 'الإملاء الصوتي غير متاح هنا — اكتب إجابتك (على الهاتف: أندرويد 12 أو أحدث مع حزمة اللغة العربية)'
            : ecoute
              ? 'إسماع… انقر للإيقاف'
              : 'انقر ثم امل — تُكتب كلماتك في الحقل مباشرة'
        }
        aria-label={
          !supporte
            ? 'الإملاء الصوتي غير متاح على هذا الجهاز'
            : ecoute
              ? 'إيقاف الإملاء الصوتي'
              : 'بدء الإملاء الصوتي'
        }
        className={`relative inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border transition-all cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 ${
          ecoute
            ? 'border-[#ba1a1a]/40 bg-[#ba1a1a]/10 text-[#ba1a1a] animate-pulse'
            : 'border-[#e2dabf]/60 bg-[#fff9ed] text-[#006d37] hover:border-[#006d37]/40 dark:bg-[#1f2622] dark:border-emerald-900/40 dark:text-emerald-300'
        }`}
      >
        {supporte ? <Mic className="h-5 w-5" /> : <MicOff className="h-5 w-5" />}
        {ecoute && <span className="absolute -top-1 -left-1 h-2.5 w-2.5 rounded-full bg-[#ba1a1a] animate-ping" />}
      </button>
      {ecoute && (
        <span data-testid={`dictaphone-${zone}-vivant`} className="text-[10px] font-bold text-[#006d37] dark:text-emerald-300">
          استمع…
        </span>
      )}
      {messageAr && <span className="text-[10px] font-bold text-[#ba1a1a]">{messageAr}</span>}
    </div>
  );
}

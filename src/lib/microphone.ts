// src/lib/microphone.ts — MOTEUR NATIF DE DICTÉE (APK Android, hors ligne)
//
// POURQUOI CE FICHIER EXISTE
// La Web Speech API du navigateur (`webkitSpeechRecognition`) :
//   · n'existe PAS dans la WebView Android → sur l'APK, le bouton « micro »
//     de la leçon interactive et de l'épreuve était DÉSACTIVÉ (constat du
//     propriétaire sur le téléphone) ;
//   · sur Chrome, elle envoie l'audio aux serveurs de Google → contredit la
//     promesse « en mode invité, rien ne quitte votre téléphone ».
//
// Un plugin NATIF (android/app/src/main/java/…/speech/SpeechToTextPlugin.java)
// utilise le moteur du système EN MODE SUR APPAREIL : la reconnaissance
// tourne dans le téléphone, AUCUN réseau n'est utilisé, aucune donnée ne
// sort. Ce module l'interroge ; `Dictaphone.tsx` garde son chemin navigateur
// inchangé et ne bascule sur le natif que si le plugin répond.
//
// AUCUNE REQUÊTE RÉSEAU N'EST EMISE PAR CE MODULE.

/** Réponse du plugin natif. */
export interface InfoMoteurNatif {
  /** Un moteur de reconnaissance sur l'appareil est-il utilisable ? */
  available: boolean;
  /** La reconnaissance se fait-elle dans l'appareil (hors ligne) ? */
  surAppareil: boolean;
  /** Locale proposée par le système (ar par défaut). */
  langue?: string;
}

export interface ResultatMicro {
  /** Texte dicté (vide si rien n'a été dit). */
  texte: string;
  /** Message d'explication (arabe) en cas d'échec, sinon null. */
  message: string | null;
}

/** Interface du plugin natif (miroir de SpeechToTextPlugin.java). */
export interface PluginNatif {
  isAvailable(): Promise<InfoMoteurNatif>;
  start(options: { langue: string }): Promise<void>;
  stop(): Promise<{ texte: string }>;
  cancel(): Promise<void>;
  addListener?(evenement: string, cb: (e: { texte: string }) => void): void;
  removeAllListeners?(evenement: string): Promise<void>;
}

const EVENEMENT_PARTIEL = 'partiel';

/**
 * Instance du plugin natif, ou null s'il est absent (web, ou APK sans le
 * plugin). Le module `@capacitor/core` est importé DYNAMIQUEQUEMENT : il ne
 * doit pas entrer dans le bundle web.
 */
export async function moteurNatif(): Promise<PluginNatif | null> {
  try {
    const cap = (
      globalThis as unknown as {
        Capacitor?: {
          Plugins?: Record<string, unknown>;
          registerPlugin?: <T>(name: string) => T;
        };
      }
    ).Capacitor;
    if (!cap) return null;
    const candidat = cap.Plugins?.SpeechToText as PluginNatif | undefined;
    if (candidat && typeof candidat.isAvailable === 'function') return candidat;
    if (typeof cap.registerPlugin === 'function') {
      const proxy = cap.registerPlugin<PluginNatif>('SpeechToText');
      await proxy.isAvailable();
      return proxy;
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Le moteur natif est-il utilisable (reconnaissance SUR APPAREIL) ?
 * Renvoie null quand le plugin est absent ou quand la reconnaissance
 * hors ligne n'est pas possible sur cet appareil.
 */
export async function moteurNatifDisponible(): Promise<InfoMoteurNatif | null> {
  const natif = await moteurNatif();
  if (!natif) return null;
  try {
    const info = await natif.isAvailable();
    if (info?.available) return info;
    return null;
  } catch {
    return null;
  }
}

export interface SessionDicteeNative {
  stop: () => Promise<ResultatMicro>;
  cancel: () => Promise<void>;
}

/**
 * Démarre une session d'écoute native (APK Android) et renvoie un contrôleur
 * explicite pour arrêter ou annuler l'écoute à la demande de l'élève, avec
 * nettoyage garanti des écouteurs natifs.
 */
export async function demarrerDicteeNative(
  langue = 'ar',
  surPartiel?: (texte: string) => void,
): Promise<{ session: SessionDicteeNative | null; message: string | null }> {
  const natif = await moteurNatif();
  if (!natif) {
    return { session: null, message: 'الإملاء الصوتي على الجهاز غير متاح هنا' };
  }

  try {
    const info = await natif.isAvailable();
    if (!info?.available) {
      return {
        session: null,
        message:
          'التعرّف على الكلام غير متاح على هذا الجهاز دون اتصال — اكتب إجابتك بدلًا من ذلك',
      };
    }

    if (natif.addListener) {
      natif.addListener(EVENEMENT_PARTIEL, (e) => {
        if (e?.texte) surPartiel?.(e.texte);
      });
    }

    await natif.start({ langue });

    let closed = false;
    const cleanupListeners = async () => {
      try {
        if (natif.removeAllListeners) {
          await natif.removeAllListeners(EVENEMENT_PARTIEL);
        }
      } catch {
        // Ignore cleanup errors
      }
    };

    const session: SessionDicteeNative = {
      stop: async () => {
        if (closed) return { texte: '', message: null };
        closed = true;
        try {
          const final = await natif.stop();
          return { texte: (final?.texte ?? '').trim(), message: null };
        } catch (err) {
          const message = err instanceof Error && err.message ? err.message : null;
          return { texte: '', message: message ?? 'تعذّر إنهاء الاستماع' };
        } finally {
          await cleanupListeners();
        }
      },
      cancel: async () => {
        if (closed) return;
        closed = true;
        try {
          await natif.cancel();
        } catch {
          // Ignore cancel error
        } finally {
          await cleanupListeners();
        }
      },
    };

    return { session, message: null };
  } catch (err) {
    try {
      if (natif.removeAllListeners) {
        await natif.removeAllListeners(EVENEMENT_PARTIEL);
      }
    } catch {
      // Ignore
    }
    const message = err instanceof Error && err.message ? err.message : null;
    return { session: null, message: message ?? 'تعذّر الاستماع' };
  }
}

/**
 * Compatibilité : lance une écoute native bornée dans le temps (par défaut 15 s)
 * si l'appelant ne pilote pas l'arrêt manuel.
 */
export async function dicterNatif(
  langue = 'ar',
  surPartiel?: (texte: string) => void,
  dureeMaxMs = 15_000,
): Promise<ResultatMicro> {
  const { session, message } = await demarrerDicteeNative(langue, surPartiel);
  if (!session) {
    return { texte: '', message };
  }
  await new Promise((resolve) => setTimeout(resolve, Math.max(500, dureeMaxMs)));
  return session.stop();
}

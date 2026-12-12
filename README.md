# كنز العلوم (Kunz El Ouloum)

Application de révision SVT (علوم الطبيعة والحياة) pour le Baccalauréat algérien (3AS **علوم تجريبية** et **رياضيات**). Interface 100 % arabe, droite-à-gauche, installable en **PWA hors ligne** (Workbox + cache audio paresseux).

- **Accès gratuit sans publicité** : unités `u1`, `u2`, `u3` du Domaine 1 (التخصص الوظيفي للبروتينات), méthodologie, flashcards et exercices associés.
- **Abonnement annuel (890 DA)** : débloque les unités `u4` (المناعة), `u5` (الاتصال العصبي) ainsi que les Domaines 2 (التحولات الطاقوية) et 3 (التكتونية العامة) jusqu'au 30 juin de la session BAC, avec activation par reçu BaridiMob / CCP / Edahabia ou code d'activation. Paiement unique (d'une seule fois) pour toute la saison — pas de mensualité.

### Disponibilité hors ligne — APK vs PWA

La disponibilité hors ligne ne se comporte pas tout à fait de la même façon selon la forme de l'installation, et l'interface annonce désormais l'état réel du cache au lieu d'afficher un « 100 % prêt » :

- **APK Android (ressources embarquées)** : les textes, les bases JSON du tuteur et les 555 clips MP3 du capitaine sont **embarqués dans le paquet**. Ils sont donc disponibles **dès la toute première ouverture**, sans aucun téléchargement préalable — y compris en mode avion.
- **PWA (installée depuis le navigateur)** : le Service Worker et le cache IndexedDB se **remplissent au premier lancement**. Les ressources déjà mises en cache sont disponibles hors ligne immédiatement, mais les clips non encore consultés nécessitent une première connexion. L'indicateur d'état hors ligne affiche le **pourcentage réel** de ressources mises en cache, l'état « stockage partiel » avec le **nombre d'échecs**, et un bouton **« إعادة المحاولة »** (Réessayer) au lieu d'annoncer un « 100 % prêt » fictif.

En cas de coupure réseau, l'application démarre normalement en mode hors ligne : le coffre chiffré des leçons est **conservé** (il n'est purgé que sur une révocation explicitement confirmée par le serveur ou sur une déconnexion volontaire), l'audio bascule silencieusement sur la ressource locale disponible, et le texte ainsi que la validation des réponses restent pleinement opérationnels.

## Fonctionnalités principales

- **4 rubriques guidées** : الدروس (micro-leçons + المساعد البصري العلمي + كنز التمارين), تعلّم (QCM, flashcards SM-2, détection d'erreurs), المنهجية (parcours 100 jours, boussole des verbes, laboratoire de méthodologie, prédictions BAC) et تقدّمي (radar de maîtrise, classement hebdomadaire par wilaya, coffre mystère).
- **Tuteur local القبطان** : recherche déterministe hors-ligne sur les bases JSON émises au build (`dist/tutor/lesson-index.json` et `dist/tutor/knowledge.json`), complétée par la synthèse vocale arabe (555 clips MP3 embarqués dans `public/audio/capitaine/` + repli serveur `/api/tts`).
- **Sécurité & confidentialité** : stockage local chiffré (`secureLocalStorage`) avec vérification d'intégrité SHA-256, sessions signées HMAC côté serveur, reçus de paiement sans collecte de numéro de carte bancaire/CVV, comptes CCP masqués.

## Commandes

Prérequis : **Node.js ≥ 22.14** (`engines`).

```bash
npm install
npm run dev       # Serveur Express + Vite middleware (tsx server.ts)
npm run lint      # Vérification TypeScript strict (tsc --noEmit)
npm test          # Suite complète node:test (server/*.test.ts + src/**/*.test.ts)
npm run build     # Build production Vite + PWA Workbox + JSON tuteur
npm start         # Démarrage production natif Node 22 (node server.ts)
```

## Architecture & Persistance

- **Frontend** : React 19, TypeScript (`strict: true`), Tailwind CSS v4, Vite 8, `vite-plugin-pwa` (Workbox), découpage par `React.lazy` + `<Suspense>` et `<AppErrorBoundary>`.
- **Backend (`server.ts` + `server/securityEngine.ts`)** : Express sur le port `3000`, stockage local dans `.kunz_server_store/licenses.json` (configurable via `KUNZ_STORE_PATH`), variables d'environnement documentées dans `.env.example`.

## Licence

Copyright (C) 2026 — publié sous **GNU AGPL-3.0** (voir `LICENSE`).

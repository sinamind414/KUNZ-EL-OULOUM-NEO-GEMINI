# كنز العلوم (Kunz El Ouloum)

Application de révision SVT (علوم الطبيعة والحياة) pour le Baccalauréat algérien (3AS **علوم تجريبية** et **رياضيات**). Interface 100 % arabe, droite-à-gauche, installable en **PWA hors ligne** (Workbox + cache audio paresseux).

- **Accès gratuit sans publicité** : unités `u1`, `u2`, `u3` du Domaine 1 (التخصص الوظيفي للبروتينات), méthodologie, flashcards et exercices associés.
- **Abonnement annuel (1 200 DA)** : débloque les unités `u4` (المناعة), `u5` (الاتصال العصبي) ainsi que les Domaines 2 (التحولات الطاقوية) et 3 (التكتونية العامة) jusqu'au 30 juin de la session BAC, avec activation par reçu BaridiMob / CCP / Edahabia ou code d'activation.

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

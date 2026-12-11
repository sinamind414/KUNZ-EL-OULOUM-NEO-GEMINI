# Tranche 07 — Concurrence, Verrous, Isolation & Idempotence

- **Couche** : Couche 2 — Logique Métier, Calculs & Intégrité Transactionnelle
- **Rôle** : Architecte Systèmes Distribués & Principal Software Engineer
- **Mode cible** : **MODE B** (Exécution autonome — zéro modification du code produit)

---

## 1. Propriété Exclusive (Périmètre)

### Fichiers exclusifs (16 fichiers)
- `src/lib/dailyNotificationScheduler.ts`
- `src/lib/inactivityReminder.ts`
- `src/lib/lessonSm2Schedule.ts`
- `src/lib/planificationRappels.ts`
- `src/lib/rappelAdaptatif.ts`
- `src/lib/rappelBadges.ts`
- `src/lib/rappelConcepts.ts`
- `src/lib/pontRappelErreurs.ts`
- `src/utils/flashcardsSrs.ts`
- `src/utils/activiteQuotidienne.ts`
- `src/utils/bilanRappelsCoach.ts`
- `src/components/DailyReminderSettingsPanel.tsx`
- `src/components/LessonSm2Bell.tsx`
- `src/components/RappelBadge.tsx`
- `src/components/RappelTroisQuestions.tsx`
- `src/components/SpacedRecallArena.tsx`

### Symboles exclusifs dans fichiers partagés
- `server/securityEngine.ts` : fenêtres TOCTOU, absence de verrous inter-processus sur `.kunz_server_store/licenses.json`, idempotence sur `submitPaymentVerificationRequest`, `redeemActivationCode`, `approvePaymentRequest`, `claimFirstRunAdminPasscode`
- `server.ts` : concurrence sur les caches partagés (`ttsAudioCache`, `predictionSearchCache`), requêtes simultanées vers `/api/tts` et `/api/bac-predictions/search` (thundering herd)
- `src/App.tsx` : timers `setInterval` (`:395`, `:593`), double déclenchement notifications/inactivité (`:360-402`, `:519-613`), race sur `bumpDailyStreak` (`:615-627`), garde `consistencyCheckedRef` (`:408-482`)

## 2. Hors Périmètre (Exclusions Strictes)
- Sécurité cryptographique de `licenses.json` / `secureLocalStorage.ts` → **Tranche 03**
- Logique fonctionnelle des transitions d'états → **Tranche 06**
- Mémoire et complexité algorithmique pure → **Tranche 14**

## 3. Tests à Auditer (Anti-Tautologie)
- `src/lib/dailyNotificationScheduler.test.ts`, `src/lib/inactivityReminder.test.ts`, `src/lib/lessonSm2Schedule.test.ts`
- **Alerte couverture** : aucune suite de tests ne simule deux requêtes concurrentes, un double-clic, un multi-onglets `localStorage` ou un déploiement multi-instances (Cloud Run autoscaling `> 1` conteneur).

---

## 4. Hypothèses Techniques Ancrées (à Prouver ou Réfuter par le Code)

1. **Absence totale d'idempotence sur `POST /api/payments/submit`** (`server.ts:586-653`, `server/securityEngine.ts:812-862`) : aucun `Idempotency-Key` ni déduplication par `(method, receiptSummary, deviceHash)` sur les demandes `pending`. Un retry réseau ou double-clic crée plusieurs `StoredPaymentRequest` distinctes dans la file admin, exposant à une **double approbation** générant deux licences pour un seul reçu BaridiMob/CCP !
2. **Incohérence critique en déploiement multi-instances (Cloud Run / scaling horizontal)** (`server/securityEngine.ts:227-228, 245, 251-289`) : l'état entier (`this.store`, `revokedSessionIds`, `SlidingWindowRateLimiter.hits`, `ttsAudioCache`, `predictionSearchCache`) vit dans la RAM d'un seul processus Node + un fichier local `.kunz_server_store/licenses.json` jamais relu après le boot (`loadStore()` appelé uniquement dans le constructeur `:248`). Avec 2 instances, chaque instance a une vue divergente et peut écraser le fichier partagé sans verrou (`flock`).
3. **Thundering herd (stampede) sur `POST /api/tts` et `POST /api/bac-predictions/search`** (`server.ts:809-893, 938-1033`) : aucune déduplication des promesses en vol (*in-flight request coalescing*). 20 requêtes simultanées pour le même texte/requête déclenchent 20 appels simultanés vers Edge TTS / Gemini API.
4. **Perte de mises à jour multi-onglets dans `localStorage`** (`src/App.tsx:477-482`, `src/lib/lessonSm2Schedule.ts`, `src/utils/flashcardsSrs.ts`) : aucun listener `window.addEventListener('storage', ...)` dans `App.tsx`. Si un élève ouvre deux onglets, l'onglet B écrase silencieusement les progrès et révisions SM-2 enregistrés par l'onglet A, et désynchronise le hash SHA-256 (`Tranche 03`).
5. **Double déclenchement de la notification quotidienne** (`src/App.tsx:519-613`, `src/lib/dailyNotificationScheduler.ts`) : `checkAndNotify` est déclenché à la fois par l'appel immédiat (`:585`), `exactTimeout` (`:592`), `setInterval(30_000)` (`:593`), `focus` (`:599`) et `visibilitychange` (`:600`). Vérifier si deux onglets ouverts ou un réveil `focus`+`visibilitychange` simultané avant le re-render de `setDailyNotificationPref` (`:544`) envoient deux notifications.
6. **Faux déclenchement d'inactivité et fuite de timers** (`src/App.tsx:360-402`) : `useEffect` dépend de `[methodoState.current_day]` et rappelle `checkInactivity()` immédiatement à chaque changement de jour ; vérifier si `markReminderShown` est bien appelé pour éviter le spam toutes les 60 secondes (`:395`) quand la bulle reste fermée !
7. **Concurrence de `initServerSession` vs actions protégées par `SecurityGuardian`** (`src/lib/entitlementClient.ts:26-31, 143-177`, `src/lib/securityGuardian.ts:133-144`) : `pendingSessionInit` déduplique bien `initServerSession`, mais si deux actions sensibles appellent `verify()` en parallèle avant le premier bootstrap, vérifier l'entrelacement entre `sessionBootstrappedOnce` (`securityGuardian.ts:90, 141`) et `deps.hasSessionToken()`.
8. **Race condition dans `App.tsx` sur `bumpDailyStreak` et `recordUserActivity`** (`src/App.tsx:615-627`) : `bumpDailyStreak` lit `todayIsoLocal()` au moment de l'appel mais vérifie si deux appels rapides autour de minuit peuvent incrémenter `streak_days` de manière incohérente par rapport à `recordDayCompletion` dans `methodoEngine.ts`.
9. **Détection de nettoyage manquant dans les 11 `setInterval` du dépôt** (`src/components/DailyReminderSettingsPanel.tsx:64`, `AmphotericPhiSimulator.tsx:49`, `BacCountdownWidget.tsx:31`, `CahierQcmArena.tsx:224`, `CompletedUnitsSprintModal.tsx:85`, `MicroGameModal.tsx:301,711,1063`, `MorafikMockExamsPanel.tsx:168`) : vérifier chaque cleanup `clearInterval` et les closures périmées (*stale closures*).

---

## 5. Protocole Forensique & Format de Sortie
- Tracer les entrelacements temporels (double-clic, 2 onglets, 2 requêtes HTTP simultanées, 2 instances conteneur).
- Produire les constats `T07-01`… au format standard (Section 6).

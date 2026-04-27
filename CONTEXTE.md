# Contexte Projet — Sport Tracker / Coach IA
Dernière mise à jour : 26 avril 2026

---

## Résumé du projet

Application web PWA de suivi sportif et wellness avec un **Coach IA conversationnel** au centre de l'expérience.
Stack : **Next.js 14 App Router** · **Supabase (PostgreSQL)** · **Mistral AI** (streaming) · **TailwindCSS** · **Recharts**

Chemin local : `C:\Users\DELL\Desktop\Polo\Entreprenariat\Coach_IA\sport-tracker`

---

## Ce qui est déjà fonctionnel

### Infrastructure
- Auth Supabase (login/callback)
- Admin client Supabase (`createAdminClient`) utilisé partout côté serveur (pas d'auth par utilisateur — app mono-utilisateur)
- PWA configurée (`next.config.js` + `public/manifest.json`) — icons PWA à générer (voir section "À faire")
- Déploiement Vercel prévu mais pas encore fait

### Pages et navigation
- `/` → redirige vers `/chat`
- `/chat` → Coach IA (page centrale, prioritaire dans la nav)
- `/dashboard` → tableau de bord santé
- `/training` → activités sportives
- `/sleep` → sommeil Garmin
- `/nutrition` → nutrition avec estimation IA
- `/habits` → habitudes avec heatmap 84 jours
- `/stats` → matrice de corrélation (HRV, sommeil, BPM, etc.)
- `/report` → rapport hebdo IA
- `/settings` → objectifs km/sommeil + profil coach

### Coach IA (`/chat`)
- Interface SMS-like (bulles utilisateur violet, bulles coach gris)
- **Mémoire persistante** : historique stocké en BDD (`chat_messages`), rechargé à chaque ouverture
- **Profil persistant** : onboarding 8 questions au premier lancement, stocké dans `user_settings.coach_profile` (JSONB)
- **Contexte santé temps réel** : HRV, sommeil, body battery, steps, activités 7j (running seulement pour les km), moyennes 30j, deep work
- Streaming Mistral (`mistral-small-latest`)
- "Nouvelle conv." nécessite double clic (confirmation rouge)
- Suggestions rapides cliquables
- Le coach NE redemande JAMAIS le prénom/âge/objectif si le profil est déjà renseigné (directive `⚠️ RÈGLE ABSOLUE` dans le system prompt)

### Dashboard (`/dashboard`)
Layout actuel (de haut en bas) :
1. **Header** : date + bouton sync Garmin
2. **Coach tip** : recommandation du jour en 2-3 phrases via Mistral (non-streaming, GET `/api/coach-tip`)
3. **KPI Row** (3 cartes) : Score forme · Course semaine · Sommeil
4. **Graphique** : charge d'entraînement 30j (km/jour + HRV) — toggle 7j/14j/30j
5. **Objectifs** (3 colonnes) : Objectif km course · Sommeil semaine · Deep Work
6. **Habitudes** : cochage du jour
7. **Séances récentes** : liste
8. **Sommeil détail** : Profond / Léger / REM / Score

Cartes retirées (à ne pas remettre) : VO2max KPI · Streak habitudes KPI · Heatmap 12 semaines · Carte Récupération (FC repos + HRV)

### Données Garmin
- Sync live via API Garmin Connect (`/api/sync/garmin`)
- Import export ZIP Garmin (`/api/import/garmin-export`) — détection automatique du fichier `*_summarizedActivities.json`
- Tables : `garmin_sleep`, `garmin_daily_stats`, `activities`
- Km de course : filtrés par RUNNING_TYPES = ['running', 'trail_running', 'treadmill_running', 'indoor_running', 'track_running']

### Deep Work
- Widget intégré dans la row Objectifs du dashboard (3ème colonne)
- Boutons preset : +25min (Pomodoro), +45min, +60min, −25min
- Clic sur le temps → saisie manuelle
- Graphique 7 jours
- Stocké dans `daily_logs.deep_work_min`

### Habitudes
- Création/édition/suppression de ses propres habitudes
- Cochage quotidien
- Heatmap 84 jours (12 semaines) — sur la page `/habits`, pas le dashboard
- Score de forme intègre le taux de complétion du jour
- Bug corrigé : état local synchronisé avec les données serveur via `useEffect([completions])`

### Settings (`/settings`)
- Objectifs numériques : km/semaine, sommeil, calories, macros
- **Profil Coach IA** : prénom, âge, poids, sport principal, objectif, échéance, fréquence, blessures, fiche athlète étendue (textarea longue)
- Sauvegarde via POST `/api/profile`

---

## Architecture fichiers clés

```
src/
├── app/
│   ├── (app)/
│   │   ├── layout.tsx           ← Layout avec Sidebar + MobileNav
│   │   ├── page.tsx             ← Redirect → /chat
│   │   ├── chat/page.tsx        ← Page Coach IA
│   │   ├── dashboard/page.tsx   ← Fetch data + DashboardClient
│   │   ├── training/page.tsx
│   │   ├── sleep/page.tsx
│   │   ├── nutrition/page.tsx
│   │   ├── habits/page.tsx
│   │   ├── stats/page.tsx
│   │   ├── report/page.tsx
│   │   └── settings/page.tsx
│   ├── api/
│   │   ├── chat/route.ts              ← POST streaming Mistral + contexte santé
│   │   ├── chat/history/route.ts      ← GET/POST/DELETE historique (chat_messages)
│   │   ├── coach-tip/route.ts         ← GET recommandation du jour (Mistral non-streaming)
│   │   ├── profile/route.ts           ← GET/POST profil coach (user_settings.coach_profile)
│   │   ├── daily-log/route.ts         ← GET/POST deep work (daily_logs)
│   │   ├── sync/garmin/route.ts       ← Sync Garmin live
│   │   ├── habits/route.ts            ← CRUD habitudes
│   │   ├── habits/[id]/route.ts       ← PATCH/DELETE habitude (validé)
│   │   ├── habits/toggle/route.ts
│   │   ├── nutrition/log/route.ts
│   │   ├── nutrition/logs/route.ts
│   │   ├── nutrition/ai-estimate/route.ts  ← Mistral (estimer calories)
│   │   ├── report/insight/route.ts         ← Mistral (rapport hebdo)
│   │   ├── import/garmin-export/route.ts   ← Import ZIP Garmin
│   │   └── settings/route.ts
│   └── globals.css              ← Variables CSS light/dark mode
├── components/
│   ├── chat/
│   │   ├── ChatClient.tsx       ← Interface chat + gestion historique
│   │   └── CoachOnboarding.tsx  ← Onboarding 8 étapes conversationnel
│   ├── dashboard/
│   │   ├── DashboardClient.tsx  ← Tableau de bord principal
│   │   ├── CoachTipWidget.tsx   ← Recommandation coach du jour
│   │   ├── DeepWorkWidget.tsx   ← Widget deep work
│   │   ├── HabitsWidget.tsx     ← Habitudes du jour
│   │   └── HabitHeatmap.tsx     ← Heatmap 84j (utilisée dans /habits)
│   ├── settings/
│   │   └── SettingsClient.tsx   ← UI settings + profil coach
│   ├── layout/
│   │   ├── Sidebar.tsx          ← Nav desktop (Coach IA en priorité)
│   │   └── MobileNav.tsx        ← Nav mobile (Coach centré, surélevé)
│   ├── stats/StatsClient.tsx    ← Matrice corrélation Pearson
│   └── ...
└── lib/
    ├── supabase/server.ts       ← createAdminClient()
    ├── garmin/client.ts         ← API Garmin
    └── utils.ts
```

---

## Schéma BDD Supabase (tables importantes)

```sql
-- Données Garmin
garmin_sleep       (date, duration_total_s, sleep_score, duration_deep_s, duration_rem_s, ...)
garmin_daily_stats (date, hrv_last_night, resting_hr, body_battery_morning, body_battery_high, steps, vo2max, ...)
activities         (id, start_time, activity_type, distance_m, duration_s, avg_hr, calories, elevation_gain_m)

-- App
habits             (id, name, icon, color, active, sort_order)
habit_completions  (id, habit_id, date, completed)
user_settings      (id, weekly_km_goal, weekly_sleep_goal_h, daily_calorie_goal,
                    daily_protein_g, daily_carbs_g, daily_fat_g,
                    coach_profile JSONB, updated_at)

-- Tables créées
daily_logs         (id UUID, date DATE UNIQUE, deep_work_min INTEGER, created_at)
chat_messages      (id UUID, role TEXT, content TEXT, created_at)

-- Nutrition
nutrition_logs     (id, date, meal_type, food_name, calories, protein_g, carbs_g, fat_g, ...)
```

### SQL à exécuter dans Supabase si pas encore fait
```sql
ALTER TABLE user_settings ADD COLUMN IF NOT EXISTS coach_profile JSONB;
ALTER TABLE user_settings ADD COLUMN IF NOT EXISTS daily_calorie_goal INTEGER DEFAULT 2500;
ALTER TABLE user_settings ADD COLUMN IF NOT EXISTS daily_protein_g INTEGER DEFAULT 115;
ALTER TABLE user_settings ADD COLUMN IF NOT EXISTS daily_carbs_g INTEGER DEFAULT 300;
ALTER TABLE user_settings ADD COLUMN IF NOT EXISTS daily_fat_g INTEGER DEFAULT 80;

CREATE TABLE IF NOT EXISTS daily_logs (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  date DATE UNIQUE NOT NULL,
  deep_work_min INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS chat_messages (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  role TEXT NOT NULL,
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
```

### Problème plusieurs lignes dans user_settings (IMPORTANT)
Si les settings se réinitialisent à chaque session, c'est qu'il y a plusieurs lignes dans `user_settings`.
Corriger avec :
```sql
WITH ranked AS (
  SELECT id, ROW_NUMBER() OVER (ORDER BY updated_at DESC NULLS LAST) AS rn
  FROM user_settings
),
best AS (SELECT id FROM ranked WHERE rn = 1),
merged AS (
  SELECT
    MAX(weekly_km_goal)      AS weekly_km_goal,
    MAX(weekly_sleep_goal_h) AS weekly_sleep_goal_h,
    MAX(daily_calorie_goal)  AS daily_calorie_goal,
    MAX(daily_protein_g)     AS daily_protein_g,
    MAX(daily_carbs_g)       AS daily_carbs_g,
    MAX(daily_fat_g)         AS daily_fat_g,
    (array_agg(coach_profile ORDER BY updated_at DESC NULLS LAST) FILTER (WHERE coach_profile IS NOT NULL))[1] AS coach_profile
  FROM user_settings
)
UPDATE user_settings u
SET
  weekly_km_goal      = m.weekly_km_goal,
  weekly_sleep_goal_h = m.weekly_sleep_goal_h,
  daily_calorie_goal  = m.daily_calorie_goal,
  daily_protein_g     = m.daily_protein_g,
  daily_carbs_g       = m.daily_carbs_g,
  daily_fat_g         = m.daily_fat_g,
  coach_profile       = m.coach_profile
FROM merged m
WHERE u.id = (SELECT id FROM best);

DELETE FROM user_settings
WHERE id NOT IN (SELECT id FROM (
  SELECT id FROM user_settings ORDER BY updated_at DESC NULLS LAST LIMIT 1
) sub);
```

---

## Variables d'environnement (.env.local)

```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
MISTRAL_API_KEY=           ← clé test Mistral (fonctionne)
GARMIN_CLIENT_ID=
GARMIN_CLIENT_SECRET=
```

---

## Sécurité — corrections apportées

- Toutes les routes API valident et assainissent les inputs (whitelist de champs, types, longueurs)
- `Number.isFinite() && v >= 0` pour tous les champs numériques
- Hex color validé `/^#[0-9a-fA-F]{6}$/` dans habits
- Dates validées `/^\d{4}-\d{2}-\d{2}$/`
- Email en lowercase dans middleware
- Try-catch sur toutes les routes sensibles
- `import/garmin-export` : détection dynamique du fichier (plus de nom hardcodé)
- `chat_messages` : content limité à 20000 chars, role limité à ['user', 'assistant']

---

## Patterns défensifs importants

- **Toutes les queries `user_settings`** utilisent `.order('updated_at', { ascending: false }).limit(1).maybeSingle()` pour éviter les erreurs multi-lignes
- **maybeSingle()** retourne null sur 0 lignes, error sur 2+ lignes → toujours utiliser avec `.limit(1)`
- **force-dynamic** sur toutes les pages server qui font des fetch Supabase (évite le cache Next.js)
- **HabitsWidget** : `useEffect([completions])` pour synchroniser l'état local avec les données fraîches du serveur quand on navigue

---

## Features à implémenter (backlog priorisé)

### 🔴 PRIORITÉ HAUTE

#### 1. Déploiement Vercel + accès mobile
- Pusher le repo sur GitHub
- Importer sur Vercel (vercel.com/new)
- Ajouter les variables d'env dans Vercel
- Tester sur téléphone via URL Vercel
- Pour l'instant : `npm run dev:network` ouvre sur le réseau local (accès mobile via IP)

#### 2. Icônes PWA (bloquant pour "Installer l'app" sur mobile)
```bash
npm install canvas
node scripts/generate-icons.mjs
npm uninstall canvas
```
Les icônes seront générées dans `public/icons/`

#### 3. Planification séances → Google Calendar
- L'utilisateur veut que le coach puisse créer des séances dans son Google Agenda
- Flow : OAuth2 Google → stocker refresh_token → `googleapis` npm
- Le coach reçoit un "tool" Mistral pour créer/lire des événements calendrier
- L'utilisateur parle au coach : "Planifie ma sortie longue dimanche matin" → coach appelle le tool → événement créé
- Fichiers à créer :
  - `src/app/api/google-auth/route.ts` (OAuth callback)
  - `src/app/api/calendar/route.ts` (CRUD événements)
  - Modifier `src/app/api/chat/route.ts` pour ajouter tool calling Mistral

### 🟡 PRIORITÉ MOYENNE

#### 4. Analyse de séance post-activité
- Quand une nouvelle activité est syncée Garmin → le coach génère automatiquement une analyse courte
- "Tu viens de finir ton 18km en 1h32. Voici ce que j'en pense..."

#### 5. Rapport hebdo automatique le lundi
- Cron job Vercel ou trigger Supabase
- Génère un bilan semaine via Mistral et l'enregistre dans un nouveau channel du chat

#### 6. Nutrition IA améliorée
- Reconnaissance photo des repas (Mistral Vision)
- Objectifs caloriques adaptatifs selon les entraînements du jour

### 🟢 PRIORITÉ BASSE / IDÉES

#### 7. Page "Compétitions"
- Calendrier des courses/compétitions à venir
- Compte à rebours jusqu'à l'échéance
- Plan d'entraînement généré par le coach sur X semaines

#### 8. Multi-utilisateurs / B2B
- Actuellement mono-utilisateur (pas d'auth par user dans les queries)
- Pour vendre à des coachs sportifs : ajouter `user_id` à toutes les tables
- Tableau de bord coach avec vue de tous ses athlètes

#### 9. Intégration Apple Watch / Apple Health
- Import déjà partiellement fait (AppleHealthDropzone)
- Compléter le parsing des données Apple Health XML

#### 10. Création d'un agent conversationnel SMS/appel
- Création d'un vrai coach via Twilio pour pouvoir l'appeler et discuter avec lui comme avec son coach

---

## Modèle économique (déjà réfléchi)

**Cible 1 (B2C)** : Sportifs amateurs 25-45 ans avec montres connectées (Garmin, Apple Watch)
- Prix : 9,90€/mois ou 79€/an
- Valeur : coach IA 24/7, analyse données biométriques, personnalisation poussée

**Cible 2 (B2B Coach)** : Coachs sportifs indépendants
- Prix : 29€/mois pour gérer jusqu'à 20 athlètes
- Valeur : dashboard multi-athlètes, rapport auto, moins de temps en suivi

**Cible 3 (B2B RH)** — **la plus prometteuse selon l'utilisateur**
- Prix : 15€/employé/mois (négocié annuellement)
- Valeur : prévention burnout, pilotage QVT, absentéisme réduit, données HRV/sommeil/forme
- Argument : ROI direct sur l'absentéisme (journée d'absence ≈ 300-400€ pour l'entreprise)

---

## Notes techniques importantes

- **App mono-utilisateur** : `createAdminClient()` est utilisé partout, pas de RLS. Si multi-user → ajouter `user_id` partout + RLS policies.
- **Mistral** : `mistral-small-latest` pour le chat et le coach-tip. `mistral.chat.complete()` pour non-streaming, `mistral.chat.stream()` pour streaming.
- **Streaming** : le `content` du delta Mistral peut être `string | ContentChunk[]` → toujours vérifier `typeof content === 'string'`
- **Couleurs CSS** : système 3 niveaux — `bg-base` → `bg-surface` → `bg-card`. Variables dans `globals.css`. Light mode clair mais contrasté.
- **Corrélation stats** : seuil minimum 3 paires (était 5, abaissé). Pearson calculé côté client dans StatsClient.tsx.
- **`var(--accent)`** = violet `#7c3aed` — couleur principale de l'app.

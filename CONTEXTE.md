# Contexte Projet — Sport Tracker / Coach IA
Dernière mise à jour : 28 avril 2026

---

## Résumé du projet

Application web PWA de suivi sportif et wellness avec un **Coach IA conversationnel** au centre de l'expérience.
Stack : **Next.js 14 App Router** · **Supabase (PostgreSQL)** · **Mistral AI** · **TailwindCSS** · **Recharts**

Chemin local : `C:\Users\DELL\Desktop\Polo\Entreprenariat\Coach_IA\sport-tracker`
**Déployé sur :** https://sporttracker-three.vercel.app
**Repo GitHub :** branche `master` (pas `main`)
**App mono-utilisateur** (admin client utilisé partout côté serveur, pas de RLS)

---

## Ce qui est déjà fonctionnel

### Infrastructure
- Auth Supabase (login/callback)
- Admin client Supabase (`createAdminClient`) utilisé partout côté serveur
- PWA configurée (`next.config.js` + `public/manifest.json`)
- **Déploiement Vercel ✅** — accessible sur https://sporttracker-three.vercel.app
- Accessible comme icône sur iPhone (PWA installée)

### Variables d'environnement (sur Vercel)
```
NEXT_PUBLIC_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_ANON_KEY
SUPABASE_SERVICE_ROLE_KEY
MISTRAL_API_KEY
GARMIN_EMAIL
GARMIN_PASSWORD
GOOGLE_CLIENT_ID       ← Client ID Google OAuth
GOOGLE_CLIENT_SECRET
GOOGLE_REDIRECT_URI    ← https://sporttracker-three.vercel.app/api/auth/google/callback
```

**Google OAuth :** Client ID `429779839567-taaudu5t025pei08djoqakbdv28g74li.apps.googleusercontent.com`

### Pages et navigation

**Sidebar desktop** (dans l'ordre) :
- Coach IA (bouton principal violet en haut)
- Dashboard, Rapport, Nutrition, Poids, Entraînements, **Calendrier**, Sommeil, Habitudes, Stats, Import, Réglages

**MobileNav** (barre du bas, 5 onglets) :
- Accueil · Nutri · **Coach** (centré, surélevé) · Sport · **Agenda**

### Coach IA (`/chat`)
- Interface SMS-like
- **Mémoire persistante** : historique BDD (`chat_messages`), rechargé à chaque ouverture
- **Profil persistant** : onboarding 8 questions → `user_settings.coach_profile` (JSONB)
- **Contexte santé temps réel** : HRV, sommeil, body battery, activités 7j, moyennes 30j
- Mistral `mistral-small-latest` non-streaming
- Markdown rendu (bold, italic) côté client
- Séparateurs de session dans le chat
- Le coach NE redemande JAMAIS le prénom/âge/objectif si profil renseigné

### Dashboard (`/dashboard`)
Layout (de haut en bas) :
1. Header : date + bouton sync Garmin
2. Coach tip : recommandation Mistral (GET `/api/coach-tip`)
3. KPI Row : **Score Forme** (avec tooltip détail au clic) · Course semaine · Sommeil semaine
4. Graphique charge 30j (toggle 7j/14j/30j)
5. Objectifs : km · sommeil · deep work
6. Habitudes du jour
7. **Widget Séance du jour** (suit le cycle entraînement)
8. Séances récentes
9. Sommeil détail

**Score Forme** = pondération HRV (35%) + Body Battery (25%) + Sommeil (25%) + Habitudes (15%)
Tooltip interactif au clic affiche le détail de chaque composante.

### Cycle d'entraînement de Polo (IMPORTANT)

**Cycle exact en boucle :**
```
course_ef → muscu_haut → course_fractionne → muscu_haut → repos → (répéter)
```

- `run_ef` = Course Endurance Fondamentale (allure confortable, FC basse, 45-70min)
- `run_interval` = Course Fractionné (intervalles, intensité haute, 35-50min)
- `upper_body` = Musculation haut du corps uniquement (pas de jambes, 45-60min)
- `rest` = Repos — **Pas de muscu bas (`lower_body`) dans le cycle de Polo**

Ces types sont utilisés dans `/api/training-today` et `/api/calendar/plan`.

### Données Garmin
- Sync live via API Garmin Connect (`/api/sync/garmin`)
- Import export ZIP (`/api/import/garmin-export`)
- Tables : `garmin_sleep`, `garmin_daily_stats`, `activities`
- **FR55 quirk** : `sleepTimeSeconds` souvent absent → calculé depuis `deep+light+rem seconds`
- RUNNING_TYPES = `['running', 'trail_running', 'treadmill_running', 'indoor_running', 'track_running']`
- STRENGTH_UPPER = `['strength_training', 'weight_training', 'functional_training', 'gym_activities', 'fitness_equipment', 'bouldering', 'indoor_climbing']`

### Nutrition (`/nutrition`)
- Log repas manuel
- **Estimation IA texte** : Mistral (`/api/nutrition/ai-estimate`) — prompt renforcé anti-surestimation (400-800 kcal par repas)
- **Estimation IA photo** : Pixtral vision (`/api/nutrition/photo-estimate`)
- Settings nutritionnels : calories, protéines, glucides, lipides journaliers

### Suivi du poids (`/weight`)
- Saisie manuelle quotidienne
- Graphe linéaire Recharts (30j / 90j)
- Stats : poids actuel, variation 7j, variation 30j
- Table : `weight_logs`

### Calendrier d'entraînement (`/calendar`) ← NOUVEAU
- Vue semaine avec navigation (chevrons)
- Activités Garmin passées affichées avec couleurs (Course EF, Course Fractionné, Muscu haut, Autre)
- **Connexion Google Agenda** via OAuth2
- **"Planifier la semaine"** : Mistral génère un plan 7 jours (suit le cycle) → crée automatiquement les événements dans Google Agenda
- Les événements planifiés s'affichent dans le calendrier + liste "Séances à venir"
- Bouton Déconnecter Google Agenda

### Habitudes
- CRUD habitudes
- Cochage quotidien (optimiste, sans router.refresh)
- Heatmap 84j sur `/habits`
- Score forme intègre taux complétion du jour

### Settings (`/settings`)
- Objectifs numériques : km/semaine, sommeil, calories, macros
- Profil Coach IA : prénom, âge, poids, sport, objectif, échéance, fréquence, blessures, fiche étendue

---

## Architecture fichiers clés

```
src/
├── app/
│   ├── (app)/
│   │   ├── layout.tsx
│   │   ├── page.tsx              ← Redirect → /dashboard
│   │   ├── chat/page.tsx
│   │   ├── dashboard/page.tsx
│   │   ├── training/page.tsx
│   │   ├── sleep/page.tsx
│   │   ├── nutrition/page.tsx
│   │   ├── habits/page.tsx
│   │   ├── stats/page.tsx
│   │   ├── report/page.tsx
│   │   ├── settings/page.tsx
│   │   ├── weight/page.tsx       ← Suivi poids
│   │   └── calendar/page.tsx     ← Calendrier + Google Agenda
│   ├── api/
│   │   ├── chat/route.ts
│   │   ├── chat/history/route.ts
│   │   ├── coach-tip/route.ts
│   │   ├── training-today/route.ts    ← Séance du jour (cycle run_ef/run_interval/upper_body/rest)
│   │   ├── profile/route.ts
│   │   ├── daily-log/route.ts
│   │   ├── sync/garmin/route.ts
│   │   ├── habits/route.ts
│   │   ├── habits/[id]/route.ts
│   │   ├── habits/toggle/route.ts
│   │   ├── nutrition/log/route.ts
│   │   ├── nutrition/logs/route.ts
│   │   ├── nutrition/ai-estimate/route.ts
│   │   ├── nutrition/photo-estimate/route.ts
│   │   ├── report/insight/route.ts
│   │   ├── import/garmin-export/route.ts
│   │   ├── settings/route.ts
│   │   ├── weight/route.ts            ← GET/POST/DELETE weight_logs
│   │   ├── auth/google/route.ts       ← Redirect OAuth Google
│   │   ├── auth/google/callback/route.ts ← Exchange code → tokens
│   │   ├── calendar/events/route.ts   ← Liste événements Google Agenda
│   │   ├── calendar/plan/route.ts     ← Génère plan IA + crée événements
│   │   └── calendar/disconnect/route.ts
├── components/
│   ├── chat/ChatClient.tsx
│   ├── chat/CoachOnboarding.tsx
│   ├── dashboard/DashboardClient.tsx
│   ├── dashboard/CoachTipWidget.tsx
│   ├── dashboard/TrainingWidget.tsx   ← Widget séance du jour
│   ├── dashboard/DeepWorkWidget.tsx
│   ├── dashboard/HabitsWidget.tsx
│   ├── dashboard/HabitHeatmap.tsx
│   ├── weight/WeightClient.tsx
│   ├── calendar/CalendarClient.tsx    ← Vue calendrier + Google Agenda
│   ├── layout/Sidebar.tsx
│   ├── layout/MobileNav.tsx
│   └── ...
└── lib/
    ├── supabase/server.ts        ← createAdminClient() + createAuthClient()
    ├── google/calendar.ts        ← getTokens, refresh, createEvent, listEvents
    ├── garmin/client.ts
    ├── garmin/mappers.ts
    └── utils.ts
```

---

## Schéma BDD Supabase

```sql
-- Données Garmin
garmin_sleep       (date, duration_total_s, sleep_score, duration_deep_s, duration_rem_s, ...)
garmin_daily_stats (date, hrv_last_night, resting_hr, body_battery_morning, body_battery_high, steps, ...)
activities         (id, start_time, activity_type, distance_m, duration_s, avg_hr, calories, ...)

-- App
habits             (id, name, icon, color, active, sort_order)
habit_completions  (id, habit_id, date, completed)
user_settings      (id, weekly_km_goal, weekly_sleep_goal_h, daily_calorie_goal,
                    daily_protein_g, daily_carbs_g, daily_fat_g, coach_profile JSONB, updated_at)
daily_logs         (id UUID, date DATE UNIQUE, deep_work_min INTEGER, created_at)
chat_messages      (id UUID, role TEXT, content TEXT, created_at)
nutrition_logs     (id, date, meal_type, food_name, calories, protein_g, carbs_g, fat_g, ...)

-- À créer si pas encore fait
weight_logs        (id UUID, date DATE UNIQUE, weight_kg DECIMAL(5,2), note TEXT, created_at)
google_tokens      (id UUID, access_token TEXT, refresh_token TEXT, expires_at TIMESTAMPTZ, updated_at)
```

### SQL à exécuter dans Supabase si pas encore fait

```sql
-- Tables de base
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

-- Nouvelles tables
CREATE TABLE IF NOT EXISTS weight_logs (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  date DATE NOT NULL UNIQUE,
  weight_kg DECIMAL(5,2) NOT NULL,
  note TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS google_tokens (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  access_token TEXT NOT NULL,
  refresh_token TEXT,
  expires_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
```

### Problème plusieurs lignes dans user_settings (IMPORTANT)

```sql
WITH ranked AS (
  SELECT id, ROW_NUMBER() OVER (ORDER BY updated_at DESC NULLS LAST) AS rn
  FROM user_settings
),
best AS (SELECT id FROM ranked WHERE rn = 1),
merged AS (
  SELECT
    MAX(weekly_km_goal) AS weekly_km_goal, MAX(weekly_sleep_goal_h) AS weekly_sleep_goal_h,
    MAX(daily_calorie_goal) AS daily_calorie_goal, MAX(daily_protein_g) AS daily_protein_g,
    MAX(daily_carbs_g) AS daily_carbs_g, MAX(daily_fat_g) AS daily_fat_g,
    (array_agg(coach_profile ORDER BY updated_at DESC NULLS LAST)
      FILTER (WHERE coach_profile IS NOT NULL))[1] AS coach_profile
  FROM user_settings
)
UPDATE user_settings u
SET weekly_km_goal=m.weekly_km_goal, weekly_sleep_goal_h=m.weekly_sleep_goal_h,
    daily_calorie_goal=m.daily_calorie_goal, daily_protein_g=m.daily_protein_g,
    daily_carbs_g=m.daily_carbs_g, daily_fat_g=m.daily_fat_g, coach_profile=m.coach_profile
FROM merged m WHERE u.id = (SELECT id FROM best);

DELETE FROM user_settings WHERE id NOT IN (
  SELECT id FROM user_settings ORDER BY updated_at DESC NULLS LAST LIMIT 1
);
```

---

## Patterns défensifs importants

- **Toutes les queries `user_settings`** : `.order('updated_at', { ascending: false }).limit(1).maybeSingle()`
- **`habit_completions`** : `.order('id', { ascending: false })` + first-wins dedup (plusieurs rows par habit_id/date)
- **`force-dynamic`** sur toutes les pages server qui lisent la DB
- **Date parsing UTC** : `new Date('yyyy-MM-dd')` = UTC midnight = mauvais jour en UTC+2 → utiliser `new Date(y, m-1, d)` ou `parse(str, 'yyyy-MM-dd', new Date())` de date-fns
- **Chat messages** : batch insert avec `Date.now() + i * 200ms` pour éviter le même timestamp
- **Google tokens** : une seule ligne dans la table, mise à jour par upsert
- **Supabase client** casté `as any` (types non générés)

---

## Bugs notables déjà résolus (ne pas réintroduire)

| Bug | Cause | Fix |
|---|---|---|
| Sommeil absent dashboard (Garmin FR55) | `sleepTimeSeconds` absent | Calculé depuis `deep+light+rem`, filtre `.not('duration_total_s', 'is', null)` |
| Score Forme = 0 | Logique de scoring | Score détaillé + tooltip interactif |
| Habitudes se décochent | Multi-rows `user_settings` + ordering `habit_completions` | `.order('updated_at', desc)` + first-wins |
| Sommeil semaine = 0 le lundi | Fenêtre calendrier au lieu de 7j glissants | Rolling 7 jours |
| Chat messages inversés au reload | Batch insert même timestamp | Offset `i * 200ms` |
| Nutrition settings pas à jour | Query `user_settings` sans ordering | `.order('updated_at', desc).limit(1)` |
| Widget training répète même séance | Mapping activité trop étroit | Types élargis + prompt strict |
| Nutrition IA 4250 kcal | Prompt trop permissif | Règles 400-800 kcal/repas |
| Manifest icon 404 | `icon-512.png` vs `icon_512.png` | Corrigé tiret/underscore |

---

## Processus de déploiement

```bash
cd "C:\Users\DELL\Desktop\Polo\Entreprenariat\Coach_IA\sport-tracker"
git add .
git commit -m "message"
git push
# Vercel redéploie automatiquement après le push
```

---

## Backlog (ce qui reste à faire)

### 🟡 PRIORITÉ MOYENNE

#### Analyse de séance post-activité
- Quand une activité est syncée → coach génère une analyse courte automatiquement

#### Rapport hebdo automatique
- Cron Vercel le lundi → bilan semaine via Mistral

### 🟢 IDÉES

- **Page Compétitions** : calendrier courses à venir, compte à rebours, plan X semaines
- **Multi-utilisateurs B2B** : ajouter `user_id` partout + RLS
- **Apple Health** : compléter parsing XML (import partiellement fait)
- **Agent SMS/appel** : coach via Twilio

---

## Modèle économique

**B2C** : sportifs 25-45 ans avec montres connectées → 9,90€/mois
**B2B Coach** : coachs indépendants (20 athlètes) → 29€/mois
**B2B RH** ← le plus prometteur → 15€/employé/mois (ROI sur absentéisme)

---

## Notes techniques

- **Mistral** : `mistral-small-latest` (chat, tips, planning). `pixtral-12b-2409` (vision nutrition photo).
- **Non-streaming** sur toutes les routes API (`.chat.complete()`). Le streaming causait des bugs.
- **Couleurs CSS** : `bg-base` → `bg-surface` → `bg-card`. `var(--accent)` = violet `#7c3aed`.
- **Corrélation stats** : Pearson calculé côté client, seuil min 3 paires.
- **Google Calendar lib** (`src/lib/google/calendar.ts`) : auto-refresh du token si expiré, stockage dans `google_tokens` (1 seule ligne).

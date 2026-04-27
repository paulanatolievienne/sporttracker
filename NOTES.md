# Sport Tracker — Notes d'architecture & Hardware

## 1. Comment fonctionne l'application

### Vue d'ensemble

L'application est un **tableau de bord santé et sport** construit sur Next.js 14. L'idée centrale : centraliser toutes les données biométriques (Garmin, nutrition, habitudes) et les rendre lisibles d'un coup d'œil, avec une logique de "score forme" composite.

```
Garmin Connect API  ──→  base de données Supabase  ──→  Next.js App  ──→  Toi
Garmin GDPR Export  ──→  (importer manuellement)
Saisie manuelle     ──→  (nutrition, habitudes)
```

### Stack technique

| Couche | Technologie | Pourquoi |
|--------|-------------|----------|
| Framework | Next.js 14 App Router | Server Components = données fraîches sans API client, SEO |
| BDD | Supabase (PostgreSQL) | Hosted PostgreSQL + client JS facile |
| Styling | Tailwind CSS + CSS variables | Thème light/dark sans JS, classes utilitaires |
| Charts | Recharts | Composants React, flexible |
| IA | Google Gemini 1.5 Flash | Multimodal, rapide, gratuit tier généreux |
| Sync Garmin | API Garmin Health API (OAuth2) | Données temps réel |

---

## 2. Architecture de la base de données

```sql
garmin_sleep
  date, duration_total_s, duration_deep_s, duration_rem_s, sleep_score

garmin_daily_stats
  date, resting_hr, hrv_last_night, body_battery_morning, body_battery_high,
  steps, calories_active, vo2max

activities
  id, garmin_activity_id, activity_type, start_time, duration_s, distance_m,
  avg_hr, max_hr, calories, elevation_gain_m

habits
  id, name, icon, color, active, sort_order

habit_completions
  habit_id, date, completed

nutrition_logs
  id, meal_name, calories, protein_g, carbs_g, fat_g, logged_at

user_settings
  weekly_km_goal, weekly_sleep_goal_h, daily_calorie_goal,
  daily_protein_g, daily_carbs_g, daily_fat_g
```

---

## 3. Flux de données

### Sync Garmin (temps réel)
1. Tu cliques "Sync" dans l'interface
2. `POST /api/sync/garmin` → appel Garmin Health API avec OAuth2
3. Récupère sleep, daily stats, activités des dernières 24h
4. Upsert dans Supabase (pas de doublon)

### Import GDPR (historique)
1. Tu télécharges l'export GDPR depuis connect.garmin.com
2. Tu cliques "Import GDPR" dans la page Import
3. `POST /api/import/garmin-export` → lit les fichiers localement
4. Insère l'historique complet (distance en cm ÷ 100, durée en ms ÷ 1000)

### Navigation dans l'app
Chaque page est un **Server Component** (`force-dynamic`) → elle requête Supabase au moment du rendu. Pas de cache côté client = données toujours fraîches.

Les composants interactifs (checkboxes, formulaires) sont des **Client Components** (`'use client'`) → ils gèrent l'état local + font des fetch vers les routes API.

Après une mutation (toggle habitude, ajout repas), on appelle `router.refresh()` pour forcer le Server Component à re-rendre avec les nouvelles données, sans perdre l'état React local.

---

## 4. Le Score Forme (0-100)

```
Score = (HRV/moy30j × 35%) + (Body Battery × 25%) + (Durée sommeil/8h × 25%) + (Habitudes/total × 15%)
```

- **HRV** : mesure la variabilité du rythme cardiaque. Plus c'est haut, mieux le système nerveux autonome fonctionne → bonne récupération.
- **Body Battery** : estimation Garmin de ton niveau d'énergie (0-100)
- **Durée sommeil** : ratio vs 8h idéales
- **Habitudes** : ratio cochées/total

Seuils : Score ≥ 80 → vert, 60-79 → ambre, < 60 → rouge.

---

## 5. Corrélations (Feature 9)

Le coefficient de Pearson (r) mesure la corrélation linéaire entre deux variables :
- r proche de +1 → quand A monte, B monte
- r proche de -1 → quand A monte, B descend
- r proche de 0 → pas de relation linéaire

Exemples attendus dans les données sportives :
- **Sommeil ↔ HRV** : corrélation positive forte (+0.5 à +0.8) — bien dormir améliore la récupération
- **Distance veille ↔ HRV lendemain** : corrélation négative (−0.3 à −0.6) — grosse séance = HRV plus bas le lendemain
- **HRV ↔ FC repos** : corrélation négative (−0.4 à −0.7) — meilleure forme = cœur plus lent au repos

---

## 6. Le Chat IA (Feature 7)

Flux de la conversation :
```
1. Tu poses une question
2. Le client envoie l'historique des messages à /api/chat
3. Le serveur fetch tes données Garmin (sleep, HRV, BB, activités 7j, habitudes)
4. Il injecte ces données dans le prompt système de Gemini
5. Gemini répond en streaming
6. Le client lit le stream chunk par chunk → effet "machine à écrire"
```

Le contexte injecté ressemble à :
```
Aujourd'hui (2026-04-24) :
- Sommeil : 7h20 (score 72/100)
- HRV : 58 ms (moy. 30j : 52 ms) → +11% → bonne récupération
- Body Battery : 84%
...
```

Gemini peut ainsi dire "avec ton HRV à 58 ms, au-dessus de ta moyenne, tu peux te permettre une séance intense".

---

## 7. Hébergement (quand tu voudras)

**Option recommandée : Vercel**
- Gratuit pour usage perso (100GB bandwidth, 100h compute/mois)
- Déploiement : `git push` → auto-build → en ligne
- Variables d'environnement gérées dans le dashboard Vercel
- L'import GDPR ne fonctionnera pas en prod (accès filesystem) → prévoir une UI d'upload

**Alternative : Netlify**
- Même principe, légèrement moins optimisé pour Next.js
- Vercel est fait par les créateurs de Next.js → meilleur support

Pour le déploiement :
```bash
npm install -g vercel
vercel login
vercel --prod
```

---

---

# HARDWARE — Arduino & Raspberry Pi 4

## Idée 1 : Affichage ambiant "Dashboard physique"

**Matériel** : Raspberry Pi 4 + écran 7" (ou petit TFT 3.5") + boîtier imprimé 3D

Le RPi affiche en permanence ton score forme du jour, HRV, sommeil de la nuit. C'est un "cadran de santé" posé sur ton bureau.

**Comment** :
- Le RPi ouvre ton app Next.js en mode kiosque (Chromium fullscreen) sur une route `/kiosk`
- Cette route est une page minimaliste avec les 4 KPI principaux, rafraîchie toutes les 5 minutes
- Pas d'interaction, juste de la lecture

```
RPi 4 ──→ WiFi ──→ ton app Next.js (localhost ou Vercel) ──→ données Supabase
```

**Coût estimé** : RPi 4 (60€) + écran officiel 7" (80€) = ~140€

---

## Idée 2 : Capteur HRV DIY (Arduino / ESP32)

Mesure ta HRV toi-même avec un capteur optique, sans dépendre de Garmin.

**Matériel** :
- ESP32 (12€) — microcontrôleur WiFi intégré, PlatformIO-compatible
- Capteur MAX30102 (5€) — oxymètre + cardio optique (même technologie que les montres)
- Petit écran OLED 0.96" SSD1306 (4€)

**Principe** :
1. Le MAX30102 mesure les intervalles R-R (entre chaque battement) en infrarouge
2. L'ESP32 calcule la HRV (RMSSD = racine carrée de la moyenne des différences au carré)
3. Il envoie la valeur via WiFi à une API Next.js `/api/biometrics/hrv` → stockage Supabase

```
MAX30102 ──I2C──→ ESP32 ──WiFi──→ POST /api/biometrics/hrv ──→ Supabase
```

**Précision** : ~80% de la précision Garmin pour la mesure instantanée (suffisant pour les tendances)

**Code PlatformIO (ESP32)** :
```cpp
#include <Wire.h>
#include "MAX30105.h"
#include "heartRate.h"
#include <WiFi.h>
#include <HTTPClient.h>

MAX30105 particleSensor;
// Mesure 60s, calcule RMSSD, POST vers ton app
```

---

## Idée 3 : Réveil intelligent basé sur les phases de sommeil

**Matériel** : Arduino Nano / ESP32 + capteur son (microphone MAX4466) + buzzer piézo + LED RGB

**Principe** :
- Le réveil se déclenche dans une fenêtre de 30 min avant l'heure cible
- Il détecte le "sommeil léger" via les micro-mouvements (accéléromètre MPU6050 sur le matelas)
- Ou il interroge l'API Garmin via ESP32 pour savoir si tu es en phase légère

**Variante simple (sans capteur) **:
- Le RPi ou ESP32 récupère l'heure estimée de fin de cycle (multiples de 90 min depuis l'heure d'endormissement)
- Il déclenche le réveil à la fin d'un cycle complet → réveil naturel, pas au milieu du sommeil profond

---

## Idée 4 : Intégration capteurs dans ton app

Si tu veux envoyer des données custom depuis Arduino/ESP32 vers l'app, ajoute une table :

```sql
CREATE TABLE biometrics_custom (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  recorded_at timestamptz DEFAULT now(),
  type text,  -- 'hrv_manual', 'weight', 'temperature', ...
  value float,
  unit text,
  source text DEFAULT 'arduino'
);
```

Et une route API :
```
POST /api/biometrics
Body: { type: "hrv_manual", value: 58.3, unit: "ms" }
Authorization: Bearer TON_TOKEN_SECRET
```

L'ESP32 envoie ça après chaque mesure. Tu peux afficher ces données à côté des données Garmin dans l'app.

---

## Recommandation de démarrage hardware

Si tu débutes avec le hardware connecté à cette app :

1. **Commencer par le Dashboard physique** (RPi + écran) — le plus visible, le plus utile au quotidien, et ça ne nécessite pas de coder firmware (juste configurer le RPi)

2. **Ensuite le capteur MAX30102** — tu connais déjà PlatformIO/Arduino, la librairie SparkFun MAX3010x est bien documentée, et le protocole I2C est simple

3. **Le réveil intelligent** — combinaison des deux, projet final plus ambitieux

---

*Fichier généré automatiquement par le coach IA — 2026-04-24*

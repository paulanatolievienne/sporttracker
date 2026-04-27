-- ═══════════════════════════════════════════════════════════
--  Sport Tracker – Initial schema
-- ═══════════════════════════════════════════════════════════

-- Statistiques Garmin journalières
CREATE TABLE IF NOT EXISTS garmin_daily_stats (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  date                 DATE NOT NULL UNIQUE,
  steps                INT,
  calories_active      INT,
  calories_total       INT,
  distance_m           FLOAT,
  resting_hr           INT,
  hrv_last_night       FLOAT,
  body_battery_high    INT,
  body_battery_low     INT,
  body_battery_morning INT,
  stress_avg           INT,
  stress_max           INT,
  vo2max               FLOAT,
  weight_kg            FLOAT,
  created_at           TIMESTAMPTZ DEFAULT NOW(),
  updated_at           TIMESTAMPTZ DEFAULT NOW()
);

-- Sommeil Garmin (une ligne par nuit, date = date du réveil)
CREATE TABLE IF NOT EXISTS garmin_sleep (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  date                 DATE NOT NULL UNIQUE,
  sleep_start          TIMESTAMPTZ,
  sleep_end            TIMESTAMPTZ,
  duration_total_s     INT,
  duration_deep_s      INT,
  duration_light_s     INT,
  duration_rem_s       INT,
  duration_awake_s     INT,
  sleep_score          INT,
  created_at           TIMESTAMPTZ DEFAULT NOW(),
  updated_at           TIMESTAMPTZ DEFAULT NOW()
);

-- Séances d'entraînement (Garmin + Apple Health)
CREATE TABLE IF NOT EXISTS activities (
  id                        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  garmin_activity_id        BIGINT UNIQUE,
  activity_type             TEXT NOT NULL,
  start_time                TIMESTAMPTZ NOT NULL,
  duration_s                INT,
  distance_m                FLOAT,
  avg_pace_s_per_km         INT,
  avg_hr                    INT,
  max_hr                    INT,
  calories                  INT,
  elevation_gain_m          FLOAT,
  training_effect_aerobic   FLOAT,
  training_effect_anaerobic FLOAT,
  hr_stream                 JSONB,
  laps                      JSONB,
  source                    TEXT NOT NULL DEFAULT 'garmin',
  raw_data                  JSONB,
  created_at                TIMESTAMPTZ DEFAULT NOW()
);

-- Métriques Apple Health (table générique)
CREATE TABLE IF NOT EXISTS health_metrics (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  metric_type  TEXT NOT NULL,
  value        FLOAT NOT NULL,
  unit         TEXT,
  recorded_at  TIMESTAMPTZ NOT NULL,
  source_name  TEXT,
  source_type  TEXT NOT NULL DEFAULT 'apple_health',
  created_at   TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (metric_type, recorded_at, source_name)
);

-- Repas / logs nutritionnels
CREATE TABLE IF NOT EXISTS nutrition_logs (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  logged_at  TIMESTAMPTZ NOT NULL,
  meal_name  TEXT NOT NULL,
  calories   FLOAT,
  protein_g  FLOAT,
  carbs_g    FLOAT,
  fat_g      FLOAT,
  notes      TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Définitions des habitudes
CREATE TABLE IF NOT EXISTS habits (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name          TEXT NOT NULL,
  icon          TEXT DEFAULT '✓',
  color         TEXT DEFAULT '#7c3aed',
  target_value  FLOAT,
  unit          TEXT,
  active        BOOLEAN DEFAULT TRUE,
  sort_order    INT DEFAULT 0,
  created_at    TIMESTAMPTZ DEFAULT NOW()
);

-- Réalisations quotidiennes
CREATE TABLE IF NOT EXISTS habit_completions (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  habit_id   UUID NOT NULL REFERENCES habits(id) ON DELETE CASCADE,
  date       DATE NOT NULL,
  completed  BOOLEAN DEFAULT FALSE,
  value      FLOAT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (habit_id, date)
);

-- Sessions de chat IA
CREATE TABLE IF NOT EXISTS chat_sessions (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title       TEXT DEFAULT 'Nouvelle conversation',
  ai_provider TEXT DEFAULT 'gemini',
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

-- Messages de chat
CREATE TABLE IF NOT EXISTS chat_messages (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES chat_sessions(id) ON DELETE CASCADE,
  role       TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
  content    TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Configuration utilisateur (une seule ligne)
CREATE TABLE IF NOT EXISTS user_settings (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  daily_calorie_goal  INT DEFAULT 2500,
  daily_protein_g     INT DEFAULT 115,
  daily_carbs_g       INT DEFAULT 300,
  daily_fat_g         INT DEFAULT 80,
  weekly_km_goal      FLOAT DEFAULT 50,
  weekly_sleep_goal_h FLOAT DEFAULT 56,
  preferred_ai        TEXT DEFAULT 'gemini',
  wake_time           TIME DEFAULT '08:30',
  sleep_time          TIME DEFAULT '22:30',
  updated_at          TIMESTAMPTZ DEFAULT NOW()
);

-- Logs de synchronisation
CREATE TABLE IF NOT EXISTS sync_logs (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sync_type     TEXT NOT NULL,
  status        TEXT NOT NULL CHECK (status IN ('success', 'error', 'partial')),
  records_added JSONB,
  error_message TEXT,
  started_at    TIMESTAMPTZ DEFAULT NOW(),
  ended_at      TIMESTAMPTZ
);

-- ─── Index ──────────────────────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_garmin_daily_date     ON garmin_daily_stats(date DESC);
CREATE INDEX IF NOT EXISTS idx_garmin_sleep_date     ON garmin_sleep(date DESC);
CREATE INDEX IF NOT EXISTS idx_activities_time       ON activities(start_time DESC);
CREATE INDEX IF NOT EXISTS idx_activities_type       ON activities(activity_type);
CREATE INDEX IF NOT EXISTS idx_health_metrics_lookup ON health_metrics(metric_type, recorded_at DESC);
CREATE INDEX IF NOT EXISTS idx_nutrition_time        ON nutrition_logs(logged_at DESC);
CREATE INDEX IF NOT EXISTS idx_habit_comp_date       ON habit_completions(date DESC);
CREATE INDEX IF NOT EXISTS idx_habit_comp_habit      ON habit_completions(habit_id, date DESC);
CREATE INDEX IF NOT EXISTS idx_chat_messages_session ON chat_messages(session_id, created_at ASC);

-- ─── Données initiales ──────────────────────────────────────────────────────
INSERT INTO user_settings (id) VALUES (gen_random_uuid())
ON CONFLICT DO NOTHING;

-- Habitudes par défaut (dashboard papier de l'utilisateur)
INSERT INTO habits (name, icon, color, target_value, unit, sort_order) VALUES
  ('Lever 8h30',           '🌅', '#f59e0b', NULL, NULL, 1),
  ('Coucher 22h30',        '🌙', '#6366f1', NULL, NULL, 2),
  ('Téléphone < 4h',       '📵', '#ef4444', 4,    'h',  3),
  ('Sport',                '🏃', '#22c55e', NULL, NULL, 4),
  ('3h deep work',         '🧠', '#3b82f6', 3,    'h',  5),
  ('115g protéines',       '🥩', '#f97316', 115,  'g',  6),
  ('3L eau',               '💧', '#06b6d4', 3,    'L',  7)
ON CONFLICT DO NOTHING;

-- ─── RLS (Row Level Security) ────────────────────────────────────────────────
-- Toutes les routes API utilisent SUPABASE_SERVICE_ROLE_KEY côté serveur.
-- On active RLS et on n'autorise que le service_role à lire/écrire.
ALTER TABLE garmin_daily_stats  ENABLE ROW LEVEL SECURITY;
ALTER TABLE garmin_sleep        ENABLE ROW LEVEL SECURITY;
ALTER TABLE activities          ENABLE ROW LEVEL SECURITY;
ALTER TABLE health_metrics      ENABLE ROW LEVEL SECURITY;
ALTER TABLE nutrition_logs      ENABLE ROW LEVEL SECURITY;
ALTER TABLE habits               ENABLE ROW LEVEL SECURITY;
ALTER TABLE habit_completions   ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_sessions       ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_messages       ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_settings       ENABLE ROW LEVEL SECURITY;
ALTER TABLE sync_logs           ENABLE ROW LEVEL SECURITY;

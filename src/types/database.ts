// Types TypeScript alignés sur le schéma Supabase

export type GarminDailyStat = {
  id: string;
  date: string;
  steps: number | null;
  calories_active: number | null;
  calories_total: number | null;
  distance_m: number | null;
  resting_hr: number | null;
  hrv_last_night: number | null;
  body_battery_high: number | null;
  body_battery_low: number | null;
  body_battery_morning: number | null;
  stress_avg: number | null;
  stress_max: number | null;
  vo2max: number | null;
  weight_kg: number | null;
  created_at: string;
  updated_at: string;
};

export type GarminSleep = {
  id: string;
  date: string;
  sleep_start: string | null;
  sleep_end: string | null;
  duration_total_s: number | null;
  duration_deep_s: number | null;
  duration_light_s: number | null;
  duration_rem_s: number | null;
  duration_awake_s: number | null;
  sleep_score: number | null;
  created_at: string;
  updated_at: string;
};

export type Activity = {
  id: string;
  garmin_activity_id: number | null;
  activity_type: string;
  start_time: string;
  duration_s: number | null;
  distance_m: number | null;
  avg_pace_s_per_km: number | null;
  avg_hr: number | null;
  max_hr: number | null;
  calories: number | null;
  elevation_gain_m: number | null;
  training_effect_aerobic: number | null;
  training_effect_anaerobic: number | null;
  hr_stream: HRPoint[] | null;
  laps: unknown | null;
  source: 'garmin' | 'apple_health';
  raw_data: unknown | null;
  created_at: string;
};

export type HRPoint = { t: number; hr: number };

export type HealthMetric = {
  id: string;
  metric_type: string;
  value: number;
  unit: string | null;
  recorded_at: string;
  source_name: string | null;
  source_type: string;
  created_at: string;
};

export type NutritionLog = {
  id: string;
  logged_at: string;
  meal_name: string;
  calories: number | null;
  protein_g: number | null;
  carbs_g: number | null;
  fat_g: number | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

export type Habit = {
  id: string;
  name: string;
  icon: string;
  color: string;
  target_value: number | null;
  unit: string | null;
  active: boolean;
  sort_order: number;
  created_at: string;
};

export type HabitCompletion = {
  id: string;
  habit_id: string;
  date: string;
  completed: boolean;
  value: number | null;
  created_at: string;
};

export type ChatSession = {
  id: string;
  title: string;
  ai_provider: 'gemini' | 'mistral';
  created_at: string;
};

export type ChatMessage = {
  id: string;
  session_id: string;
  role: 'user' | 'assistant';
  content: string;
  created_at: string;
};

export type UserSettings = {
  id: string;
  daily_calorie_goal: number;
  daily_protein_g: number;
  daily_carbs_g: number;
  daily_fat_g: number;
  weekly_km_goal: number;
  weekly_sleep_goal_h: number;
  preferred_ai: 'gemini' | 'mistral';
  wake_time: string;
  sleep_time: string;
  updated_at: string;
};

export type SyncLog = {
  id: string;
  sync_type: 'garmin' | 'apple_health';
  status: 'success' | 'error' | 'partial';
  records_added: Record<string, number> | null;
  error_message: string | null;
  started_at: string;
  ended_at: string | null;
};

// Type générique Supabase pour le client typé
export type Database = {
  public: {
    Tables: {
      garmin_daily_stats: { Row: GarminDailyStat; Insert: Omit<GarminDailyStat, 'id' | 'created_at' | 'updated_at'>; Update: Partial<GarminDailyStat> };
      garmin_sleep: { Row: GarminSleep; Insert: Omit<GarminSleep, 'id' | 'created_at' | 'updated_at'>; Update: Partial<GarminSleep> };
      activities: { Row: Activity; Insert: Omit<Activity, 'id' | 'created_at'>; Update: Partial<Activity> };
      health_metrics: { Row: HealthMetric; Insert: Omit<HealthMetric, 'id' | 'created_at'>; Update: Partial<HealthMetric> };
      nutrition_logs: { Row: NutritionLog; Insert: Omit<NutritionLog, 'id' | 'created_at' | 'updated_at'>; Update: Partial<NutritionLog> };
      habits: { Row: Habit; Insert: Omit<Habit, 'id' | 'created_at'>; Update: Partial<Habit> };
      habit_completions: { Row: HabitCompletion; Insert: Omit<HabitCompletion, 'id' | 'created_at'>; Update: Partial<HabitCompletion> };
      chat_sessions: { Row: ChatSession; Insert: Omit<ChatSession, 'id' | 'created_at'>; Update: Partial<ChatSession> };
      chat_messages: { Row: ChatMessage; Insert: Omit<ChatMessage, 'id' | 'created_at'>; Update: Partial<ChatMessage> };
      user_settings: { Row: UserSettings; Insert: Omit<UserSettings, 'id'>; Update: Partial<UserSettings> };
      sync_logs: { Row: SyncLog; Insert: Omit<SyncLog, 'id'>; Update: Partial<SyncLog> };
    };
  };
};

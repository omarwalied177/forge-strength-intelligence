-- FORGE AI — core schema
-- Every training fact the app reports is derived from these tables. Nothing is precomputed
-- into a "stat" column: volume, estimated 1RM, hard sets and PRs are computed in lib/calc.ts
-- from the raw sets so a corrected set is reflected everywhere.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- identity
-- ---------------------------------------------------------------------------
create table users (
  id            uuid primary key default gen_random_uuid(),
  email         text not null,
  password_hash text not null,
  name          text not null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create unique index users_email_lower_key on users (lower(email));

create table sessions (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references users(id) on delete cascade,
  token_hash text not null unique,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  user_agent text
);
create index sessions_user_idx on sessions (user_id);

create table profiles (
  user_id              uuid primary key references users(id) on delete cascade,
  height_cm            numeric(5,1),
  birth_date           date,
  sex                  text check (sex in ('male','female','other')),
  experience           text check (experience in ('beginner','intermediate','advanced')),
  goal                 text check (goal in ('cut','bulk','maintain','recomp')),
  training_days_per_week int check (training_days_per_week between 1 and 7),
  split                text,
  units                text not null default 'kg' check (units in ('kg','lb')),
  target_bodyweight_kg numeric(5,1),
  deadlift_goal_kg     numeric(6,2) not null default 200,
  activity_factor      numeric(3,2) not null default 1.55,
  target_rir           numeric(3,1) not null default 2,
  progression_mode     text not null default 'double' check (progression_mode in ('double','linear','manual')),
  onboarded_at         timestamptz,
  updated_at           timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- anatomy + exercise library
-- ---------------------------------------------------------------------------
create table muscle_groups (
  id        serial primary key,
  slug      text not null unique,
  name      text not null,
  region    text not null check (region in ('upper','lower','core')),
  body_view text not null check (body_view in ('front','back','both')),
  sort      int not null default 0
);

create table exercises (
  id               uuid primary key default gen_random_uuid(),
  slug             text not null unique,
  name             text not null,
  primary_muscle   int  not null references muscle_groups(id),
  equipment        text not null,
  movement_pattern text not null,
  difficulty       text not null check (difficulty in ('beginner','intermediate','advanced')),
  classification   text not null check (classification in ('compound','isolation')),
  instructions     text not null,
  technique        text,
  common_mistakes  text,
  rom_notes        text,
  is_custom        bool not null default false,
  owner_id         uuid references users(id) on delete cascade,
  created_at       timestamptz not null default now()
);
create index exercises_primary_muscle_idx on exercises (primary_muscle);
create index exercises_owner_idx on exercises (owner_id);

create table exercise_muscles (
  exercise_id  uuid not null references exercises(id) on delete cascade,
  muscle_id    int  not null references muscle_groups(id) on delete cascade,
  role         text not null check (role in ('primary','secondary')),
  contribution numeric(3,2) not null default 1.0,
  primary key (exercise_id, muscle_id)
);

-- ---------------------------------------------------------------------------
-- training
-- ---------------------------------------------------------------------------
create table workout_sessions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references users(id) on delete cascade,
  name        text not null,
  started_at  timestamptz not null default now(),
  ended_at    timestamptz,
  notes       text,
  session_rpe numeric(3,1),
  created_at  timestamptz not null default now()
);
create index workout_sessions_user_started_idx on workout_sessions (user_id, started_at desc);

create table session_exercises (
  id             uuid primary key default gen_random_uuid(),
  session_id     uuid not null references workout_sessions(id) on delete cascade,
  exercise_id    uuid not null references exercises(id),
  position       int not null default 0,
  superset_group int,
  notes          text
);
create index session_exercises_session_idx on session_exercises (session_id, position);

create table set_entries (
  id                 uuid primary key default gen_random_uuid(),
  session_exercise_id uuid not null references session_exercises(id) on delete cascade,
  set_index          int not null,
  weight_kg          numeric(6,2) not null check (weight_kg >= 0),
  reps               int not null check (reps >= 0 and reps <= 200),
  rir                numeric(3,1) check (rir >= 0 and rir <= 10),
  rpe                numeric(3,1) check (rpe >= 1 and rpe <= 10),
  set_type           text not null default 'working'
                     check (set_type in ('warmup','working','drop','rest_pause','failure','backoff')),
  rest_seconds       int,
  completed          bool not null default true,
  created_at         timestamptz not null default now()
);
create index set_entries_se_idx on set_entries (session_exercise_id, set_index);

create table personal_records (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references users(id) on delete cascade,
  exercise_id  uuid not null references exercises(id) on delete cascade,
  kind         text not null check (kind in ('e1rm','weight','reps','volume')),
  value        numeric(8,2) not null,
  weight_kg    numeric(6,2),
  reps         int,
  achieved_at  timestamptz not null,
  set_entry_id uuid references set_entries(id) on delete set null
);
create unique index personal_records_unique on personal_records (user_id, exercise_id, kind);
create index personal_records_user_idx on personal_records (user_id, achieved_at desc);

-- ---------------------------------------------------------------------------
-- body, nutrition, recovery
-- ---------------------------------------------------------------------------
create table body_metrics (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references users(id) on delete cascade,
  measured_on  date not null,
  weight_kg    numeric(5,1),
  body_fat_pct numeric(4,1) check (body_fat_pct > 0 and body_fat_pct < 70),
  lean_mass_kg numeric(5,1),
  waist_cm     numeric(5,1),
  chest_cm     numeric(5,1),
  arm_cm       numeric(5,1),
  thigh_cm     numeric(5,1),
  notes        text
);
create unique index body_metrics_user_day on body_metrics (user_id, measured_on);

create table nutrition_days (
  id        uuid primary key default gen_random_uuid(),
  user_id   uuid not null references users(id) on delete cascade,
  day       date not null,
  calories  int check (calories >= 0),
  protein_g numeric(6,1),
  carbs_g   numeric(6,1),
  fat_g     numeric(6,1),
  fiber_g   numeric(6,1),
  water_ml  int
);
create unique index nutrition_days_user_day on nutrition_days (user_id, day);

create table recovery_logs (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references users(id) on delete cascade,
  day           date not null,
  sleep_hours   numeric(4,1) check (sleep_hours >= 0 and sleep_hours <= 24),
  sleep_quality int check (sleep_quality between 1 and 5),
  soreness      int check (soreness between 1 and 5),
  energy        int check (energy between 1 and 5),
  motivation    int check (motivation between 1 and 5),
  resting_hr    int,
  note          text
);
create unique index recovery_logs_user_day on recovery_logs (user_id, day);

-- ---------------------------------------------------------------------------
-- intelligence
-- ---------------------------------------------------------------------------
create table insights (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references users(id) on delete cascade,
  kind       text not null,
  title      text not null,
  body       text not null,
  evidence   jsonb not null default '{}'::jsonb,
  confidence numeric(3,2),
  created_at timestamptz not null default now()
);
create index insights_user_idx on insights (user_id, created_at desc);

create table model_versions (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  version    text not null,
  trained_at timestamptz,
  dataset    text,
  metrics    jsonb not null default '{}'::jsonb,
  notes      text,
  unique (name, version)
);

create table predictions (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references users(id) on delete cascade,
  model_version_id uuid references model_versions(id) on delete set null,
  exercise_id      uuid references exercises(id) on delete cascade,
  kind             text not null,
  value            numeric(8,2) not null,
  lower_bound      numeric(8,2),
  upper_bound      numeric(8,2),
  confidence       numeric(3,2),
  inputs           jsonb not null default '{}'::jsonb,
  created_at       timestamptz not null default now()
);
create index predictions_user_idx on predictions (user_id, created_at desc);

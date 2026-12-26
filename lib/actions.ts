"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { one, query } from "./db";
import { createSession, currentUser, destroySession, hashPassword, requireUser, verifyPassword } from "./auth";
import { e1rm, num } from "./calc";

export type ActionState = { error?: string } | null;

export async function signUp(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");

  if (name.length < 2) return { error: "Enter your name." };
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { error: "That email doesn't look right." };
  if (password.length < 8) return { error: "Use at least 8 characters for the password." };

  const existing = await one("select id from users where lower(email) = $1", [email]);
  if (existing) return { error: "An account with that email already exists." };

  const hash = await hashPassword(password);
  const user = await one<{ id: string }>(
    "insert into users (email, password_hash, name) values ($1, $2, $3) returning id",
    [email, hash, name],
  );
  if (!user) return { error: "Could not create the account. Try again." };
  await query("insert into profiles (user_id) values ($1) on conflict do nothing", [user.id]);
  await createSession(user.id);
  redirect("/dashboard");
}

export async function signIn(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const user = await one<{ id: string; password_hash: string }>(
    "select id, password_hash from users where lower(email) = $1",
    [email],
  );
  if (!user || !(await verifyPassword(password, user.password_hash))) {
    return { error: "Wrong email or password." };
  }
  await createSession(user.id);
  redirect("/dashboard");
}

export async function signOut() {
  await destroySession();
  redirect("/login");
}

export async function updateProfile(formData: FormData) {
  const user = await requireUser();
  const units = String(formData.get("units") ?? "kg") === "lb" ? "lb" : "kg";
  const goal = String(formData.get("goal") ?? "maintain");
  const experience = String(formData.get("experience") ?? "beginner");
  const days = Number(formData.get("training_days_per_week") ?? 4);
  const height = formData.get("height_cm") ? Number(formData.get("height_cm")) : null;
  const target = formData.get("target_bodyweight_kg") ? Number(formData.get("target_bodyweight_kg")) : null;
  const deadlift = formData.get("deadlift_goal_kg") ? Number(formData.get("deadlift_goal_kg")) : 200;

  await query(
    `insert into profiles (user_id, units, goal, experience, training_days_per_week, height_cm,
       target_bodyweight_kg, deadlift_goal_kg, onboarded_at, updated_at)
     values ($1,$2,$3,$4,$5,$6,$7,$8, now(), now())
     on conflict (user_id) do update set units = excluded.units, goal = excluded.goal,
       experience = excluded.experience, training_days_per_week = excluded.training_days_per_week,
       height_cm = excluded.height_cm, target_bodyweight_kg = excluded.target_bodyweight_kg,
       deadlift_goal_kg = excluded.deadlift_goal_kg, onboarded_at = now(), updated_at = now()`,
    [user.id, units, goal, experience, days, height, target, deadlift],
  );
  revalidatePath("/settings");
  revalidatePath("/dashboard");
}

export async function logBodyweight(formData: FormData) {
  const user = await requireUser();
  const weight = Number(formData.get("weight_kg"));
  const bodyFat = formData.get("body_fat_pct") ? Number(formData.get("body_fat_pct")) : null;
  if (!weight || weight <= 20 || weight > 400) return;
  const lean = bodyFat ? weight * (1 - bodyFat / 100) : null;
  const day = new Date().toISOString().slice(0, 10);
  await query(
    `insert into body_metrics (user_id, measured_on, weight_kg, body_fat_pct, lean_mass_kg)
     values ($1,$2,$3,$4,$5)
     on conflict (user_id, measured_on) do update set weight_kg = excluded.weight_kg,
       body_fat_pct = excluded.body_fat_pct, lean_mass_kg = excluded.lean_mass_kg`,
    [user.id, day, weight, bodyFat, lean],
  );
  revalidatePath("/dashboard");
  revalidatePath("/body");
}

/** Opens today's session, or returns the one already open, so logging never loses work. */
export async function startSession(name: string): Promise<string> {
  const user = await requireUser();
  const open = await one<{ id: string }>(
    "select id from workout_sessions where user_id = $1 and ended_at is null order by started_at desc limit 1",
    [user.id],
  );
  if (open) return open.id;
  const row = await one<{ id: string }>(
    "insert into workout_sessions (user_id, name) values ($1, $2) returning id",
    [user.id, name.trim() || "Session"],
  );
  revalidatePath("/log");
  return row!.id;
}

export async function addExercise(sessionId: string, exerciseId: string) {
  const user = await requireUser();
  const owned = await one(
    `select s.id from workout_sessions s where s.id = $1 and s.user_id = $2 and s.ended_at is null`,
    [sessionId, user.id],
  );
  if (!owned) throw new Error("Session not found");
  const next = await one<{ n: string }>(
    "select coalesce(max(position), -1) + 1 as n from session_exercises where session_id = $1",
    [sessionId],
  );
  await query(
    "insert into session_exercises (session_id, exercise_id, position) values ($1,$2,$3)",
    [sessionId, exerciseId, Number(next?.n ?? 0)],
  );
  revalidatePath("/log");
}

export async function removeExercise(sessionExerciseId: string) {
  const user = await requireUser();
  await query(
    `delete from session_exercises se using workout_sessions s
      where se.id = $1 and se.session_id = s.id and s.user_id = $2 and s.ended_at is null`,
    [sessionExerciseId, user.id],
  );
  revalidatePath("/log");
}

export async function logSet(input: {
  sessionExerciseId: string;
  weight: number;
  reps: number;
  rir: number | null;
  setType: string;
}) {
  const user = await requireUser();
  const se = await one<{ id: string; exercise_id: string; session_id: string }>(
    `select se.id, se.exercise_id, se.session_id from session_exercises se
       join workout_sessions s on s.id = se.session_id
      where se.id = $1 and s.user_id = $2 and s.ended_at is null`,
    [input.sessionExerciseId, user.id],
  );
  if (!se) throw new Error("Exercise not found in an open session");
  const idx = await one<{ n: string }>(
    "select coalesce(max(set_index), 0) + 1 as n from set_entries where session_exercise_id = $1",
    [se.id],
  );
  await query(
    `insert into set_entries (session_exercise_id, set_index, weight_kg, reps, rir, rpe, set_type)
     values ($1,$2,$3,$4,$5,$6,$7)`,
    [se.id, Number(idx?.n ?? 1), input.weight, input.reps, input.rir,
      input.rir === null ? null : 10 - input.rir, input.setType],
  );
  if (input.setType !== "warmup" && input.reps > 0) {
    await syncPersonalRecords(user.id, se.exercise_id);
  }
  revalidatePath("/log");
  revalidatePath("/dashboard");
}

/** Recomputes the stored PR rows for one exercise from the sets themselves. */
export async function syncPersonalRecords(userId: string, exerciseId: string) {
  const sets = await query<{ id: string; weight_kg: string; reps: number; achieved_at: string }>(
    `select st.id, st.weight_kg, st.reps, s.started_at as achieved_at
       from set_entries st
       join session_exercises se on se.id = st.session_exercise_id
       join workout_sessions s on s.id = se.session_id
      where se.exercise_id = $1 and s.user_id = $2 and st.set_type <> 'warmup' and st.reps > 0`,
    [exerciseId, userId],
  );
  if (!sets.length) return;
  const bestE1 = sets.reduce((best, s) => {
    const value = e1rm(num(s.weight_kg), s.reps);
    return value > best.value ? { value, set: s } : best;
  }, { value: 0, set: sets[0] });
  const bestWeight = sets.reduce((best, s) =>
    num(s.weight_kg) > num(best.weight_kg) ? s : best, sets[0]);

  for (const [kind, value, set] of [
    ["e1rm", bestE1.value, bestE1.set],
    ["weight", num(bestWeight.weight_kg), bestWeight],
  ] as const) {
    await query(
      `insert into personal_records (user_id, exercise_id, kind, value, weight_kg, reps, achieved_at, set_entry_id)
       values ($1,$2,$3,$4,$5,$6,$7,$8)
       on conflict (user_id, exercise_id, kind) do update set value = excluded.value,
         weight_kg = excluded.weight_kg, reps = excluded.reps,
         achieved_at = excluded.achieved_at, set_entry_id = excluded.set_entry_id
       where personal_records.value < excluded.value`,
      [userId, exerciseId, kind, value, num(set.weight_kg), set.reps, set.achieved_at, set.id],
    );
  }
}

export async function finishSession(sessionId: string, sessionRpe: number | null) {
  const user = await requireUser();
  await query(
    `update workout_sessions set ended_at = now(), session_rpe = $3
      where id = $1 and user_id = $2 and ended_at is null`,
    [sessionId, user.id, sessionRpe],
  );
  const exercises = await query<{ exercise_id: string }>(
    `select distinct se.exercise_id from session_exercises se
      join workout_sessions s on s.id = se.session_id
     where s.id = $1 and s.user_id = $2`,
    [sessionId, user.id],
  );
  for (const e of exercises) await syncPersonalRecords(user.id, e.exercise_id);
  revalidatePath("/log");
  revalidatePath("/dashboard");
  revalidatePath("/history");
}

export async function discardSession(sessionId: string) {
  const user = await requireUser();
  await query("delete from workout_sessions where id = $1 and user_id = $2 and ended_at is null", [sessionId, user.id]);
  revalidatePath("/log");
}

export async function createCustomExercise(formData: FormData) {
  const user = await requireUser();
  const name = String(formData.get("name") ?? "").trim();
  const muscleId = Number(formData.get("primary_muscle"));
  if (!name || !muscleId) return;
  const slug = `custom-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${Math.random().toString(36).slice(2, 6)}`;
  const row = await one<{ id: string }>(
    `insert into exercises (slug, name, primary_muscle, equipment, movement_pattern, difficulty,
       classification, instructions, is_custom, owner_id)
     values ($1,$2,$3,'other','isolation','beginner','isolation','Custom exercise.', true, $4) returning id`,
    [slug, name, muscleId, user.id],
  );
  if (row) await query(
    "insert into exercise_muscles (exercise_id, muscle_id, role, contribution) values ($1,$2,'primary',1)",
    [row.id, muscleId],
  );
  revalidatePath("/library");
}

export async function seedDemoIfEmpty() {
  const user = await currentUser();
  return Boolean(user);
}

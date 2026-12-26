import { requireUser } from "@/lib/auth";
import { one, query } from "@/lib/db";
import { e1rm, num, round } from "@/lib/calc";
import { Logger } from "@/components/Logger";
import { LocalTime } from "@/components/LocalTime";

export const dynamic = "force-dynamic";

export default async function LogPage() {
  const user = await requireUser();

  const session = await one<{ id: string; name: string; started_at: string }>(
    "select id, name, started_at from workout_sessions where user_id = $1 and ended_at is null order by started_at desc limit 1",
    [user.id],
  );

  const exercises = await query<{ id: string; name: string; muscle: string }>(
    `select e.id, e.name, mg.name as muscle from exercises e join muscle_groups mg on mg.id = e.primary_muscle
      where e.owner_id is null or e.owner_id = $1
      order by mg.sort, e.name`,
    [user.id],
  );

  const rows = session
    ? await query<{
        session_exercise_id: string; exercise_id: string; name: string; muscle: string;
        sets: { id: string; weight: number; reps: number; rir: number | null; set_type: string }[] | null;
      }>(
        `select se.id as session_exercise_id, se.exercise_id, e.name, mg.name as muscle,
                (select json_agg(json_build_object('id', st.id, 'weight', st.weight_kg::float, 'reps', st.reps,
                        'rir', st.rir::float, 'set_type', st.set_type) order by st.set_index)
                   from set_entries st where st.session_exercise_id = se.id) as sets
           from session_exercises se
           join exercises e on e.id = se.exercise_id
           join muscle_groups mg on mg.id = e.primary_muscle
          where se.session_id = $1
          order by se.position`,
        [session.id],
      )
    : [];

  const previous = session
    ? await query<{ exercise_id: string; weight_kg: string; reps: number; rir: string | null }>(
        `select distinct on (se.exercise_id) se.exercise_id, st.weight_kg, st.reps, st.rir
           from set_entries st
           join session_exercises se on se.id = st.session_exercise_id
           join workout_sessions s on s.id = se.session_id
          where s.user_id = $1 and s.id <> $2 and st.set_type <> 'warmup'
          order by se.exercise_id, s.started_at desc`,
        [user.id, session.id],
      )
    : [];

  const bests = await query<{ exercise_id: string; value: string }>(
    "select exercise_id, value from personal_records where user_id = $1 and kind = 'e1rm'",
    [user.id],
  );

  const prevByExercise = new Map(previous.map((p) => [p.exercise_id, p]));
  const bestByExercise = new Map(bests.map((b) => [b.exercise_id, num(b.value)]));

  const items = rows.map((r) => {
    const prev = prevByExercise.get(r.exercise_id);
    const sets = r.sets ?? [];
    return {
      sessionExerciseId: r.session_exercise_id,
      exerciseId: r.exercise_id,
      name: r.name,
      muscle: r.muscle,
      sets,
      previous: prev ? { weight: num(prev.weight_kg), reps: prev.reps, rir: prev.rir === null ? null : num(prev.rir) } : null,
      best: bestByExercise.has(r.exercise_id) ? round(bestByExercise.get(r.exercise_id)!, 1) : sets.length
        ? round(Math.max(...sets.filter((s) => s.set_type !== "warmup").map((s) => e1rm(s.weight, s.reps))), 1)
        : null,
    };
  });

  return (
    <>
      <div className="page-head">
        <div>
          <h1>{session ? session.name : "Live workout"}</h1>
          <p>
            {session
              ? <>Started <LocalTime iso={session.started_at} mode="time" />. Sets save the moment you log them.</>
              : "Fast set logging: pick a movement, type weight and reps, press Log set. Previous performance is pulled for you."}
          </p>
        </div>
        {session && <span className="chip" data-on="true">Session open</span>}
      </div>
      <Logger sessionId={session?.id ?? null} items={items} exercises={exercises} />
    </>
  );
}

import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { query } from "@/lib/db";
import { num, round } from "@/lib/calc";

export const dynamic = "force-dynamic";

export default async function History() {
  const user = await requireUser();
  const sessions = await query<{
    id: string; name: string; started_at: string; ended_at: string | null;
    volume: string; sets: string; exercises: string;
  }>(
    `select s.id, s.name, s.started_at, s.ended_at,
            coalesce(sum(st.weight_kg * st.reps), 0) as volume,
            count(st.id) as sets,
            count(distinct se.exercise_id) as exercises
       from workout_sessions s
       left join session_exercises se on se.session_id = s.id
       left join set_entries st on st.session_exercise_id = se.id and st.set_type <> 'warmup'
      where s.user_id = $1
      group by s.id
      order by s.started_at desc
      limit 60`,
    [user.id],
  );

  return (
    <>
      <div className="page-head">
        <div>
          <h1>History</h1>
          <p>{sessions.length} sessions, newest first. Volume counts working sets only.</p>
        </div>
        <Link href="/log" className="btn btn-ember">Log a session</Link>
      </div>
      <section className="panel">
        <div className="rows">
          {sessions.length === 0 && <div className="empty">No sessions yet.</div>}
          {sessions.map((s) => (
            <div className="row" key={s.id}>
              <div className="r-main">
                <b>{s.name}{s.ended_at ? "" : " · open"}</b>
                <span>
                  {new Date(s.started_at).toLocaleString(undefined, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                  {" · "}{s.exercises} exercises · {s.sets} sets
                </span>
              </div>
              <div className="r-val mono">{Math.round(num(s.volume)).toLocaleString()} kg</div>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}

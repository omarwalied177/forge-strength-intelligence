import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { one, query } from "@/lib/db";
import { formatKg, num, round, startOfWeek } from "@/lib/calc";
import { MuscleBars, Sparkline, VolumeBars } from "@/components/Charts";

export const dynamic = "force-dynamic";

export default async function Dashboard() {
  const user = await requireUser();
  const units = (user.units === "lb" ? "lb" : "kg") as "kg" | "lb";

  const [profile, body, prevBody] = await Promise.all([
    one<{ goal: string | null; experience: string | null; deadlift_goal_kg: string; training_days_per_week: number | null; onboarded_at: string | null }>(
      "select goal, experience, deadlift_goal_kg, training_days_per_week, onboarded_at from profiles where user_id = $1",
      [user.id],
    ),
    one<{ measured_on: string; weight_kg: string; body_fat_pct: string | null; lean_mass_kg: string | null }>(
      "select measured_on, weight_kg, body_fat_pct, lean_mass_kg from body_metrics where user_id = $1 order by measured_on desc limit 1",
      [user.id],
    ),
    one<{ weight_kg: string }>(
      "select weight_kg from body_metrics where user_id = $1 and measured_on <= current_date - 28 order by measured_on desc limit 1",
      [user.id],
    ),
  ]);

  const weeks = await query<{ week: string; volume: string; sessions: string }>(
    `select to_char(date_trunc('week', s.started_at), 'YYYY-MM-DD') as week,
            coalesce(sum(st.weight_kg * st.reps), 0) as volume,
            count(distinct s.id) as sessions
       from workout_sessions s
       left join session_exercises se on se.session_id = s.id
       left join set_entries st on st.session_exercise_id = se.id and st.set_type <> 'warmup'
      where s.user_id = $1 and s.started_at >= date_trunc('week', now()) - interval '7 weeks'
      group by 1 order by 1`,
    [user.id],
  );

  const [totals] = await query<{ workouts: string; sets: string; volume: string; prs: string }>(
    `select count(distinct s.id) as workouts,
            count(st.id) as sets,
            coalesce(sum(st.weight_kg * st.reps), 0) as volume,
            (select count(*) from personal_records where user_id = $1) as prs
       from workout_sessions s
       left join session_exercises se on se.session_id = s.id
       left join set_entries st on st.session_exercise_id = se.id and st.set_type <> 'warmup'
      where s.user_id = $1`,
    [user.id],
  );

  const weekVolume = await query<{ volume: string; sessions: string; hard: string }>(
    `select coalesce(sum(st.weight_kg * st.reps), 0) as volume,
            count(distinct s.id) as sessions,
            count(st.id) filter (where coalesce(st.rir, 10 - coalesce(st.rpe, 10)) <= 4) as hard
       from workout_sessions s
       left join session_exercises se on se.session_id = s.id
       left join set_entries st on st.session_exercise_id = se.id and st.set_type <> 'warmup'
      where s.user_id = $1 and s.started_at >= date_trunc('week', now())`,
    [user.id],
  );

  const prs = await query<{ name: string; value: string; weight_kg: string; reps: number; achieved_at: string }>(
    `select e.name, pr.value, pr.weight_kg, pr.reps, pr.achieved_at
       from personal_records pr join exercises e on e.id = pr.exercise_id
      where pr.user_id = $1 and pr.kind = 'e1rm'
      order by pr.achieved_at desc limit 5`,
    [user.id],
  );

  const muscles = await query<{ name: string; sets: string }>(
    `select mg.name, count(st.id) filter (where coalesce(st.rir, 10 - coalesce(st.rpe, 10)) <= 4) as sets
       from muscle_groups mg
       left join exercises e on e.primary_muscle = mg.id
       left join session_exercises se on se.exercise_id = e.id
       left join set_entries st on st.session_exercise_id = se.id
       left join workout_sessions s on s.id = se.session_id and s.user_id = $1
      where s.started_at >= now() - interval '7 days' or s.id is null
      group by mg.name, mg.sort order by mg.sort`,
    [user.id],
  );

  const recent = await query<{ id: string; name: string; started_at: string; volume: string; sets: string; ended_at: string | null }>(
    `select s.id, s.name, s.started_at, s.ended_at,
            coalesce(sum(st.weight_kg * st.reps), 0) as volume,
            count(st.id) as sets
       from workout_sessions s
       left join session_exercises se on se.session_id = s.id
       left join set_entries st on st.session_exercise_id = se.id and st.set_type <> 'warmup'
      where s.user_id = $1
      group by s.id order by s.started_at desc limit 5`,
    [user.id],
  );

  const weights = await query<{ measured_on: string; weight_kg: string }>(
    "select measured_on, weight_kg from body_metrics where user_id = $1 and weight_kg is not null order by measured_on",
    [user.id],
  );

  const bw = body ? num(body.weight_kg) : null;
  const bwDelta = bw !== null && prevBody ? round(bw - num(prevBody.weight_kg), 1) : null;
  const volumeThisWeek = num(weekVolume[0]?.volume);
  const sessionsThisWeek = Number(weekVolume[0]?.sessions ?? 0);
  const target = profile?.training_days_per_week ?? 4;
  const deadlift = prs.find((p) => /deadlift/i.test(p.name));
  const goalPct = deadlift ? Math.min(100, (num(deadlift.value) / num(profile?.deadlift_goal_kg ?? 200)) * 100) : 0;

  // Always render the last eight calendar weeks, including empty ones, so a single
  // session does not stretch into a bar the width of the panel.
  const thisMonday = startOfWeek(new Date());
  const byWeek = new Map(weeks.map((w) => [w.week, num(w.volume)]));
  const bars = Array.from({ length: 8 }, (_, i) => {
    const d = new Date(thisMonday);
    d.setDate(d.getDate() - (7 - i) * 7);
    const key = d.toISOString().slice(0, 10);
    return { label: key, value: byWeek.get(key) ?? 0 };
  });

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Command center</h1>
          <p>
            Everything below is computed from the sets in your database. Nothing here is a sample figure.
          </p>
        </div>
        <Link href="/log" className="btn btn-ember">Start a workout</Link>
      </div>

      <div className="grid g-4" style={{ marginBottom: 14 }}>
        <div className="panel stat">
          <div className="label">Body weight</div>
          <div className="value mono">{bw !== null ? round(units === "lb" ? bw * 2.20462 : bw, 1) : "--"}<small>{units}</small></div>
          <div className="sub">
            {bwDelta !== null ? `${bwDelta > 0 ? "+" : ""}${round(units === "lb" ? bwDelta * 2.20462 : bwDelta, 1)} ${units} over 4 weeks` : "Log a weight to start the trend"}
          </div>
        </div>
        <div className="panel stat">
          <div className="label">Volume this week</div>
          <div className="value mono">{Math.round(volumeThisWeek).toLocaleString()}<small>kg</small></div>
          <div className="sub">{Number(weekVolume[0]?.hard ?? 0)} hard sets</div>
        </div>
        <div className="panel stat">
          <div className="label">Sessions</div>
          <div className="value mono">{sessionsThisWeek}<small>/ {target}</small></div>
          <div className="sub">this week, target {target}</div>
        </div>
        <div className="panel stat">
          <div className="label">Deadlift goal</div>
          <div className="value mono">{deadlift ? Math.round(num(deadlift.value)) : "--"}<small>/ {Math.round(num(profile?.deadlift_goal_kg ?? 200))} kg e1RM</small></div>
          <div className="sub">{deadlift ? `${Math.round(goalPct)}% of the road to ${Math.round(num(profile?.deadlift_goal_kg ?? 200))} kg` : "No deadlift logged yet"}</div>
        </div>
      </div>

      <div className="grid g-side" style={{ marginBottom: 14 }}>
        <section className="panel">
          <div className="panel-head">
            <h2>Weekly volume</h2>
            <span className="tag">last 8 weeks</span>
          </div>
          <div className="panel-body">
            {bars.length ? <VolumeBars data={bars} /> : <div className="empty">No sessions yet. Your first logged workout draws this chart.</div>}
          </div>
        </section>
        <section className="panel">
          <div className="panel-head">
            <h2>Body weight</h2>
            <span className="tag">{weights.length} readings</span>
          </div>
          <div className="panel-body">
            {weights.length > 1 ? (
              <Sparkline data={weights.map((w) => ({ label: w.measured_on, value: num(w.weight_kg) }))} />
            ) : (
              <div className="empty">Two readings make a trend.</div>
            )}
            <div className="note" style={{ marginTop: 10 }}>
              {bw !== null
                ? `Latest ${formatKg(bw, units)}${body?.body_fat_pct ? `, body fat estimate ${round(num(body.body_fat_pct), 1)}%` : ""}${body?.lean_mass_kg ? `, lean mass ${formatKg(num(body.lean_mass_kg), units)}` : ""}.`
                : "Body fat and lean mass appear once you log them."}
            </div>
          </div>
        </section>
      </div>

      <div className="grid g-side">
        <section className="panel">
          <div className="panel-head">
            <h2>Recent sessions</h2>
            <Link href="/history" className="tag">All</Link>
          </div>
          <div className="rows">
            {recent.length === 0 && <div className="empty">Nothing logged yet.</div>}
            {recent.map((s) => (
              <div className="row" key={s.id}>
                <div className="r-main">
                  <b>{s.name}</b>
                  <span>{new Date(s.started_at).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })} · {s.sets} sets{s.ended_at ? "" : " · open"}</span>
                </div>
                <div className="r-val mono">{Math.round(num(s.volume)).toLocaleString()} kg</div>
              </div>
            ))}
          </div>
        </section>
        <section className="panel">
          <div className="panel-head">
            <h2>Hard sets by muscle</h2>
            <span className="tag">7 days</span>
          </div>
          <div className="panel-body">
            <MuscleBars data={muscles.map((m) => ({ name: m.name, sets: Number(m.sets) }))} />
          </div>
        </section>
      </div>

      <section className="panel" style={{ marginTop: 14 }}>
        <div className="panel-head">
          <h2>Recent personal records</h2>
          <span className="tag">estimated 1RM</span>
        </div>
        <div className="rows">
          {prs.length === 0 && <div className="empty">Finish a workout and your records land here.</div>}
          {prs.map((p) => (
            <div className="row" key={p.name}>
              <div className="r-main">
                <b>{p.name}</b>
                <span>{p.reps} x {round(num(p.weight_kg), 1)} kg · {new Date(p.achieved_at).toLocaleDateString()}</span>
              </div>
              <div className="r-val mono">{round(num(p.value), 1)} kg</div>
            </div>
          ))}
        </div>
      </section>

      <p className="note" style={{ marginTop: 18 }}>
        {Number(totals?.workouts ?? 0)} workouts, {Number(totals?.sets ?? 0)} sets and{" "}
        {Math.round(num(totals?.volume)).toLocaleString()} kg lifted in total.
        {profile?.onboarded_at ? "" : " Finish your profile in Settings so targets and estimates match you."}
      </p>
    </>
  );
}

import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { one, query } from "@/lib/db";
import { e1rm, num, round } from "@/lib/calc";
import { LocalTime } from "@/components/LocalTime";

export const dynamic = "force-dynamic";

export default async function ExercisePage({ params }: { params: Promise<{ slug: string }> }) {
  const user = await requireUser();
  const { slug } = await params;
  const ex = await one<{
    id: string; name: string; equipment: string; movement_pattern: string; difficulty: string;
    classification: string; instructions: string; technique: string | null; common_mistakes: string | null;
    rom_notes: string | null; muscle: string;
  }>(
    `select e.*, mg.name as muscle from exercises e join muscle_groups mg on mg.id = e.primary_muscle
      where e.slug = $1 and (e.owner_id is null or e.owner_id = $2)`,
    [slug, user.id],
  );
  if (!ex) notFound();

  const secondary = await query<{ name: string }>(
    `select mg.name from exercise_muscles em join muscle_groups mg on mg.id = em.muscle_id
      where em.exercise_id = $1 and em.role = 'secondary' order by mg.sort`,
    [ex.id],
  );

  const history = await query<{ started_at: string; weight_kg: string; reps: number; rir: string | null }>(
    `select s.started_at, st.weight_kg, st.reps, st.rir
       from set_entries st
       join session_exercises se on se.id = st.session_exercise_id
       join workout_sessions s on s.id = se.session_id
      where se.exercise_id = $1 and s.user_id = $2 and st.set_type <> 'warmup'
      order by s.started_at desc limit 12`,
    [ex.id, user.id],
  );
  const best = history.reduce((b, h) => Math.max(b, e1rm(num(h.weight_kg), h.reps)), 0);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>{ex.name}</h1>
          <p>{ex.muscle}{secondary.length ? `, with ${secondary.map((s) => s.name.toLowerCase()).join(", ")}` : ""} · {ex.equipment} · {ex.classification} · {ex.difficulty}</p>
        </div>
      </div>

      <div className="grid g-2">
        <section className="panel">
          <div className="panel-head"><h2>How to run it</h2></div>
          <div className="panel-body" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <p style={{ margin: 0, fontSize: 13, lineHeight: 1.65 }}>{ex.instructions}</p>
            {ex.technique && <p style={{ margin: 0, fontSize: 13, lineHeight: 1.65, color: "var(--ink-2)" }}>{ex.technique}</p>}
            <div>
              <div className="label" style={{ marginBottom: 6 }}>Common mistakes</div>
              <p style={{ margin: 0, fontSize: 12.5, lineHeight: 1.6, color: "var(--ink-2)" }}>{ex.common_mistakes}</p>
            </div>
            <div>
              <div className="label" style={{ marginBottom: 6 }}>Range of motion</div>
              <p style={{ margin: 0, fontSize: 12.5, lineHeight: 1.6, color: "var(--ink-2)" }}>{ex.rom_notes}</p>
            </div>
          </div>
        </section>
        <section className="panel">
          <div className="panel-head">
            <h2>Your numbers</h2>
            <span className="tag">best e1RM {best ? `${round(best, 1)} kg` : "--"}</span>
          </div>
          <div className="rows">
            {history.length === 0 && <div className="empty">No sets logged for this movement yet.</div>}
            {history.map((h, i) => (
              <div className="row" key={i}>
                <div className="r-main">
                  <b className="mono">{round(num(h.weight_kg), 1)} kg x {h.reps}</b>
                  <span><LocalTime iso={h.started_at} />{h.rir ? ` · ${h.rir} RIR` : ""}</span>
                </div>
                <div className="r-val mono">{round(e1rm(num(h.weight_kg), h.reps), 1)} kg</div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}

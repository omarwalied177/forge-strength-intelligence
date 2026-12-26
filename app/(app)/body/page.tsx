import { requireUser } from "@/lib/auth";
import { query } from "@/lib/db";
import { logBodyweight } from "@/lib/actions";
import { num, round } from "@/lib/calc";

export const dynamic = "force-dynamic";

export default async function BodyPage() {
  const user = await requireUser();
  const rows = await query<{ measured_on: string; weight_kg: string | null; body_fat_pct: string | null; lean_mass_kg: string | null }>(
    "select measured_on, weight_kg, body_fat_pct, lean_mass_kg from body_metrics where user_id = $1 order by measured_on desc limit 60",
    [user.id],
  );

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Body</h1>
          <p>Weight, body fat estimate and lean mass over time. One entry per day; logging again the same day updates it.</p>
        </div>
      </div>

      <form action={logBodyweight} className="panel panel-body" style={{ display: "flex", gap: 10, alignItems: "flex-end", marginBottom: 14, flexWrap: "wrap" }}>
        <div className="field" style={{ width: 150 }}>
          <label htmlFor="weight_kg">Weight (kg)</label>
          <input id="weight_kg" name="weight_kg" inputMode="decimal" required />
        </div>
        <div className="field" style={{ width: 150 }}>
          <label htmlFor="body_fat_pct">Body fat % (optional)</label>
          <input id="body_fat_pct" name="body_fat_pct" inputMode="decimal" />
        </div>
        <button className="btn btn-ember" type="submit">Save today</button>
      </form>

      <section className="panel">
        <div className="rows">
          {rows.length === 0 && <div className="empty">No measurements yet.</div>}
          {rows.map((r) => (
            <div className="row" key={r.measured_on}>
              <div className="r-main">
                <b className="mono">{r.weight_kg ? `${round(num(r.weight_kg), 1)} kg` : "--"}</b>
                <span>{new Date(r.measured_on).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}</span>
              </div>
              <div className="r-val mono">
                {r.body_fat_pct ? `${round(num(r.body_fat_pct), 1)}% fat` : ""}
                {r.lean_mass_kg ? ` · ${round(num(r.lean_mass_kg), 1)} kg lean` : ""}
              </div>
            </div>
          ))}
        </div>
      </section>
      <p className="note" style={{ marginTop: 14 }}>
        Body fat is an estimate from whatever method you used to measure it. Lean mass is weight minus fat mass, not a measurement of its own.
      </p>
    </>
  );
}

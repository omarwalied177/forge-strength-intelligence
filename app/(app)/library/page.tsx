import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { query } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function Library({ searchParams }: { searchParams: Promise<{ q?: string; m?: string }> }) {
  const user = await requireUser();
  const { q = "", m = "" } = await searchParams;

  const muscles = await query<{ id: number; name: string; slug: string }>(
    "select id, name, slug from muscle_groups order by sort",
  );
  const rows = await query<{
    id: string; name: string; slug: string; equipment: string; difficulty: string;
    classification: string; muscle: string; secondary: string | null; custom: boolean;
  }>(
    `select e.id, e.name, e.slug, e.equipment, e.difficulty, e.classification,
            mg.name as muscle,
            (select string_agg(mg2.name, ', ' order by mg2.sort)
               from exercise_muscles em2 join muscle_groups mg2 on mg2.id = em2.muscle_id
              where em2.exercise_id = e.id and em2.role = 'secondary') as secondary,
            e.is_custom as custom
       from exercises e
       join muscle_groups mg on mg.id = e.primary_muscle
      where (e.owner_id is null or e.owner_id = $1)
        and ($2 = '' or e.name ilike '%' || $2 || '%')
        and ($3 = '' or mg.slug = $3)
      order by mg.sort, e.name
      limit 200`,
    [user.id, q, m],
  );

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Exercise library</h1>
          <p>{rows.length} movements with primary and secondary muscles, equipment, technique cues and the mistakes that actually cost reps.</p>
        </div>
      </div>

      <form className="grid g-2" style={{ marginBottom: 14, gridTemplateColumns: "1fr 220px" }}>
        <input name="q" defaultValue={q} placeholder="Search by name" aria-label="Search exercises" />
        <select name="m" defaultValue={m} aria-label="Filter by muscle">
          <option value="">Every muscle</option>
          {muscles.map((muscle) => (
            <option key={muscle.id} value={muscle.slug}>{muscle.name}</option>
          ))}
        </select>
        <button className="btn" type="submit" style={{ display: "none" }}>Filter</button>
      </form>

      <section className="panel">
        <div className="rows">
          {rows.length === 0 && <div className="empty">Nothing matches that search.</div>}
          {rows.map((r) => (
            <Link href={`/library/${r.slug}`} key={r.id} className="row">
              <div className="r-main">
                <b>{r.name}{r.custom ? " · custom" : ""}</b>
                <span>{r.muscle}{r.secondary ? ` · also ${r.secondary}` : ""}</span>
              </div>
              <div className="r-val">{r.equipment} · {r.classification}</div>
            </Link>
          ))}
        </div>
      </section>
    </>
  );
}

import { requireUser } from "@/lib/auth";
import { one } from "@/lib/db";
import { updateProfile } from "@/lib/actions";

export const dynamic = "force-dynamic";

export default async function Settings() {
  const user = await requireUser();
  const p = await one<{
    units: string; goal: string | null; experience: string | null; training_days_per_week: number | null;
    height_cm: string | null; target_bodyweight_kg: string | null; deadlift_goal_kg: string;
  }>("select * from profiles where user_id = $1", [user.id]);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Settings</h1>
          <p>These values drive targets, unit display and the progression rules. Nothing here changes past sessions.</p>
        </div>
      </div>

      <form action={updateProfile} className="panel panel-body" style={{ display: "flex", flexDirection: "column", gap: 14, maxWidth: 560 }}>
        <div className="field-row">
          <div className="field">
            <label htmlFor="units">Units</label>
            <select id="units" name="units" defaultValue={p?.units ?? "kg"}>
              <option value="kg">Kilograms</option>
              <option value="lb">Pounds</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="experience">Experience</label>
            <select id="experience" name="experience" defaultValue={p?.experience ?? "beginner"}>
              <option value="beginner">Beginner</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="goal">Goal</label>
            <select id="goal" name="goal" defaultValue={p?.goal ?? "maintain"}>
              <option value="cut">Cut</option>
              <option value="maintain">Maintain</option>
              <option value="bulk">Bulk</option>
              <option value="recomp">Recomposition</option>
            </select>
          </div>
        </div>
        <div className="field-row">
          <div className="field">
            <label htmlFor="training_days_per_week">Training days / week</label>
            <input id="training_days_per_week" name="training_days_per_week" type="number" min={1} max={7} defaultValue={p?.training_days_per_week ?? 4} />
          </div>
          <div className="field">
            <label htmlFor="height_cm">Height (cm)</label>
            <input id="height_cm" name="height_cm" inputMode="decimal" defaultValue={p?.height_cm ?? ""} />
          </div>
          <div className="field">
            <label htmlFor="target_bodyweight_kg">Target weight (kg)</label>
            <input id="target_bodyweight_kg" name="target_bodyweight_kg" inputMode="decimal" defaultValue={p?.target_bodyweight_kg ?? ""} />
          </div>
        </div>
        <div className="field" style={{ maxWidth: 220 }}>
          <label htmlFor="deadlift_goal_kg">Deadlift goal (kg e1RM)</label>
          <input id="deadlift_goal_kg" name="deadlift_goal_kg" inputMode="decimal" defaultValue={p?.deadlift_goal_kg ?? 200} />
        </div>
        <button className="btn btn-ember" type="submit" style={{ alignSelf: "flex-start" }}>Save profile</button>
      </form>
    </>
  );
}

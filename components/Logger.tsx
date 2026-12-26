"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { addExercise, discardSession, finishSession, logSet, removeExercise, startSession } from "@/lib/actions";

type ExerciseOption = { id: string; name: string; muscle: string };
type LoggedSet = { id: string; weight: number; reps: number; rir: number | null; set_type: string };
type Item = {
  sessionExerciseId: string;
  exerciseId: string;
  name: string;
  muscle: string;
  sets: LoggedSet[];
  previous: { weight: number; reps: number; rir: number | null } | null;
  best: number | null;
};

const SET_TYPES = [
  { value: "working", label: "Working" },
  { value: "warmup", label: "Warm-up" },
  { value: "drop", label: "Drop" },
  { value: "rest_pause", label: "Rest-pause" },
  { value: "failure", label: "To failure" },
  { value: "backoff", label: "Back-off" },
];

export function Logger({
  sessionId,
  items,
  exercises,
}: {
  sessionId: string | null;
  items: Item[];
  exercises: ExerciseOption[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<ExerciseOption | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q ? exercises.filter((e) => e.name.toLowerCase().includes(q) || e.muscle.toLowerCase().includes(q)) : exercises;
    return list.slice(0, 8);
  }, [query, exercises]);

  function ensureSession(then: (id: string) => void) {
    if (sessionId) return then(sessionId);
    startTransition(async () => {
      const id = await startSession(defaultName());
      then(id);
    });
  }

  function onAdd(exercise: ExerciseOption) {
    setQuery("");
    setPicked(null);
    ensureSession((id) => {
      startTransition(async () => {
        await addExercise(id, exercise.id);
        router.refresh();
      });
    });
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      {!sessionId && (
        <section className="panel panel-body" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16 }}>
          <div>
            <div className="label">No session open</div>
            <p className="note" style={{ margin: "8px 0 0" }}>
              Add an exercise below and the session opens itself. Everything you log is saved as you go.
            </p>
          </div>
          <button
            className="btn btn-ember"
            disabled={pending}
            onClick={() => startTransition(async () => { await startSession(defaultName()); router.refresh(); })}
          >
            {pending ? "Opening..." : "Open session"}
          </button>
        </section>
      )}

      {items.map((item) => (
        <ExerciseBlock key={item.sessionExerciseId} item={item} pending={pending} />
      ))}

      <section className="panel">
        <div className="panel-head">
          <h2>Add exercise</h2>
          <span className="tag">{exercises.length} available</span>
        </div>
        <div className="panel-body">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search the library"
            aria-label="Search the exercise library"
          />
          <div className="rows" style={{ marginTop: 10 }}>
            {filtered.map((e) => (
              <button
                key={e.id}
                className="row"
                style={{ background: "none", border: "none", borderBottom: "1px solid var(--line)", cursor: "pointer", textAlign: "left", width: "100%" }}
                onClick={() => onAdd(e)}
                disabled={pending}
              >
                <div className="r-main">
                  <b>{e.name}</b>
                  <span>{e.muscle}</span>
                </div>
                <span className="r-val">Add</span>
              </button>
            ))}
            {filtered.length === 0 && <div className="empty">No movement matches that.</div>}
          </div>
        </div>
      </section>

      {sessionId && (
        <div style={{ display: "flex", gap: 10 }}>
          <button
            className="btn btn-ember"
            disabled={pending || items.length === 0}
            onClick={() => startTransition(async () => { await finishSession(sessionId, null); router.refresh(); })}
          >
            Finish session
          </button>
          <button
            className="btn"
            disabled={pending}
            onClick={() => startTransition(async () => { await discardSession(sessionId); router.refresh(); })}
          >
            Discard
          </button>
        </div>
      )}
    </div>
  );
}

function defaultName() {
  const hour = new Date().getHours();
  return hour < 12 ? "Morning session" : hour < 18 ? "Afternoon session" : "Evening session";
}

function ExerciseBlock({ item, pending }: { item: Item; pending: boolean }) {
  const router = useRouter();
  const last = item.sets[item.sets.length - 1];
  const [weight, setWeight] = useState(last ? String(last.weight) : item.previous ? String(item.previous.weight) : "");
  const [reps, setReps] = useState(last ? String(last.reps) : item.previous ? String(item.previous.reps) : "8");
  const [rir, setRir] = useState<number | null>(last?.rir ?? 2);
  const [type, setType] = useState("working");
  const [busy, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const disabled = pending || busy;
  const valid = Number(weight) > 0 && Number(reps) > 0;

  function submit() {
    const w = Number(weight);
    const r = Number(reps);
    if (!w || !r) {
      setError("Enter a weight and a rep count before logging the set.");
      return;
    }
    setError(null);
    startTransition(async () => {
      await logSet({ sessionExerciseId: item.sessionExerciseId, weight: w, reps: r, rir, setType: type });
      router.refresh();
    });
  }

  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h2>{item.name}</h2>
          <span className="tag">{item.muscle}{item.best ? ` · best e1RM ${item.best} kg` : ""}</span>
        </div>
        <button
          className="btn btn-ghost btn-sm"
          disabled={disabled}
          onClick={() => startTransition(async () => { await removeExercise(item.sessionExerciseId); router.refresh(); })}
        >
          Remove
        </button>
      </div>

      {item.previous && (
        <div style={{ padding: "10px 16px", borderBottom: "1px solid var(--line)", fontSize: 12, color: "var(--ink-3)" }}>
          Last time: <span className="mono" style={{ color: "var(--ink-2)" }}>{item.previous.weight} kg x {item.previous.reps}</span>
          {item.previous.rir !== null ? ` at ${item.previous.rir} RIR` : ""}
        </div>
      )}

      <div className="rows">
        {item.sets.map((s, i) => (
          <div className="row" key={s.id}>
            <div className="r-main">
              <b className="mono">{i + 1}. {s.weight} kg x {s.reps}</b>
              <span>{s.set_type === "working" ? "working set" : s.set_type.replace("_", " ")}{s.rir !== null ? ` · ${s.rir} RIR` : ""}</span>
            </div>
            <div className="r-val mono">{(s.weight * s.reps).toLocaleString()} kg</div>
          </div>
        ))}
        {item.sets.length === 0 && <div className="empty">No sets yet.</div>}
      </div>

      <div className="panel-body" style={{ borderTop: "1px solid var(--line)", display: "flex", flexDirection: "column", gap: 10 }}>
        <div className="field-row" style={{ gridTemplateColumns: "1fr 1fr 1fr 1.2fr" }}>
          <div className="field">
            <label>Weight (kg)</label>
            <input inputMode="decimal" value={weight} onChange={(e) => setWeight(e.target.value)} />
          </div>
          <div className="field">
            <label>Reps</label>
            <input inputMode="numeric" value={reps} onChange={(e) => setReps(e.target.value)} />
          </div>
          <div className="field">
            <label>RIR</label>
            <input inputMode="numeric" value={rir ?? ""} onChange={(e) => setRir(e.target.value === "" ? null : Number(e.target.value))} />
          </div>
          <div className="field">
            <label>Set type</label>
            <select value={type} onChange={(e) => setType(e.target.value)}>
              {SET_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          <button className="btn btn-ember" onClick={submit} disabled={disabled || !valid}>
            {busy ? "Saving..." : "Log set"}
          </button>
          {error && <span className="error">{error}</span>}
          {!valid && !error && <span className="note">Weight and reps are required.</span>}
        </div>
      </div>
    </section>
  );
}

import pg from 'pg';
import { muscleGroups } from '../db/seed-data/muscles.mjs';
import { exercises } from '../db/seed-data/exercises.mjs';

const url = process.env.DATABASE_URL;
if (!url) { console.error('DATABASE_URL is not set'); process.exit(1); }
const client = new pg.Client({ connectionString: url, ssl: url.includes('supabase') ? { rejectUnauthorized: false } : undefined });
await client.connect();

for (const m of muscleGroups) {
  await client.query(
    `insert into muscle_groups (slug, name, region, body_view, sort) values ($1,$2,$3,$4,$5)
     on conflict (slug) do update set name = excluded.name, region = excluded.region,
       body_view = excluded.body_view, sort = excluded.sort`,
    [m.slug, m.name, m.region, m.body_view, m.sort],
  );
}
const { rows: muscles } = await client.query('select id, slug from muscle_groups');
const bySlug = new Map(muscles.map((m) => [m.slug, m.id]));

let created = 0;
for (const e of exercises) {
  const primary = bySlug.get(e.primary);
  if (!primary) throw new Error(`unknown muscle: ${e.primary} for ${e.slug}`);
  const { rows } = await client.query(
    `insert into exercises (slug, name, primary_muscle, equipment, movement_pattern, difficulty,
       classification, instructions, technique, common_mistakes, rom_notes)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
     on conflict (slug) do update set name = excluded.name, primary_muscle = excluded.primary_muscle,
       equipment = excluded.equipment, movement_pattern = excluded.movement_pattern,
       difficulty = excluded.difficulty, classification = excluded.classification,
       instructions = excluded.instructions, technique = excluded.technique,
       common_mistakes = excluded.common_mistakes, rom_notes = excluded.rom_notes
     returning id`,
    [e.slug, e.name, primary, e.equipment, e.pattern, e.difficulty, e.classification,
      e.instructions, e.technique, e.mistakes, e.rom],
  );
  const exerciseId = rows[0].id;
  await client.query('delete from exercise_muscles where exercise_id = $1', [exerciseId]);
  await client.query(
    'insert into exercise_muscles (exercise_id, muscle_id, role, contribution) values ($1,$2,$3,$4)',
    [exerciseId, primary, 'primary', 1.0],
  );
  for (const s of e.secondary ?? []) {
    const sid = bySlug.get(s);
    if (!sid) throw new Error(`unknown secondary muscle: ${s} for ${e.slug}`);
    await client.query(
      'insert into exercise_muscles (exercise_id, muscle_id, role, contribution) values ($1,$2,$3,$4)',
      [exerciseId, sid, 'secondary', 0.5],
    );
  }
  created += 1;
}
console.log(`seeded ${muscleGroups.length} muscle groups, ${created} exercises`);
await client.end();

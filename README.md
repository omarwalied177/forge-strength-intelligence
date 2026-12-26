# FORGE AI

Strength intelligence: a training log whose numbers come from your own sets, not from sample data.

This repository is the working core of the platform described in the master specification: a real
database, real authentication, a real exercise library, fast set logging, and a dashboard computed
from SQL. The AI coach and the machine-learning layer are deliberately **not** here yet, because
they need history that does not exist on day one.

## What works today

| Area | State |
| --- | --- |
| Accounts | Email + password, bcrypt hashes, DB-backed sessions in an httpOnly cookie, every query scoped by user |
| Schema | PostgreSQL migration covering users, profiles, muscle groups, exercises, workout sessions, sets, personal records, body metrics, nutrition, recovery, insights, model versions and predictions |
| Exercise library | 85 movements across 12 muscle groups with primary/secondary muscles, equipment, movement pattern, difficulty, technique, common mistakes and ROM notes; search and muscle filter; per-exercise page with your own history |
| Workout logging | Open a session, add exercises, log weight/reps/RIR/set type, see last session's performance for the same lift, finish or discard |
| Dashboard | Body weight and 4-week change, weekly volume and hard sets, sessions against target, deadlift-goal progress, 8-week volume chart, body weight trend, recent sessions, hard sets per muscle, recent e1RM records |
| Body | Daily weight, body-fat estimate and lean mass, one entry per day |
| Settings | Units, goal, experience, training days per week, height, target weight, deadlift goal |

Everything on the dashboard is a SQL query over the tables in `db/migrations`. There are no
hardcoded statistics, no seeded demo workouts and no fabricated PRs.

## Not built yet

- Nutrition and recovery modules (tables exist, no UI)
- Anatomical heatmap visual
- Progressive-overload engine
- AI coach (rule-based first, LLM only for conversation)
- Machine learning pipeline (PyTorch / scikit-learn) — waits for real training data
- Tests, rate limiting, and a deploy pipeline
- `REFERENCES.md` citations for every calculation (the 1RM equation is cited inline today)

## Stack

- Next.js 15 (App Router, server actions, React 19)
- PostgreSQL, hand-written SQL migrations, no ORM
- TypeScript, hand-written CSS design system (no UI kit, no Tailwind)
- Node's `pg` for data access

The ML phase will add a separate Python service (`ml/`) so the web app never blocks on model work.

## Running it locally

```bash
npm install
createdb forge                      # or point DATABASE_URL at any Postgres
cp .env.example .env.local          # set DATABASE_URL and AUTH_SECRET
node --env-file=.env.local scripts/migrate.mjs
node --env-file=.env.local scripts/seed.mjs
npm run dev
```

`AUTH_SECRET` signs the session token hash; generate one with `openssl rand -hex 32`.

## Layout

```
app/                 routes: login, signup, dashboard, log, library, history, body, settings
components/          logger, charts, navigation, auth form
lib/                 db access, auth, training math, server actions
db/migrations/       SQL migrations
db/seed-data/        muscle groups and the exercise library
scripts/             migration runner, seed runner
```

## Training math

`lib/calc.ts` holds every calculation: volume, hard sets, estimated 1RM, confidence bands. The 1RM
estimate uses the Lombardi equation because recent cross-validation work found it the most accurate
of the tested equations for the bench press; the code comment carries the citations. Estimates are
labelled as estimates everywhere they appear.

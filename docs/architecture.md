# OctoFit Tracker architecture

OctoFit Tracker is a three-tier application for a school fitness program. The starter code includes API contracts and intentionally incomplete implementation points so you can use GitHub Copilot agent mode in a test-driven loop.

![Three-tier OctoFit architecture](../.github/images/octofit-architecture.svg)

## Tier boundaries

- **Presentation tier**: React 19, Vite, React Router, Bootstrap, and a shared API client in `octofit-tracker/frontend/src`.
- **Logic tier**: Express and TypeScript routes/services in `octofit-tracker/backend/src` expose `/api/*` behavior on port `8000`.
- **Data tier**: Mongoose models and seed data in `octofit-tracker/backend/src/models` and `src/scripts/seed.ts` persist to MongoDB on port `27017`.

## Ports and environment rules

- MongoDB: `27017`
- Express API: `8000`
- Vite frontend: `5173`
- The browser calls relative `/api` paths. Vite proxies them to `http://localhost:8000`, so the unauthenticated API port stays private in Codespaces. `VITE_API_BASE_URL` can override the base URL.

## API contract

| Capability | Method and path | Expected behavior |
| --- | --- | --- |
| Activity tracking | `GET /api/activities`, `POST /api/activities` | List and create valid activity records. POST accepts `userId`, `teamId`, `type`, and `minutes`; `userId` and `teamId` must be well-formed IDs for an existing user and team; otherwise respond with a deliberate 4xx (never a 500 from a cast error). A created activity stores the submitted `user`, `team`, `type`, and `minutes` plus computed `points` and `occurredAt`. |
| Teams | `GET /api/teams`, `POST /api/teams` | List and create teams with members. Created and listed teams keep the submitted `name` and `mascot`. Reject a team without a name with `400`. |
| Leaderboard | `GET /api/leaderboard` | Return teams ordered by the sum of their activity points, highest first. Each entry has `teamName`, `totalPoints`, and a 1-based `rank`. |
| Workout suggestions | `GET /api/workouts/suggestions/:userEmail` | Recommend workouts from recent activity patterns for the matching seeded user's email address. The first suggestion's `focus` matches that user's goal or recent activity, with a `reason` explaining why. An email with no matching user returns a deliberate 4xx (for example, `404`). |

## Implementation decisions

Record your plan here before editing code.

- Presentation tier decision: Implement route components in `octofit-tracker/frontend/src/components` that use the shared `src/api/client.ts` helper for relative `/api` requests. Keep rendering, loading, empty, and error-state behavior in React components and use Bootstrap for presentation.
- Logic tier decision: Keep Express route handlers thin in `octofit-tracker/backend/src/routes/api.ts` and put validation, database operations, calculations, and recommendation behavior in explicit functions in `octofit-tracker/backend/src/services/octofitService.ts`. Return deliberate 4xx responses for invalid input and use the existing Express error middleware for consistent JSON error responses.
- Data tier decision: Define required Mongoose fields and relationships in `octofit-tracker/backend/src/models`. Keep stable demo records in `seed.ts`, preserve unrelated application data, reconcile demo team membership idempotently, and use the shared database configuration rather than direct connection logic.
- Activity tracking approach: Validate `userId`, `teamId`, `type`, and `minutes` before writing. Confirm that both references are well-formed ObjectIds and identify existing users and teams; respond with a 4xx rather than allowing a cast error or 500. Create an activity with computed positive points, the submitted fields, and `occurredAt`, then expose created and listed records through the API.
- Team management approach: Require `name` and `mascot`, default `members` to an empty array, and retain submitted team fields and member ObjectIds. Reject missing names with `400`; list and create teams through the service layer.
- Leaderboard approach: Aggregate `points` by each team's activities, sort descending, and assign a 1-based rank. Return only `teamName`, `totalPoints`, and `rank`, and include teams with no activities only if the contract or seeded data requires them; the current tests expect activity-backed teams only.
- Workout suggestions approach: Look up the user by the decoded `:userEmail` path parameter, return `404` for an unknown email, and derive a preferred workout focus from the user's fitness goal or recent activity pattern. Rank matching workouts first and return their title, focus, duration, difficulty, and a reason explaining the match.

## Test plan

Record the commands you run and what each failure means.

- Data-tier command: `npm run test:data --prefix octofit-tracker/backend`
  - Inspect: 5 tests; 4 currently fail and 1 passes.
  - These failures mean the User, Team, Activity, and Workout Mongoose schemas lack required fields and validation. The seed test currently passes, but seed behavior must remain idempotent and preserve unrelated records and existing demo fixtures.
- API command: `npm run test:api --prefix octofit-tracker/backend`
  - Inspect: 4 tests; all 4 currently fail.
  - Failures mean activity and team creation are not implemented, leaderboard aggregation returns no entries, and workout suggestions do not select a user-specific result. Invalid activity/team input must return 4xx responses, never cast-error 500 responses.
- Frontend command: `npm test --prefix octofit-tracker/frontend`
  - Inspect: 15 tests; all 15 currently fail.
  - Failures mean the activity, team, leaderboard, and workout route components are placeholders and do not fetch or render API data. Implement accessible loading, empty, success, and API-error states for every route; workouts must request `mona@example.com` through the shared API client.
- Backend build command: `npm run build --prefix octofit-tracker/backend`
  - Verify: TypeScript compilation must pass after logic and service changes, with no emit.
- Frontend build command: `npm run build --prefix octofit-tracker/frontend`
  - Verify: TypeScript compilation and Vite production bundling must both pass after presentation changes.
- Smallest implementation order: 1) Mongoose data contracts and required fields, 2) backend services and routes, 3) React data fetching and accessible states, 4) backend build and frontend build. Rerun the matching test immediately after each tier; do not implement presentation code until backend contracts pass.

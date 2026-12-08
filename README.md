# DevPilot | COMP308 Final Group Project (Fall 2026)

DevPilot is a micro-frontend developer collaboration platform. Registered users can create projects, manage feature requests, submit implementation drafts, and request an AI-assisted technical review grounded in a local engineering knowledge base. Users inspect cited source excerpts and accept or reject each suggestion.

**Course:** COMP308 Emerging Technologies, Centennial College

**Submission folder / ZIP:** `DevPilotTeamCOMP308Project` / `DevPilotTeamCOMP308Project.zip`

**Presentation:** In Week 14. Check the specific date/time in your course shell. All five team members should participate.

## 1. Features and assignment coverage

| Assignment element | Implementation |
|---|---|
| React interface and Module Federation | Shell on port 3000 dynamically loads Projects and AI Review remotes on ports 3001/3002; only Shell instantiates Apollo Client |
| Federated GraphQL | Apollo Gateway on port 4000 composes Auth (4001), Projects (4002), and Review (4003) subgraphs |
| MongoDB and service boundaries | Auth owns users/sessions, Projects owns projects/features/drafts, Review owns review runs/decisions |
| Secure auth and protected resolvers | bcrypt password hashing, session regeneration, HttpOnly cookie, Mongo session store, ownership checks in Projects, independent session checking in Review |
| CRUD workflow | Create/read projects; create/read/update/delete feature requests; submit/read immutable drafts; run/read reviews and record decisions |
| Real grounded RAG | `review-service/knowledge/` contains six authored source documents; startup chunks and vector-indexes them, retrieves scored passages and passes only retrieved text to an Ollama model |
| Validation and bounded agentic refinement | JSON Schema supplied to Ollama; app-level type, length, severity, duplicate and citation-ID validation; at most one corrected-model retry |
| Human feedback | User sees model summary, confidence, issues, citations, provenance, saved review history, and Accept/Reject controls |

Reviewing uses a **real local model**, not prewritten simulated recommendations. The small in-repository knowledge base is intentionally limited. Model claims and citations still require human review; the application checks citation IDs, not the semantic truth of every claim.

## 2. Prerequisites

- Node.js **22.12+** and npm with registry access for first install.
- Local MongoDB at `mongodb://127.0.0.1:27017` or Docker Desktop.
- **Ollama** installed locally for model-generated reviews.
- Available ports: **3000–3002, 4000–4003, 11434**, plus MongoDB 27017.

The frontend, GraphQL and database function independently of Ollama. Without a local model the AI Review button returns an explanatory `model_unavailable` result, rather than invented feedback.

## 3. Start on Windows (PowerShell)

Open PowerShell in the unzipped `DevPilotTeamCOMP308Project` folder:

`powershell
Copy-Item .env.example .env
node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
`

Replace `SESSION_SECRET` in `.env` with the generated output. Keep `.env` private.

Start MongoDB using the local Windows service or, if Docker is installed:

`powershell
docker compose -f compose.mongo.yml up -d
`

Install and prepare the model:

`powershell
npm ci
ollama pull gemma3:4b
`

Keep Ollama running. For **semantic embedding retrieval**, also run `ollama pull nomic-embed-text` and set `OLLAMA_EMBED_MODEL=nomic-embed-text` in `.env`. By default the application indexes the chunks using local TF-IDF vectors, so no additional embedding download is required.

Run the project:

`powershell
npm run dev
`

Open **http://localhost:3000/#/projects**. The launcher starts all 3 subgraphs, waits for the Gateway, builds both remotes, and starts the Shell. The Review service does not attempt to call Ollama until a review is requested.

## 4. End-to-end workflow

1. Create an account or sign in.
2. Create a project (title, description, tech stack).
3. Add a feature request, update its status and title, then optionally delete it.
4. Under Draft history submit an implementation draft of **at least 20 characters**. For a grounded demo, include a concrete issue involving authorization, sessions, GraphQL, MongoDB, React, or testing.
5. Open **Grounded AI Review**. Select the project and draft and click **Run AI Review**.
6. Review the result's source IDs, quoted excerpts, proposed changes and confidence. Accept or reject individual findings. Reopen a saved review and confirm decisions persist.
7. Refresh the page, sign out, sign in again, and verify project/review history still exists.

To show a safe fallback, submit text unrelated to the knowledge base or shut down Ollama and attempt a review. No fake result is saved.

## 5. Architecture and data ownership

`text
Browser: Shell (3000), singleton Apollo Client
    | React remotes: Projects (3001), AI Review (3002)
    | credentials: include; HttpOnly session cookie
    v
Apollo Federation Gateway (4000) /graphql
    +-- Auth subgraph (4001) ------ devpilot_auth.users, devpilot_auth.sessions
    +-- Projects subgraph (4002) -- devpilot_projects.projects/features/drafts
    +-- Review subgraph (4003) ---- devpilot_reviews.reviews
            |-- verify cookie through common Mongo session store
            |-- read draft/access via Projects GraphQL with original cookie
            |-- retrieve local chunk vectors from 6 documents
            |-- Ollama /api/chat using gemma3:4b and JSON Schema
            |-- validate; one correction retry; save valid results
`

The Gateway forwards cookies without trusting client-supplied user IDs. Projects resolvers enforce owner permissions, including draft access. Review uses those same owner checks before evaluating a draft or returning history. Each subgraph binds only to loopback in this local-demo setup.

For full explanation see [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## 6. RAG and reflection algorithm

1. **Input:** Read a previously submitted draft through a protected Projects resolver.
2. **Retrieve:** Split the six source documents into citation-ID chunks (max 850 characters). Build normalized TF-IDF term vectors; rank by cosine similarity. Optionally use Ollama `/api/embed` for semantic vectors with TF-IDF fallback.
3. **Review:** Send only the top five retrieved excerpts and the draft to local Ollama `gemma3:4b`; require a JSON Schema response.
4. **Validate:** Check JSON format, expected fields, severity, bounds, duplicate titles and that each reported issue cites one or more retrieved IDs. A review may have zero issues.
5. **Reflect:** If invalid, explain the errors to the model for **one** retry. If still invalid, return `invalid_output` and store nothing.
6. **Finalize:** Save valid recommendations plus exact cited passages, similarity scores, model name, number of attempts and user feedback to MongoDB.

If retrieval has fewer than two suitable chunks or its top score is too low, return `insufficient_evidence` without generating model claims. If Ollama is unavailable, return `model_unavailable`.

The knowledge base contains original internal engineering guidance linked to official resources. It is a **limited technical reference collection**, not a web search or repository-wide analyzer. See [review-service/knowledge/manifest.json](review-service/knowledge/manifest.json).

## 7. Tests and verification

`powershell
npm test
npm run build:frontends
npm run dev:api
`

With `npm run dev:api` still running, open another terminal:

`powershell
npm run test:integration
`

The test suite includes deterministic retrieval/vector tests, citation/schema validation, one bounded reflection retry, no-evidence handling and the original session/federation structure tests. Live tests exercise authentication, ownership, projects, feature CRUD and draft history through the Gateway. For an actual model demo, run the full app and examine **real** generated results and citations; mock-model unit tests do not prove model quality.

**Verification at packaging time (Nov 17, 2026):** `npm test` passed **15/15** in the packaging environment. Dependency installation was blocked by offline npm cache availability, so full Vite production build, MongoDB live integration, browser rendering and Ollama inference **could not be re-run here**. Earlier Lab 3 verification was separate and does not verify these final-project changes. See [docs/TESTING_AND_STATUS.md](docs/TESTING_AND_STATUS.md). You must complete the live checks on a machine with MongoDB, npm, Ollama and a browser before the group presentation.

## 8. Presentation, teamwork and responsible use

- [docs/PRESENTATION_RUNBOOK.md](docs/PRESENTATION_RUNBOOK.md): suggested 12-minute talk + 3-minute Q&A, slides and demo checkpoints.
- [docs/CONTRIBUTIONS_TO_CONFIRM.md](docs/CONTRIBUTIONS_TO_CONFIRM.md): **equal 20% responsibility plan for each of the five teammates**, with component assignments and a checklist to confirm actual individual coding, review, testing and presentation work.
- [docs/AI_WORKFLOW.md](docs/AI_WORKFLOW.md): Specify, Generate, Inspect, Test, Refine log, with no unsupported test claims.
- [docs/TESTING_AND_STATUS.md](docs/TESTING_AND_STATUS.md): evidence and remaining manual checks.

Never upload `.env`, session cookies, personal credentials, or node_modules. The included default HTTP cookie settings are for localhost demonstration only. Production hosting would require HTTPS, Secure cookies and CSRF review. Use model outputs as **recommendations**, not automatic code changes.

## 9. Equal group responsibility allocation

| Team member | Assigned share | Assigned area |
|---|---:|---|
| Ramika Dinan Dayananda | 20% | Shell, shared Apollo Client, frontend integration |
| Aadil Syed | 20% | Projects interface, feature CRUD, draft workflow |
| Harsh Jitendrabhai Katariya | 20% | Authentication, session security, Gateway |
| Muhammet Aziz Cobanoglu | 20% | Knowledge base, vector retrieval, Ollama model |
| Steven Ikharo | 20% | Review GraphQL/MongoDB, validation, reflection and human decisions |
| **Total** | **100%** | |

This is the **planned equal division of responsibilities**. All five members are also assigned testing, documentation review and a speaking role. Actual authorship and completed individual contributions must be confirmed truthfully by the group before reporting them to the professor. See [docs/CONTRIBUTIONS_TO_CONFIRM.md](docs/CONTRIBUTIONS_TO_CONFIRM.md).

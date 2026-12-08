# Final Project Verification Status

**Packaging environment, Nov 17, 2026**

| Check | Result | Evidence / limitation |
|---|---|---|
| Structural and deterministic RAG tests | **PASS** | `npm test`: 15 tests passed, 0 failed |
| Knowledge chunking, vectors, retrieval | **PASS** | Tests assert stable IDs, document count, ranking |
| JSON and citation validation | **PASS** | Tests reject malformed JSON, unknown IDs, duplicate findings |
| Bounded reflection stage | **PASS (mock-model)** | Mock model produces invalid then valid JSON, 2 attempts |
| Insufficient input and invalid model fallback | **PASS (unit)** | No valid saved model output on failure paths |
| Dependency installation | **BLOCKED** | npm offline cache missing an existing Tailwind package. Registry access not available from this environment |
| Frontend production build | **NOT RUN** | Depends on missing npm install |
| Live MongoDB/GraphQL integration | **NOT RUN** | Service dependencies absent in packaging environment |
| Real Ollama response and cited suggestions | **NOT RUN** | Requires local Ollama model and actual runtime |
| Browser Module Federation, responsive UI | **NOT RUN** | Must verify on Windows in browser |
| Actual individual team contributions | **PENDING** | Five contributors must confirm |
| Live group presentation/Q&A | **PENDING** | Team must rehearse |

**Earlier successful Lab 3 tests do not verify new final-project RAG code.** The final project has only the above offline checks in this packaging environment. A passing deterministic mock-model test does not mean the real `gemma3:4b` model has been exercised.

## Local acceptance checklist

`powershell
npm ci
npm test
npm run build:frontends
npm run dev
`

In a second terminal after all services are ready:

`powershell
npm run test:integration
`

Manual tasks:

- [ ] Open `http://localhost:3000/#/projects` and sign in.
- [ ] Create/update/delete a feature and submit a draft.
- [ ] Switch to AI Review and confirm remote actually renders.
- [ ] Pull and run `gemma3:4b` in local Ollama; run review on a concrete draft.
- [ ] Confirm at least one actual model-generated issue has a visible citation to a retrieved chunk.
- [ ] Test the deliberately irrelevant draft and stopped-model fallback.
- [ ] Confirm review history and human decision persist after reload.
- [ ] Confirm other users cannot query drafts or review history.
- [ ] Check DevTools Console and Network for errors, both remoteEntry.js assets, and HttpOnly cookie.
- [ ] Have all five presenters rehearse within the professor's 15-minute limit.

The software should be treated as **final-project source ready for local integration verification**, not as independently proven production-ready software.

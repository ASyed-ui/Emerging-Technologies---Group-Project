# AI-Assisted Workflow and Responsible Verification

This document records the final project implementation process. It should be supplemented with the actual team members' commit history, manual checks and AI interactions before formal attribution.

| Stage | Actual final-project artifact | Evidence available in source |
|---|---|---|
| Specify | Assignment mapping, source ownership, no-hallucination output contract, review result types | README, docs/ARCHITECTURE.md, review-service/src/validation.js |
| Generate | Review subgraph, six-document knowledge base, React remote UI, CRUD mutations | review-service, ai-review-app, projects-service/src/schema.js |
| Inspect | Ownership boundary via Projects GraphQL; service-local session guard; model outputs cannot execute | review-service/src/projects-client.js, schema.js, engine.js |
| Test | Node deterministic retrieval, JSON/citation validator, reflection retry, structural checks | tests/review.engine.test.mjs, tests/structure.test.mjs |
| Refine | One bounded model correction when validator fails; explicit no-evidence/no-model states | review-service/src/engine.js |

**Limit:** This document does not claim each teammate personally performed every stage. Review the actual development activity and update contributions truthfully.

## AI use and human judgment

- The project code uses an AI review model through a local Ollama endpoint when available.
- The model receives selected reference chunks and the draft. Its response is validated against an explicit schema and allowed citations.
- One bounded correction prompt handles invalid results. The code does not run model-generated code.
- Results are saved with provenance and a separate human accept/reject decision. A citation ID is a trace, not absolute proof of correctness.

## Recommended live evidence

Capture screen evidence of: registration cookie, live project CRUD, unauthorized read denial, actual citations, human decision persistence, unit test pass, integration pass, and remotes visible in the browser's Network panel. Never fabricate screenshots or AI outputs.

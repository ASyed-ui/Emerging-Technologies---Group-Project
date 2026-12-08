# DevPilot Final Project: Architecture and Data Flow

## System diagram

`mermaid
flowchart TD
  B[Browser]
  S[Shell React 3000]
  M1[Projects remote 3001]
  M2[AI Review remote 3002]
  G[Apollo Federation Gateway 4000]
  A[Auth 4001]
  P[Projects 4002]
  R[Review 4003]
  DB[(MongoDB)]
  KB[(Knowledge files and vectors)]
  L[Local Ollama 11434]
  B --> S
  S --> M1
  S --> M2
  S --> G
  G --> A
  G --> P
  G --> R
  A --> DB
  P --> DB
  R --> DB
  R --> P
  KB --> R
  R --> L
`

The browser loads **two independent federated remotes** through the Shell. Both receive the Shell's singleton Apollo Client. All interactive GraphQL calls go to Gateway `/graphql`.

## Service responsibilities

| Owner | Database | Operations |
|---|---|---|
| Auth | `devpilot_auth` | Users, bcrypt password hashes, Mongo sessions, register, login, logout, current user |
| Projects | `devpilot_projects` | Projects, features, drafts; authorizes project ownership for all protected operations |
| Review | `devpilot_reviews` | Model-generated review results, evidence snapshots, confidence, model information, human accept/reject decisions |

Review must fetch a draft through a **Projects GraphQL query**, forwarding the browser's session cookie. Projects checks that the requesting user owns the draft's project. Review checks authenticated session state independently via the common session store. For review history and decisions, Review also calls Projects to verify project access. No trust is placed in a user ID supplied by the client.

Federation: Auth owns `User` as a federated entity. Projects extends it with a nonresolvable reference to the owner. Review contributes its own distinct types/queries/mutations, composing into the same Gateway without competing ownership.

## Review sequence

`mermaid
sequenceDiagram
  participant UI as AI Review Remote
  participant GW as Apollo Gateway
  participant RV as Review Service
  participant PJ as Projects Service
  participant OL as Ollama
  UI->>GW: reviewDraft(draftId) + cookie
  GW->>RV: Forward request
  RV->>PJ: Protected draft(id) + cookie
  PJ-->>RV: Owned draft or FORBIDDEN
  RV->>RV: Chunk-vector top-k retrieval
  alt Sparse or irrelevant evidence
    RV-->>UI: insufficient_evidence
  else Sufficient evidence
    RV->>OL: Evidence + draft + JSON schema
    OL-->>RV: Model-generated JSON
    RV->>RV: Validate and check source IDs
    opt First output invalid
      RV->>OL: Validation errors + correction request
      OL-->>RV: Corrected JSON
    end
    RV->>RV: Persist only valid result
    RV-->>UI: Findings, citations, provenance
  end
`

**Failure modes:** invalid input, insufficient evidence, model unavailable, validation failed after one retry. In every failure mode the application returns an explicit reason and saves no fabricated AI review.

## Security

- HTTP-only SameSite=Lax cookie is set in Auth and forwarded by Gateway through `Set-Cookie`; sessions are stored server-side in MongoDB.
- Passwords use bcrypt. Session IDs are regenerated after login/registration.
- Session checks happen in the actual data-owning services, not only the client.
- Feature update/delete and draft reads check project ownership in Projects.
- Querying reviews or decisions checks project access in Review via Projects.
- Review engine treats draft text as untrusted content and explicitly tells the model not to follow any instructions embedded in it.
- User/model input is rendered by React as text; it is never evaluated or inserted using `dangerouslySetInnerHTML`.
- Dev configuration binds backend services to loopback. HTTPS Secure cookies, CSRF controls, rate limits, observability and deployment secrets are **future production requirements**.

## What counts as grounding

The app builds a small in-memory index from six text documents authored for DevPilot. Each chunk stores its source ID, citation ID, title, source URL, heading and exact excerpt text. Retrieved chunks are ranked by vector cosine similarity. The runtime JSON validator requires each generated issue to cite a retrieved chunk ID; the UI shows the exact cited excerpt.

**Limit:** citation-ID validation prevents invented IDs but cannot guarantee the cited text truly supports a natural-language claim. Human acceptance is essential. The retrieval index is local and rebuilt at server startup; review results are persisted, but the source documents are versioned in the repository.

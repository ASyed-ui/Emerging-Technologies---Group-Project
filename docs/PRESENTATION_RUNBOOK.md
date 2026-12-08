# COMP308 Final Group Project: 15-minute Presentation Runbook

The official presentation instructions allow **15 minutes maximum including questions**. Suggested plan: **12 minutes of content and live demo + 3 minutes for Q&A**. Each of the five teammates should speak, explain their own verified contribution, and be ready for follow-up questions. The speaker allocations below are a practice plan until the group confirms them.

| Slide | Target | Suggested speaker | What to say / show |
|---|---:|---|---|
| 1. DevPilot | 0:40 | Ramika | Introduce project, course and five members |
| 2. User problem and scope | 0:55 | Ramika | One app to manage project changes and inspect AI review suggestions |
| 3. Architecture | 1:20 | Harsh | Trace Shell, remotes, Gateway, Auth, Projects, Review and MongoDB |
| 4. Authentication and ownership | 1:10 | Harsh | HttpOnly session; who checks project access; second-user denial |
| 5. Live workflow | 2:00 | Aadil | Sign in, create project, add/edit feature and submit draft; refresh |
| 6. Grounded RAG | 1:30 | Aziz | Source docs, chunk IDs, vector retrieval, model output, citation display |
| 7. Live AI Review | 2:00 | Aziz | Choose submitted draft, run real Ollama review, inspect a claim and citation, accept/reject |
| 8. Validation and reflection | 0:55 | Steven | JSON schema checks, citation guards, one correction retry, safe fallback |
| 9. Tests and work process | 0:55 | Steven | Show terminal's actual passing tests and truthful environment limitations |
| 10. Wrap-up | 0:35 | Aadil | Explain scope, limitations, and invite questions |
| Q&A | 3:00 | Everyone | Answer about actual work and demonstrate a relevant component if asked |
| **Total** | **15:00** | | |

**Before presenting**, ask each speaker to confirm their actual role and adapt the allocation. This table allocates speaking time; it is **not** evidence that a particular person wrote that component.

## Demonstration steps (rehearse on your Windows PC)

1. Start MongoDB; run `ollama pull gemma3:4b` once; start Ollama; run `npm ci` and `npm run dev`.
2. Sign in using a demo account. For privacy, hide the password field, console secrets and personal emails.
3. Open Projects and show the existing project, create a small feature, change its status, submit a real draft:

   `js
   async function projectById(req, res) {
     const project = await Project.findById(req.params.id);
     return res.json(project); // missing ownership check
   }
   `

   This is a deliberately insecure demonstration snippet. Do not deploy it.

4. In Grounded AI Review select the draft, click **Run AI Review**, wait for the actual model response. Explain the retrieved citation ID and open its exact text. Do **not** promise a specific output or severity; LLM responses vary.
5. Accept or reject a finding. Refresh and show the decision persists in Review history.
6. Optionally show a second account gets `FORBIDDEN` for another owner's project/draft/reviews. Use safe demo accounts.
7. Show both remotes in DevTools Network (~`remoteEntry.js` ports 3001 and 3002), and show **HttpOnly** on the session cookie. Keep claims tied to visible evidence.
8. Run `npm test` and `npm run test:integration` during rehearsal. If live test fails, fix the issue; never claim the final runtime was verified based on mock tests alone.

## Backup demo plan

- Ollama too slow/offline: Show the visible `model_unavailable` state as the correct safe fallback. Do not pretend this proves live AI review.
- No relevant chunks: The real `insufficient_evidence` state prevents unsupported claims.
- Federation remote missing: Build first with `npm run build:frontends` and check the two remoteEntry URLs.
- Gateway unavailable: Verify MongoDB and all three subgraphs are up before demo starts.

Use presentation slides for architecture and RAG, and the **real app** for the demo. No video recording is specified as a substitute for this final Week 14 live group presentation; follow the professor's instructions if there is a later announcement.

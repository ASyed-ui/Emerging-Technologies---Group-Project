# Backend Tests

Test registration, sessions, logout invalidation, cross-user denial, mutation validation and persistence. Verify protected operations through the Gateway, because cookie forwarding and federated resolution may fail even when individual services appear healthy.

# Retrieval and Generation Tests

Use deterministic unit tests for chunking, vector ranking, evidence thresholds and source metadata. Use a controlled mock model to test valid structured output, nonexistent citation IDs, invalid JSON, bounded refinement and provider outages. Real-model integration requires a local Ollama model and manual evidence review.

# Frontend Runtime Evidence

Capture a real browser workflow through the Shell: authentication, project creation, draft submission, AI review, citations and an explicit human decision. Confirm both remote entries load, inspect GraphQL errors, and reload to verify MongoDB persistence. A source-code pattern check cannot replace a live end-to-end test.

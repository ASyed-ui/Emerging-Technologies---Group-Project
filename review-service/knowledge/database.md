# Ownership and Relationships

Persist project owners as stable identifiers. Feature requests, implementation drafts and review records reference their parent project. Verify ownership before reading or writing child objects. An immutable draft history provides a reliable record of what the developer submitted for review.

# Validation and Indexes

Use required fields, length limits and schema validation for persisted data. Index frequent access patterns such as owner plus creation date, and project ID plus creation date. Save reviews with the source identifiers and generation settings that produced their findings to support later audits.

# Data Consistency

Model deletions deliberately so dependent records do not become misleading. Never trust ownership provided by a client payload. Preserve original review evidence even if the knowledge base changes, and distinguish the model output from a developer's acceptance decision.

# DevPilot Service Boundaries

Auth owns users and Mongo-backed sessions. Projects owns projects, feature requests, implementation drafts and authorization of project resources. Review owns knowledge retrieval, structured AI reviews, citation evidence, reliability checks and human review decisions. The Apollo Gateway only composes GraphQL APIs and forwards the session cookie.

# Micro Frontend Contracts

The Shell owns the single Apollo Client and authenticated route state. The Projects remote manages feature requests and draft history. The AI Review remote submits existing drafts for grounded feedback and displays issue decisions. Both remotes are independently built and loaded through Module Federation.

# AI Review Workflow

A review starts with a saved draft owned by the signed-in user. The Review service asks Projects to authorize access and return the draft, retrieves relevant knowledge, requests a structured response from the configured model, validates evidence IDs and field types, reflects on unsupported output, and saves only a verified result. Lack of evidence or a model outage must be shown honestly.

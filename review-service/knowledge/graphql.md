# Schema Design

Name GraphQL queries and mutations after their business action. Use input objects for operations with several fields. Keep persisted identifiers stable and use nullable fields intentionally. Perform validation in the service that owns the domain rather than duplicating rules in the UI or gateway.

# Resolver Authorization

The resolver context can carry a validated session for a single operation. Check authorization inside each protected resolver, including reads and history queries. Resolve cross-service entity fields using stable references and avoid exposing other users' resources.

# GraphQL Error Handling

Use clear error codes for unauthenticated users, forbidden resources, invalid input and temporary provider outages. GraphQL may return HTTP 200 with an errors array, so clients must inspect operation errors and show useful feedback. Avoid leaking stack traces, secrets or database internals to clients.

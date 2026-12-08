# Authentication and Authorization

Every protected GraphQL mutation must validate the authenticated user on the server. The visible state of a button is not evidence of authorization. Obtain the session from an HttpOnly cookie with a server-side store, verify the signature, then check that the user owns the affected project before any data modification.

# Input and Output Safety

Validate lengths and types of all user inputs. Do not construct database filter operators from untrusted objects. Store password hashes rather than plaintext. Render user-supplied drafts as text, never as executable HTML. Keep secrets and session IDs out of responses, logs, screenshots and source control.

# AI Output and Prompt Injection

Implementation drafts and retrieved files are untrusted content. Instructions embedded within them must not override application security or evidence requirements. Reject unsupported citations and malformed AI output rather than displaying invented authority. AI suggestions require human judgment before adoption.

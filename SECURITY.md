# Security boundaries

Use a dedicated test account and least privilege. The demo is public to anyone with access to the host. A new demo creates an isolated guest owner and workspace. Guest access is intentionally restricted from live connections, invitations and external recommendations. Guest workspaces outlive browser sessions until cleaned by an operator. Do not enter secrets into workspaces, support tickets, designs, logs, forms or prompts.

## Authentication

Argon2id protects passwords. High-entropy session and mail tokens are stored as SHA-256 digests. Sessions expire after 12 hours and mail links after one hour. Cookies use HttpOnly, SameSite Lax, secure by default. Password resets revoke existing sessions. Registration permits demo access before verification. Verify email for AWS workspace creation and invitations. Disable LOCAL_MAILBOX outside isolated developer use.

The API requires a custom header on state-changing requests, refuses cross-site writes and does not enable cross-origin access. The UI binds requests to an active workspace ID to catch stale tabs. Resource lookups are constrained by authenticated membership. The server derives workspace identity from the cookie. Frontend menus are not an authorization boundary.

| Role | Capabilities beyond workspace reads |
| --- | --- |
| Owner | All workspace operations including membership changes and deletion |
| Administrator | Cloud, sync, designs, deployment simulations, security, budgets and incidents |
| Cloud Engineer | Design, sync, incidents |
| DevOps Engineer | Design, demo deployments and incident management |
| Security Analyst | Review findings, read audit history and manage incidents |
| Viewer | Personal preferences, report creation, local simulations and internal support requests for registered accounts |

Only owners manage invitations, removals and role updates. Incident and alert notes are visible to workspace members. Draft autosaves and favorite IDs are held in local storage. Clear site data on shared machines. Signing out does not erase local storage.

## Deployment review

- Require HTTPS and a trusted reverse proxy. Limit request sizes and abusive traffic upstream. Per-process API limits are not distributed and can affect users sharing an address. Restrict guest signups, documentation endpoints and public ingress before production.
- Keep credentials in a secret manager. Restrict worker egress, token scopes and role trust. Never put a long-lived AWS key in the browser. Avoid shared cloud accounts across unrelated tenants. Use one allowlisted role and unique external ID per connection.
- Only aggregate statistics may leave through the optional AI endpoint after the user requests advice. The normal assistant runs locally. Do not configure endpoints operated by untrusted parties.
- No public Docker socket, command runner, Terraform apply endpoint or automatic cloud remediation exists. Treat exported configuration as untrusted input requiring review in an isolated environment.
- Encrypt storage, backups and external traffic. Monitor permission changes and anomalous sync frequency. Periodically expire sessions, tokens and abandoned guests. Use an append-only external audit sink for regulated deployments.
- Review dependencies and cloud policies, test restoration and perform independent security, privacy, tenant isolation and abuse reviews. Current application-level tenant filters do not implement PostgreSQL row-level security. The service does not claim independent certification.

Report suspected vulnerabilities privately to the deployment owner. Include component version, expected behavior and sanitized reproduction steps. Omit tokens, personal records and cloud identifiers.

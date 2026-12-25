# Opervia Twin operator guide

## Environment configuration

The preview runs the compiled site and API on a single origin. Use the root README for installation. When running directly, set environment variables in the process manager. The Python code does not load .env automatically. Compose passes .env to the two application services and the migration job. Keep infrastructure secrets outside the source tree and restrict .env to the owner.

| Variables | Use |
| --- | --- |
| DATABASE_URL | SQLite defaults to opervia.db in the working directory. For PostgreSQL use postgresql+psycopg://USER:PASSWORD@HOST/DB with URL-encoded credentials and TLS options where applicable. |
| POSTGRES_PASSWORD | Local Compose only. Use a unique URL-safe random value. |
| SECURE_COOKIE, ORIGIN | Keep true for HTTPS. Set the canonical origin without a trailing slash for the email links. |
| SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, SMTP_FROM | SMTP submission using STARTTLS. Default port 587. Without mail setup, accounts can use demo workspaces but verification and password recovery cannot deliver links. |
| LOCAL_MAILBOX | Developer-only value 1 writes one-use links to mailbox.local when SMTP is absent. Never enable on a public deployment. Protect and clear the file. |
| REDIS_URL, SYNC_INTERVAL | Compose supplies redis://redis:6379/0. Configure the worker interval in seconds, at least 900. Zero disables scheduling. Without Redis, a FastAPI background task handles manual sync. |
| AWS_WORKSPACE_ROLES | JSON object mapping exact workspace IDs to role ARNs. Empty by default. Configure both API and worker. |
| AWS_BILLING_ENABLED, AWS_EXTENDED | Set each to 1 only after approving permissions and potential fees. |
| GITHUB_REPOSITORIES, GITHUB_TOKEN | JSON object mapping workspace UUIDs to owner/repository strings. Use a server-held fine-grained token restricted to selected repositories with read-only Metadata, Actions and Contents permissions. |
| GITHUB_RELEASES, GITHUB_DISPATCH_TOKEN | Optional deployment permission. Map each authorized AWS workspace ID to a JSON object containing a numeric workflow ID in workflow and a protected branch name in branch. Use a separate, narrowly scoped Actions write token. |
| AI_WORKSPACES, AI_COMPLETIONS_URL, AI_MODEL, AI_TOKEN | Optional comma-separated workspace IDs, trusted HTTPS chat-completions endpoint, model ID and service token. The default local assistant requires none. |

## First administrator

1. Register an owner account and use Settings to select experience, time zone, graphics quality and theme.
2. Set up a mail relay. Verify the emailed link in the same deployment. For invitations, recipients register or sign in first, then open the invitation with the matching email. Switch workspaces in Settings.
3. Check the owner role before inviting staff. Test with a viewer first. Review team membership, findings, incident changes and sync audit entries.
4. Before serving an organization, disable or restrict guest creation upstream, set retention schedules, add external audit collection and use independent security review. Ensure HTTP logs never contain sensitive search terms.

## Connect an AWS account

Use a sandbox account with known inventory. Never supply root credentials or static secrets in the UI.

1. An email-verified user creates an AWS workspace. Under Cloud connections copy the workspace UUID and external ID. No sample inventory populates an AWS workspace.
2. Use a workload role on the host or an appropriate SDK credential provider. In the target account, review infrastructure/terraform/main.tf. It defines an IAM role, a trust condition scoped to the worker role ARN and external ID, and read actions. The template does not provision the hosting environment. Restrict S3 resources to approved buckets where possible.
3. With Terraform 1.6+ use an isolated directory and encrypted state with access logging. Run `terraform init`, `terraform validate` and `terraform plan -var-file=private.tfvars`. Supply worker_role_arn and external_id, optionally region, extended and billing. Review all costs, policies and trust. Only the account owner or an authorized operator should apply a reviewed plan after explicit approval. No plan or apply was run for this deliverable.
4. Permit the workload role to call sts:AssumeRole only on the approved reader ARN. An example identity policy follows. Replace the sample account and role.
   
   ```json
   {"Version":"2012-10-17","Statement":[{"Effect":"Allow","Action":"sts:AssumeRole","Resource":"arn:aws:iam::123456789012:role/OperviaRead-EXAMPLE"}]}
   ```

5. Set AWS_WORKSPACE_ROLES to a JSON object such as `{"WORKSPACE_UUID":"arn:aws:iam::123456789012:role/OperviaRead-EXAMPLE"}`. Restart the API and worker. Save the role ARN and region in Cloud connections. Choose Sync now. STS checks the returned account before inventory is read. Credentials stay server-side.
6. Inspect job history. Pending verification means no successful verification has been recorded. Partial replaces stored inventory with the subset read. Failed retains the last committed snapshot. Treat missing edges and measurements as unknown. A sync can overwrite review status on rediscovered findings. Reconcile against AWS before acting.
7. Core discovery covers VPCs, subnets, EC2 instances, security groups, S3 buckets and policy status, IAM users, CloudWatch alarms and EC2 CPU and network samples. Extended discovery adds RDS, EBS, Lambda, ALB, NLB and Auto Scaling. No bucket objects, environment variables or secret values are read into the application records. The monitoring role cannot deploy through this application.
8. Cost Explorer reads month-to-date unblended costs grouped by service and region. Budgets reads monthly USD limits. Data can lag by a day or more and can be revised. The client plots up to 500 cost records. Totals may diverge for large datasets or currencies other than USD. Check the AWS bill before budgeting.

## Authorized automation

- The default deployment pipeline is a simulation. It progresses with elapsed seconds when polled and can pause for approval. The service does not run user-supplied commands.
- GitHub repository reads require a verified member with deployment permission. To permit real dispatch, configure GITHUB_RELEASES, for example `{"WORKSPACE_UUID":{"workflow":123456,"branch":"release"}}`, in addition to the read integration. Require protected branch reviews, GitHub environment reviewers and restricted OpenID Connect roles in the target repository. Never authorize arbitrary refs or workflows accepting untrusted code. The workflow must support workflow_dispatch without required inputs. The user must type the exact confirmation phrase. Dispatch acceptance records a request. Verify the final result in GitHub Actions. A timeout may leave the outcome unknown. Inspect history before retrying.
- Terraform JSON reviews accept only simple aws_s3_bucket declarations. The preview counts requested buckets without reading state. Use a separately secured runner, validated modules, provider locks and human approval for real plans. The web review does not perform terraform apply.
- Provider advice is disabled unless explicitly allowlisted. A separate confirmation allows sending aggregate counts, source and total expenditure. The provider receives neither the typed question nor identifiers, credentials or logs. Local rules remain available during outages.

## Deployment profiles

**Student.** Use the local installation for a presentation. For limited remote testing, choose a small existing VM or a 2 GB or larger Linux instance. Prebuild the site before deploying. Use an encrypted disk, SQLite for a single process, an IAM instance profile, HTTPS and no exposed database. Disable scheduled discovery, provider advice and billing calls. Configure AWS billing thresholds before starting resources.

**Advanced.** Use immutable scanned images from CI. Place an HTTPS load balancer across two availability zones in front of private API tasks. Route /api and the SPA to the same origin. Use a separate Redis queue and worker with the minimum IAM actions, managed private PostgreSQL with TLS, automated backups, a single migration job per release and a single scheduler. Limit incoming traffic to the load balancer. Store runtime secrets in a managed store. Configure database pooling, centralized limits, queue retries and health alarms before horizontal scaling. The advanced hosting architecture requires operator provisioning.

For a single VM, install Docker and Compose, copy the source and protected environment settings, run the Compose steps in README, and proxy the loopback port through infrastructure/nginx/opervia.conf. Replace the example hostname, obtain a certificate, restrict the security group to necessary ingress, check `nginx -t` and reload. Trust forwarded headers only from the configured proxy. Test /api/v1/health, /overview and account verification. Capture backup and image identifiers before upgrading. Health checks execute a database query. Monitor HTTP 5xx, response latency, job age, Redis length, database connections, disk usage and certificate expiry.

### Cost worksheet

These are illustrative arithmetic examples in USD, not quotes. Check the selected region, current rates, taxes, usage limits and the AWS Pricing Calculator. A month of 730 hours at an assumed $0.02/hour costs $14.60. Add 20 GB at $0.08/GB-month for $1.60 and one public IPv4 at $0.005/hour for $3.65. This example totals $19.85 before traffic, snapshots, domain and logs. Two application tasks at an assumed $0.04/hour each plus a $0.06/hour database, $0.03/hour load balancer and $0.02/hour cache would total $138.70 before storage and usage charges. NAT gateways, network transfer, CloudWatch metrics, API calls, Cost Explorer, managed secrets, GitHub minutes and AI requests can add charges. Nothing in this guide assumes a free tier.

## Backup, recovery and cleanup

- PostgreSQL backup from the Compose host with `docker compose exec -T postgres pg_dump -U opervia -Fc opervia > opervia.dump`. Encrypt and transfer the dump to restricted storage. Track the schema revision and release tag.
- Restore into an isolated empty database with `pg_restore --no-owner --exit-on-error -d opervia_restore opervia.dump`. Verify migrations, workspace totals, scoped access and reports. Revoke restored sessions and mail tokens before redirecting traffic. Do not run the seed or test harness on restored production data.
- For SQLite stop writes and use the sqlite3 .backup command. Restore into a separate file. Repoint DATABASE_URL only after testing.
- Disconnect in the app, disable schedules, remove repository, provider and role allowlists, revoke IAM trust and any tokens, then stop services. Local `docker compose down` retains named data. Retire databases and backups according to retention rules. For approved AWS teardown review a destroy plan from the same protected state and require explicit operator approval. Remove idle disks, static addresses, load balancers and NAT gateways and verify final billing.

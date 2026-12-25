---
title: "Opervia Twin"
subtitle: "Cloud Infrastructure Digital Twin and DevOps Automation"
lang: en
---

**Celestial Ivory Signature Edition**  
Visualize. Automate. Optimize.

![Opervia Twin in Chromium](screenshots/home.png)

## Abstract

Opervia Twin brings cloud inventory, diagram editing and operational exercises into a browser workspace. A learner can test the effect of losing a virtual server without stopping an instance. An engineer can inspect cached AWS configuration under a restricted role. Both use the same graph viewer while their data remains separated. The implementation uses a React and Three.js client, FastAPI, relational storage and an optional Redis worker. The evaluation covers local software behavior, simulated incidents and mocked service responses. It makes no claim about real outage prediction accuracy.

## Introduction and problem

A resource list can identify a database but leaves a beginner to reconstruct which services depend on it. A manually maintained drawing can convey that dependency but may drift from deployed settings. Engineers also need to distinguish access policy, network reachability and actual traffic. Showing a configuration link as measured traffic would be misleading.

The project asks whether a single workspace can teach those distinctions while supporting repeatable operations. Its objectives are to display known relationships, keep drafts separate, explain failure propagation, preserve operations history, and let users verify where displayed data came from.

## Existing system and literature review

AWS service consoles expose authoritative service-specific configuration. CloudWatch documents service metrics and their collection periods [1]. STS provides temporary credentials, and IAM describes external IDs as a defense against confused-deputy problems [2]. Terraform distinguishes planning from applying changes [3]. GitHub documents workflow dispatch as a request to run a configured workflow [4]. These distinctions guide the product's separate controls for discovery, review and release.

Google's Site Reliability Engineering book describes monitoring and incident response as complementary disciplines [5]. The application links recorded signals to an incident timeline. The diagram alone cannot establish root cause. This review uses public documentation and engineering literature. No user research, experimental outage study or survey was conducted.

## Proposed system and scope

The system offers a fully local demonstration and an optional account-specific AWS snapshot. A five-node teaching graph appears initially. Fourteen seeded inventory records expose additional infrastructure in the full view. An AWS workspace begins empty. An operator must establish cross-account trust and configure an allowlist before synchronizing.

### Software requirements

| Requirement | Implemented behavior |
| --- | --- |
| FR1 | Create a guest session or register, then select a permitted workspace. |
| FR2 | Inspect a resource and navigate known graph edges. |
| FR3 | Place, transform, group and connect design nodes. Restore database versions. |
| FR4 | Change a scenario and inspect the predicted risk set without infrastructure writes. |
| FR5 | Inspect a seven-stage release, approval gate and failure reason. |
| FR6 | Review security evidence and record incident progress. |
| FR7 | Compare stored spending with a limit, query the local assistant and export reports. |
| NFR1 | Enforce permission and workspace checks in the API. |
| NFR2 | Provide a 2D fallback and responsive controls. |
| NFR3 | Retain version history and make a local installation reproducible. |

A practical development configuration is a 64-bit machine with four CPU cores, 8 GB RAM and several GB of free storage. These are suggested specifications, not measured minimums. The application requires Python 3.12, Node.js 24, npm, a current browser and SQLite or PostgreSQL. Redis and Docker are optional for a single-process demonstration.

## Design and data flow

![System architecture. Redis is optional.](diagrams/system.svg)

![Proposed advanced cloud deployment. This environment was not provisioned.](diagrams/cloud.svg)

![Level 0 data-flow diagram](diagrams/context.svg)

![Level 1 data-flow diagram](diagrams/flow.svg)

![Core entity relationships. Arrows point from a parent to its dependent records.](diagrams/er.svg)

![Use cases for selected roles](diagrams/usecases.svg)

![Principal API types and request context](diagrams/classes.svg)

![Activity diagram for an isolated simulation](diagrams/activity.svg)

### Sequence diagrams

```text
Browser             Auth API                 Database
   | POST login         |                       |
   |------------------->| find account          |
   |                    |---------------------->|
   |                    | verify Argon2id hash  |
   |                    | insert session digest |
   |                    |---------------------->|
   |<-------------------| HttpOnly cookie       |
   | GET topology       |                       |
   |------------------->| resolve membership    |
   |                    |---------------------->|
   |<-------------------| scoped graph          |
```

```text
Owner       API          Queue       Worker       AWS
  | sync     |             |            |           |
  |--------->| enqueue ID  |            |           |
  |<---------|------------>|            |           |
  | job ID   |             |----------->| assume    |
  |          |             |            |---------->|
  |          |             |            |<----------|
  |          |             |            | read data |
  |          |             |            |---------->|
  |          |             |            |<----------|
  |          |             |    commit snapshot     |
  | poll job |             |            |           |
  |--------->|             |            |           |
  |<---------| status and permission gaps           |
```

### Database design

There are 35 SQLAlchemy tables. Users, memberships, roles, permissions, sessions and workspaces represent access. The application assigns UUID strings to ordinary record IDs. Roles use readable stable keys. Unique constraints prevent duplicate workspace memberships and duplicate version numbers in a design. Foreign keys cascade dependent data when its parent is deleted. JSON stores varying resource attributes and constrained node styles.

A design has immutable version rows. Each version owns node rows with a client-visible key, position and service type. An edge references two rows in that same version. The API validates endpoints before inserting. A missing endpoint rejects the transaction. Live relationships use a separate resource table and are never created from a draft. See database/postgresql.sql for a DDL reference. Alembic and application defaults are required when creating an operational database.

## Module implementation

### Digital Twin and design

The browser projects an orthographic Three.js scene. A pointer ray intersects the grid plane and converts the drop into world coordinates. The client snaps those coordinates to quarter units. The renderer uses extruded shapes, rounded blocks and cylinders on small platforms. Orbit controls alter the camera. Screen-space labels follow projected positions. On browsers without WebGL2 an SVG projection retains keyboard selection.

![Architecture editor with component library and inspector](screenshots/design.png)

The simulation starts with a selected node, optionally expands to its availability zone, then traverses recorded outgoing relationships. Repeated passes stop after the number of inventory nodes. A visited set prevents duplicates. The upper bound is proportional to vertices multiplied by edges. High CPU and traffic use a teaching threshold of 70 percent. Recovery clears the risk set. Network containment and application dependency are different facts, so propagated risk is illustrative. Unknown edges cannot contribute.

### Operations and release management

Simulated releases persist a deployment, pipeline run and seven stages. Elapsed time controls progress. A failed test stops later stages. A manual gate requires an authorized user. A GitHub adapter reads configured workflow outcomes and can request a separately authorized workflow. It does not determine release success from dispatch acceptance.

![Deployment and repository controls](screenshots/devops.png)

### Monitoring, incidents and security

A resource selector and time series expose stored CPU and network samples. Threshold checks evaluate the retained window. Users can record an incident, change an assignee and attach investigation or resolution notes. Security findings include evidence, impact, remediation and status. Marking a finding reviewed does not modify AWS.

![Security review and monitoring](screenshots/security.png)

### Costs and intelligence

The cost view sums records by day, service or region. A straight-line forecast uses mean recorded daily spending multiplied by days in the month. A recorded day above twice the mean triggers a simple warning. Missing days and delayed billing can distort both calculations. These rules are transparent teaching aids. The assistant answers supported topics locally. An explicitly configured external endpoint can suggest actions from aggregate numbers.

![Demo spending and budget review](screenshots/cost.png)

## Security architecture and APIs

A random session token travels in an HttpOnly cookie. The service stores a digest and expiration. Server-side membership controls data access. Write requests require the application header. Mail links are one-use tokens. Role discovery uses STS sessions and a workspace-specific external ID. Audit records identify sensitive operations. The Docker socket is never exposed to users.

| Example endpoint under /api/v1 | Result |
| --- | --- |
| POST /auth/register | Create a user, workspace and session |
| GET /topology | Scoped resources and relationship records |
| POST /designs | Validate and save a graph version |
| POST /simulations | Compute impact and retain a supported scenario |
| POST /connections/sync | Queue authorized discovery |
| GET /pipelines/{id} | Read simulated stage status |
| POST /incidents/{id} | Append an incident event |
| POST /reports/costs/pdf | Export a filtered PDF |
| POST /assistant | Generate a local explanation |

The machine-readable schema in docs/openapi.json specifies the remaining paths. Interactive documentation is available at /api/docs. The browser sends X-Opervia with value 1 on writes and X-Workspace when bound to a workspace.

## Verification and results

Pytest exercised authentication, membership isolation, viewer restrictions, draft rollback, simulation isolation, permission errors, approved dispatch validation with a mock, aggregate reports and extended AWS response filtering. Twelve tests passed on SQLite and the same twelve passed against a temporary PostgreSQL instance. Five Vitest tests passed, including fallback keyboard input, cyclic dependencies and invalid graph imports. Playwright covered desktop and mobile interactions. A compact Compose test confirmed a PostgreSQL-backed demo, PDF output and a Redis worker consuming an inert test entry. Tests used synthetic identities. No paid AWS service, external mail delivery or real release workflow was exercised.

![Dashboard with simulated resources](screenshots/overview.png)

![Phone layout](screenshots/phone.png){width=32%}

## User and administrator manuals

For a local demo install the dependencies and run migrations as described in README. Launch Workspace, select a resource and open its properties. In Design, drag a component onto the grid and connect it. Save a version before experimenting. In Simulation, choose a scenario, observe affected services and reset. Review the incident timeline and export a report. Ctrl K opens the workspace search.

Administrators configure mail and verify an owner, assign memberships, prepare a least-privilege role, authorize the workspace ID and check discovery history. Use a test account first. Review incomplete syncs before interpreting results. Follow docs/operator.md for environment settings, backups, restoration, access revocation and cleanup. Production hosting requires additional policy, reliability and security work.

## Limitations and future work

The editor uses service-family geometry and a capped inventory projection. It does not implement a full CAD object hierarchy. Live inventory is a periodic snapshot. Some AWS service and IAM checks, provider-backed Terraform plans, native rollback, log ingestion, high availability and large-graph performance validation remain future work. Static draft review cannot predict provider updates or deletes. The tests establish local functional behavior only.

## Conclusion

The implementation demonstrates a reproducible path from inventory through visual reasoning to an operational response and a report. Separating sample resources, cached observations and draft versions is central to the design. The next evaluation should compare discovered relationships against a controlled AWS sandbox and measure what engineers learn from the diagrams.

## Five-minute presentation

| Time | Demonstration |
| --- | --- |
| 0–25 s | Introduce the problem and demo data label. |
| 25–60 s | Rotate the digital twin and switch views. |
| 60–85 s | Select EC2 and explain connected services. |
| 85–130 s | Place IAM, connect it, save and reopen a design. |
| 130–165 s | Simulate an outage and reset the graph. |
| 165–205 s | Run a failing deployment and inspect the test stage. |
| 205–235 s | Review a public port finding and describe remediation. |
| 235–265 s | Lower the sample budget and export spending. |
| 265–300 s | Ask for a local explanation, state limitations and conclude. |

## Viva preparation

1. **Why a digital twin?** It links observations to inspectable objects and permits isolated experiments.
2. **Why orthographic projection?** Object size stays independent of camera distance, which helps compare services.
3. **How are false AWS links avoided?** The collector creates edges only from supported configuration identifiers and known endpoints.
4. **What limits the simulation?** It follows known outgoing edges without measuring redundancy, request rates, queueing or failover.
5. **How is tenancy enforced?** A server-side session identifies a workspace and membership. Queries and mutations check scope and action permissions.
6. **Why hash session tokens?** A database reader cannot directly use a stored digest as the browser credential.
7. **Why Redis?** It decouples discovery requests from slower network operations. The job table retains status.
8. **Can a diagram change cloud resources?** No. Only the separate, explicitly authorized workflow path can request a real release.
9. **How does version history work?** Each snapshot inserts a version, its nodes and their edges inside a transaction.
10. **Is a cost projection a bill?** No. It extrapolates partial daily records and is sensitive to delayed or missing data.
11. **What happens if IAM denies access?** The collector records the failed section and the UI exposes partial or failed status.
12. **What would you improve before production?** Independent security review, distributed limits, queue reliability, recovery drills and controlled live integration tests.

## References

1. [Amazon CloudWatch User Guide, metrics](https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/working_with_metrics.html)
2. [AWS IAM User Guide, third-party access and external IDs](https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_create_for-user_externalid.html)
3. [HashiCorp Terraform CLI, plan](https://developer.hashicorp.com/terraform/cli/commands/plan)
4. [GitHub REST API, workflows](https://docs.github.com/en/rest/actions/workflows)
5. [Beyer, Jones, Petoff and Murphy, editors, Site Reliability Engineering, 2016](https://sre.google/sre-book/table-of-contents/)
6. [Three.js OrthographicCamera documentation](https://threejs.org/docs/#api/en/cameras/OrthographicCamera)
7. [PostgreSQL documentation, constraints](https://www.postgresql.org/docs/current/ddl-constraints.html)

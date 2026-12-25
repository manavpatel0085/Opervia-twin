
CREATE TABLE roles (
	id VARCHAR NOT NULL, 
	created INTEGER NOT NULL, 
	name VARCHAR NOT NULL, 
	PRIMARY KEY (id), 
	UNIQUE (name)
)

;
CREATE INDEX ix_roles_created ON roles (created);

CREATE TABLE tokens (
	id VARCHAR NOT NULL, 
	created INTEGER NOT NULL, 
	email VARCHAR NOT NULL, 
	kind VARCHAR NOT NULL, 
	digest VARCHAR NOT NULL, 
	expires INTEGER NOT NULL, 
	data JSON NOT NULL, 
	PRIMARY KEY (id), 
	UNIQUE (digest)
)

;
CREATE INDEX ix_tokens_created ON tokens (created);

CREATE TABLE users (
	id VARCHAR NOT NULL, 
	created INTEGER NOT NULL, 
	email VARCHAR NOT NULL, 
	name VARCHAR NOT NULL, 
	password VARCHAR NOT NULL, 
	verified BOOLEAN NOT NULL, 
	guest BOOLEAN NOT NULL, 
	preferences JSON NOT NULL, 
	PRIMARY KEY (id), 
	UNIQUE (email)
)

;
CREATE INDEX ix_users_created ON users (created);

CREATE TABLE workspaces (
	id VARCHAR NOT NULL, 
	created INTEGER NOT NULL, 
	name VARCHAR NOT NULL, 
	source VARCHAR NOT NULL, 
	external VARCHAR NOT NULL, 
	PRIMARY KEY (id)
)

;
CREATE INDEX ix_workspaces_created ON workspaces (created);

CREATE TABLE alerts (
	id VARCHAR NOT NULL, 
	created INTEGER NOT NULL, 
	workspace VARCHAR NOT NULL, 
	title VARCHAR NOT NULL, 
	status VARCHAR NOT NULL, 
	data JSON NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(workspace) REFERENCES workspaces (id) ON DELETE CASCADE
)

;
CREATE INDEX ix_alerts_workspace ON alerts (workspace);
CREATE INDEX ix_alerts_created ON alerts (created);

CREATE TABLE audit (
	id VARCHAR NOT NULL, 
	created INTEGER NOT NULL, 
	workspace VARCHAR NOT NULL, 
	actor VARCHAR NOT NULL, 
	action VARCHAR NOT NULL, 
	detail VARCHAR NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(workspace) REFERENCES workspaces (id) ON DELETE CASCADE
)

;
CREATE INDEX ix_audit_created ON audit (created);
CREATE INDEX ix_audit_workspace ON audit (workspace);

CREATE TABLE budgets (
	id VARCHAR NOT NULL, 
	created INTEGER NOT NULL, 
	workspace VARCHAR NOT NULL, 
	name VARCHAR NOT NULL, 
	amount FLOAT NOT NULL, 
	PRIMARY KEY (id), 
	UNIQUE (workspace, name), 
	FOREIGN KEY(workspace) REFERENCES workspaces (id) ON DELETE CASCADE
)

;
CREATE INDEX ix_budgets_workspace ON budgets (workspace);
CREATE INDEX ix_budgets_created ON budgets (created);

CREATE TABLE connections (
	id VARCHAR NOT NULL, 
	created INTEGER NOT NULL, 
	workspace VARCHAR NOT NULL, 
	arn VARCHAR NOT NULL, 
	region VARCHAR NOT NULL, 
	status VARCHAR NOT NULL, 
	updated INTEGER NOT NULL, 
	PRIMARY KEY (id), 
	UNIQUE (workspace), 
	FOREIGN KEY(workspace) REFERENCES workspaces (id) ON DELETE CASCADE
)

;
CREATE INDEX ix_connections_workspace ON connections (workspace);
CREATE INDEX ix_connections_created ON connections (created);

CREATE TABLE containers (
	id VARCHAR NOT NULL, 
	created INTEGER NOT NULL, 
	workspace VARCHAR NOT NULL, 
	title VARCHAR NOT NULL, 
	status VARCHAR NOT NULL, 
	data JSON NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(workspace) REFERENCES workspaces (id) ON DELETE CASCADE
)

;
CREATE INDEX ix_containers_workspace ON containers (workspace);
CREATE INDEX ix_containers_created ON containers (created);

CREATE TABLE costs (
	id VARCHAR NOT NULL, 
	created INTEGER NOT NULL, 
	workspace VARCHAR NOT NULL, 
	service VARCHAR NOT NULL, 
	region VARCHAR NOT NULL, 
	day VARCHAR NOT NULL, 
	amount FLOAT NOT NULL, 
	unit VARCHAR NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(workspace) REFERENCES workspaces (id) ON DELETE CASCADE
)

;
CREATE INDEX ix_costs_workspace ON costs (workspace);
CREATE INDEX ix_costs_created ON costs (created);

CREATE TABLE deployments (
	id VARCHAR NOT NULL, 
	created INTEGER NOT NULL, 
	workspace VARCHAR NOT NULL, 
	repo VARCHAR NOT NULL, 
	branch VARCHAR NOT NULL, 
	target VARCHAR NOT NULL, 
	scenario VARCHAR NOT NULL, 
	status VARCHAR NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(workspace) REFERENCES workspaces (id) ON DELETE CASCADE
)

;
CREATE INDEX ix_deployments_workspace ON deployments (workspace);
CREATE INDEX ix_deployments_created ON deployments (created);

CREATE TABLE designs (
	id VARCHAR NOT NULL, 
	created INTEGER NOT NULL, 
	workspace VARCHAR NOT NULL, 
	name VARCHAR NOT NULL, 
	PRIMARY KEY (id), 
	UNIQUE (workspace, name), 
	FOREIGN KEY(workspace) REFERENCES workspaces (id) ON DELETE CASCADE
)

;
CREATE INDEX ix_designs_workspace ON designs (workspace);
CREATE INDEX ix_designs_created ON designs (created);

CREATE TABLE findings (
	id VARCHAR NOT NULL, 
	created INTEGER NOT NULL, 
	workspace VARCHAR NOT NULL, 
	resource VARCHAR NOT NULL, 
	title VARCHAR NOT NULL, 
	severity VARCHAR NOT NULL, 
	evidence VARCHAR NOT NULL, 
	impact VARCHAR NOT NULL, 
	fix VARCHAR NOT NULL, 
	status VARCHAR NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(workspace) REFERENCES workspaces (id) ON DELETE CASCADE
)

;
CREATE INDEX ix_findings_workspace ON findings (workspace);
CREATE INDEX ix_findings_created ON findings (created);

CREATE TABLE incidents (
	id VARCHAR NOT NULL, 
	created INTEGER NOT NULL, 
	workspace VARCHAR NOT NULL, 
	title VARCHAR NOT NULL, 
	severity VARCHAR NOT NULL, 
	assignee VARCHAR NOT NULL, 
	status VARCHAR NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(workspace) REFERENCES workspaces (id) ON DELETE CASCADE
)

;
CREATE INDEX ix_incidents_workspace ON incidents (workspace);
CREATE INDEX ix_incidents_created ON incidents (created);

CREATE TABLE jobs (
	id VARCHAR NOT NULL, 
	created INTEGER NOT NULL, 
	workspace VARCHAR NOT NULL, 
	title VARCHAR NOT NULL, 
	status VARCHAR NOT NULL, 
	data JSON NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(workspace) REFERENCES workspaces (id) ON DELETE CASCADE
)

;
CREATE INDEX ix_jobs_workspace ON jobs (workspace);
CREATE INDEX ix_jobs_created ON jobs (created);

CREATE TABLE logs (
	id VARCHAR NOT NULL, 
	created INTEGER NOT NULL, 
	workspace VARCHAR NOT NULL, 
	title VARCHAR NOT NULL, 
	status VARCHAR NOT NULL, 
	data JSON NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(workspace) REFERENCES workspaces (id) ON DELETE CASCADE
)

;
CREATE INDEX ix_logs_workspace ON logs (workspace);
CREATE INDEX ix_logs_created ON logs (created);

CREATE TABLE members (
	id VARCHAR NOT NULL, 
	created INTEGER NOT NULL, 
	workspace VARCHAR NOT NULL, 
	"user" VARCHAR NOT NULL, 
	role VARCHAR NOT NULL, 
	PRIMARY KEY (id), 
	UNIQUE (workspace, "user"), 
	FOREIGN KEY(workspace) REFERENCES workspaces (id) ON DELETE CASCADE, 
	FOREIGN KEY("user") REFERENCES users (id) ON DELETE CASCADE, 
	FOREIGN KEY(role) REFERENCES roles (id) ON DELETE CASCADE
)

;
CREATE INDEX ix_members_created ON members (created);
CREATE INDEX ix_members_user ON members ("user");
CREATE INDEX ix_members_role ON members (role);
CREATE INDEX ix_members_workspace ON members (workspace);

CREATE TABLE notifications (
	id VARCHAR NOT NULL, 
	created INTEGER NOT NULL, 
	workspace VARCHAR NOT NULL, 
	title VARCHAR NOT NULL, 
	status VARCHAR NOT NULL, 
	data JSON NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(workspace) REFERENCES workspaces (id) ON DELETE CASCADE
)

;
CREATE INDEX ix_notifications_workspace ON notifications (workspace);
CREATE INDEX ix_notifications_created ON notifications (created);

CREATE TABLE permissions (
	id VARCHAR NOT NULL, 
	created INTEGER NOT NULL, 
	role VARCHAR NOT NULL, 
	action VARCHAR NOT NULL, 
	PRIMARY KEY (id), 
	UNIQUE (role, action), 
	FOREIGN KEY(role) REFERENCES roles (id) ON DELETE CASCADE
)

;
CREATE INDEX ix_permissions_role ON permissions (role);
CREATE INDEX ix_permissions_created ON permissions (created);

CREATE TABLE plans (
	id VARCHAR NOT NULL, 
	created INTEGER NOT NULL, 
	workspace VARCHAR NOT NULL, 
	name VARCHAR NOT NULL, 
	config JSON NOT NULL, 
	status VARCHAR NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(workspace) REFERENCES workspaces (id) ON DELETE CASCADE
)

;
CREATE INDEX ix_plans_workspace ON plans (workspace);
CREATE INDEX ix_plans_created ON plans (created);

CREATE TABLE recommendations (
	id VARCHAR NOT NULL, 
	created INTEGER NOT NULL, 
	workspace VARCHAR NOT NULL, 
	title VARCHAR NOT NULL, 
	status VARCHAR NOT NULL, 
	data JSON NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(workspace) REFERENCES workspaces (id) ON DELETE CASCADE
)

;
CREATE INDEX ix_recommendations_workspace ON recommendations (workspace);
CREATE INDEX ix_recommendations_created ON recommendations (created);

CREATE TABLE reports (
	id VARCHAR NOT NULL, 
	created INTEGER NOT NULL, 
	workspace VARCHAR NOT NULL, 
	title VARCHAR NOT NULL, 
	status VARCHAR NOT NULL, 
	data JSON NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(workspace) REFERENCES workspaces (id) ON DELETE CASCADE
)

;
CREATE INDEX ix_reports_workspace ON reports (workspace);
CREATE INDEX ix_reports_created ON reports (created);

CREATE TABLE resources (
	id VARCHAR NOT NULL, 
	created INTEGER NOT NULL, 
	workspace VARCHAR NOT NULL, 
	key VARCHAR NOT NULL, 
	name VARCHAR NOT NULL, 
	type VARCHAR NOT NULL, 
	status VARCHAR NOT NULL, 
	region VARCHAR NOT NULL, 
	config JSON NOT NULL, 
	PRIMARY KEY (id), 
	UNIQUE (workspace, key), 
	FOREIGN KEY(workspace) REFERENCES workspaces (id) ON DELETE CASCADE
)

;
CREATE INDEX ix_resources_workspace ON resources (workspace);
CREATE INDEX ix_resources_created ON resources (created);
CREATE INDEX ix_resources_type ON resources (type);

CREATE TABLE sessions (
	id VARCHAR NOT NULL, 
	created INTEGER NOT NULL, 
	workspace VARCHAR NOT NULL, 
	"user" VARCHAR NOT NULL, 
	digest VARCHAR NOT NULL, 
	expires INTEGER NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(workspace) REFERENCES workspaces (id) ON DELETE CASCADE, 
	FOREIGN KEY("user") REFERENCES users (id) ON DELETE CASCADE, 
	UNIQUE (digest)
)

;
CREATE INDEX ix_sessions_user ON sessions ("user");
CREATE INDEX ix_sessions_workspace ON sessions (workspace);
CREATE INDEX ix_sessions_created ON sessions (created);

CREATE TABLE simulations (
	id VARCHAR NOT NULL, 
	created INTEGER NOT NULL, 
	workspace VARCHAR NOT NULL, 
	title VARCHAR NOT NULL, 
	status VARCHAR NOT NULL, 
	data JSON NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(workspace) REFERENCES workspaces (id) ON DELETE CASCADE
)

;
CREATE INDEX ix_simulations_workspace ON simulations (workspace);
CREATE INDEX ix_simulations_created ON simulations (created);

CREATE TABLE support (
	id VARCHAR NOT NULL, 
	created INTEGER NOT NULL, 
	workspace VARCHAR NOT NULL, 
	title VARCHAR NOT NULL, 
	status VARCHAR NOT NULL, 
	data JSON NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(workspace) REFERENCES workspaces (id) ON DELETE CASCADE
)

;
CREATE INDEX ix_support_workspace ON support (workspace);
CREATE INDEX ix_support_created ON support (created);

CREATE TABLE events (
	id VARCHAR NOT NULL, 
	created INTEGER NOT NULL, 
	workspace VARCHAR NOT NULL, 
	incident VARCHAR NOT NULL, 
	note VARCHAR NOT NULL, 
	actor VARCHAR NOT NULL, 
	status VARCHAR NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(workspace) REFERENCES workspaces (id) ON DELETE CASCADE, 
	FOREIGN KEY(incident) REFERENCES incidents (id) ON DELETE CASCADE
)

;
CREATE INDEX ix_events_workspace ON events (workspace);
CREATE INDEX ix_events_incident ON events (incident);
CREATE INDEX ix_events_created ON events (created);

CREATE TABLE executions (
	id VARCHAR NOT NULL, 
	created INTEGER NOT NULL, 
	workspace VARCHAR NOT NULL, 
	plan VARCHAR NOT NULL, 
	log VARCHAR NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(workspace) REFERENCES workspaces (id) ON DELETE CASCADE, 
	FOREIGN KEY(plan) REFERENCES plans (id) ON DELETE CASCADE
)

;
CREATE INDEX ix_executions_created ON executions (created);
CREATE INDEX ix_executions_plan ON executions (plan);
CREATE INDEX ix_executions_workspace ON executions (workspace);

CREATE TABLE metrics (
	id VARCHAR NOT NULL, 
	created INTEGER NOT NULL, 
	workspace VARCHAR NOT NULL, 
	resource VARCHAR NOT NULL, 
	metric VARCHAR NOT NULL, 
	value FLOAT NOT NULL, 
	stamp INTEGER NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(workspace) REFERENCES workspaces (id) ON DELETE CASCADE, 
	FOREIGN KEY(resource) REFERENCES resources (id) ON DELETE CASCADE
)

;
CREATE INDEX ix_metrics_workspace ON metrics (workspace);
CREATE INDEX ix_metrics_created ON metrics (created);
CREATE INDEX ix_metrics_resource ON metrics (resource);
CREATE INDEX ix_metrics_stamp ON metrics (stamp);

CREATE TABLE relationships (
	id VARCHAR NOT NULL, 
	created INTEGER NOT NULL, 
	workspace VARCHAR NOT NULL, 
	src VARCHAR NOT NULL, 
	dst VARCHAR NOT NULL, 
	kind VARCHAR NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(workspace) REFERENCES workspaces (id) ON DELETE CASCADE, 
	FOREIGN KEY(src) REFERENCES resources (id) ON DELETE CASCADE, 
	FOREIGN KEY(dst) REFERENCES resources (id) ON DELETE CASCADE
)

;
CREATE INDEX ix_relationships_workspace ON relationships (workspace);
CREATE INDEX ix_relationships_created ON relationships (created);
CREATE INDEX ix_relationships_src ON relationships (src);
CREATE INDEX ix_relationships_dst ON relationships (dst);

CREATE TABLE runs (
	id VARCHAR NOT NULL, 
	created INTEGER NOT NULL, 
	workspace VARCHAR NOT NULL, 
	deployment VARCHAR NOT NULL, 
	approved BOOLEAN NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(workspace) REFERENCES workspaces (id) ON DELETE CASCADE, 
	FOREIGN KEY(deployment) REFERENCES deployments (id) ON DELETE CASCADE
)

;
CREATE INDEX ix_runs_deployment ON runs (deployment);
CREATE INDEX ix_runs_workspace ON runs (workspace);
CREATE INDEX ix_runs_created ON runs (created);

CREATE TABLE versions (
	id VARCHAR NOT NULL, 
	created INTEGER NOT NULL, 
	workspace VARCHAR NOT NULL, 
	design VARCHAR NOT NULL, 
	number INTEGER NOT NULL, 
	PRIMARY KEY (id), 
	UNIQUE (design, number), 
	FOREIGN KEY(workspace) REFERENCES workspaces (id) ON DELETE CASCADE, 
	FOREIGN KEY(design) REFERENCES designs (id) ON DELETE CASCADE
)

;
CREATE INDEX ix_versions_created ON versions (created);
CREATE INDEX ix_versions_design ON versions (design);
CREATE INDEX ix_versions_workspace ON versions (workspace);

CREATE TABLE nodes (
	id VARCHAR NOT NULL, 
	created INTEGER NOT NULL, 
	version VARCHAR NOT NULL, 
	key VARCHAR NOT NULL, 
	name VARCHAR NOT NULL, 
	type VARCHAR NOT NULL, 
	x FLOAT NOT NULL, 
	z FLOAT NOT NULL, 
	style JSON NOT NULL, 
	PRIMARY KEY (id), 
	UNIQUE (version, key), 
	FOREIGN KEY(version) REFERENCES versions (id) ON DELETE CASCADE
)

;
CREATE INDEX ix_nodes_created ON nodes (created);
CREATE INDEX ix_nodes_version ON nodes (version);

CREATE TABLE stages (
	id VARCHAR NOT NULL, 
	created INTEGER NOT NULL, 
	run VARCHAR NOT NULL, 
	name VARCHAR NOT NULL, 
	position INTEGER NOT NULL, 
	status VARCHAR NOT NULL, 
	log VARCHAR NOT NULL, 
	duration INTEGER NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(run) REFERENCES runs (id) ON DELETE CASCADE
)

;
CREATE INDEX ix_stages_run ON stages (run);
CREATE INDEX ix_stages_created ON stages (created);

CREATE TABLE edges (
	id VARCHAR NOT NULL, 
	created INTEGER NOT NULL, 
	version VARCHAR NOT NULL, 
	src VARCHAR NOT NULL, 
	dst VARCHAR NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(version) REFERENCES versions (id) ON DELETE CASCADE, 
	FOREIGN KEY(src) REFERENCES nodes (id) ON DELETE CASCADE, 
	FOREIGN KEY(dst) REFERENCES nodes (id) ON DELETE CASCADE
)

;
CREATE INDEX ix_edges_version ON edges (version);
CREATE INDEX ix_edges_created ON edges (created);
CREATE INDEX ix_edges_src ON edges (src);
CREATE INDEX ix_edges_dst ON edges (dst);

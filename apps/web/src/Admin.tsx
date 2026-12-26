import { useState } from "react";
import { Link } from "react-router-dom";
import {
  useData,
  useMe,
  Card,
  action,
  fields,
  notice,
  date,
  type Row,
} from "./api";
function reload() {
  location.assign("/overview");
}
export function Settings() {
  const m = useMe(),
    u = m.user;
  return (
    <div className="split">
      <div>
        <Card title="Profile & preferences">
          {m.temporary ? (
            <p>Temporary guest session. Export your drafts before leaving.</p>
          ) : u.guest ? (
            <p>
              Guest session · <Link to="/register">Create an account</Link> for
              a separate personal workspace. Export any guest drafts first.
            </p>
          ) : (
            <p>
              {u.email} ·{" "}
              {u.verified ? (
                "Verified"
              ) : m.mail ? (
                <button
                  onClick={() =>
                    action("auth/resend", {}, () =>
                      notice("Verification email requested"),
                    )
                  }
                >
                  Send verification email
                </button>
              ) : (
                "Verification requires server email setup"
              )}
            </p>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const { name, ...preferences } = fields(e.currentTarget);
              action(
                "profile",
                {
                  name,
                  preferences: {
                    ...u.preferences,
                    ...preferences,
                    expert: preferences.mode === "Expert",
                  },
                },
                () => location.reload(),
              );
            }}
          >
            <label>
              Display name
              <input name="name" defaultValue={u.name} required />
            </label>
            <label>
              Experience
              <select
                name="mode"
                defaultValue={u.preferences.expert ? "Expert" : "Beginner"}
              >
                <option>Beginner</option>
                <option>Expert</option>
              </select>
            </label>
            <label>
              Time zone
              <select
                name="zone"
                defaultValue={
                  u.preferences.zone ||
                  Intl.DateTimeFormat().resolvedOptions().timeZone
                }
              >
                {["UTC", ...(Intl as any).supportedValuesOf("timeZone")].map(
                  (i) => (
                    <option key={i}>{i}</option>
                  ),
                )}
              </select>
            </label>
            <label>
              Theme
              <select
                name="theme"
                defaultValue={u.preferences.theme || "Light"}
              >
                <option>Light</option>
                <option>Dark</option>
              </select>
            </label>
            <label>
              Graphics
              <select
                name="quality"
                defaultValue={u.preferences.quality || "Balanced"}
              >
                <option>Low</option>
                <option>Balanced</option>
                <option>High</option>
              </select>
            </label>
            <button className="btn blue">Save settings</button>
          </form>
          <button
            className="btn"
            onClick={() =>
              action("auth/logout", {}, () => location.replace("/login"))
            }
          >
            Sign out
          </button>
        </Card>
        <Card title="Manage data">
          {m.workspace.source === "demo" && m.role === "Owner" && (
            <button
              className="btn"
              onClick={() => {
                if (
                  confirm(
                    "Reset demo inventory, operational history and budgets? Designs will be retained.",
                  )
                )
                  action("demo/reset", { confirm: "RESET" }, reload);
              }}
            >
              Reset demo
            </button>
          )}
          {!u.guest &&
            ["account", "workspace"].map((t) => (
              <button
                className="btn red"
                key={t}
                onClick={() => {
                  const v = prompt(
                    "Permanently delete " + t + "? Type DELETE " + t,
                  );
                  if (v === "DELETE " + t)
                    action("delete/" + t, { confirm: v }, () =>
                      location.replace("/login"),
                    );
                }}
              >
                Delete {t}
              </button>
            ))}
        </Card>
      </div>
      <div>
        <Card title="Workspaces">
          {m.spaces.map((s) => (
            <div key={s.id} className="row between edge">
              <span>
                {s.name} · {s.source}
              </span>
              {m.workspace.id === s.id ? (
                <b>{m.role}</b>
              ) : (
                <button
                  onClick={() =>
                    action("workspaces/" + s.id + "/switch", {}, reload)
                  }
                >
                  Switch
                </button>
              )}
            </div>
          ))}
          {!u.guest && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                action("workspaces", fields(e.currentTarget), reload);
              }}
            >
              <label>
                New workspace
                <input name="name" required />
              </label>
              <select name="source">
                <option value="demo">Seeded demo</option>
                <option value="aws" disabled={!u.verified}>
                  AWS · verified accounts only
                </option>
              </select>
              <button className="btn">Create workspace</button>
            </form>
          )}
        </Card>
        <Card title="Get started">
          <p>
            Choose your experience level and explore the sample topology. For
            AWS discovery, create an AWS workspace after verifying your email,
            then configure a read-only role.
          </p>
          <div className="row wrap">
            <Link className="btn blue" to="/presentation">
              Guided tour
            </Link>
            <Link to="/connections">Cloud connections</Link>
          </div>
        </Card>
      </div>
    </div>
  );
}
const roles = [
  "Administrator",
  "Cloud Engineer",
  "DevOps Engineer",
  "Security Analyst",
  "Viewer",
];
export function Team() {
  const m = useMe(),
    { data, status, refresh } = useData("team");
  return (
    <div className="split">
      <Card title="Workspace members">
        {status}
        {data.map((r) => (
          <div className="row between wrap edge" key={r.id}>
            <div>
              {r.name}
              <p>{r.email}</p>
            </div>
            {m.role === "Owner" && r.role !== "Owner" ? (
              <select
                value={r.role}
                onChange={(e) => {
                  if (
                    e.target.value !== "remove" ||
                    confirm("Remove this member?")
                  )
                    action("team/" + r.id + "/" + e.target.value, {}, refresh);
                }}
              >
                {roles.map((v) => (
                  <option key={v}>{v}</option>
                ))}
                <option value="remove">Remove member</option>
              </select>
            ) : (
              r.role
            )}
          </div>
        ))}
      </Card>
      <Card title="Invite a teammate">
        {m.role === "Owner" && m.user.verified && m.mail ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              action("team", fields(e.currentTarget), () =>
                notice("Invitation sent"),
              );
            }}
          >
            <label>
              Email
              <input name="email" type="email" required />
            </label>
            <label>
              Role
              <select name="role">
                {roles.map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
            <button className="btn blue">Send invitation</button>
          </form>
        ) : (
          <p>
            Invitations require a verified owner and configured mail delivery.{" "}
            <Link to="/settings">Account settings</Link>
          </p>
        )}
      </Card>
    </div>
  );
}
export function Connections() {
  const m = useMe(),
    live = m.workspace.source === "aws",
    con = useData(live ? "connections" : ""),
    jobs = useData(live ? "jobs" : "", [], live ? 5000 : 0);
  if (!live)
    return (
      <Card title="Isolated demo">
        <p>
          All cloud data here is simulated. Use a separate AWS workspace to
          discover real resources. A verified account and an
          administrator-authorized read-only role are required.
        </p>
        <Link className="btn" to="/settings">
          Workspace settings
        </Link>
      </Card>
    );
  return (
    <div className="split">
      <Card title="Read-only AWS role">
        {con.status}
        {con.data.length ? (
          con.data.map((i) => (
            <div key={i.id}>
              <code>{i.arn}</code>
              <p>
                {i.region} · {i.status} · {date(i.updated)}
              </p>
              <button
                className="btn blue"
                onClick={() =>
                  action("connections/sync", {}, () => {
                    jobs.refresh();
                    notice("Sync requested");
                  })
                }
              >
                Sync now
              </button>
              <button
                className="btn"
                onClick={() => {
                  if (
                    confirm("Remove the role and clear cached cloud inventory?")
                  )
                    action("connections/disconnect", {}, () =>
                      location.reload(),
                    );
                }}
              >
                Disconnect
              </button>
            </div>
          ))
        ) : (
          <>
            <p>
              Allowlist this workspace ID on the API server. Add the external ID
              to the role trust policy.
            </p>
            <code>
              Workspace · {m.workspace.id}
              <br />
              External ID · {m.workspace.external}
            </code>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                action("connections", fields(e.currentTarget), con.refresh);
              }}
            >
              <label>
                Role ARN
                <input
                  name="arn"
                  required
                  placeholder="arn:aws:iam::…:role/OperviaRead"
                />
              </label>
              <label>
                Region
                <input name="region" defaultValue="us-east-1" required />
              </label>
              <button className="btn blue">Save role</button>
            </form>
          </>
        )}
      </Card>
      <Card title="Synchronization history">
        {jobs.status}
        {!jobs.data.length && (
          <p>
            No sync jobs. Use Sync now to verify identity and read resources.
          </p>
        )}
        {(jobs.data as Row[]).map((j) => (
          <div key={j.id} className="edge">
            {j.status} · {date(j.created)}
            <p>{j.data.warnings?.join(", ")}</p>
          </div>
        ))}
      </Card>
    </div>
  );
}
export function Records({ kind }: { kind: string }) {
  const [q, set] = useState(""),
    [filter, pick] = useState(""),
    [offset, skip] = useState(0);
  const { data, status, refresh } = useData(
    kind + "?limit=30&offset=" + offset + "&q=" + encodeURIComponent(q),
  );
  const review = ["notifications", "recommendations"].includes(kind);
  return (
    <Card
      title={
        kind === "support" ? "Internal workspace support" : "Workspace history"
      }
    >
      {kind === "support" && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            action("support", fields(e.currentTarget), refresh);
          }}
        >
          <label>
            Request for your team
            <textarea
              name="message"
              required
              placeholder="Describe the problem. Do not include secrets."
            />
          </label>
          <button className="btn blue">Record request</button>
          <p>Visible to workspace members. No external message is sent.</p>
        </form>
      )}
      <div className="row">
        <input
          placeholder="Search records"
          value={q}
          onChange={(e) => {
            set(e.target.value);
            skip(0);
          }}
        />
        {kind === "logs" && (
          <select value={filter} onChange={(e) => pick(e.target.value)}>
            <option value="">All levels</option>
            <option>Info</option>
            <option>Error</option>
          </select>
        )}
        <button className="btn" onClick={refresh}>
          Refresh
        </button>
      </div>
      {status || (!data.length && <p>No matching records.</p>)}
      {data
        .filter((r) => !filter || r.status === filter)
        .map((r) => (
          <div key={r.id} className="row between edge wrap">
            <div>
              <strong className={r.status === "Error" ? "red" : ""}>
                {r.title || r.action}
              </strong>{" "}
              · {r.status || r.actor}
              <p>
                {date(r.created)} {r.detail}
              </p>
              {r.data && Object.keys(r.data).length > 0 && (
                <code>{JSON.stringify(r.data)}</code>
              )}
            </div>
            {review && (
              <button
                className="btn"
                onClick={() =>
                  action("review/" + kind + "/" + r.id, {}, refresh)
                }
              >
                {r.status === "Reviewed" ? "Reopen" : "Mark reviewed"}
              </button>
            )}
          </div>
        ))}
      <div className="row wrap">
        <button disabled={!offset} onClick={() => skip(offset - 30)}>
          Previous
        </button>
        <button disabled={data.length < 30} onClick={() => skip(offset + 30)}>
          Next
        </button>
        <Link to="/reports">Export reports</Link>
        {kind === "logs" && (
          <Link to="/assistant?q=Explain+logs">Explain recent logs</Link>
        )}
      </div>
    </Card>
  );
}

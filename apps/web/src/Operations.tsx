import { useState } from "react";
import { Link, useLocation, useNavigate, Navigate } from "react-router-dom";
import { ArrowUpRight, Star } from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  Tooltip,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";
import Twin from "./three/Twin";
import { modules, seed } from "./model";
import {
  action,
  download,
  request,
  notice,
  fields,
  useData,
  useMe,
  Card,
  date,
  type Row,
} from "./api";
import { Connections, Team, Settings, Records } from "./Admin";
import { Pipeline, Docker, Automation } from "./DevOps";
import { Reports, Intelligence } from "./Intelligence";
function Chart({ data }: { data: Row[] }) {
  return data.length ? (
    <ResponsiveContainer width="100%" height={214}>
      <AreaChart data={data} margin={{ top: 24, right: 12, left: -20 }}>
        <CartesianGrid vertical={false} stroke="#edf0f7" />
        <XAxis
          tick={{ fontSize: 11 }}
          dataKey="time"
          minTickGap={24}
          axisLine={false}
          tickLine={false}
        />
        <YAxis tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
        <Tooltip />
        <Area
          type="monotone"
          dataKey="value"
          stroke="#3454d1"
          strokeWidth={2}
          fill="#dce4ff"
        />
      </AreaChart>
    </ResponsiveContainer>
  ) : (
    <p>
      No samples available. Check discovery status, metric configuration and
      permissions.
    </p>
  );
}
function Monitoring({ full = false }: { full?: boolean }) {
  const [range, set] = useState(24),
    [metric, pick] = useState("CPUUtilization"),
    [resource, choose] = useState("");
  const inventory = useData("resources?q=EC2");
  const id = resource || inventory.data.find((i) => i.type === "EC2")?.id;
  const result = useData("metrics?limit=500&order=stamp&q=" + metric),
    alerts = useData(full ? "alerts" : "");
  const data = result.data
    .filter((i) => i.resource === id && i.metric === metric)
    .slice(0, range)
    .reverse()
    .map((i) => ({
      time: new Date(i.stamp * 1000).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      }),
      value: i.value,
    }));
  return (
    <div>
      <Card
        title={metric === "CPUUtilization" ? "EC2 CPU utilization · %" : metric}
      >
        <div className="row wrap">
          <select
            aria-label="Instance"
            value={id || ""}
            onChange={(e) => choose(e.target.value)}
          >
            {inventory.data
              .filter((i) => i.type === "EC2")
              .map((i) => (
                <option value={i.id} key={i.id}>
                  {i.name}
                </option>
              ))}
          </select>
          <select
            aria-label="Metric"
            value={metric}
            onChange={(e) => pick(e.target.value)}
          >
            {["CPUUtilization", "NetworkIn", "NetworkOut", "MemoryUsed"].map(
              (v) => (
                <option key={v}>{v}</option>
              ),
            )}
          </select>
          <select
            aria-label="Time range"
            value={range}
            onChange={(e) => set(+e.target.value)}
          >
            <option value={24}>24 samples</option>
            <option value={6}>6 samples</option>
          </select>
          <button onClick={result.refresh}>Refresh</button>
        </div>
        {result.status || <Chart data={data} />}
      </Card>
      {full && (
        <Card title="Check CPU threshold">
          <p>Evaluate stored CPU samples across the workspace.</p>
          <form
            className="row"
            onSubmit={(e) => {
              e.preventDefault();
              action(
                "alerts",
                { value: +fields(e.currentTarget).limit },
                (v) => {
                  notice(v.title);
                  alerts.refresh();
                },
              );
            }}
          >
            <input
              aria-label="CPU percentage"
              name="limit"
              type="number"
              defaultValue={80}
              min="1"
              max="100"
            />
            <button className="btn">Evaluate</button>
          </form>
          {alerts.data.map((i) => (
            <p key={i.id}>
              {i.title} · {date(i.created)}
            </p>
          ))}
          <Link to="/logs">Logs explorer</Link>
        </Card>
      )}
    </div>
  );
}
function Security() {
  const { data, refresh, status } = useData("findings");
  const [filter, pick] = useState("");
  return (
    <div className="split">
      <Monitoring />
      <Card
        title={
          "Security findings · " +
          data.filter((i) => i.status === "Open").length +
          " open"
        }
      >
        <p>
          Limited configuration checks. An empty list does not establish
          compliance.
        </p>
        <select
          aria-label="Severity"
          value={filter}
          onChange={(e) => pick(e.target.value)}
        >
          <option value="">All severities</option>
          {["Critical", "High", "Medium", "Low"].map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
        {status}
        {data
          .filter((i) => !filter || i.severity === filter)
          .map((i) => (
            <details key={i.id}>
              <summary>{i.title}</summary>
              <p>
                {i.severity} · {i.status} · {date(i.created)}
              </p>
              <code>{i.evidence}</code>
              <p>
                {i.impact}. {i.fix}
              </p>
              <div className="row wrap">
                <button
                  className="btn"
                  onClick={() => action("review/findings/" + i.id, {}, refresh)}
                >
                  {i.status === "Reviewed" ? "Reopen" : "Mark reviewed"}
                </button>
                <Link to={"/resources?key=" + encodeURIComponent(i.resource)}>
                  Resource
                </Link>
                <Link to="/incidents">Incidents</Link>
              </div>
            </details>
          ))}
        <Link className="btn" to="/reports">
          Security reports
        </Link>
      </Card>
    </div>
  );
}
function Cost() {
  const demo = useMe().workspace.source === "demo";
  const costs = useData("costs?limit=500"),
    b = useData("budgets"),
    [input, set] = useState<string>(),
    [group, by] = useState("service");
  const budget = input ?? String(b.data[0]?.amount ?? "");
  const split: Record<string, number> = {},
    daily: Record<string, number> = {};
  let total = 0;
  for (const i of costs.data) {
    split[i[group]] = (split[i[group]] || 0) + i.amount;
    daily[i.day] = (daily[i.day] || 0) + i.amount;
  }
  const series = Object.keys(daily)
    .sort()
    .map((k) => ({ time: k.slice(5), value: +(total += daily[k]).toFixed(2) }));
  async function csv() {
    try {
      download(
        await (await request("reports/costs/csv", {})).blob(),
        demo ? "opervia-demo.csv" : "opervia-aws.csv",
      );
    } catch (e) {
      notice((e as Error).message);
    }
  }
  return (
    <>
      <p>
        {demo
          ? "Simulated month-to-date expenses."
          : "AWS billing is delayed and may be estimated. Cost Explorer requires opt-in access."}
      </p>
      <div className="split">
        <div>
          <Card title="Cumulative spend · USD">
            {costs.status || <Chart data={series} />}
            {series.length >= 3 && costs.data.length < 500 && (
              <p>
                Projected month · $
                {(
                  (total / series.length) *
                  new Date(
                    Date.UTC(
                      +costs.data[0].day.slice(0, 4),
                      +costs.data[0].day.slice(5, 7),
                      0,
                    ),
                  ).getUTCDate()
                ).toFixed(2)}{" "}
                based on the mean recorded day. Actual charges may differ.
              </p>
            )}
            {series.length > 2 &&
              Object.values(daily).some(
                (v) => v > (total / series.length) * 2,
              ) && (
                <p>
                  Spending alert · A recorded day exceeded twice the daily
                  average.
                </p>
              )}
          </Card>
          <Card title="Monthly budget">
            {demo ? (
              <>
                <label>
                  Limit in USD
                  <input
                    type="number"
                    min={1}
                    value={budget}
                    onChange={(e) => set(e.target.value)}
                  />
                </label>
                <button
                  className="btn"
                  onClick={() =>
                    action("budgets", { value: +budget }, () => {
                      notice("Budget updated");
                      b.refresh();
                    })
                  }
                >
                  Save budget
                </button>
              </>
            ) : (
              b.data.map((i) => (
                <p key={i.id}>
                  {i.name} · ${i.amount}
                </p>
              ))
            )}
            {+budget > 0 && series.length > 0 ? (
              <>
                <progress value={total} max={+budget} />
                <p>
                  ${total.toFixed(2)} spent ·{" "}
                  {Math.round((total / +budget) * 100)}% used{" "}
                  {total > +budget ? "· Over budget" : ""}
                </p>
              </>
            ) : (
              <p>No utilization available.</p>
            )}
          </Card>
        </div>
        <Card title="Spending breakdown">
          <select value={group} onChange={(e) => by(e.target.value)}>
            <option value="service">By service</option>
            <option value="region">By region</option>
          </select>
          {Object.entries(split).map(([k, v]) => (
            <div className="row edge between" key={k}>
              {k}
              <strong>${v.toFixed(2)}</strong>
            </div>
          ))}
          {costs.data.length === 500 && (
            <p>Showing 500 records. Export for the full report.</p>
          )}
          <div className="row wrap">
            <button className="btn" onClick={csv}>
              Export CSV
            </button>
            <Link to="/reports">PDF report</Link>
          </div>
        </Card>
      </div>
      <Records kind="recommendations" />
    </>
  );
}
function Overview() {
  const go = useNavigate(),
    demo = useMe().workspace.source === "demo";
  const { data: s, status } = useData<Row>("overview", {});
  return (
    <>
      {status}
      <div className="moduleGrid">
        {[
          "Resources",
          "Running servers",
          "Security findings",
          "Monthly spend",
        ].map((label, i) => (
          <Link
            className="card"
            key={label}
            to={["/resources", "/resources", "/security", "/cost"][i]}
          >
            <p>{label}</p>
            <h2>
              {
                [
                  s.resources,
                  s.servers,
                  s.findings,
                  s.spend == null ? "—" : "$" + s.spend.toFixed(2),
                ][i]
              }
            </h2>
          </Link>
        ))}
      </div>
      <div className="split">
        <div className="card">
          <Link to="/twin">
            <h3>Cloud Digital Twin</h3>
            <ArrowUpRight />
          </Link>
          {demo ? (
            <Twin
              mini
              graph={seed}
              select={(n) => go("/twin?resource=" + n.id)}
            />
          ) : (
            <p>
              Inventory after last sync · {s.resources || 0} resources.{" "}
              <Link to="/connections">Manage discovery</Link>
            </p>
          )}
          <div className="row wrap">
            <Link to="/incidents">{s.incidents} incidents</Link>
            <Link to="/devops">{s.deployments} active deployments</Link>
            <Link to="/twin?mode=design">Design</Link>
          </div>
        </div>
        <Monitoring />
      </div>
      <div className="moduleGrid">
        {modules.map(([name, I, desc, path]) => (
          <Link key={path} to={"/" + path} className="card">
            <I />
            <h3>{name}</h3>
            <p>{desc}</p>
          </Link>
        ))}
      </div>
    </>
  );
}
function Resources() {
  const { user, workspace } = useMe(),
    key = "favorites." + user.id + workspace.id;
  const [query, set] = useState(""),
    [favorites, save] = useState<string[]>(() =>
      JSON.parse(localStorage.getItem(key) || "[]"),
    ),
    [fav, filter] = useState(false);
  const { data, status } = useData<Row>("topology", { items: [], edges: [] });
  const selected = new URLSearchParams(location.search).get("key");
  const list: Row[] = data.items.filter(
    (i: Row) =>
      (i.name + " " + i.key + " " + i.type)
        .toLowerCase()
        .includes(query.toLowerCase()) &&
      (!fav || favorites.includes(i.id)),
  );
  const item = list.find((i) => i.key === selected) || list[0];
  return (
    <div className="split">
      <Card title="Inventory">
        <div className="row">
          <input
            placeholder="Search by name, type or ID"
            value={query}
            onChange={(e) => set(e.target.value)}
          />
          <button onClick={() => filter(!fav)} title="Favorites">
            <Star fill={fav ? "#ffb547" : "none"} />
          </button>
        </div>
        {status || (!list.length && <p>No matching resources.</p>)}
        {list.map((i) => (
          <div className="row between edge" key={i.id}>
            <Link
              className={i === item ? "green" : ""}
              to={"/resources?key=" + encodeURIComponent(i.key)}
            >
              {i.name} · {i.type}
            </Link>
            <button
              title="Toggle favorite"
              onClick={() => {
                const next = favorites.includes(i.id)
                  ? favorites.filter((k) => k !== i.id)
                  : [...favorites, i.id];
                save(next);
                localStorage.setItem(key, JSON.stringify(next));
              }}
            >
              <Star fill={favorites.includes(i.id) ? "#ffb547" : "none"} />
            </button>
          </div>
        ))}
      </Card>
      {item && (
        <Card title={item.name}>
          <p>
            {item.type} · {item.region} · {item.status}
          </p>
          <code>{item.key}</code>
          <pre>{JSON.stringify(item.config, null, 2)}</pre>
          <h4>Known relationships</h4>
          {data.edges
            .filter((e: Row) => [e.src, e.dst].includes(item.id))
            .map((e: Row) => {
              const n = data.items.find(
                (i: Row) => i.id === (e.src === item.id ? e.dst : e.src),
              );
              return (
                n && (
                  <Link
                    className="edge row"
                    key={e.id}
                    to={"/resources?key=" + encodeURIComponent(n.key)}
                  >
                    {e.src === item.id ? "→" : "←"} {n.name} · {e.kind}
                  </Link>
                )
              );
            })}
          <p>Unlisted relationships are unknown.</p>
          <Link
            className="btn"
            to={"/twin?all=1&resource=" + encodeURIComponent(item.key)}
          >
            Locate in twin
          </Link>
        </Card>
      )}
    </div>
  );
}
function Incidents() {
  const t = useData("incidents"),
    events = useData("events");
  return (
    <div className="split">
      <Card title="Incident timeline">
        {t.status}
        {!t.data.length && <p>No incidents recorded.</p>}
        {t.data.map((i) => (
          <details key={i.id}>
            <summary>
              {i.title} · {i.status}
            </summary>
            <p>
              {i.severity} · {date(i.created)}
            </p>
            {events.data
              .filter((e) => e.incident === i.id)
              .map((e) => (
                <p key={e.id}>
                  {date(e.created)} · {e.actor} · {e.status} · {e.note}
                </p>
              ))}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const f = e.currentTarget;
                action("incidents/" + i.id, fields(f), () => {
                  t.refresh();
                  events.refresh();
                  f.reset();
                });
              }}
            >
              <label>
                Status
                <select name="status" defaultValue={i.status}>
                  {["Open", "Investigating", "Mitigating", "Resolved"].map(
                    (v) => (
                      <option key={v}>{v}</option>
                    ),
                  )}
                </select>
              </label>
              <label>
                Assignee
                <input name="assignee" defaultValue={i.assignee} />
              </label>
              <label>
                Investigation or resolution note
                <textarea required name="note" />
              </label>
              <button className="btn">Update incident</button>
            </form>
          </details>
        ))}
      </Card>
      <Card title="New incident">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const f = e.currentTarget;
            action("incidents", fields(f), () => {
              f.reset();
              t.refresh();
            });
          }}
        >
          <label>
            Title
            <input name="title" required />
          </label>
          <label>
            Severity
            <select name="severity">
              {["Medium", "High", "Critical", "Low"].map((i) => (
                <option key={i}>{i}</option>
              ))}
            </select>
          </label>
          <label>
            Assignee
            <input name="assignee" required />
          </label>
          <button className="btn blue">Create incident</button>
        </form>
      </Card>
    </div>
  );
}
function Guide() {
  return (
    <Card title="Getting started">
      <h4>Explore the twin</h4>
      <p>
        Drag the grid to orbit, right-drag to pan and scroll to zoom. Use the
        left panel for inventory and the right for details.
      </p>
      <h4>Design a draft</h4>
      <p>
        Choose Design. Search and drag services onto the diagram. Select a node
        to rename, move or connect it. Save a version to keep a workspace copy.
        JSON import and export are available in design tools.
      </p>
      <h4>Simulate an outage</h4>
      <p>
        Select a resource in Simulation and run a scenario. Risk follows
        recorded links. No real resources are modified.
      </p>
      <h4>Review operations</h4>
      <p>
        Run a demo release or review failed stages. Check stored metrics,
        incidents and costs. Use Ctrl K to find any page.
      </p>
      <div className="row wrap">
        <Link className="btn blue" to="/twin">
          Open twin
        </Link>
        <Link to="/presentation">Presentation</Link>
        <a href="/api/docs">API documentation</a>
        <Link to="/support">Support</Link>
      </div>
    </Card>
  );
}
const routes: Record<string, [string, React.ReactNode]> = {
  overview: ["Overview", <Overview />],
  resources: ["Resource explorer", <Resources />],
  devops: ["DevOps Automation", <Pipeline />],
  docker: ["Docker management", <Docker />],
  automation: ["Infrastructure automation", <Automation />],
  security: ["Security & Monitoring", <Security />],
  monitoring: ["Monitoring", <Monitoring full />],
  incidents: ["Incidents", <Incidents />],
  cost: ["Cost Intelligence", <Cost />],
  reports: ["Reports", <Reports />],
  assistant: ["Opervia Intelligence", <Intelligence />],
  connections: ["Cloud connections", <Connections />],
  team: ["Team", <Team />],
  settings: ["Settings", <Settings />],
  docs: ["Documentation", <Guide />],
  presentation: ["Presentation", null],
};
for (const k of ["logs", "notifications", "audit", "support"])
  routes[k] = [k[0].toUpperCase() + k.slice(1), <Records kind={k} />];
export default function Operations({ expert }: { expert: boolean }) {
  const route = useLocation().pathname.slice(1);
  const m = useMe(),
    entry = Object.hasOwn(routes, route) ? routes[route] : null;
  if (!entry) return <Navigate replace to="/" />;
  return (
    <main className="page">
      <div>
        <div className="row between">
          <small>
            <Link to="/overview">{m.workspace.name}</Link> /{" "}
            {m.workspace.source === "demo" ? "SIMULATED" : "AWS SNAPSHOT"}
          </small>
          <Link to="/assistant">Ask Opervia</Link>
        </div>
        <h2>{entry[0]}</h2>
        {expert && (
          <code>
            {m.workspace.id} · {m.role}
          </code>
        )}
        {entry[1]}
      </div>
    </main>
  );
}

import { bindWorkspace } from "./api";
import { useState, useEffect, lazy, Suspense } from "react";
import { Link, NavLink, useNavigate, useLocation } from "react-router-dom";
import {
  Bell,
  LayoutDashboard,
  PanelLeft,
  BookOpen,
  Boxes,
  Cloud,
  Activity,
  TriangleAlert,
  FileChartColumn,
  Users,
  Settings,
  ScrollText,
  Sparkles,
  Search,
  X,
  GraduationCap,
  Container,
  Braces,
  FileClock,
  Play,
  Menu,
  LifeBuoy,
} from "lucide-react";
import { modules } from "./model";
import {
  api,
  action,
  Session,
  useData,
  useMe,
  notice,
  fields,
  type Identity,
} from "./api";
import Editor from "./Editor";
const Operations = lazy(() => import("./Operations"));
const pages = [
  ["Overview", LayoutDashboard, "overview"],
  ...modules.map(([n, I, , p]) => [n, I, p] as const),
  ["Resource explorer", Boxes, "resources"],
  ["Monitoring", Activity, "monitoring"],
  ["Incidents", TriangleAlert, "incidents"],
  ["Logs explorer", ScrollText, "logs"],
  ["Docker", Container, "docker"],
  ["Terraform", Braces, "automation"],
  ["Opervia Intelligence", Sparkles, "assistant"],
  ["Reports", FileChartColumn, "reports"],
  ["Cloud connections", Cloud, "connections"],
  ["Team", Users, "team"],
  ["Audit history", FileClock, "audit"],
  ["Notifications", Bell, "notifications"],
  ["Settings", Settings, "settings"],
  ["Documentation", BookOpen, "docs"],
  ["Support", LifeBuoy, "support"],
  ["Presentation", Play, "presentation"],
] as const;
export function Brand() {
  return (
    <Link className="brand" to="/">
      <img width="40" src="/mark.svg" alt="" />
      <span>
        Opervia <b>Twin</b>
      </span>
    </Link>
  );
}
export function Auth() {
  const route = useLocation().pathname.slice(1);
  const [busy, set] = useState(false);
  const access = useData<{ status: string }>("health", { status: "" });
  if (access.data.status !== "ready")
    return (
      <main className="auth">
        <Brand />
        <section className="card" aria-live="polite">
          {access.status || (
            <>
              <h2>Guest demo</h2>
              <p>Sign-in and registration are unavailable on this deployment.
                You can explore the sample cloud without an account.
                Export your work before leaving because changes may reset.</p>
              <Link className="btn blue" to="/twin">Open guest demo</Link>
            </>
          )}
        </section>
      </main>
    );
  const title = (
    {
      login: "Welcome back",
      register: "Create your workspace",
      forgot: "Recover access",
      reset: "Reset password",
      verify: "Verify email",
      invite: "Join workspace",
    } as Record<string, string>
  )[route];
  const token = ["reset", "verify", "invite"].includes(route);
  return (
    <main className="auth">
      <Brand />
      <form
        className="card"
        onSubmit={async (e) => {
          e.preventDefault();
          set(true);
          const data = fields(e.currentTarget);
          try {
            await api(
              "auth/" + (token ? "token/" : "") + route,
              token ? { ...data, token: location.hash.slice(1) } : data,
            );
            if (route === "forgot")
              notice("If registered, you will receive an email shortly.");
            else
              location.replace(
                route === "reset"
                  ? "/login"
                  : route === "register"
                    ? "/settings?welcome=1"
                    : "/overview",
              );
          } catch (e) {
            notice((e as Error).message);
          } finally {
            set(false);
          }
        }}
      >
        <h2>{title}</h2>
        <Link to="/twin">Explore the guest demo</Link>
        {route === "register" && (
          <>
            <label>
              Your name
              <input name="name" required maxLength={60} />
            </label>
            <label>
              Workspace name
              <input name="workspace" required maxLength={60} />
            </label>
          </>
        )}
        {!token && (
          <label>
            Email
            <input name="email" type="email" autoComplete="email" required />
          </label>
        )}
        {["login", "register", "reset"].includes(route) && (
          <label>
            Password
            <input
              name="password"
              type="password"
              required
              minLength={12}
              maxLength={128}
              placeholder="At least 12 characters"
            />
          </label>
        )}
        {route === "invite" && (
          <p>Sign in with the invited email, then return to this link.</p>
        )}
        <button className="btn blue" disabled={busy}>
          {busy ? "Working…" : title === "Welcome back" ? "Sign in" : title}
        </button>
        <div className="row wrap">
          <Link to={route === "login" ? "/register" : "/login"}>
            {route === "login" ? "Create account" : "Sign in"}
          </Link>
          <Link to="/forgot">Forgot password?</Link>
        </div>
      </form>
      <Link to="/overview">Open workspace</Link>
    </main>
  );
}
function SearchMenu({ close }: { close: () => void }) {
  const [q, set] = useState("");
  const { data, status } = useData(
    "resources?limit=100&q=" + encodeURIComponent(q),
  );
  return (
    <div className="shade" onClick={close}>
      <div
        className="card pop"
        role="dialog"
        aria-label="Workspace search"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="row">
          <Search />
          <input
            autoFocus
            placeholder="Find pages and resources"
            value={q}
            onChange={(e) => set(e.target.value)}
          />
          <button onClick={close} title="Close search">
            <X />
          </button>
        </div>
        {pages
          .filter(([name]) => name.toLowerCase().includes(q.toLowerCase()))
          .slice(0, 6)
          .map(([n, I, k]) => (
            <Link key={k} to={"/" + k} onClick={close}>
              <I />
              {n}
            </Link>
          ))}
        <h4>Resources</h4>
        {status}
        {data.map((i) => (
          <Link
            key={i.id}
            to={"/resources?key=" + encodeURIComponent(i.key)}
            onClick={close}
          >
            {i.name} · {i.type}
          </Link>
        ))}
      </div>
    </div>
  );
}
const steps = [
  ["overview", "Review workspace health"],
  ["twin", "Orbit the architecture"],
  ["twin?resource=demo-2", "Inspect the EC2 server"],
  ["twin?mode=design", "Add a service and save"],
  ["twin?mode=simulation", "Run an outage"],
  ["devops", "Run a deployment"],
  ["security", "Inspect a finding"],
  ["cost", "Adjust the budget"],
  ["assistant", "Ask about costs"],
];
function Shell() {
  const me = useMe(),
    user = me.user;
  const [expert, set] = useState(!!user.preferences.expert),
    [expanded, toggle] = useState(false),
    [search, show] = useState(false);
  const loc = useLocation(),
    go = useNavigate(),
    route = loc.pathname.slice(1),
    twin = route === "twin";
  const [step, jump] = useState(-1);
  function tour(i: number) {
    jump(i);
    go("/" + (steps[i]?.[0] || "overview"));
  }
  useEffect(() => {
    if (route === "presentation") tour(0);
  }, [route]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        show(false);
        toggle(false);
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        show(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const live = me.workspace.source === "aws";
  return (
    <div
      className={
        "workspace " +
        (twin ? "editing" : "") +
        (user.preferences.theme === "Dark" ? " darkTheme" : "")
      }
    >
      <nav>
        <Brand />
        <button
          className="mobileMenu"
          title="Navigation"
          onClick={() => toggle(!expanded)}
        >
          <Menu />
        </button>
        <Link to="/settings" className="spaceName">
          {me.workspace.name}
        </Link>
        <span className="demo">{me.temporary ? "Temporary demo · may reset" : live ? "AWS · cached" : "Demo data"}</span>
        <button className="global" title="Search" onClick={() => show(true)}>
          <Search />
          <span>
            Search <kbd>Ctrl K</kbd>
          </span>
        </button>
        <button
          className="level"
          onClick={() => {
            set(!expert);
            action(
              "profile",
              {
                name: user.name,
                preferences: { ...user.preferences, expert: !expert },
              },
              () => {
                user.preferences.expert = !expert;
              },
            );
          }}
        >
          <GraduationCap />
          {expert ? "Expert" : "Beginner"}
        </button>
        <Link title="Notifications" to="/notifications">
          <Bell />
        </Link>
        {me.temporary ? null : user.guest ? (
          <Link className="sign" to="/login">
            Sign in
          </Link>
        ) : (
          <Link className="avatar" title="Profile" to="/settings">
            {user.name.slice(0, 1)}
          </Link>
        )}
      </nav>
      {step >= 0 && (
        <div className="tour row">
          <span>
            {step + 1}/9 · {steps[step][1]}
          </span>
          <progress value={step + 1} max={9} />
          <button onClick={() => tour(0)}>Reset</button>
          <button onClick={() => tour(step === 8 ? -1 : step + 1)}>
            {step === 8 ? "Finish" : "Next"}
          </button>
          <button title="End tour" onClick={() => jump(-1)}>
            <X />
          </button>
        </div>
      )}
      <div className="shell">
        <aside className={expanded ? "expanded" : ""}>
          <button title="Toggle navigation" onClick={() => toggle(!expanded)}>
            <PanelLeft />
          </button>
          {pages.map(([n, I, path]) => (
            <NavLink
              key={path}
              to={"/" + path}
              title={n}
              onClick={() => toggle(false)}
            >
              <I />
              <span>{n}</span>
            </NavLink>
          ))}
        </aside>
        <Suspense fallback={<p className="page">Loading workspace…</p>}>
          {twin ? (
            <Editor key={loc.search} expert={expert} />
          ) : (
            <Operations key={route} expert={expert} />
          )}
        </Suspense>
      </div>
      {search && <SearchMenu close={() => show(false)} />}
    </div>
  );
}
export default function Workspace() {
  const [me, set] = useState<Identity>(),
    [error, warn] = useState("");
  useEffect(() => {
    (async () => {
      let identity = await api("auth/session");
      if (!identity) {
        await api("auth/demo", {});
        identity = await api("me");
      }
      bindWorkspace(identity.workspace.id, identity.user.preferences.zone);
      set(identity);
    })().catch((e) => warn(e.message));
  }, []);
  if (!me)
    return (
      <div className="auth">
        <Brand />
        {error ? (
          <>
            <p>{error}</p>
            <button className="btn" onClick={() => location.reload()}>
              Retry
            </button>
          </>
        ) : (
          <p>Opening workspace…</p>
        )}
      </div>
    );
  return (
    <Session.Provider value={me}>
      <Shell />
    </Session.Provider>
  );
}

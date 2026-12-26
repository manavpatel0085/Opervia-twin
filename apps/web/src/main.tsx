import { lazy, Suspense, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  Routes,
  Route,
  Link,
  NavLink,
  useNavigate,
  useLocation,
} from "react-router-dom";
import {
  ArrowRight,
  Play,
  ChevronDown,
  Menu,
  X,
  LayoutDashboard,
  BookOpen,
  GraduationCap,
  PanelLeft,
  ArrowUpRight,
} from "lucide-react";
import "@fontsource-variable/inter/index.css";
import "@fontsource-variable/plus-jakarta-sans/index.css";
import "@fontsource/jetbrains-mono/latin-400.css";
import "./style.css";
import { modules, seed } from "./model";
import Twin from "./three/Twin";
import Workspace, { Auth, Brand } from "./Workspace";
import { Toast, useData } from "./api";
function Landing() {
  const access = useData<{ status: string }>("health", { status: "" });
  const [menu, show] = useState(false),
    [open, toggle] = useState(false);
  const go = useNavigate();
  return (
    <>
      <header>
        <nav>
          <Brand />
          <div
            className={"links " + (menu ? "visible" : "")}
            onClick={() => show(false)}
          >
            <button
              onClick={(e) => {
                e.stopPropagation();
                toggle(!open);
              }}
              aria-expanded={open}
            >
              Platform <ChevronDown size={15} />
            </button>
            {open && (
              <div className="dropdown">
                {modules.map(([name, Icon, , path]) => (
                  <Link to={"/" + path} key={path}>
                    <Icon />
                    {name}
                  </Link>
                ))}
              </div>
            )}
            <Link to="/twin">Interactive Demo</Link>
            <Link to="/docs">Documentation</Link>
            <a href="#faq">FAQ</a>
            {access.data.status === "ready" && <Link to="/login">Sign in</Link>}
          </div>
          <Link className="btn blue" to="/overview">
            Launch Workspace <ArrowUpRight />
          </Link>
          <button
            className="smallOnly"
            aria-label="Navigation"
            onClick={() => show(!menu)}
          >
            {menu ? <X /> : <Menu />}
          </button>
        </nav>
      </header>
      <main
        onClick={() => {
          toggle(false);
          show(false);
        }}
      >
        <section className="hero">
          <div className="intro">
            <div className="badge">
              <svg width="33" height="22" viewBox="0 0 34 23">
                <text
                  x="2"
                  y="14"
                  fontSize="17"
                  fontWeight="600"
                  letterSpacing="-.7"
                >
                  aws
                </text>
                <path
                  d="M2 16Q16 25 30 17M26 16L31 16 29 20"
                  fill="none"
                  stroke="#ff9900"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                />
              </svg>
              <span />
              Cloud Infrastructure Digital Twin
            </div>
            <h1>
              Your Cloud. <b>Perfectly Understood.</b>
            </h1>
            <p>
              Visualize, manage and automate your entire cloud infrastructure
              through one intelligent digital twin platform.
            </p>
            <div className="actions">
              <Link to="/overview" className="btn blue">
                Launch Workspace <ArrowRight />
              </Link>
              <Link to="/twin" className="btn">
                <Play /> Explore Interactive Demo
              </Link>
            </div>
          </div>
          <Twin
            hero
            graph={seed}
            select={(n) => go("/twin?resource=" + n.id)}
          />
        </section>
        <section className="below" id="features">
          <small>THE PLATFORM</small>
          <h2>Visualize. Automate. Optimize.</h2>
          <div className="moduleGrid">
            {modules.map(([name, Icon, desc, path]) => (
              <Link className="card" key={path} to={"/" + path}>
                <Icon />
                <h3>{name}</h3>
                <p>{desc}</p>
                <ArrowRight />
              </Link>
            ))}
          </div>
          <div className="about split" id="about">
            <div>
              <small>ABOUT OPERVIA TWIN</small>
              <h2>See what depends on what.</h2>
              <p>
                Trace a storefront request, inspect a database, then simulate an
                outage. The demo gives students and engineering teams a safe
                place to practice before connecting a read-only AWS account.
              </p>
              <div className="row wrap">
                <Link className="btn blue" to="/presentation">
                  Start guided tour
                </Link>
                <Link className="btn" to="/twin?mode=design">
                  Try the designer
                </Link>
              </div>
            </div>
            <div>
              <h3>From design to operations</h3>
              {[
                ["01", "Build a draft", "/twin?mode=design"],
                ["02", "Review a simulated release", "/devops"],
                ["03", "Investigate a security finding", "/security"],
                ["04", "Check a monthly budget", "/cost"],
              ].map(([n, t, path]) => (
                <Link key={n} className="edge row" to={path}>
                  <b>{n}</b>
                  {t}
                  <ArrowUpRight />
                </Link>
              ))}
            </div>
          </div>
          <div id="faq">
            <h2>Frequently asked questions</h2>
            {[
              [
                "Do I need an AWS account?",
                "Demo Mode runs locally with simulated resources. No credentials or cloud charges are required.",
              ],
              [
                "How do I edit the architecture?",
                "Open the interactive demo, choose Design and drop a service onto the grid. Save a version to keep it in the workspace.",
              ],
              [
                "Can a simulation affect my infrastructure?",
                "No. Simulations only change the health indicators on a temporary copy of the sample topology.",
              ],
            ].map(([q, a]) => (
              <details key={q}>
                <summary>{q}</summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
          <footer>
            <Brand />
            <a href="#features">Features</a>
            <a href="#about">About</a>
            <Link to="/support">Support</Link>
            <Link to="/docs">Documentation</Link>Celestial Ivory Signature
            Edition
          </footer>
        </section>
      </main>
    </>
  );
}

createRoot(document.getElementById("root")!).render(
  <BrowserRouter>
    <Toast />
    <Routes>
      {["login", "register", "forgot", "reset", "verify", "invite"].map((k) => (
        <Route key={k} path={"/" + k} element={<Auth />} />
      ))}
      <Route path="/" element={<Landing />} />
      <Route path="*" element={<Workspace />} />
    </Routes>
  </BrowserRouter>,
);

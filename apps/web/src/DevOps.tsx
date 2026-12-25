import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { Clock3, CheckCircle2, Play } from "lucide-react";
import {
  useMe,
  useData,
  Card,
  fields,
  action,
  date,
  download,
  notice,
  type Row,
} from "./api";
export function Pipeline() {
  const demo = useMe().workspace.source === "demo";
  const history = useData(demo ? "deployments" : "");
  const [key, set] = useState(""),
    [running, run] = useState(false),
    [selected, choose] = useState(-1);
  const [scenario, fail] = useState("pass"),
    [branch, pick] = useState(""),
    [connect, open] = useState(false);
  const gh = useData<Row>(
    connect ? "github?branch=" + encodeURIComponent(branch) : "",
    {},
  );
  const pipeline = useData<Row>(
    key ? "pipelines/" + key : "",
    {},
    running ? 900 : 0,
  );
  const d = pipeline.data,
    stages: Row[] = d.stages || [];
  useEffect(() => {
    if (d.id === key && d.status && d.status !== "Running") {
      run(false);
      history.refresh();
    }
  }, [d.status, d.id, key]);
  function select(id: string) {
    set(id);
    choose(-1);
    run(true);
    pipeline.refresh();
  }
  function launch(input: Row) {
    action("deployments", input, (v) => {
      select(v.id);
      history.refresh();
    });
  }
  const stage =
    stages[selected] ||
    stages.find((s) => s.status !== "Passed") ||
    stages.at(-1);
  return (
    <>
      {demo && (
        <Card title="New simulated deployment">
          <form
            className="row wrap"
            onSubmit={(e) => {
              e.preventDefault();
              launch({
                ...fields(e.currentTarget),
                scenario:
                  scenario === "fail"
                    ? "failure"
                    : scenario === "pass"
                      ? "success"
                      : "approval",
              });
            }}
          >
            <label>
              Repository
              <input name="repo" defaultValue="storefront" required />
            </label>
            <label>
              Branch
              <input name="branch" defaultValue="main" required />
            </label>
            <label>
              Target
              <select name="target">
                <option>staging</option>
                <option>development</option>
                <option>production</option>
              </select>
            </label>
            <label>
              Workflow scenario
              <select
                aria-label="Workflow scenario"
                value={scenario}
                onChange={(e) => fail(e.target.value)}
              >
                <option value="pass">Successful build</option>
                <option value="fail">Test failure</option>
                <option value="approval">Manual approval</option>
              </select>
            </label>
            <button className="btn blue" disabled={running}>
              <Play />
              Run demo
            </button>
          </form>
          {pipeline.status}
          {key && (
            <>
              <div className="pipeline">
                {stages.map((s, i) => (
                  <button
                    className={stage === s ? "active" : ""}
                    key={s.id}
                    onClick={() => choose(i)}
                  >
                    {s.status === "Passed" ? (
                      <CheckCircle2 className="green" />
                    ) : (
                      <Clock3 />
                    )}
                    {s.name}
                    <p>{s.status}</p>
                  </button>
                ))}
              </div>
              <code>
                {stage?.name} · {stage?.duration}s · {stage?.log}
              </code>
              {d.status === "Awaiting approval" && (
                <button
                  className="btn blue"
                  onClick={() =>
                    action("pipelines/" + key + "/approve", {}, () =>
                      select(key),
                    )
                  }
                >
                  Approve simulation
                </button>
              )}
            </>
          )}
        </Card>
      )}
      <div className="split">
        <Card title="Deployment history">
          {history.status}
          {!history.data.length && (
            <p>No simulated releases in this workspace.</p>
          )}
          {history.data.map((r) => (
            <div key={r.id} className="edge row between wrap">
              <button onClick={() => select(r.id)}>
                {r.repo} / {r.branch} · {r.target} · {r.status}
              </button>
              <p>{date(r.created)}</p>
              <button onClick={() => launch({ ...r, scenario: "success" })}>
                Redeploy demo
              </button>
            </div>
          ))}
          <div className="row">
            <Link to="/docker">Docker</Link>
            <Link to="/automation">Terraform</Link>
            <Link to="/logs">Logs</Link>
          </div>
        </Card>
        <Card title="GitHub Actions">
          <p>
            Read branches, recent commits and workflow results from the
            repository authorized on the server.
          </p>
          <button className="btn" onClick={() => open(!connect)}>
            {connect ? "Close" : "Read repository"}
          </button>
          {gh.status}
          {connect && gh.data.repo && (
            <>
              <h4>{gh.data.repo}</h4>
              {gh.data.release && (
                <div>
                  <p>
                    Real workflow · {gh.data.release.workflow} on{" "}
                    {gh.data.release.branch}. This may deploy infrastructure or
                    incur charges.
                  </p>
                  <button
                    className="btn"
                    onClick={() => {
                      const phrase =
                        "RUN " +
                        gh.data.repo +
                        " " +
                        gh.data.release.workflow +
                        " " +
                        gh.data.release.branch;
                      if (
                        prompt(
                          "Authorize the real workflow by typing " + phrase,
                        ) === phrase
                      )
                        action("github/dispatch", { confirm: phrase }, () => {
                          notice(
                            "Dispatch accepted. Check Actions for the result.",
                          );
                          gh.refresh();
                        });
                    }}
                  >
                    Authorize workflow
                  </button>
                </div>
              )}
              <button className="btn" onClick={gh.refresh}>
                Refresh results
              </button>
              <select value={branch} onChange={(e) => pick(e.target.value)}>
                <option value="">Default branch</option>
                {gh.data.branches.map((b: string) => (
                  <option key={b}>{b}</option>
                ))}
              </select>
              {gh.data.runs.map((r: Row, i: number) => (
                <p key={i}>
                  {r.name} · {r.branch} · {r.result}
                </p>
              ))}
              <h4>Commits</h4>
              {gh.data.commits.map((v: Row) => (
                <code key={v.sha}>
                  {v.sha} · {v.date}
                </code>
              ))}
            </>
          )}
        </Card>
      </div>
    </>
  );
}
export function Docker() {
  const t = useData("containers");
  return (
    <div className="split">
      <Card title="Demo containers">
        {t.status}
        {!t.data.length && <p>No simulated containers.</p>}
        {t.data.map((i) => (
          <div key={i.id}>
            <h4>
              {i.title} · {i.status}
            </h4>
            <code>
              {i.data.image} · {i.data.health}
            </code>
            <button
              className="btn"
              onClick={() =>
                action("containers/" + i.id + "/toggle", {}, t.refresh)
              }
            >
              {i.status === "Stopped" ? "Start" : "Stop"} simulation
            </button>
            <Link to="/logs">Logs</Link>
          </div>
        ))}
      </Card>
      <Card title="Download templates">
        {Object.entries({
          Dockerfile:
            'FROM node:24-alpine\nWORKDIR /srv\nCOPY package*.json ./\nRUN npm ci --omit=dev\nCOPY . .\nUSER node\nCMD ["npm","start"]',
          "compose.yaml":
            'services:\n  app:\n    build: .\n    ports: ["127.0.0.1:3000:3000"]',
        }).map(([k, v]) => (
          <div key={k}>
            <pre>{v}</pre>
            <button className="btn" onClick={() => download(new Blob([v]), k)}>
              {k}
            </button>
          </div>
        ))}
      </Card>
    </div>
  );
}
export function Automation() {
  const plans = useData("plans"),
    logs = useData("executions");
  const [text, set] = useState(
    JSON.stringify(
      {
        resource: {
          aws_s3_bucket: { artifacts: { bucket: "replace-with-unique-name" } },
        },
      },
      null,
      2,
    ),
  );
  return (
    <div className="split">
      <Card title="Terraform JSON · S3">
        <p>
          Static creation preview for simple bucket drafts. No provider, state
          comparison or infrastructure changes.
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            try {
              action(
                "plans",
                {
                  name: fields(e.currentTarget).name,
                  config: JSON.parse(text),
                },
                (v) => {
                  notice("Proposed buckets · " + v.creates);
                  plans.refresh();
                },
              );
            } catch {
              notice("Invalid JSON");
            }
          }}
        >
          <label>
            Draft name
            <input required name="name" defaultValue="Storage" />
          </label>
          <textarea
            aria-label="Terraform JSON"
            rows={13}
            value={text}
            onChange={(e) => set(e.target.value)}
          />
          <button className="btn blue">Validate and preview</button>
        </form>
      </Card>
      <Card title="Review history">
        {plans.status}
        {plans.data.map((i) => (
          <details key={i.id}>
            <summary>
              {i.name} · {i.status} ·{" "}
              {Object.keys(i.config.resource.aws_s3_bucket).length} proposed
            </summary>
            <pre>{JSON.stringify(i.config, null, 2)}</pre>
            {i.status === "Review" && (
              <button
                className="btn"
                onClick={() =>
                  action("plans/" + i.id + "/approve", {}, () => {
                    plans.refresh();
                    logs.refresh();
                  })
                }
              >
                Approve draft
              </button>
            )}
            <button
              className="btn"
              onClick={() =>
                download(
                  new Blob([JSON.stringify(i.config, null, 2)]),
                  "main.tf.json",
                )
              }
            >
              Export draft
            </button>
          </details>
        ))}
        {logs.data.map((i) => (
          <p key={i.id}>
            {i.log} · {date(i.created)}
          </p>
        ))}
      </Card>
    </div>
  );
}

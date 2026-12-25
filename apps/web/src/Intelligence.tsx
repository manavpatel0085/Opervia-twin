import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import {
  useData,
  useMe,
  action,
  request,
  notice,
  download,
  Card,
  date,
  type Row,
} from "./api";
export function Intelligence() {
  const m = useMe();
  const [messages, push] = useState<Row[]>([]),
    [input, set] = useState(""),
    [busy, wait] = useState(false);
  async function ask(q: string) {
    if (!q.trim()) return;
    wait(true);
    set("");
    await action("assistant", { message: q }, (v) =>
      push((m) => [...m, { ...v, q }]),
    );
    wait(false);
  }
  useEffect(() => {
    const q = new URLSearchParams(location.search).get("q");
    if (q) ask(q);
  }, []);
  return (
    <Card title="Ask about this workspace">
      <p>
        Local rules · Suggestions use saved records and never run changes. Do
        not paste secrets.
      </p>
      {m.provider && (
        <button
          className="btn"
          onClick={() => {
            if (
              confirm(
                "Share aggregate counts, source and spending total with your configured provider?",
              )
            )
              action("assistant/advice", {}, (v) =>
                push((rows) => [
                  ...rows,
                  { ...v, q: "AI suggestions · review required" },
                ]),
              );
          }}
        >
          Request provider advice
        </button>
      )}
      <div className="row wrap">
        {[
          "Explain EC2",
          "Summarize security",
          "Review costs",
          "Check CPU",
          "Explain failed deployments",
          "Draft Terraform",
        ].map((q) => (
          <button
            className="btn"
            key={q}
            onClick={() => ask(q)}
            disabled={busy}
          >
            {q}
          </button>
        ))}
      </div>
      {messages.map((m, i) => (
        <div className="edge" key={i}>
          <h4>{m.q}</h4>
          <p>{m.answer}</p>
          <Link
            to={
              "/" +
              ((
                {
                  metrics: "monitoring",
                  plans: "automation",
                  findings: "security",
                  costs: "cost",
                } as Record<string, string>
              )[m.reference] || m.reference)
            }
          >
            {m.reference} · {m.source} · {date(m.generated)}
          </Link>
        </div>
      ))}
      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault();
          ask(input);
        }}
      >
        <input
          aria-label="Question"
          value={input}
          onChange={(e) => set(e.target.value)}
          placeholder="Ask about costs, resources or security…"
          required
        />
        <button className="btn blue" disabled={busy}>
          Ask
        </button>
      </form>
    </Card>
  );
}
export function Reports() {
  const h = useData("reports");
  const [kind, set] = useState("resources"),
    [days, range] = useState(30);
  async function exportFile(fmt: string) {
    try {
      const r = await request(
        "reports/" + kind + "/" + fmt + "?days=" + days,
        {},
      );
      download(await r.blob(), kind + "." + fmt);
      h.refresh();
    } catch (e) {
      notice((e as Error).message);
    }
  }
  return (
    <div className="split">
      <Card title="Generate report">
        <label>
          Report
          <select value={kind} onChange={(e) => set(e.target.value)}>
            {"resources relationships versions findings metrics deployments incidents events recommendations costs logs audit simulations"
              .split(" ")
              .map((k) => (
                <option key={k}>{k}</option>
              ))}
          </select>
        </label>
        <label>
          Records created in the last
          <input
            aria-label="Days"
            type="number"
            min={1}
            max={3650}
            value={days}
            onChange={(e) => range(+e.target.value)}
          />{" "}
          days
        </label>
        <div className="row">
          {["pdf", "csv", "json"].map((fmt) => (
            <button key={fmt} className="btn" onClick={() => exportFile(fmt)}>
              {fmt.toUpperCase()}
            </button>
          ))}
        </div>
      </Card>
      <Card title="Generation history">
        {h.status}
        {!h.data.length && <p>Generated report details appear here.</p>}
        {h.data.map((r) => (
          <p key={r.id}>
            {r.title} · {r.status} · {date(r.created)}
          </p>
        ))}
      </Card>
    </div>
  );
}

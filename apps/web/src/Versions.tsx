import { useState } from "react";
import { Save, FolderOpen, X } from "lucide-react";
import { kinds, type Graph, type Kind } from "./model";
import { api, useData, notice, download, action } from "./api";
export const templates: Record<string, Kind[]> = {
  "Basic web app": ["CloudFront", "EC2", "S3"],
  "Three tier": ["ALB", "EC2", "RDS"],
  Serverless: ["API Gateway", "Lambda", "DynamoDB"],
  "E-commerce": ["CloudFront", "ALB", "EC2", "RDS", "S3"],
  "Highly available": ["ALB", "AutoScaling", "EC2", "EC2", "RDS"],
  "CI/CD": ["GitHub", "Pipeline", "Docker", "ECS"],
  Containers: ["ALB", "ECS", "RDS"],
  "Private VPC": ["VPC", "Subnet", "EC2"],
};
export function layout(g: Graph): Graph {
  const cols = Math.ceil(Math.sqrt(g.items.length)),
    rows = Math.ceil(g.items.length / cols);
  return {
    ...g,
    items: g.items.map((n, i) => ({
      ...n,
      x: ((i % cols) - (cols - 1) / 2) * 3.5,
      z: (Math.floor(i / cols) - (rows - 1) / 2) * 3.5,
    })),
  };
}
export function valid(raw: any): raw is Graph {
  if (
    !raw ||
    !Array.isArray(raw.items) ||
    !Array.isArray(raw.edges) ||
    raw.items.length > 200 ||
    raw.edges.length > 500
  )
    return false;
  const ids = new Set(raw.items.map((i: any) => i?.id));
  return (
    ids.size === raw.items.length &&
    raw.items.every(
      (i: any) =>
        i &&
        typeof i.name === "string" &&
        typeof i.id === "string" &&
        kinds.includes(i.type) &&
        (!i.style ||
          (typeof i.style === "object" &&
            Number.isFinite(i.style.rotation ?? 0) &&
            (i.style.scale ?? 1) >= 0.4 &&
            (i.style.scale ?? 1) <= 2 &&
            Number.isFinite(i.style.scale ?? 1) &&
            typeof (i.style.group ?? "") === "string" &&
            typeof (i.style.color ?? "") === "string" &&
            /^(#[a-fA-F0-9]{6})?$/.test(i.style.color || ""))) &&
        [i.x, i.z].every((n) => Number.isFinite(n) && Math.abs(n) <= 100),
    ) &&
    raw.edges.every(
      (e: any) =>
        Array.isArray(e) &&
        e.length === 2 &&
        e[0] !== e[1] &&
        e.every((n) => ids.has(n)),
    )
  );
}
export function Versions({
  graph,
  update,
}: {
  graph: Graph;
  update: (g: Graph) => void;
}) {
  const [open, toggle] = useState(false),
    [name, set] = useState("My architecture");
  const versions = useData(open ? "versions?order=number" : ""),
    drafts = useData(open ? "designs" : "");
  function apply(g: Graph) {
    if (!valid(g)) return notice("Invalid or unsupported graph");
    update(g);
    toggle(false);
  }
  function template(k: string) {
    const items = templates[k].map((type, i) => ({
      type,
      id: crypto.randomUUID(),
      x: 0,
      z: 0,
      name: type + " " + (i + 1),
    }));
    const edges = items.slice(1).map((item, i) => [items[i].id, item.id]);
    if (k === "Highly available")
      edges.splice(
        2,
        1,
        [items[1].id, items[3].id],
        [items[2].id, items[4].id],
      );
    apply(layout({ items, edges }));
  }
  function svg() {
    const xml = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    const pos = (id: string) => {
      const n = graph.items.find((i) => i.id === id)!;
      return [n.x * 93, n.z * 93];
    };
    function add(
      name: string,
      props: Record<string, number | string>,
      text = "",
    ) {
      const el = document.createElementNS(xml.namespaceURI, name);
      for (const [k, v] of Object.entries(props)) el.setAttribute(k, String(v));
      el.textContent = text;
      xml.appendChild(el);
    }
    const x = graph.items.map((i) => i.x * 93),
      y = graph.items.map((i) => i.z * 93);
    xml.setAttribute(
      "viewBox",
      [
        Math.min(0, ...x) - 110,
        Math.min(0, ...y) - 50,
        Math.max(0, ...x) - Math.min(0, ...x) + 220,
        Math.max(0, ...y) - Math.min(0, ...y) + 100,
      ].join(" "),
    );
    for (const [a, b] of graph.edges) {
      const [x1, y1] = pos(a),
        [x2, y2] = pos(b);
      add("line", { x1, y1, x2, y2, stroke: "#3454d1", "stroke-width": 3 });
    }
    for (const i of graph.items) {
      const [x, y] = pos(i.id);
      add("rect", {
        x: x - 95,
        y: y - 28,
        width: 190,
        height: 56,
        rx: 10,
        fill: "#eef0ff",
        stroke: "#3454d1",
      });
      add(
        "text",
        {
          x,
          y: y + 5,
          "text-anchor": "middle",
          "font-family": "sans-serif",
          "font-size": 13,
        },
        i.name.slice(0, 24),
      );
    }
    download(
      new Blob([new XMLSerializer().serializeToString(xml)], {
        type: "image/svg+xml",
      }),
      "architecture.svg",
    );
  }
  return (
    <>
      <button
        title="Save workspace version"
        onClick={() =>
          action("designs", { name, ...graph }, (v) =>
            notice(name + " · saved version " + v.number),
          )
        }
      >
        <Save />
      </button>
      <button title="Design tools" onClick={() => toggle(true)}>
        <FolderOpen />
      </button>
      {open && (
        <div className="shade">
          <section className="card pop">
            <div className="row between">
              <h3>Design tools</h3>
              <button title="Close tools" onClick={() => toggle(false)}>
                <X />
              </button>
            </div>
            <label>
              Architecture name
              <input value={name} onChange={(e) => set(e.target.value)} />
            </label>
            <div className="row wrap">
              <button
                className="btn"
                onClick={() => apply({ items: [], edges: [] })}
              >
                New
              </button>
              <button className="btn" onClick={() => apply(layout(graph))}>
                Auto layout
              </button>
              <button className="btn" onClick={svg}>
                SVG
              </button>
              <button
                className="btn"
                onClick={() =>
                  document
                    .querySelector<HTMLCanvasElement>(".scene canvas")
                    ?.toBlob((b) => b && download(b, "scene.png"))
                }
              >
                PNG geometry
              </button>
              <button className="btn" onClick={() => window.print()}>
                Print / PDF
              </button>
            </div>
            <label>
              Import JSON
              <input
                type="file"
                accept=".json"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f || f.size > 500000)
                    return notice("Choose JSON under 500 KB");
                  try {
                    apply(JSON.parse(await f.text()));
                  } catch {
                    notice("Unable to read architecture");
                  }
                }}
              />
            </label>
            <h4>Templates</h4>
            <div className="row wrap">
              {Object.keys(templates).map((k) => (
                <button className="btn" key={k} onClick={() => template(k)}>
                  {k}
                </button>
              ))}
            </div>
            <h4>Saved versions</h4>
            {versions.status ||
              (!versions.data.length && (
                <p>Use Save workspace version to create a snapshot.</p>
              ))}
            {versions.data.map((v) => {
              const d = drafts.data.find((r) => r.id === v.design);
              return (
                <button
                  className="row edge"
                  key={v.id}
                  onClick={async () => {
                    try {
                      apply(await api("versions/" + v.id));
                      set(d?.name || name);
                    } catch {
                      notice("Version unavailable");
                    }
                  }}
                >
                  {d?.name} · v{v.number}
                </button>
              );
            })}
          </section>
        </div>
      )}
    </>
  );
}

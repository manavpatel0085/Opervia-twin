import { useState } from "react";
import {
  Eye,
  PenTool,
  FlaskConical,
  Search,
  Plus,
  Undo2,
  Redo2,
  Trash2,
  PanelRight,
  PanelLeft,
  Copy,
  RotateCcw,
  Download,
  X,
} from "lucide-react";
import { useSearchParams } from "react-router-dom";
import {
  seed,
  services,
  impact,
  kinds,
  type Kind,
  type Graph,
  type Item,
} from "./model";
import Twin from "./three/Twin";
import { Versions, layout, valid } from "./Versions";
import { useData, useMe, action, type Row } from "./api";

function load(key: string): Graph {
  try {
    const g = JSON.parse(localStorage.getItem(key) || "null");
    return valid(g) ? g : seed;
  } catch {
    return seed;
  }
}
const narrow = () => window.innerWidth < 1000;
export default function Editor({ expert }: { expert: boolean }) {
  const [params] = useSearchParams();
  const me = useMe(),
    key = "draft." + me.user.id + me.workspace.id;
  const live = me.workspace.source === "aws";
  const [all, showAll] = useState(live || params.has("all"));
  const topology = useData<Row>("topology", { items: [], edges: [] });
  const records: Row[] = topology.data.items;
  const byId = new Map(records.map((i) => [i.id, i.key]));
  const full = layout({
    items: records.slice(0, 40).map((i) => ({
      id: i.key,
      name: i.name,
      type: kinds.includes(i.type) ? i.type : "Server",
      x: 0,
      z: 0,
    })),
    edges: topology.data.edges
      .filter((e: Row) =>
        [e.src, e.dst].every((id) =>
          records.slice(0, 40).some((r) => r.id === id),
        ),
      )
      .map((e: Row) => [byId.get(e.src), byId.get(e.dst)]),
  });
  const original = all ? full : seed;
  const [percent, adjust] = useState(90);
  const [scenario, scenarioSet] = useState("Outage");
  const [result, record] = useState<Row>();
  const [mode, set] = useState(
    params.get("mode") === "design"
      ? "Design"
      : params.get("mode") === "simulation"
        ? "Simulation"
        : "Explore",
  );
  const design = mode === "Design",
    sim = mode === "Simulation";
  const [draft, save] = useState(() => load(key)),
    [past, undo] = useState<Graph[]>([]),
    [next, redo] = useState<Graph[]>([]);
  const [id, pick] = useState(params.get("resource") || "demo-2"),
    [query, search] = useState("");
  const [left, L] = useState(!narrow()),
    [right, R] = useState(!narrow() || params.has("resource"));
  const [failure, fail] = useState(""),
    [error, warn] = useState(false);
  const graph = design ? draft : original;
  const item = graph.items.find((n) => n.id === id) ?? graph.items[0];
  const affected = failure
    ? result
      ? new Set<string>(
          result.affected.filter((id: string) =>
            graph.items.some((i) => i.id === id),
          ),
        )
      : impact(original, failure)
    : new Set<string>();
  const current = records.find((r) => r.key === item?.id);
  const matches = (s: string) => s.toLowerCase().includes(query.toLowerCase());
  function select(n: Item) {
    pick(n.id);
    R(true);
    if (narrow()) L(false);
  }
  function update(g: Graph, record = true) {
    if (record) {
      undo([...past.slice(-49), draft]);
      redo([]);
    }
    save(g);
    try {
      localStorage.setItem(key, JSON.stringify(g));
      warn(false);
    } catch {
      warn(true);
    }
  }
  function patch(id: string, change: Partial<Item>) {
    update({
      ...draft,
      items: draft.items.map((n) => {
        const moved = draft.items.find((i) => i.id === id)!;
        if (n.id === id) return { ...n, ...change };
        if (
          moved.style?.group &&
          moved.style.group === n.style?.group &&
          (change.x !== undefined || change.z !== undefined)
        )
          return {
            ...n,
            x: n.x + (change.x ?? moved.x) - moved.x,
            z: n.z + (change.z ?? moved.z) - moved.z,
          };
        return n;
      }),
    });
  }
  function place(type: Kind, x?: number, z?: number) {
    let a = 0,
      b = 4;
    while (draft.items.some((n) => Math.hypot(n.x - a, n.z - b) < 2)) {
      a += 2.25;
      if (a > 4) {
        a = -4;
        b += 2.25;
      }
    }
    const n = {
      id: crypto.randomUUID(),
      name:
        type + " " + (draft.items.filter((n) => n.type === type).length + 1),
      type,
      x: x ?? a,
      z: z ?? b,
    };
    update({ ...draft, items: [...draft.items, n] });
    select(n);
  }
  function remove() {
    if (!confirm("Remove this draft resource and its connections?")) return;
    update({
      items: draft.items.filter((n) => n !== item),
      edges: draft.edges.filter((pair) => !pair.includes(item.id)),
    });
  }
  const list = design
    ? kinds.filter((k) => matches(k + " " + services[k][1]))
    : graph.items.filter((n) => matches(n.name + " " + services[n.type][1]));
  const Icon = item && services[item.type][0];
  return (
    <section className="editor">
      <div className="tools row">
        <button
          title="Toggle resources"
          onClick={() => {
            L(!left);
            if (narrow()) R(false);
          }}
        >
          <PanelLeft />
        </button>
        <h3 className="wide">Cloud Digital Twin</h3>
        <div className="modes">
          {(
            [
              ["Explore", Eye],
              ["Design", PenTool],
              ["Simulation", FlaskConical],
            ] as const
          ).map(([m, I]) => (
            <button
              className={"mode " + (m === mode ? "active" : "")}
              key={m}
              onClick={() => {
                set(m);
                fail("");
                search("");
                if (narrow()) {
                  R(m === "Simulation");
                  L(false);
                } else {
                  L(true);
                  R(true);
                }
              }}
            >
              <I />
              {m}
            </button>
          ))}
        </div>
        <button
          title="Toggle properties"
          onClick={() => {
            R(!right);
            if (narrow()) L(false);
          }}
        >
          <PanelRight />
        </button>
      </div>
      <div className="workArea">
        {left && (
          <section className="panel library">
            <h3>{design ? "Component library" : "Resources"}</h3>
            <label className="row search">
              <Search />
              <input
                aria-label="Search services"
                placeholder="Search services"
                value={query}
                onChange={(e) => search(e.target.value)}
              />
            </label>
            {!design && !live && (
              <button
                className="btn"
                onClick={() => {
                  showAll(!all);
                  fail("");
                }}
              >
                {all ? "Core services" : "Show full inventory"}
              </button>
            )}
            {!design && topology.status}
            {all && records.length > 40 && <p>First 40 resources shown.</p>}
            {design && <p>Drag onto the grid or select to add.</p>}
            {list.map((entry) => {
              const k = typeof entry === "string" ? entry : entry.type;
              const [I, description] = services[k];
              return (
                <button
                  key={typeof entry === "string" ? k : entry.id}
                  className={
                    "resource " +
                    (typeof entry !== "string" && entry === item
                      ? "active"
                      : "")
                  }
                  draggable={design}
                  onDragStart={(e) => e.dataTransfer.setData("service", k)}
                  onClick={() =>
                    typeof entry === "string" ? place(k) : select(entry)
                  }
                >
                  <I />
                  <span>
                    {typeof entry === "string" ? k : entry.name}
                    <p>{expert ? k : description}</p>
                  </span>
                  {design && <Plus />}
                </button>
              );
            })}
            {!list.length && <p>No matching services</p>}
          </section>
        )}
        <div className="stage">
          {design && (
            <div className="draft row">
              <button
                title="Undo"
                disabled={!past.length}
                onClick={() => {
                  redo([draft, ...next]);
                  update(past[past.length - 1], false);
                  undo(past.slice(0, -1));
                }}
              >
                <Undo2 />
              </button>
              <button
                title="Redo"
                disabled={!next.length}
                onClick={() => {
                  undo([...past, draft]);
                  update(next[0], false);
                  redo(next.slice(1));
                }}
              >
                <Redo2 />
              </button>
              <Versions graph={draft} update={update} />
              <span>{error ? "Storage unavailable" : "Local draft"}</span>
              <button
                title="Reset draft"
                onClick={() => {
                  if (confirm("Restore the sample architecture?")) update(seed);
                }}
              >
                <RotateCcw />
              </button>
              <a
                title="Download JSON"
                download="architecture.json"
                href={
                  "data:application/json;charset=utf-8," +
                  encodeURIComponent(JSON.stringify(draft, null, 2))
                }
              >
                <Download />
              </a>
            </div>
          )}
          <Twin
            graph={graph}
            bad={affected}
            selected={item?.id}
            select={select}
            place={design ? place : undefined}
            move={design ? (id, x, z) => patch(id, { x, z }) : undefined}
          />
        </div>
        {right && (
          <section className="panel props">
            <div className="row between">
              <h3>{sim ? "Failure simulation" : "Properties"}</h3>
              <button title="Close panel" onClick={() => R(false)}>
                <X />
              </button>
            </div>
            {!item ? (
              <p>
                {design
                  ? "Add a service to begin."
                  : "No resources yet. Check Cloud connections."}
              </p>
            ) : (
              <>
                <div className="row identity">
                  <Icon />
                  <strong>{item.name}</strong>
                </div>
                <p>{expert ? item.type : services[item.type][1]}</p>
                {!expert && <p>{services[item.type][2]}</p>}
                {design ? (
                  <>
                    <label>
                      Name
                      <input
                        maxLength={28}
                        value={item.name}
                        onChange={(e) =>
                          patch(item.id, { name: e.target.value })
                        }
                      />
                    </label>
                    <div className="row">
                      {(["x", "z"] as const).map((k) => (
                        <label key={k}>
                          Position {k.toUpperCase()}
                          <input
                            type="number"
                            step=".25"
                            value={item[k]}
                            onChange={(e) =>
                              patch(item.id, {
                                [k]: Math.min(
                                  50,
                                  Math.max(-50, +e.target.value),
                                ),
                              })
                            }
                          />
                        </label>
                      ))}
                    </div>
                    <details>
                      <summary>Appearance and grouping</summary>
                      <label>
                        Rotation · {item.style?.rotation || 0}°
                        <input
                          type="range"
                          min={0}
                          max={360}
                          step={15}
                          value={item.style?.rotation ?? 0}
                          onChange={(e) =>
                            patch(item.id, {
                              style: {
                                ...item.style,
                                rotation: +e.target.value,
                              },
                            })
                          }
                        />
                      </label>
                      <label>
                        Scale · {item.style?.scale || 1}×
                        <input
                          type="range"
                          min={0.4}
                          max={2}
                          step={0.1}
                          value={item.style?.scale ?? 1}
                          onChange={(e) =>
                            patch(item.id, {
                              style: { ...item.style, scale: +e.target.value },
                            })
                          }
                        />
                      </label>
                      <label>
                        Accent
                        <input
                          type="color"
                          value={item.style?.color || "#3454d1"}
                          onChange={(e) =>
                            patch(item.id, {
                              style: { ...item.style, color: e.target.value },
                            })
                          }
                        />
                      </label>
                      <label>
                        Move together
                        <input
                          maxLength={36}
                          placeholder="Shared group name"
                          value={item.style?.group || ""}
                          onChange={(e) =>
                            patch(item.id, {
                              style: { ...item.style, group: e.target.value },
                            })
                          }
                        />
                      </label>
                      <button onClick={() => patch(item.id, { style: {} })}>
                        Reset appearance
                      </button>
                    </details>
                    <div className="row">
                      <button
                        className="btn"
                        onClick={() => {
                          const copy = {
                            ...item,
                            x: item.x + 2.3,
                            id: crypto.randomUUID(),
                            name: item.name + " copy",
                          };
                          update({ ...draft, items: [...draft.items, copy] });
                          select(copy);
                        }}
                      >
                        <Copy />
                        Duplicate
                      </button>
                      <button
                        className="btn"
                        title="Delete resource"
                        onClick={remove}
                      >
                        <Trash2 />
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <dl>
                      <dt>Health</dt>
                      <dd className={affected.has(item.id) ? "red" : "green"}>
                        {failure === item.id &&
                        affected.has(item.id) &&
                        [
                          "Outage",
                          "Zone outage",
                          "Network interruption",
                        ].includes(scenario)
                          ? "Offline"
                          : affected.has(item.id)
                            ? "At risk"
                            : current?.status || "Unknown"}
                      </dd>
                      <dt>Region</dt>
                      <dd>{current?.region || "Unknown"}</dd>
                      <dt>Source</dt>
                      <dd>{sim || !live ? "Simulated" : "AWS snapshot"}</dd>
                    </dl>
                    {sim && (
                      <>
                        <label>
                          Scenario
                          <select
                            disabled={!!failure}
                            value={scenario}
                            onChange={(e) => scenarioSet(e.target.value)}
                          >
                            {[
                              "Outage",
                              "High CPU",
                              "Traffic surge",
                              "Network interruption",
                              "Zone outage",
                              "Deployment failure",
                              "Backup restore",
                              "Auto scaling",
                              "Recovery",
                            ].map((i) => (
                              <option key={i}>{i}</option>
                            ))}
                          </select>
                        </label>
                        {["High CPU", "Traffic surge"].includes(scenario) && (
                          <label>
                            Simulated load · {percent}%
                            <input
                              type="range"
                              min="1"
                              max="100"
                              value={percent}
                              disabled={!!failure}
                              onChange={(e) => adjust(+e.target.value)}
                            />
                            Demo propagation starts at 70%.
                          </label>
                        )}
                        <button
                          className="btn blue"
                          onClick={() => {
                            if (failure) {
                              fail("");
                              record(undefined);
                            } else
                              action(
                                "simulations",
                                { target: item.id, scenario, percent },
                                (v) => {
                                  record(v);
                                  fail(item.id);
                                },
                              );
                          }}
                        >
                          {failure
                            ? "Reset simulation"
                            : scenario === "Outage"
                              ? "Simulate outage"
                              : "Run simulation"}
                        </button>
                        {failure && result && (
                          <div>
                            {result.timeline.map((v: string) => (
                              <p key={v}>{v}</p>
                            ))}
                            <strong>{result.tip}</strong>
                          </div>
                        )}
                        <p role="status">
                          {failure
                            ? scenario +
                              " · " +
                              affected.size +
                              " shown at risk. " +
                              result?.message
                            : "Select a service to fail. This example follows outgoing links and does not predict AWS behavior."}
                        </p>
                      </>
                    )}
                  </>
                )}
                {expert && !design && (
                  <pre>{JSON.stringify(current?.config, null, 2)}</pre>
                )}
                {expert && (
                  <code>
                    {item.id}
                    <br />x {item.x} · z {item.z}
                  </code>
                )}
                <h4>Connections</h4>
                {graph.edges
                  .filter((e) => e.includes(item.id))
                  .map((e) => {
                    const n = graph.items.find(
                      (n) => n.id === e[e[0] === item.id ? 1 : 0],
                    )!;
                    return (
                      <div className="row between edge" key={e.join()}>
                        <button onClick={() => select(n)}>
                          {e[0] === item.id ? "→" : "←"} {n.name}
                        </button>
                        {design && (
                          <button
                            title="Disconnect"
                            onClick={() =>
                              update({
                                ...draft,
                                edges: draft.edges.filter((a) => a !== e),
                              })
                            }
                          >
                            <X />
                          </button>
                        )}
                      </div>
                    );
                  })}
                {!graph.edges.some((e) => e.includes(item.id)) && (
                  <p>No connections</p>
                )}
                {design && (
                  <select
                    aria-label="Connect to"
                    value=""
                    onChange={(e) =>
                      update({
                        ...draft,
                        edges: [...draft.edges, [item.id, e.target.value]],
                      })
                    }
                  >
                    <option value="" disabled>
                      Connect to…
                    </option>
                    {graph.items
                      .filter(
                        (n) =>
                          n !== item &&
                          !graph.edges.some(
                            (pair) =>
                              pair.includes(item.id) && pair.includes(n.id),
                          ),
                      )
                      .map((n) => (
                        <option key={n.id} value={n.id}>
                          {n.name}
                        </option>
                      ))}
                  </select>
                )}
              </>
            )}
          </section>
        )}
      </div>
    </section>
  );
}

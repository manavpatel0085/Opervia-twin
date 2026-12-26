import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
export type Row = Record<string, any>;
export type Identity = {
  temporary?: boolean;
  user: Row;
  workspace: Row;
  role: string;
  actions: string[];
  spaces: Row[];
  mail: boolean;
  provider: boolean;
};
export const Session = createContext<Identity>(null!);
export function useMe() {
  return useContext(Session);
}
export function notice(text: string) {
  window.dispatchEvent(new CustomEvent("notice", { detail: text }));
}
let workspaceId = "";
let zone: string | undefined;
export function bindWorkspace(id: string, timeZone?: string) {
  try {
    new Intl.DateTimeFormat(undefined, { timeZone });
    zone = timeZone;
  } catch {
    zone = undefined;
  }
  workspaceId = id;
}
export async function request(path: string, body?: unknown) {
  const r = await fetch("/api/v1/" + path, {
    method: body === undefined ? "GET" : "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Opervia": "1",
      "X-Workspace": workspaceId,
    },
    body: JSON.stringify(body),
  });
  if (!r.ok)
    throw Error(
      (await r.json().catch(() => ({}))).detail ||
        "Service unavailable. Please retry.",
    );
  return r;
}
export async function api(path: string, body?: unknown) {
  return (await request(path, body)).json();
}
export async function action(
  path: string,
  body: unknown = {},
  done?: (v: any) => void,
) {
  try {
    const v = await api(path, body);
    if (done) done(v);
    else notice("Saved");
  } catch (e) {
    notice((e as Error).message);
  }
}
export function useData<T = Row[]>(
  path: string,
  initial: T = [] as T,
  interval = 0,
) {
  const [data, set] = useState<T>(initial),
    [err, error] = useState(""),
    [busy, loading] = useState(!!path),
    [rev, bump] = useState(0);
  useEffect(() => {
    if (!path) return;
    let alive = true;
    const load = () =>
      api(path)
        .then((v) => {
          if (alive) {
            set(v);
            error("");
          }
        })
        .catch((e) => {
          if (alive) error(e.message);
        })
        .finally(() => {
          if (alive) loading(false);
        });
    load();
    const t = interval ? setInterval(load, interval) : undefined;
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [path, rev, interval]);
  const refresh = () => bump((r) => r + 1);
  const status = err ? (
    <p role="alert" className="red">
      {err} <button onClick={refresh}>Retry</button>
    </p>
  ) : busy ? (
    <p className="skeleton">Loading…</p>
  ) : null;
  return { data, refresh, status, busy, err };
}
export function Toast() {
  const [text, set] = useState("");
  useEffect(() => {
    let t: number;
    const listener = (e: Event) => {
      set((e as CustomEvent).detail);
      clearTimeout(t);
      t = window.setTimeout(() => set(""), 4700);
    };
    window.addEventListener("notice", listener);
    return () => {
      clearTimeout(t);
      window.removeEventListener("notice", listener);
    };
  }, []);
  return text ? (
    <button className="toast" role="status" onClick={() => set("")}>
      {text}
    </button>
  ) : null;
}
export function Card({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="card">
      <h3>{title}</h3>
      {children}
    </section>
  );
}
export function download(blob: Blob, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
export function date(ts: number) {
  return new Date(ts * 1000).toLocaleString(undefined, { timeZone: zone });
}
export function fields(form: HTMLFormElement) {
  return Object.fromEntries(new FormData(form)) as Record<string, string>;
}

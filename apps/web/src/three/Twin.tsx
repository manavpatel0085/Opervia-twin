import { Session } from "../api";
import { useContext } from "react";
import Projection from "./Projection";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls, Line, Grid } from "@react-three/drei";
import {
  Vector3,
  Plane,
  Raycaster,
  Vector2,
  MOUSE,
  CurvePath,
  LineCurve3,
} from "three";
import { useState, useRef, useMemo } from "react";
import {
  Minus,
  Plus,
  RotateCcw,
  Maximize,
  Grid2x2,
  Box,
  Move3D,
} from "lucide-react";
import { Model } from "./Models";
import { services, type Graph, type Item, type Kind } from "../model";
type Labels = React.RefObject<Record<string, HTMLButtonElement | null>>;
type Props = {
  graph: Graph;
  hero?: boolean;
  mini?: boolean;
  select: (n: Item) => void;
  selected?: string;
  bad?: Set<string>;
  place?: (k: Kind, x?: number, z?: number) => void;
  move?: (id: string, x: number, z: number) => void;
};
type Controller = (cmd: string, x?: number, y?: number) => number[];
function Wire({ a, b, fail }: { a: Item; b: Item; fail: boolean }) {
  const dot = useRef<any>(null);
  const path = useMemo(() => {
    const start = new Vector3(a.x, 0.08, a.z),
      end = new Vector3(b.x, 0.08, b.z),
      mid = start.clone();
    if (
      (a.type === "EC2" && b.type === "S3") ||
      (a.type === "CloudFront" && b.type === "EC2")
    )
      mid
        .copy(start)
        .lerp(end, 0.5)
        .add(new Vector3(0.73, 0, 0.73));
    else if (a.x + a.z > b.x + b.z) mid.z = b.z;
    else mid.x = b.x;
    const p = new CurvePath<Vector3>();
    p.add(new LineCurve3(start, mid));
    p.add(new LineCurve3(mid, end));
    return p;
  }, [a, b]);
  useFrame(({ clock }) => {
    if (dot.current && path.getLength())
      dot.current.position.copy(path.getPoint((clock.elapsedTime * 0.24) % 1));
  });
  if (!path.getLength()) return null;
  return (
    <>
      <group position={path.getPoint(0.5)}>
        <mesh rotation-x={-Math.PI / 2}>
          <ringGeometry args={[0.051, 0.096, 24]} />
          <meshBasicMaterial color={fail ? "#dc2626" : "#4064ed"} />
        </mesh>
      </group>
      <Line
        points={path.getPoints()}
        color={fail ? "#dc2626" : "#6787fc"}
        lineWidth={2.2}
      />
      {!fail && !matchMedia("(prefers-reduced-motion: reduce)").matches && (
        <mesh ref={dot}>
          <sphereGeometry args={[0.06, 12, 8]} />
          <meshBasicMaterial color="#214bff" />
        </mesh>
      )}
    </>
  );
}
function Scene({
  labels,
  graph,
  hero,
  mini,
  selected,
  bad,
  select,
  move,
  control,
  flat,
  grid,
}: {
  labels: Labels;
  control: React.RefObject<Controller>;
  flat: boolean;
  grid: boolean;
} & Props) {
  const { camera, size, gl } = useThree();
  const orbit = useRef<any>(null);
  const [drag, setDrag] = useState<Item>();
  const projected = useMemo(() => new Vector3(), []);
  const scale = Math.min(
    size.width /
      (Math.max(
        4,
        ...graph.items.map((i) => Math.max(Math.abs(i.x), Math.abs(i.z))),
      ) *
        3.3),
    size.width / (flat ? 12 : 15.6),
    size.height /
      (graph.items.length > 8
        ? Math.ceil(Math.sqrt(graph.items.length)) * 4
        : flat
          ? 12
          : hero
            ? 6.12
            : 7.5),
  );
  const center = hero ? 0.89 : 0.54;
  const last = useRef("");
  const reset = (top: boolean) => {
    orbit.current?.target.set(0, center, 0);
    camera.position.set(top ? 0 : 9, top ? 19 : 10.5, top ? 0.001 : 9);
    camera.lookAt(0, center, 0);
    camera.zoom = scale;
    camera.updateProjectionMatrix();
    orbit.current?.update();
  };
  useFrame(() => {
    for (const n of items) {
      const label = labels.current[n.id];
      if (label) {
        projected
          .set(
            n.x,
            flat ? 0 : 2.65 * (n.style?.scale ?? 1),
            n.z + (flat ? 1.48 : 0),
          )
          .project(camera);
        label.style.transform =
          "translate(-50%,-50%) translate(" +
          Math.round(((1 + projected.x) * size.width) / 2) +
          "px," +
          Math.round(((1 - projected.y) * size.height) / 2) +
          "px)";
      }
    }
    const key = [size.width, size.height, flat, graph.items.length].join("-");
    if (key !== last.current) {
      last.current = key;
      reset(flat);
    }
  });
  control.current = (cmd, x = 0, y = 0) => {
    if (cmd === "focus") {
      const selectedNode = graph.items.find((i) => i.id === selected);
      if (selectedNode) {
        const target = new Vector3(selectedNode.x, 0.9, selectedNode.z);
        camera.position.add(target.clone().sub(orbit.current.target));
        orbit.current.target.copy(target);
        camera.zoom = Math.min(size.width, size.height) / 5;
        camera.updateProjectionMatrix();
        orbit.current.update();
      }
    }
    if (cmd === "front" || cmd === "side") {
      orbit.current.target.set(0, 0.9, 0);
      camera.position.set(
        cmd === "front" ? 0 : 16,
        4,
        cmd === "front" ? 16 : 0,
      );
      orbit.current.update();
    }
    if (cmd === "reset") reset(flat);
    if (cmd === "+" || cmd === "-") {
      camera.zoom = Math.max(
        8,
        Math.min(300, camera.zoom * (cmd === "+" ? 1.2 : 1 / 1.2)),
      );
      camera.updateProjectionMatrix();
    }
    if (cmd === "point") {
      const r = gl.domElement.getBoundingClientRect(),
        ray = new Raycaster(),
        pt = new Vector3();
      ray.setFromCamera(
        new Vector2(
          ((x - r.left) / r.width) * 2 - 1,
          1 - ((y - r.top) / r.height) * 2,
        ),
        camera,
      );
      ray.ray.intersectPlane(new Plane(new Vector3(0, 1, 0), 0), pt);
      return [pt.x, pt.z].map((v) => Math.round(v * 4) / 4);
    }
    return [];
  };
  const items = graph.items.map((i) => (drag?.id === i.id ? drag : i));
  return (
    <>
      <hemisphereLight args={["#ffffff", "#cbd6ff", 2.05]} />
      <directionalLight position={[-4, 8, 4]} intensity={2.15} />
      <OrbitControls
        ref={orbit}
        enableRotate={!flat}
        enableZoom={!hero && !mini}
        minPolarAngle={0.001}
        maxPolarAngle={1.39}
        minZoom={8}
        maxZoom={300}
        mouseButtons={{
          LEFT: flat ? MOUSE.PAN : MOUSE.ROTATE,
          MIDDLE: MOUSE.DOLLY,
          RIGHT: MOUSE.PAN,
        }}
      />
      {grid && (
        <Grid
          infiniteGrid
          cellSize={0.65}
          sectionSize={3.25}
          cellColor="#b9c6ef"
          sectionColor="#c5cef0"
          cellThickness={0.52}
          sectionThickness={0.77}
          fadeDistance={38}
          fadeStrength={1.4}
        />
      )}
      {graph.edges.map(([a, b]) => (
        <Wire
          key={a + b}
          a={items.find((i) => i.id === a)!}
          b={items.find((i) => i.id === b)!}
          fail={!!bad?.has(a)}
        />
      ))}
      {items.map((n) => (
        <group
          key={n.id}
          position={[n.x, 0, n.z]}
          scale={n.style?.scale || 1}
          rotation-y={((n.style?.rotation || 0) * Math.PI) / 180}
          onPointerDown={(e) => {
            e.stopPropagation();
            if (move && e.button === 0) {
              orbit.current.enabled = false;
              setDrag(n);
              (e.target as Element).setPointerCapture(e.pointerId);
            }
          }}
          onPointerMove={(e) => {
            if (drag?.id === n.id) {
              const [x, z] = control.current("point", e.clientX, e.clientY);
              setDrag({ ...n, x, z });
            }
          }}
          onPointerUp={(e) => {
            if (drag?.id === n.id) {
              orbit.current.enabled = true;
              (e.target as Element).releasePointerCapture(e.pointerId);
              setDrag(undefined);
              if (e.delta > 3) {
                const [x, z] = control.current("point", e.clientX, e.clientY);
                move?.(n.id, x, z);
              }
            }
          }}
          onClick={(e) => {
            e.stopPropagation();
            if (e.delta < 4) select(n);
          }}
          onPointerOver={() =>
            (gl.domElement.style.cursor = move ? "grab" : "pointer")
          }
          onPointerOut={() => (gl.domElement.style.cursor = "")}
        >
          <Model
            type={n.type}
            accent={n.style?.color}
            active={n.id === selected}
            bad={!!bad?.has(n.id)}
          />
        </group>
      ))}
    </>
  );
}
const webgl = !!document.createElement("canvas").getContext("webgl2");
export default function Twin(p: Props) {
  const quality = useContext(Session)?.user.preferences.quality;
  const [flat, set] = useState(!webgl),
    [grid, toggle] = useState(true);
  const control = useRef<Controller>(() => []);
  const labels = useRef<Record<string, HTMLButtonElement | null>>({});
  const wrap = useRef<HTMLDivElement>(null);
  return (
    <div
      ref={wrap}
      className={
        "scene " +
        (p.hero ? "heroScene" : "") +
        (p.graph.items.length > 8 ? " dense" : "")
      }
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        const k = e.dataTransfer.getData("service") as Kind;
        if (Object.hasOwn(services, k)) {
          if (!webgl) {
            p.place?.(k);
            return;
          }
          let [x, z] = control.current("point", e.clientX, e.clientY);
          p.place?.(k, x || 0, z || 0);
        }
      }}
    >
      {webgl ? (
        <Canvas
          orthographic
          camera={{ position: [9, 10.5, 9], zoom: 50, near: 0.1, far: 150 }}
          dpr={[1, quality === "Low" ? 1 : quality === "High" ? 2 : 1.5]}
          gl={{ preserveDrawingBuffer: true, antialias: true }}
        >
          <Scene
            labels={labels}
            {...p}
            control={control}
            flat={flat}
            grid={grid}
          />
        </Canvas>
      ) : (
        <Projection {...p} />
      )}
      {!p.mini &&
        webgl &&
        p.graph.items.map((n) => (
          <button
            key={n.id}
            ref={(el) => {
              labels.current[n.id] = el;
            }}
            className={
              "tag " +
              (p.bad?.has(n.id) ? "bad" : "") +
              (n.id === p.selected ? " chosen" : "")
            }
            onClick={() => p.select(n)}
          >
            <i />
            {n.name}
          </button>
        ))}
      {!p.mini && webgl && (
        <div className="toolbar">
          <button aria-label="Switch view" onClick={() => set(!flat)}>
            <Box size={17} />
            {flat ? "3D" : "2D"}
          </button>
          <button title="Zoom out" onClick={() => control.current("-")}>
            <Minus />
          </button>
          <button title="Zoom in" onClick={() => control.current("+")}>
            <Plus />
          </button>
          {!p.hero && (
            <>
              <select
                className="views"
                aria-label="Camera angle"
                value=""
                onChange={(e) => control.current(e.target.value)}
              >
                <option value="" disabled>
                  View
                </option>
                <option value="reset">Fit</option>
                {!flat && (
                  <>
                    <option value="front">Front</option>
                    <option value="side">Side</option>
                  </>
                )}
                {p.selected && <option value="focus">Focus</option>}
              </select>
              <button title="Toggle grid" onClick={() => toggle(!grid)}>
                <Grid2x2 />
              </button>
            </>
          )}
          <button title="Reset camera" onClick={() => control.current("reset")}>
            <RotateCcw />
          </button>
          <button
            title="Fullscreen"
            onClick={() =>
              document.fullscreenElement
                ? document.exitFullscreen()
                : wrap.current?.requestFullscreen()
            }
          >
            <Maximize />
          </button>
        </div>
      )}
      {p.hero && webgl && (
        <span className="hint">
          <Move3D size={17} /> Drag to orbit · Click to inspect
        </span>
      )}
    </div>
  );
}

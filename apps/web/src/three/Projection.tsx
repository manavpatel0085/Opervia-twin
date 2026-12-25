import { services, type Item, type Graph } from "../model";
const point = ({ x, z }: Item) => ({
  x: 600 + (x - z) * 57,
  y: 254 + (x + z) * 33,
});
export default function Projection({
  graph,
  select,
  bad,
}: {
  graph: Graph;
  select: (n: Item) => void;
  bad?: Set<string>;
}) {
  const projected = graph.items.map(point);
  const x = projected.map((i) => i.x),
    y = projected.map((i) => i.y);
  const left = Math.min(0, ...x.map((a) => a - 112)),
    top = Math.min(0, ...y.map((a) => a - 172));
  const width = Math.max(1200, ...x.map((a) => a + 112)) - left,
    height = Math.max(440, ...y.map((a) => a + 85)) - top;
  const position = (id: string) => point(graph.items.find((i) => i.id === id)!);
  return (
    <svg
      className="projection"
      viewBox={[left, top, width, height].join(" ")}
      aria-label="2D topology"
    >
      <defs>
        <pattern
          id="grid"
          width="100"
          height="56"
          patternUnits="userSpaceOnUse"
        >
          <path d="M0 28 50 0 100 28 50 56Z" stroke="#dfe6fb" fill="none" />
        </pattern>
      </defs>
      <rect x={left} y={top} width={width} height={height} fill="url(#grid)" />
      {graph.edges.map(([a, b]) => (
        <line
          key={a + b}
          x1={position(a).x}
          y1={position(a).y}
          x2={position(b).x}
          y2={position(b).y}
          stroke={bad?.has(a) ? "#dc2626" : "#6584f8"}
          strokeWidth="3"
        />
      ))}
      {graph.items.map((n) => {
        const { x, y } = point(n),
          Icon = services[n.type][0];
        const c =
          n.type === "Lambda"
            ? "#ed9b19"
            : n.type === "S3"
              ? "#119d79"
              : "#3454d1";
        return (
          <g
            key={n.id}
            transform={"translate(" + x + " " + y + ")"}
            role="button"
            tabIndex={0}
            onClick={() => select(n)}
            onKeyDown={(e) => {
              if (e.key === "Enter") select(n);
            }}
            style={{ cursor: "pointer" }}
          >
            <path d="M-98 0 0 -53 98 0V19L0 73 -98 19Z" fill="#bfcbef" />
            <path d="M-98 0 0 -53 98 0 0 53Z" fill="#fff" stroke="#d3dcf7" />
            <rect x="-45" y="-100" width="90" height="104" rx="17" fill={c} />
            <Icon
              x="-30"
              y="-79"
              color="white"
              style={{ width: 60, height: 60 }}
            />
            <rect
              x="-84"
              y="-159"
              width="168"
              height="40"
              rx="11"
              fill="white"
              stroke="#dce2f4"
            />
            <circle
              cx="-67"
              cy="-139"
              r="5"
              fill={bad?.has(n.id) ? "#dc2626" : "#16b579"}
            />
            <text
              x="6"
              y="-133"
              fontWeight={600}
              fontSize="17"
              textAnchor="middle"
            >
              {n.name.slice(0, 14)}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

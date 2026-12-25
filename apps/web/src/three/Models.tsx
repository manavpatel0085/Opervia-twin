import { RoundedBox, Center, Shadow } from "@react-three/drei";
import { Shape } from "three";
import type { Kind } from "../model";
const blue = "#3864ed",
  silver = "#e1e8fa",
  white = "#fafcff";
function Block({
  w,
  h,
  d = w,
  y,
  x = 0,
  z = 0,
  c = white,
  r = 0.05,
}: {
  w: number;
  h: number;
  d?: number;
  y: number;
  x?: number;
  z?: number;
  c?: string;
  r?: number;
}) {
  return (
    <RoundedBox args={[w, h, d]} radius={r} smoothness={2} position={[x, y, z]}>
      <meshStandardMaterial color={c} />
    </RoundedBox>
  );
}
function Disk({
  y,
  r,
  h,
  c,
  b = r,
}: {
  y: number;
  r: number;
  h: number;
  c: string;
  b?: number;
}) {
  return (
    <mesh position-y={y}>
      <cylinderGeometry args={[r, b, h, 64]} />
      <meshStandardMaterial color={c} />
    </mesh>
  );
}
const cloud = new Shape();
cloud.moveTo(-0.58, 0);
cloud.bezierCurveTo(-1.05, 0, -1.08, 0.69, -0.57, 0.73);
cloud.bezierCurveTo(-0.42, 1.34, 0.39, 1.26, 0.46, 0.81);
cloud.bezierCurveTo(1, 0.84, 1.1, 0.06, 0.58, 0);
cloud.closePath();
const lambda = new Shape();
[
  [-0.53, 0.61],
  [-0.07, 0.61],
  [0.4, -0.4],
  [0.59, -0.4],
  [0.59, -0.64],
  [0.22, -0.64],
  [-0.11, 0.07],
  [-0.4, -0.64],
  [-0.71, -0.64],
  [-0.26, 0.36],
  [-0.53, 0.36],
].forEach(([x, y], i) => (i ? lambda.lineTo(x, y) : lambda.moveTo(x, y)));
lambda.closePath();
function Symbol3D({ isCloud }: { isCloud: boolean }) {
  return (
    <group rotation-y={0.45} position-y={0.63}>
      <Center top>
        <mesh>
          <extrudeGeometry
            args={[
              isCloud ? cloud : lambda,
              {
                depth: 0.28,
                bevelThickness: 0.035,
                bevelSize: 0.035,
                bevelSegments: 5,
              },
            ]}
          />
          <meshStandardMaterial
            color={isCloud ? white : "#ff9e19"}
            attach="material-0"
          />
          <meshStandardMaterial
            color={isCloud ? blue : "#e87a05"}
            attach="material-1"
          />
        </mesh>
      </Center>
    </group>
  );
}
function Rack({ color }: { color: string }) {
  return (
    <>
      {[0, 1, 2].map((i) => (
        <group key={i} position-y={0.69 + i * 0.435}>
          <Block
            w={1.46}
            h={0.38}
            y={0}
            r={0.065}
            c={i === 2 ? color : white}
          />
          <Block
            w={1.23}
            h={0.2}
            d={0.035}
            y={0}
            z={0.73}
            c={i === 2 ? "#153cae" : "#a8bde9"}
            r={0.015}
          />
          {[-0.47, -0.33, -0.19].map((x) => (
            <Block
              key={x}
              w={0.068}
              h={0.068}
              y={0}
              z={0.75}
              x={x}
              c={x === -0.47 ? "#37efad" : white}
              r={0.02}
            />
          ))}
          {[0, 1, 2, 3, 4, 5, 6].map((j) => (
            <Block
              key={j}
              w={0.02}
              d={0.042}
              h={0.14}
              y={0}
              x={0.73}
              z={0.47 - j * 0.1}
              c={i === 2 ? "#143db4" : "#819acd"}
              r={0.006}
            />
          ))}
        </group>
      ))}
      <Block w={0.62} y={1.76} h={0.045} />
      <Block w={0.45} y={1.79} h={0.03} c={color} />
      {[0, 1, 2, 3].map((i) => (
        <group key={i} rotation-y={(i * Math.PI) / 2}>
          {[-0.18, 0, 0.18].map((x) => (
            <Block
              key={x}
              w={0.065}
              h={0.04}
              d={0.14}
              x={x}
              z={0.36}
              y={1.76}
            />
          ))}
        </group>
      ))}
    </>
  );
}
export function Model({
  accent,
  type,
  active,
  bad,
}: {
  type: Kind;
  accent?: string;
  active: boolean;
  bad: boolean;
}) {
  const color = bad
    ? "#dc2626"
    : accent ||
      (type === "Lambda" ? "#ffa217" : type === "S3" ? "#19b386" : blue);
  return (
    <>
      <Shadow
        scale={[3.8, 3.8, 3.8]}
        position={[0.07, 0.01, 0.1]}
        opacity={0.31}
        color="#485597"
      />
      <Block
        w={2.05}
        h={0.24}
        y={0.17}
        c={active ? "#ffb547" : silver}
        r={0.1}
      />
      <Block w={1.98} h={0.075} y={0.29} c={color} r={0.035} />
      <Block w={2.04} h={0.2} y={0.41} r={0.09} />
      {type === "CloudFront" || type === "Lambda" ? (
        <>
          <Disk y={0.55} r={0.79} h={0.08} c={color} />
          <Disk y={0.605} r={0.74} h={0.04} c={white} />
          <Symbol3D isCloud={type === "CloudFront"} />
        </>
      ) : ["RDS", "DynamoDB", "Database", "ElastiCache"].includes(type) ? (
        <>
          {[0, 1, 2].map((i) => (
            <group key={i} position-y={0.55 + i * 0.41}>
              <Disk y={0} r={0.62} h={0.12} c="#2042be" />
              <Disk y={0.2} r={0.7} h={0.35} c={color} />
              <Disk y={0.37} r={0.69} h={0.03} c="#86acff" />
              <Block w={0.075} y={0.19} z={0.7} h={0.075} />
            </group>
          ))}
          <Disk y={1.77} r={0.58} h={0.02} c={blue} />
        </>
      ) : ["S3", "EBS", "EFS"].includes(type) ? (
        <>
          <Disk y={1.05} h={1.08} r={0.7} b={0.49} c={color} />
          <Disk y={1.58} h={0.14} r={0.74} c="#45cda0" />
          <Disk y={1.658} h={0.022} r={0.61} c="#077c67" />
          {[-0.3, 0, 0.3].map((x) => (
            <Block key={x} w={0.24} h={0.24} x={x} y={1.69} c={white} />
          ))}
          <Block w={0.33} h={0.32} z={0.59} y={1.12} d={0.11} />
        </>
      ) : ["EC2", "Server", "AutoScaling"].includes(type) ? (
        <Rack color={color} />
      ) : [
          "VPC",
          "Subnet",
          "Internet",
          "Route 53",
          "Internet Gateway",
          "NAT Gateway",
          "ALB",
          "NLB",
          "API Gateway",
        ].includes(type) ? (
        <group>
          {[0, 1, 2, 3].map((i) => (
            <group key={i} rotation-y={(i * Math.PI) / 2}>
              <Block w={0.16} h={0.13} d={0.75} y={0.72} z={0.4} c={color} />
              <Block w={0.42} h={0.45} y={0.74} z={0.77} c={color} />
            </group>
          ))}
          <Disk y={0.97} r={0.43} h={0.92} c={silver} />
          <Disk y={1.46} r={0.43} h={0.15} c={color} />
        </group>
      ) : ["IAM", "SecurityGroup", "GuardDuty", "WAF"].includes(type) ? (
        <group rotation-y={0.52}>
          <mesh position={[0, 1.32, 0]}>
            <torusGeometry args={[0.39, 0.11, 12, 32]} />
            <meshStandardMaterial color="#95a8ce" />
          </mesh>
          <Block w={1.28} h={0.85} d={0.57} y={0.955} c={color} />
          <Block w={0.14} h={0.33} d={0.06} z={0.3} y={0.97} />
        </group>
      ) : ["ECS", "EKS", "Docker"].includes(type) ? (
        <group>
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <Block
              key={i}
              w={0.62}
              y={i < 4 ? 0.84 : 1.5}
              h={0.62}
              x={i % 2 ? 0.35 : -0.35}
              z={i < 2 ? -0.35 : i < 4 ? 0.35 : 0}
              c={i % 2 ? color : silver}
            />
          ))}
        </group>
      ) : (
        <group rotation-y={0.5}>
          <Block w={0.95} h={0.15} y={0.58} />
          <Block w={0.18} h={0.5} y={0.8} />
          <Block w={1.62} h={1.05} y={1.35} d={0.25} c={silver} />
          <Block w={1.44} h={0.87} y={1.35} z={0.14} d={0.06} c={color} />
          {[0, 1, 2].map((i) => (
            <Block
              key={i}
              w={0.2}
              h={0.23 + i * 0.18}
              d={0.06}
              x={i * 0.33 - 0.33}
              z={0.18}
              y={1.16 + i * 0.09}
            />
          ))}
        </group>
      )}
    </>
  );
}

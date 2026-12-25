import {
  Cloud,
  Database,
  Cpu,
  HardDrive,
  Zap,
  Network,
  Shield,
  Box,
  Server,
  Globe,
  Activity,
  Layers,
  GitBranch,
  ChartPie,
} from "lucide-react";
export const services = {
  CloudFront: [
    Cloud,
    "Content delivery",
    "Caches files closer to visitors to reduce loading time.",
  ],
  Lambda: [
    Zap,
    "Serverless function",
    "Runs code when a request or event arrives.",
  ],
  EC2: [
    Cpu,
    "Virtual server",
    "Provides a computer in the cloud to run your application.",
  ],
  RDS: [
    Database,
    "Cloud database",
    "Stores structured data and handles database maintenance.",
  ],
  S3: [
    HardDrive,
    "Cloud storage",
    "Keeps files and backups in storage buckets.",
  ],
  ALB: [
    Network,
    "Traffic distributor",
    "Shares incoming requests across healthy servers.",
  ],
  VPC: [
    Globe,
    "Private cloud network",
    "Defines an isolated network for your cloud resources.",
  ],
  IAM: [
    Shield,
    "Access and permissions",
    "Defines who can access services and what they can do.",
  ],
  ECS: [Box, "Containers", "Manages containerized applications."],
  EBS: [Server, "Virtual disk", "Adds persistent storage to a virtual server."],
  CloudWatch: [
    Activity,
    "Monitoring and alerts",
    "Collects logs and metrics to help spot problems.",
  ],
  Subnet: [
    Network,
    "Network segment",
    "Network segment component for modeling dependencies.",
  ],
  AutoScaling: [
    Server,
    "Server fleet",
    "Server fleet component for modeling dependencies.",
  ],
  SecurityGroup: [
    Shield,
    "Traffic rules",
    "Traffic rules component for modeling dependencies.",
  ],
  "API Gateway": [
    Globe,
    "API routing",
    "API routing component for modeling dependencies.",
  ],
  DynamoDB: [
    Database,
    "Key-value database",
    "Key-value database component for modeling dependencies.",
  ],
  EKS: [
    Box,
    "Kubernetes cluster",
    "Kubernetes cluster component for modeling dependencies.",
  ],
  EFS: [
    HardDrive,
    "Shared file storage",
    "Shared file storage component for modeling dependencies.",
  ],
  ElastiCache: [
    Database,
    "Fast in-memory storage",
    "Fast in-memory storage component for modeling dependencies.",
  ],
  "NAT Gateway": [
    Network,
    "Outbound access",
    "Outbound access component for modeling dependencies.",
  ],
  "Internet Gateway": [
    Globe,
    "Internet connection",
    "Internet connection component for modeling dependencies.",
  ],
  "Route 53": [
    Globe,
    "Domain routing",
    "Domain routing component for modeling dependencies.",
  ],
  NLB: [
    Network,
    "Network load balancer",
    "Network load balancer component for modeling dependencies.",
  ],
  WAF: [
    Shield,
    "Application firewall",
    "Application firewall component for modeling dependencies.",
  ],
  GuardDuty: [
    Shield,
    "Threat detection",
    "Threat detection component for modeling dependencies.",
  ],
  Docker: [
    Box,
    "Application container",
    "Application container component for modeling dependencies.",
  ],
  GitHub: [
    GitBranch,
    "Source repository",
    "Source repository component for modeling dependencies.",
  ],
  Pipeline: [
    GitBranch,
    "Build and deploy",
    "Build and deploy component for modeling dependencies.",
  ],
  Browser: [
    Globe,
    "Web client",
    "Web client component for modeling dependencies.",
  ],
  User: [
    Cloud,
    "Application user",
    "Application user component for modeling dependencies.",
  ],
  Internet: [
    Globe,
    "Public network",
    "Public network component for modeling dependencies.",
  ],
  Server: [
    Server,
    "Compute host",
    "Compute host component for modeling dependencies.",
  ],
  Database: [
    Database,
    "Structured storage",
    "Structured storage component for modeling dependencies.",
  ],
} as const;
export type Kind = keyof typeof services;
export const kinds = Object.keys(services) as Kind[];
export type Item = {
  style?: { scale?: number; rotation?: number; color?: string; group?: string };
  id: string;
  name: string;
  type: Kind;
  x: number;
  z: number;
};
export type Graph = { items: Item[]; edges: string[][] };
export const seed: Graph = {
  items: [
    [-4, 4],
    [-3.15, 0.88],
    [0.85, 0.85],
    [0.88, -3.15],
    [4, -4],
  ].map(([x, z], i) => ({
    id: "demo-" + i,
    type: kinds[i],
    name: ["CloudFront", "AWS Lambda", "Amazon EC2", "Amazon RDS", "Amazon S3"][
      i
    ],
    x,
    z,
  })),
  edges: [
    [0, 1],
    [1, 2],
    [2, 3],
    [3, 4],
    [0, 2],
    [2, 4],
  ].map((pair) => pair.map((i) => "demo-" + i)),
};
export const modules = [
  [
    "Digital Twin",
    Layers,
    "Explore resources, edit architecture and simulate failures.",
    "twin",
  ],
  [
    "DevOps Automation",
    GitBranch,
    "Follow a release from source to health checks.",
    "devops",
  ],
  [
    "Security & Monitoring",
    Shield,
    "Track service health and investigate security findings.",
    "security",
  ],
  [
    "Cost Intelligence",
    ChartPie,
    "Review spending by service and set a monthly budget.",
    "cost",
  ],
] as const;
export function impact(g: Graph, id: string) {
  let set = new Set([id]);
  for (let i = 0; i < g.items.length; i++)
    for (const [a, b] of g.edges) if (set.has(a)) set.add(b);
  return set;
}

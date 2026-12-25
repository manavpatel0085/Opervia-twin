"""Regenerate report illustrations with Graphviz."""

from pathlib import Path
from subprocess import run

diagrams = {
    "system": """Browser [label="React + Three.js"]; API [label="FastAPI /api/v1",fillcolor="#dce4ff"]; DB [label="SQLite or PostgreSQL",shape=cylinder];
Browser -> API [label="session cookie"]; API -> DB [label="tenant filter"]; API -> Redis -> Worker; Worker -> DB [label="snapshot"]; Worker -> AWS [label="role session"]; API -> GitHub [label="optional"];""",
    "cloud": """User -> TLS -> "Private API"; "Private API" -> "Private PostgreSQL"; "Private API" -> "Redis queue" -> "Sync worker"; "Sync worker" -> "Private PostgreSQL"; "Sync worker" -> STS -> "Reader role"; "Reader role" -> "AWS inventory"; "Reader role" -> "CloudWatch";""",
    "context": """Operator -> "Opervia Twin" [label="questions and actions"]; "Opervia Twin" -> Operator [label="reports and diagrams"]; AWS -> "Opervia Twin" [label="read results"]; "Opervia Twin" -> AWS [label="authorized queries"]; "Opervia Twin" -> GitHub [label="approved dispatch"]; GitHub -> "Opervia Twin" [label="workflow results"];""",
    "flow": """User -> "1 Session check" -> "2 Workspace guard"; "2 Workspace guard" -> "3 Inventory"; "2 Workspace guard" -> "4 Design"; "2 Workspace guard" -> "5 Operations"; "3 Inventory" -> Storage; "4 Design" -> Storage; "5 Operations" -> Storage; Storage -> "6 Scope report" -> Browser;""",
    "er": """Users -> Members; Workspaces -> Members; Roles -> Members; Roles -> Permissions; Workspaces -> Designs -> Versions -> Nodes; Nodes -> Edges; Workspaces -> Resources -> Metrics; Resources -> Relationships; Workspaces -> Incidents -> Events; Workspaces -> Deployments -> Runs -> Stages;""",
    "usecases": """Viewer [shape=ellipse]; Engineer [shape=ellipse]; Owner [shape=ellipse]; Analyst [shape=ellipse]; Viewer -> "Inspect twin"; Viewer -> "Generate report"; Engineer -> "Save draft"; Engineer -> "Investigate incident"; Analyst -> "Review finding"; Owner -> "Configure role"; Owner -> "Invite member";""",
    "classes": """node [shape=record]; Context [label="{Context|user, role, space|can(), get(), log()}"]; Draft [label="{Draft|name, items, edges}"]; "Node" [label="{Node|id, type, name, x, z}"]; Style [label="{Style|scale, color, rotation, group}"]; "Graph" -> "Node" [label="contains"]; Draft -> "Graph" [label="extends"]; "Node" -> Style; Context -> Session [label="uses"]; Context -> Draft [label="guards save"];""",
    "activity": """"Select resource" -> "Run scenario" -> "Read known links" -> "Model impact"; "Model impact" -> "Show risk" [label="outage"]; "Model impact" -> "Check recovery" [label="restore"]; "Show risk" -> Reset; "Check recovery" -> Reset; Reset -> "Original graph";""",
}
path = Path("docs/diagrams")
for name, body in diagrams.items():
    s = (
        'digraph {rankdir=LR; bgcolor="transparent"; graph [nodesep=.26,ranksep=.49]; node [style="rounded,filled", shape=box,fillcolor="#eef0ff",fontname="DejaVu Sans",fontsize=12,color="#aab9ef",fontcolor="#142033",margin=".14,.12"];edge [color="#3454d1",fontcolor="#3454d1",fontname="DejaVu Sans",fontsize=10,arrowsize=.7];'
        + body
        + "}"
    )
    (path / (name + ".dot")).write_text(s)
    run(
        [
            "dot",
            "-Tsvg",
            str(path / (name + ".dot")),
            "-o",
            str(path / (name + ".svg")),
        ],
        check=True,
    )

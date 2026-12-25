from .db import *
from datetime import date
import math


def populate(db, w):
    ids = []
    for i, (kind, name) in enumerate(
        zip(
            "CloudFront Lambda EC2 RDS S3 EC2 VPC Subnet Subnet ALB AutoScaling S3 Lambda EBS".split(),
            [
                "CloudFront",
                "AWS Lambda",
                "Amazon EC2",
                "Amazon RDS",
                "Amazon S3",
                "orders-worker",
                "store-vpc",
                "public-a",
                "private-b",
                "store-alb",
                "web-fleet",
                "backups",
                "resize-image",
                "old-volume",
            ],
        )
    ):
        ids.append(
            add(
                db,
                resources,
                workspace=w,
                key="demo-" + str(i),
                type=kind,
                name=name,
                status="Healthy" if i != 13 else "Unattached",
                region="global" if not i else "us-east-1",
                config={
                    "environment": "staging",
                    "zone": "us-east-1" + ("b" if i in [3, 5, 8] else "a")
                    if i in [2, 3, 5, 7, 8]
                    else None,
                },
            )
        )
    for a, b in [
        (0, 1),
        (1, 2),
        (2, 3),
        (3, 4),
        (0, 2),
        (2, 4),
        (5, 3),
        (6, 7),
        (6, 8),
        (7, 9),
        (8, 5),
        (9, 10),
        (10, 2),
        (10, 5),
        (4, 12),
        (12, 11),
    ]:
        add(db, links, workspace=w, src=ids[a], dst=ids[b], kind="demo flow")
    for index in [2, 5]:
        for i in range(24):
            for metric, v in [
                ("CPUUtilization", round(37 + 17 * math.sin(i + index))),
                ("NetworkIn", 1000 + 300 * i),
                ("MemoryUsed", 42 + i),
            ]:
                add(
                    db,
                    metrics,
                    workspace=w,
                    resource=ids[index],
                    metric=metric,
                    stamp=now() - (23 - i) * 3600,
                    value=v,
                )
    for name, cost in zip(
        ["CloudFront", "Lambda", "EC2", "RDS", "S3"], [12, 8, 58, 39, 7]
    ):
        days = date.today().day
        for day in range(1, days + 1):
            add(
                db,
                costs,
                workspace=w,
                service=name,
                region="us-east-1",
                day=str(date.today().replace(day=day)),
                amount=cost * day * 2 / (days * (days + 1)),
            )
    add(db, budgets, workspace=w, name="Monthly", amount=160)
    for k, title, sev, proof, impact, fix in [
        (
            2,
            "EC2 · Public SSH access",
            "High",
            "TCP 22 from 0.0.0.0/0",
            "Remote login is reachable from the internet",
            "Restrict access to trusted networks.",
        ),
        (
            4,
            "S3 · Versioning disabled",
            "Medium",
            "Versioning is off",
            "Overwrites may lose data",
            "Enable versioning with a retention policy.",
        ),
    ]:
        add(
            db,
            findings,
            workspace=w,
            resource="demo-" + str(k),
            title=title,
            severity=sev,
            evidence=proof,
            impact=impact,
            fix=fix,
        )
    add(
        db,
        incidents,
        workspace=w,
        title="Checkout latency",
        assignee="On-call",
        severity="Medium",
        status="Investigating",
    )
    for kind, title, status, data in [
        ("logs", "Checkout request exceeded 2s", "Error", {"service": "orders-worker"}),
        ("logs", "Health check passed", "Info", {"service": "store-alb"}),
        (
            "containers",
            "storefront",
            "Running",
            {"image": "storefront:1.2", "health": "GET /health"},
        ),
        (
            "recommendations",
            "Review unattached old-volume",
            "Open",
            {
                "estimatedUSD": 4,
                "action": "Confirm retention needs and snapshots before cleanup.",
            },
        ),
        ("notifications", "Two security findings need review", "Unread", {}),
    ]:
        add(db, records[kind], workspace=w, title=title, status=status, data=data)

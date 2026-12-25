import redis
from .cloud import *


def main():
    queue = redis.from_url(os.environ["REDIS_URL"], decode_responses=True)
    interval = int(os.getenv("SYNC_INTERVAL", 0))
    last = now()
    while True:
        item = queue.blpop("opervia-sync", timeout=10)
        if item:
            run_sync(item[1])
        if interval >= 900 and now() - last >= interval:
            last = now()
            with Session(engine) as db:
                for w in db.scalars(select(connections.c.workspace)).all():
                    key = add(
                        db,
                        records["jobs"],
                        workspace=w,
                        title="Scheduled sync",
                        status="Queued",
                    )
                    db.commit()
                    queue.rpush("opervia-sync", key)


if __name__ == "__main__":
    main()

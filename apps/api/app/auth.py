import secrets, hashlib, smtplib, ssl
from email.message import EmailMessage
from fastapi import APIRouter, Depends, Request, Response
from pydantic import BaseModel, EmailStr, Field
from argon2 import PasswordHasher
from argon2.exceptions import VerificationError
from .db import *

router = APIRouter()
ph = PasswordHasher()


def digest(s):
    return hashlib.sha256(s.encode()).hexdigest()


class Context:
    def __init__(self, request: Request, db: Session = Depends(session)):
        self.db = db
        s = one(db, sessions, digest=digest(request.cookies.get("opervia", "")))
        require(s and s.expires > now(), "Session expired", 401)
        require(
            not request.headers.get("x-workspace")
            or request.headers["x-workspace"] == s.workspace,
            "Workspace changed in another tab. Reload to continue.",
            409,
        )
        self.sid = s.id
        self.w = s.workspace
        self.user = one(db, users, id=s.user)
        self.space = one(db, spaces, id=self.w)
        m = one(db, members, user=s.user, workspace=self.w)
        require(m)
        self.role = m.role
        self.actions = list(
            db.scalars(select(permissions.c.action).filter_by(role=m.role))
        )

    def can(self, action):
        require("*" in self.actions or action in self.actions)

    def log(self, action, detail=""):
        add(
            self.db,
            audit,
            workspace=self.w,
            actor=self.user.email,
            action=action,
            detail=detail,
        )

    def get(self, t, key):
        r = one(self.db, t, workspace=self.w, id=key)
        require(r, "Record not found", 404)
        return r

    def demo(self):
        require(
            self.space.source == "demo",
            "This action is only available in a demo workspace",
        )

    def account(self):
        require(not self.user.guest, "Create an account to continue")


C = Depends(Context)


def issue(db, response, u, w):
    raw = secrets.token_urlsafe(32)
    add(db, sessions, digest=digest(raw), user=u, workspace=w, expires=now() + 43200)
    response.set_cookie(
        "opervia",
        raw,
        max_age=43200,
        httponly=True,
        secure=os.getenv("SECURE_COOKIE", "true") == "true",
        samesite="lax",
        path="/",
    )
    return {"ok": True}


def create(db, u, name, source="demo"):
    w = add(db, spaces, name=name, source=source)
    add(db, members, workspace=w, user=u, role="Owner")
    if source == "demo":
        from .seed import populate

        populate(db, w)
    add(db, audit, workspace=w, actor=u, action="Workspace created")
    return w


def deliver(db, email, kind, data=None):
    require(
        os.getenv("SMTP_HOST") or os.getenv("LOCAL_MAILBOX") == "1",
        "Email delivery is not configured",
        503,
    )
    raw = secrets.token_urlsafe(32)
    add(
        db,
        tokens,
        email=email,
        digest=digest(raw),
        kind=kind,
        data=data or {},
        expires=now() + 3600,
    )
    url = os.getenv("ORIGIN", "http://localhost:3000") + "/" + kind + "#" + raw
    if os.getenv("SMTP_HOST"):
        msg = EmailMessage()
        msg["To"] = email
        msg["From"] = os.environ["SMTP_FROM"]
        msg["Subject"] = "Opervia Twin · " + kind
        msg.set_content(
            "Use this link within one hour. Ignore it if you did not request it.\n"
            + url
        )
        try:
            with smtplib.SMTP(
                os.environ["SMTP_HOST"], int(os.getenv("SMTP_PORT", "587")), timeout=8
            ) as mail:
                mail.starttls(context=ssl.create_default_context())
                if os.getenv("SMTP_USER"):
                    mail.login(os.environ["SMTP_USER"], os.environ["SMTP_PASSWORD"])
                mail.send_message(msg)
        except OSError:
            raise HTTPException(503, "Email delivery failed")
    else:
        with os.fdopen(
            os.open("mailbox.local", os.O_APPEND | os.O_WRONLY | os.O_CREAT, 0o600), "a"
        ) as file:
            file.write(email + " " + url + "\n")


class Login(BaseModel):
    email: EmailStr
    password: str = Field(min_length=12, max_length=128)


class Register(Login):
    name: str = Field(min_length=1, max_length=60)
    workspace: str = Field(min_length=1, max_length=60)


@router.post("/auth/register")
def register(d: Register, response: Response, db: Session = Depends(session)):
    e = d.email.lower()
    require(not one(db, users, email=e), "Account already exists", 409)
    u = add(db, users, email=e, password=ph.hash(d.password), name=d.name)
    if os.getenv("SMTP_HOST") or os.getenv("LOCAL_MAILBOX") == "1":
        deliver(db, e, "verify")
    return issue(db, response, u, create(db, u, d.workspace))


@router.post("/auth/demo")
def demo(response: Response, db: Session = Depends(session)):
    u = add(
        db, users, email=uid() + "@guest.invalid", guest=True, password="", name="Guest"
    )
    return issue(db, response, u, create(db, u, "Demo workspace"))


@router.post("/auth/login")
def login(d: Login, response: Response, db: Session = Depends(session)):
    u = one(db, users, email=d.email.lower())
    try:
        valid = u and not u.guest and ph.verify(u.password, d.password)
    except VerificationError:
        valid = False
    require(valid, "Invalid email or password", 401)
    return issue(db, response, u.id, one(db, members, user=u.id).workspace)


@router.post("/auth/logout")
def logout(response: Response, c: Context = C):
    c.db.execute(sessions.delete().filter_by(id=c.sid))
    response.delete_cookie("opervia")
    return {"ok": True}


class Address(BaseModel):
    email: EmailStr


@router.post("/auth/forgot")
def forgot(d: Address, db: Session = Depends(session)):
    require(
        os.getenv("SMTP_HOST") or os.getenv("LOCAL_MAILBOX") == "1",
        "Password recovery requires configured email delivery",
        503,
    )
    if one(db, users, email=d.email.lower(), guest=False):
        deliver(db, d.email.lower(), "reset")
    return {"ok": True}


@router.post("/auth/resend")
def resend(c: Context = C):
    c.account()
    deliver(c.db, c.user.email, "verify")
    return {"ok": True}


class Token(BaseModel):
    token: str = Field(min_length=32, max_length=100)
    password: str = Field(default="", max_length=128)


@router.post("/auth/token/{kind}")
def redeem(kind: str, d: Token, request: Request, db: Session = Depends(session)):
    t = one(db, tokens, digest=digest(d.token), kind=kind)
    require(t and t.expires > now(), "Invalid or expired link", 400)
    require(db.execute(tokens.delete().filter_by(id=t.id)).rowcount == 1)
    u = one(db, users, email=t.email)
    require(u, "Register with the invited email first", 409)
    if kind == "invite":
        c = Context(request, db)
        require(c.user.id == u.id, "Sign in with the invited account")
        require(
            one(
                db,
                members,
                user=t.data["sender"],
                workspace=t.data["workspace"],
                role="Owner",
            )
        )
        add(db, members, user=u.id, workspace=t.data["workspace"], role=t.data["role"])
    elif kind == "reset":
        require(len(d.password) >= 12, "Use 12 or more characters", 422)
        db.execute(
            users.update().filter_by(id=u.id).values(password=ph.hash(d.password))
        )
        db.execute(sessions.delete().filter_by(user=u.id))
        db.execute(tokens.delete().filter_by(kind="reset", email=t.email))
    db.execute(users.update().filter_by(id=u.id).values(verified=True))
    return {"ok": True}


@router.get("/me")
def me(c: Context = C):
    return {
        "temporary": bool(c.user.guest and engine.dialect.name == "sqlite" and os.getenv("VERCEL")),
        "user": {
            k: c.user[k]
            for k in ["id", "name", "email", "guest", "verified", "preferences"]
        },
        "workspace": c.space,
        "role": c.role,
        "actions": c.actions,
        "spaces": c.db.execute(
            select(spaces.c.id, spaces.c.name, spaces.c.source)
            .join(members)
            .where(members.c.user == c.user.id)
        )
        .mappings()
        .all(),
        "provider": c.w in os.getenv("AI_WORKSPACES", "").split(","),
        "mail": bool(os.getenv("SMTP_HOST") or os.getenv("LOCAL_MAILBOX")),
    }


class Profile(BaseModel):
    name: str = Field(min_length=1, max_length=60)
    preferences: dict


@router.post("/profile")
def profile(d: Profile, c: Context = C):
    c.db.execute(users.update().filter_by(id=c.user.id).values(**d.model_dump()))
    return {"ok": True}


class Space(BaseModel):
    name: str = Field(min_length=1, max_length=60)
    source: str = Field(pattern="^(demo|aws)$")


@router.post("/workspaces")
def workspace(d: Space, c: Context = C):
    c.account()
    if d.source == "aws":
        require(c.user.verified, "Verify your email first")
    return switch(create(c.db, c.user.id, d.name, d.source), c)


@router.post("/workspaces/{key}/switch")
def switch(key: str, c: Context = C):
    require(one(c.db, members, user=c.user.id, workspace=key))
    c.db.execute(sessions.update().filter_by(id=c.sid).values(workspace=key))
    return {"ok": True}


@router.get("/team")
def team(c: Context = C):
    return (
        c.db.execute(
            select(members.c.id, members.c.role, users.c.name, users.c.email)
            .join(users)
            .where(members.c.workspace == c.w)
        )
        .mappings()
        .all()
    )


class Invite(Address):
    role: str


@router.post("/team")
def invite(d: Invite, c: Context = C):
    c.account()
    require(
        c.user.verified and c.role == "Owner",
        "Only a verified owner can invite members",
    )
    require(d.role in rights and d.role != "Owner")
    deliver(
        c.db,
        d.email.lower(),
        "invite",
        dict(workspace=c.w, role=d.role, sender=c.user.id),
    )
    c.log("Invited", d.email)
    return {"ok": True}


@router.post("/team/{key}/{role}")
def change(key: str, role: str, c: Context = C):
    require(c.role == "Owner")
    m = c.get(members, key)
    require(m.role != "Owner")
    if role == "remove":
        c.db.execute(members.delete().filter_by(id=key))
        c.db.execute(sessions.delete().filter_by(user=m.user, workspace=c.w))
    else:
        require(role in rights and role != "Owner")
        c.db.execute(members.update().filter_by(id=key).values(role=role))
    c.log("Member " + role, m.user)
    return {"ok": True}


class Confirm(BaseModel):
    confirm: str


@router.post("/delete/{target}")
def delete(target: str, d: Confirm, c: Context = C):
    require(c.role == "Owner" and d.confirm == "DELETE " + target)
    if target == "workspace":
        require(len(me(c)["spaces"]) > 1, "Create a second workspace first", 409)
        c.db.execute(spaces.delete().filter_by(id=c.w))
    elif target == "account":
        for m in (
            c.db.execute(select(members).filter_by(user=c.user.id, role="Owner"))
            .mappings()
            .all()
        ):
            require(
                len(rows(c.db, members, m.workspace)) == 1,
                "Remove team members before deleting your account",
                409,
            )
            c.db.execute(spaces.delete().filter_by(id=m.workspace))
        c.db.execute(tokens.delete().filter_by(email=c.user.email))
        c.db.execute(users.delete().filter_by(id=c.user.id))
    else:
        raise HTTPException(404)
    return {"ok": True}


@router.get("/auth/session")
def probe(request: Request, db: Session = Depends(session)):
    try:
        return me(Context(request, db))
    except HTTPException as e:
        if e.status_code == 401:
            return None
        raise

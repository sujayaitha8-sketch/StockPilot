from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from db.database import getsession
from db.models import Setting
from utils.hwinfo import gethwinfo
from pydantic import BaseModel

r = APIRouter(prefix="/api/settings", tags=["settings"])


@r.get("/")
def getall(s: Session = Depends(getsession)):
    rows = s.query(Setting).all()
    return {row.key: row.val for row in rows}


class SettingIn(BaseModel):
    key: str
    val: str


@r.put("/")
def update(body: SettingIn, s: Session = Depends(getsession)):
    row = s.query(Setting).filter(Setting.key == body.key).first()
    if row:
        row.val = body.val
    else:
        s.add(Setting(key=body.key, val=body.val))
    s.commit()
    return {"ok": True}


@r.get("/hwinfo")
def hwinfo():
    return gethwinfo()

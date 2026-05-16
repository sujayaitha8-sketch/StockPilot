from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import func
from db.database import getsession
from db.models import Discard, Stock, Item
from pydantic import BaseModel
from datetime import date

r = APIRouter(prefix="/api/discards", tags=["discards"])


class DiscardIn(BaseModel):
    itemid: int
    qty: float
    reason: str = "expired"


@r.get("/")
def listrecent(limit: int = 30, s: Session = Depends(getsession)):
    rows = s.query(Discard).order_by(Discard.createdat.desc()).limit(limit).all()
    return [{
        "id": d.id,
        "itemid": d.itemid,
        "itemname": d.item.name if d.item else "",
        "qty": d.qty,
        "reason": d.reason,
        "cost": d.cost,
        "dt": str(d.dt),
    } for d in rows]


@r.get("/summary")
def summary(s: Session = Depends(getsession)):
    total = s.query(func.sum(Discard.cost)).scalar() or 0
    monthstart = date.today().replace(day=1)
    thismonth = (
        s.query(func.sum(Discard.cost))
        .filter(Discard.dt >= monthstart)
        .scalar() or 0
    )
    return {
        "totalcost": round(total, 2),
        "monthcost": round(thismonth, 2),
    }


@r.post("/")
def logdiscard(body: DiscardIn, s: Session = Depends(getsession)):
    if body.qty <= 0:
        raise HTTPException(400, "quantity must be greater than 0")
    it = s.get(Item, body.itemid)
    cost = (it.cost * body.qty) if it else 0

    d = Discard(
        itemid=body.itemid,
        qty=body.qty,
        reason=body.reason,
        cost=round(cost, 2),
    )
    s.add(d)

    # decrement stock
    st = s.query(Stock).filter(Stock.itemid == body.itemid).first()
    if st:
        st.qty = max(0, st.qty - body.qty)

    s.commit()
    return {"id": d.id, "cost": d.cost, "ok": True}

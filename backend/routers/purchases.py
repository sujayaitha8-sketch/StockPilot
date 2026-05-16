# purchases router
# logs when ordered stock physically arrives at the store
# POST /api/purchases       - log a new delivery, increments stock
# GET  /api/purchases       - full purchase history

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import desc
from db.database import getsession
from db.models import Item, Stock, Purchase
from pydantic import BaseModel
from typing import Optional, List
from datetime import date

r = APIRouter(prefix="/api/purchases", tags=["purchases"])


class PurchaseIn(BaseModel):
    itemid: int
    qty: float
    unitcost: float = 0.0
    supplier: str = ""
    note: str = ""
    dt: Optional[str] = None   # defaults to today


class PurchaseOut(BaseModel):
    id: int
    dt: str
    itemid: int
    itemname: str
    itemunit: str
    qty: float
    unitcost: float
    totalcost: float
    supplier: str
    note: str


@r.post("/", response_model=PurchaseOut)
def logpurchase(body: PurchaseIn, s: Session = Depends(getsession)):
    if body.qty <= 0:
        raise HTTPException(400, "qty must be greater than 0")

    it = s.get(Item, body.itemid)
    if not it:
        raise HTTPException(404, "item not found")

    try:
        dt = date.fromisoformat(body.dt) if body.dt else date.today()
    except ValueError:
        raise HTTPException(400, "invalid date format — use YYYY-MM-DD")

    # log the purchase
    p = Purchase(
        itemid=body.itemid,
        qty=body.qty,
        unitcost=body.unitcost,
        supplier=body.supplier,
        note=body.note,
        dt=dt,
    )
    s.add(p)

    # increment stock — this is the key operation
    st = s.query(Stock).filter(Stock.itemid == body.itemid).first()
    if st:
        st.qty = round(st.qty + body.qty, 3)
    else:
        # create stock row if it doesn't exist (shouldn't happen but safe)
        s.add(Stock(itemid=body.itemid, qty=body.qty))

    s.flush()  # get p.id before commit

    s.commit()
    s.refresh(p)

    return PurchaseOut(
        id=p.id,
        dt=str(p.dt),
        itemid=it.id,
        itemname=it.name,
        itemunit=it.unit,
        qty=p.qty,
        unitcost=p.unitcost,
        totalcost=round(p.qty * p.unitcost, 2),
        supplier=p.supplier,
        note=p.note,
    )


@r.get("/", response_model=List[PurchaseOut])
def listpurchases(limit: int = 100, s: Session = Depends(getsession)):
    rows = (
        s.query(Purchase)
        .order_by(desc(Purchase.dt), desc(Purchase.createdat))
        .limit(limit)
        .all()
    )
    return [
        PurchaseOut(
            id=p.id,
            dt=str(p.dt),
            itemid=p.item.id,
            itemname=p.item.name,
            itemunit=p.item.unit,
            qty=p.qty,
            unitcost=p.unitcost,
            totalcost=round(p.qty * p.unitcost, 2),
            supplier=p.supplier,
            note=p.note,
        )
        for p in rows
    ]


@r.delete("/{pid}")
def deletepurchase(pid: int, s: Session = Depends(getsession)):
    p = s.get(Purchase, pid)
    if not p:
        raise HTTPException(404, "purchase not found")

    # reverse the stock increment
    st = s.query(Stock).filter(Stock.itemid == p.itemid).first()
    if st:
        st.qty = max(0.0, round(st.qty - p.qty, 3))

    s.delete(p)
    s.commit()
    return {"ok": True}

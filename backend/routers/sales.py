from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import func
from db.database import getsession
from db.models import Sale, Stock
from pydantic import BaseModel
from datetime import date
from typing import Optional

r = APIRouter(prefix="/api/sales", tags=["sales"])


class SaleIn(BaseModel):
    itemid: int
    qtysold: float
    price: float
    dt: Optional[str] = None


@r.get("/")
def listtoday(s: Session = Depends(getsession)):
    today = date.today()
    sales = s.query(Sale).filter(Sale.dt == today).all()
    return [{
        "id": sl.id,
        "itemid": sl.itemid,
        "itemname": sl.item.name if sl.item else "",
        "qtysold": sl.qtysold,
        "price": sl.price,
        "dt": str(sl.dt),
    } for sl in sales]


@r.get("/day")
def listday(dt: str, s: Session = Depends(getsession)):
    """get all sales for a specific date"""
    d = date.fromisoformat(dt)
    sales = s.query(Sale).filter(Sale.dt == d).all()
    totalqty = round(sum(sl.qtysold for sl in sales), 1)
    totalrev = round(sum(sl.price * sl.qtysold for sl in sales), 2)
    return {
        "dt": dt,
        "count": len(sales),
        "totalqty": totalqty,
        "totalrev": totalrev,
        "sales": [{
            "id": sl.id,
            "itemname": sl.item.name if sl.item else "",
            "qtysold": sl.qtysold,
            "price": sl.price,
        } for sl in sales],
    }


@r.get("/monthly")
def monthly(s: Session = Depends(getsession)):
    """daily revenue aggregated, grouped by month"""
    rows = (
        s.query(Sale.dt, func.sum(Sale.price * Sale.qtysold))
        .group_by(Sale.dt)
        .order_by(Sale.dt)
        .all()
    )
    # group by month
    months = {}
    for r in rows:
        key = str(r[0])[:7]  # "2026-03"
        if key not in months:
            months[key] = []
        months[key].append({"dt": str(r[0]), "rev": round(float(r[1]), 2)})
    return months


@r.get("/summary")
def summary(s: Session = Depends(getsession)):
    today = date.today()
    sales = s.query(Sale).filter(Sale.dt == today).all()
    return {
        "count": len(sales),
        "totalqty": round(sum(sl.qtysold for sl in sales), 1),
        "totalrev": round(sum(sl.price * sl.qtysold for sl in sales), 2),
    }


@r.post("/")
def recordsale(body: SaleIn, s: Session = Depends(getsession)):
    if body.qtysold <= 0:
        raise HTTPException(400, "quantity must be greater than 0")
    dt = date.fromisoformat(body.dt) if body.dt else date.today()
    sl = Sale(itemid=body.itemid, qtysold=body.qtysold, price=body.price, dt=dt)
    s.add(sl)

    # only decrement stock for today's sales (past imports are historical)
    if dt == date.today():
        st = s.query(Stock).filter(Stock.itemid == body.itemid).first()
        if st:
            st.qty = max(0, st.qty - body.qtysold)

    s.commit()
    return {"id": sl.id, "ok": True}


@r.delete("/{saleid}")
def undosale(saleid: int, s: Session = Depends(getsession)):
    sl = s.get(Sale, saleid)
    if not sl:
        raise HTTPException(404, "sale not found")

    # only restore stock if it was a today sale
    if sl.dt == date.today():
        st = s.query(Stock).filter(Stock.itemid == sl.itemid).first()
        if st:
            st.qty += sl.qtysold

    s.delete(sl)
    s.commit()
    return {"ok": True}

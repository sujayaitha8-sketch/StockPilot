from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func
from db.database import getsession
from db.models import Item, Sale, Discard, Setting
from services.impact import calcimpact
from datetime import date

r = APIRouter(prefix="/api/dash", tags=["dashboard"])


@r.get("/")
def dashstats(s: Session = Depends(getsession)):
    today = date.today()
    dayslogged = s.query(Setting).filter(Setting.key == "dayslogged").first()
    salest   = s.query(Sale).filter(Sale.dt == today).all()
    discardst = s.query(Discard).filter(Discard.dt == today).all()
    totalqty  = s.query(func.sum(Discard.qty)).scalar() or 0

    return {
        "dayslogged":      int(dayslogged.val) if dayslogged and dayslogged.val.isdigit() else 0,
        "itemcount":       s.query(Item).count(),
        "salestoday":      round(sum(sl.qtysold for sl in salest), 1),
        "revtoday":        round(sum(sl.price * sl.qtysold for sl in salest), 2),
        "discardstoday":   round(sum(d.qty for d in discardst), 1),
        "discardcosttoday":round(sum(d.cost for d in discardst), 2),
        "totalwastecost":  round(s.query(func.sum(Discard.cost)).scalar() or 0, 2),
        "impact":          calcimpact(float(totalqty)),
    }


@r.post("/closeday")
def closeday(s: Session = Depends(getsession)):
    row = s.query(Setting).filter(Setting.key == "dayslogged").first()
    if row:
        cur = int(row.val) if row.val.isdigit() else 0
        row.val = str(cur + 1)
        s.commit()
    return {"dayslogged": int(row.val) if row and row.val.isdigit() else 0}

import asyncio
import math
import time

import pandas as pd
from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy import func
from sqlalchemy.orm import Session
from typing import List

from db.database import getsession
from db.models import Approval, Item, Sale, Setting
from ml.engine import INTEL, benchmark, predict
from services.weather import getweather, spoilagerisk

r = APIRouter(prefix="/api/plan", tags=["plan"])


class PlanIn(BaseModel):
    wastebias: float = 0.5
    buffer: float = 1.0
    days: int = 1  # horizon 1-30


@r.post("/generate")
async def generateplan(body: PlanIn, s: Session = Depends(getsession)):
    t0 = time.perf_counter()
    hz = max(1, min(30, body.days))

    items = s.query(Item).all()
    if not items:
        return {"recs": [], "error": "no items configured"}

    lat = s.query(Setting).filter(Setting.key == "lat").first()
    lng = s.query(Setting).filter(Setting.key == "lng").first()
    weather = await getweather(
        lat.val if lat and lat.val else None,
        lng.val if lng and lng.val else None,
    )

    # pre-fetch sales and approvals outside the executor
    # (SQLAlchemy sessions are not thread-safe — load all data before executor)
    itemdata = []
    for it in items:
        stock = float(it.stock.qty) if it.stock else 0.0
        sales = (
            s.query(Sale.dt, func.sum(Sale.qtysold).label("qtysold"))
            .filter(Sale.itemid == it.id)
            .group_by(Sale.dt)
            .order_by(Sale.dt)
            .all()
        )
        recent = (
            s.query(Approval)
            .filter(Approval.itemid == it.id)
            .order_by(Approval.dt.desc())
            .limit(3)
            .all()
        )
        itemdata.append({
            "it": it,
            "stock": stock,
            "salesdf": pd.DataFrame(sales, columns=["dt", "qtysold"]),
            "ndays": len(sales),
            "ownerbias": (
                sum(a.appqty - a.recqty for a in recent) / len(recent)
                if recent else 0.0
            ),
        })

    def buildplan():
        out = []
        for d in itemdata:
            it      = d["it"]
            stock   = d["stock"]
            salesdf = d["salesdf"]
            ndays   = d["ndays"]

            fc = predict(it.name, salesdf, ndays)

            dailyfc = fc.value
            adj = []

            if spoilagerisk(weather, it.shelfdays):
                dailyfc *= 0.85
                adj.append("spoilage risk -15%")

            dailyfc *= body.buffer
            if body.buffer > 1.0:
                adj.append(f"buffer +{int((body.buffer - 1) * 100)}%")

            if body.wastebias > 0.6:
                dailyfc *= 0.9
                adj.append("waste priority -10%")
            elif body.wastebias < 0.4:
                dailyfc *= 1.1
                adj.append("stockout priority +10%")

            ownerbias = d["ownerbias"]
            if abs(ownerbias) > 0.5:
                dailyfc += ownerbias
                sign = "+" if ownerbias > 0 else ""
                adj.append(f"learned from owner: {sign}{round(ownerbias, 1)}")

            dailyfc = max(0.0, dailyfc)

            totaldemand    = round(dailyfc * hz, 1)
            totalrangelow  = round(fc.rangelow * hz, 1)
            totalrangehigh = round(fc.rangehigh * hz, 1)
            daysrem        = float(round(stock / max(dailyfc, 0.1), 1))
            orderqty       = int(math.ceil(max(0, totaldemand - stock)))
            discount       = bool(stock > (2 * totaldemand) and it.shelfdays <= 5)

            exp = f"you have {stock} {it.unit} of {it.name}. "
            exp += (
                f"demand over {hz} day{'s' if hz > 1 else ''}: "
                f"{totaldemand} (range {totalrangelow}–{totalrangehigh}). "
            )
            if daysrem < 1:
                exp += "stock runs out today. "
            elif daysrem < hz:
                exp += f"stock runs out in ~{daysrem}d, within your {hz}-day window. "
            else:
                exp += f"stock covers your full {hz}-day window. "
            if discount:
                exp += "consider a discount to reduce waste."

            out.append({
                "itemid":       it.id,
                "name":         it.name,
                "unit":         it.unit,
                "stock":        float(stock),
                "dailyforecast":float(round(dailyfc, 1)),
                "totaldemand":  float(totaldemand),
                "rangelow":     float(totalrangelow),
                "rangehigh":    float(totalrangehigh),
                "daysrem":      float(daysrem),
                "orderqty":     int(orderqty),
                "discount":     bool(discount),
                "confidence":   str(fc.confidence),
                "method":       str(fc.method),
                "adjustments":  adj,
                "explanation":  exp,
            })

        out.sort(key=lambda x: x["daysrem"])
        return out

    loop = asyncio.get_running_loop()
    recs = await loop.run_in_executor(None, buildplan)
    elapsed = round(time.perf_counter() - t0, 3)

    return {
        "recs":      recs,
        "weather":   weather,
        "elapsed":   float(elapsed),
        "intel":     bool(INTEL),
        "itemcount": len(recs),
        "horizon":   int(hz),
    }


class ApprovalIn(BaseModel):
    itemid: int
    recqty: float
    appqty: float
    reason: str = ""


@r.post("/approve")
def approveplan(approvals: List[ApprovalIn], s: Session = Depends(getsession)):
    for a in approvals:
        s.add(Approval(
            itemid=a.itemid,
            recqty=a.recqty,
            appqty=a.appqty,
            reason=a.reason,
        ))
    s.commit()
    return {"ok": True, "count": len(approvals)}


@r.get("/benchmark")
def runbenchmark(s: Session = Depends(getsession)):
    sales = (
        s.query(Sale.dt, func.sum(Sale.qtysold).label("qtysold"))
        .group_by(Sale.dt)
        .order_by(Sale.dt)
        .all()
    )
    if len(sales) < 14:
        return {"error": "need 14+ days of data for benchmark"}
    salesdf = pd.DataFrame(sales, columns=["dt", "qtysold"])
    result = benchmark(salesdf)
    return result or {"error": "benchmark failed"}

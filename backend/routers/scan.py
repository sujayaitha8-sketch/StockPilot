# receipt scan router
# POST /api/scan/receipt?mode=local   -> rapidocr (offline, ~1-3s on intel cpu)
# POST /api/scan/receipt?mode=cloud   -> gemini flash vision (internet required)
# POST /api/scan/import               -> save confirmed rows, adjust stock

from fastapi import APIRouter, Depends, UploadFile, File, HTTPException, Query
from sqlalchemy.orm import Session
from db.database import getsession
from db.models import Item, Sale, Stock
from ml.ocr import runocr
from pydantic import BaseModel
from typing import List, Optional
from datetime import date

r = APIRouter(prefix="/api/scan", tags=["scan"])

maxbytes = 10 * 1024 * 1024  # 10 mb
oktypes = {"image/jpeg", "image/jpg", "image/png", "image/webp"}


@r.post("/receipt")
async def scanreceipt(
    file: UploadFile = File(...),
    mode: str = Query("local", pattern="^(local|cloud)$"),
    s: Session = Depends(getsession)
):
    ct = (file.content_type or "").lower().split(";")[0].strip()
    if ct not in oktypes:
        raise HTTPException(415, "use jpeg, png, or webp")

    data = await file.read()
    if not data:
        raise HTTPException(400, "empty file")
    if len(data) > maxbytes:
        raise HTTPException(413, "file too large - max 10mb")

    items = s.query(Item).all()
    if not items:
        raise HTTPException(422, "no items in catalog - set up store items first")

    try:
        result = runocr(data, items, mode=mode)
    except RuntimeError as e:
        raise HTTPException(500, str(e))
    except Exception as e:
        raise HTTPException(500, f"scan failed: {str(e)[:120]}")

    return {"ok": True, **result}


class SaleRow(BaseModel):
    itemid: int
    qty: float
    price: float


class ScanImport(BaseModel):
    dt: Optional[str] = None
    rows: List[SaleRow]
    # metrics logged for analysis
    scanms: Optional[int] = None
    corrections: Optional[int] = None
    provider: Optional[str] = None


@r.post("/import")
def scanimport(body: ScanImport, s: Session = Depends(getsession)):
    try:
        dt = date.fromisoformat(body.dt) if body.dt else date.today()
    except ValueError:
        raise HTTPException(400, "invalid date format")

    istoday = dt == date.today()
    added = 0

    for row in body.rows:
        if row.qty <= 0:
            continue
        it = s.get(Item, row.itemid)
        if not it:
            continue

        s.add(Sale(itemid=row.itemid, qtysold=row.qty, price=row.price, dt=dt))

        if istoday:
            st = s.query(Stock).filter(Stock.itemid == row.itemid).first()
            if st:
                st.qty = max(0.0, st.qty - row.qty)

        added += 1

    s.commit()
    return {
        "ok": True,
        "added": added,
        "dt": str(dt),
        "provider": body.provider or "local",
        "scanms": body.scanms,
        "corrections": body.corrections,
    }

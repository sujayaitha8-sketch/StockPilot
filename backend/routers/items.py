from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from db.database import getsession
from db.models import Item, Stock
from pydantic import BaseModel

r = APIRouter(prefix="/api/items", tags=["items"])


class ItemIn(BaseModel):
    name: str
    unit: str = "kg"
    shelfdays: int = 7
    cost: float = 0
    qty: float = 0


class ItemOut(BaseModel):
    id: int
    name: str
    unit: str
    shelfdays: int
    cost: float
    isdefault: bool
    qty: float


def validate(body: ItemIn):
    if not body.name.strip():
        raise HTTPException(400, "name cannot be empty")
    if body.cost < 0:
        raise HTTPException(400, "cost cannot be negative")
    if body.qty < 0:
        raise HTTPException(400, "quantity cannot be negative")
    if body.shelfdays < 1:
        raise HTTPException(400, "shelf days must be at least 1")


@r.get("/")
def listall(s: Session = Depends(getsession)):
    items = s.query(Item).all()
    out = []
    for it in items:
        qty = it.stock.qty if it.stock else 0
        out.append(ItemOut(
            id=it.id, name=it.name, unit=it.unit,
            shelfdays=it.shelfdays, cost=it.cost,
            isdefault=it.isdefault, qty=qty
        ))
    return out


@r.post("/")
def additem(body: ItemIn, s: Session = Depends(getsession)):
    validate(body)
    it = Item(name=body.name.strip(), unit=body.unit,
              shelfdays=body.shelfdays, cost=body.cost)
    s.add(it)
    s.flush()
    s.add(Stock(itemid=it.id, qty=body.qty))
    s.commit()
    return {"id": it.id, "name": it.name}


@r.patch("/{itemid}")
def updateitem(itemid: int, body: ItemIn, s: Session = Depends(getsession)):
    validate(body)
    it = s.get(Item, itemid)
    if not it:
        raise HTTPException(404, "item not found")
    it.name = body.name.strip()
    it.unit = body.unit
    it.shelfdays = body.shelfdays
    it.cost = body.cost
    if it.stock:
        it.stock.qty = max(0, body.qty)
    s.commit()
    return {"id": it.id, "ok": True}


@r.delete("/{itemid}")
def deleteitem(itemid: int, s: Session = Depends(getsession)):
    it = s.get(Item, itemid)
    if not it:
        raise HTTPException(404, "item not found")
    if it.isdefault:
        raise HTTPException(400, "cannot delete default item")
    s.delete(it)
    s.commit()
    return {"ok": True}


@r.post("/defaults")
def seeddefaults(s: Session = Depends(getsession)):
    defaults = [
        ("Milk 500ml", "pack", 3, 25),
        ("Milk 1L",    "pack", 3, 50),
        ("Bread",      "loaf", 3, 35),
        ("Eggs 12pc",  "tray", 10, 70),
        ("Rice 1kg",   "kg",  180, 55),
        ("Potatoes",   "kg",   14, 30),
        ("Tomatoes",   "kg",    5, 40),
        ("Onions",     "kg",   21, 35),
        ("Bananas",    "dozen", 4, 50),
        ("Apples",     "kg",   10, 120),
        ("Spinach",    "bunch", 2, 20),
        ("Carrots",    "kg",   10, 40),
        ("Cucumber",   "kg",    5, 30),
        ("Yogurt",     "cup",   7, 25),
        ("Paneer",     "pack",  5, 80),
    ]
    added = 0
    for name, unit, shelf, cost in defaults:
        if not s.query(Item).filter(Item.name == name).first():
            it = Item(name=name, unit=unit, shelfdays=shelf,
                      cost=cost, isdefault=True)
            s.add(it)
            s.flush()
            s.add(Stock(itemid=it.id, qty=0))
            added += 1
    s.commit()
    return {"added": added}

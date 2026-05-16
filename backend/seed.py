"""
seed.py — generates 45 days of realistic test data for stockpilot.
run: python seed.py   (from the backend/ directory)
wipes and recreates stockpilot.db each run.
"""

import sys, random
from datetime import date, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DBPATH = ROOT / "stockpilot.db"
sys.path.insert(0, str(ROOT))

from db.database import initdb, getsession
from db.models import Item, Stock, Sale, Discard, Purchase, Approval, Setting

random.seed(42)

# wipe existing db
if DBPATH.exists():
    DBPATH.unlink()
    print(f"wiped: {DBPATH}")

# init fresh db — this creates tables and inserts default settings
initdb()
s = next(getsession())

# update settings in-place (initdb already inserted defaults with some of these keys)
updates = {
    "storename":   "Raju General Store",
    "currency":    "INR",
    "country":     "India",
    "lat":         "28.6139",
    "lng":         "77.2090",
    "dayslogged":  "45",
    "setupdone":   "true",
}
for k, v in updates.items():
    row = s.query(Setting).filter(Setting.key == k).first()
    if row:
        row.val = v
    else:
        s.add(Setting(key=k, val=v))
s.flush()

# item catalog: (name, unit, shelfdays, cost)
catalog = [
    ("Tomatoes",    "kg",  4,   30),
    ("Onions",      "kg",  14,  20),
    ("Potatoes",    "kg",  21,  25),
    ("Bread",       "pcs", 3,   35),
    ("Milk",        "L",   2,   60),
    ("Eggs",        "pcs", 10,  7),
    ("Rice",        "kg",  180, 55),
    ("Cooking Oil", "L",   365, 110),
    ("Bananas",     "kg",  5,   40),
    ("Spinach",     "kg",  3,   45),
]

items = []
for name, unit, shelf, cost in catalog:
    it = Item(name=name, unit=unit, shelfdays=shelf, cost=cost)
    s.add(it)
    s.flush()
    items.append(it)

# daily demand profile per item (mean, std)
demand = {
    "Tomatoes":    (4.2, 1.1),
    "Onions":      (3.1, 0.8),
    "Potatoes":    (2.8, 0.9),
    "Bread":       (9.0, 2.5),
    "Milk":        (8.5, 2.0),
    "Eggs":        (18.0, 4.0),
    "Rice":        (5.5, 1.2),
    "Cooking Oil": (1.8, 0.5),
    "Bananas":     (3.5, 1.0),
    "Spinach":     (2.2, 0.8),
}

today = date.today()
start = today - timedelta(days=44)

# 45 days of sales
for dayoff in range(45):
    dt = start + timedelta(days=dayoff)
    dow = dt.weekday()
    daymult = 1.25 if dow >= 5 else (0.85 if dow == 0 else 1.0)
    for it in items:
        mu, sig = demand[it.name]
        qty = round(max(0.1, random.gauss(mu * daymult, sig)), 1)
        price = round(it.cost * random.uniform(1.30, 1.50), 2)
        s.add(Sale(itemid=it.id, qtysold=qty, price=price, dt=dt))

# 13 discard events on perishables
perishable = [i for i in items if i.shelfdays <= 5]
reasons = ["expired", "damaged", "over-ordered", "expired"]
for _ in range(13):
    it = random.choice(perishable)
    dt = start + timedelta(days=random.randint(3, 44))
    qty = round(random.uniform(0.2, 1.5), 1)
    s.add(Discard(
        itemid=it.id, qty=qty,
        reason=random.choice(reasons),
        cost=round(qty * it.cost, 2), dt=dt
    ))

# weekly purchase / restocking events
suppliers = ["City Mandi", "Sharma Wholesale", "Direct Farm"]
for it in items:
    for weekoff in range(0, 45, 7):
        dt = start + timedelta(days=weekoff + random.randint(0, 2))
        qty = round(random.uniform(15, 40), 1)
        s.add(Purchase(
            itemid=it.id, qty=qty,
            unitcost=it.cost,
            supplier=random.choice(suppliers), dt=dt
        ))

# approval history — proves human-in-loop learning
for it in items:
    for _ in range(3):
        dt = start + timedelta(days=random.randint(10, 44))
        recqty = round(random.uniform(5, 20), 1)
        appqty = round(recqty * random.uniform(0.85, 1.15), 1)
        reason = "" if abs(appqty - recqty) < 1 else "manual override"
        s.add(Approval(
            itemid=it.id, recqty=recqty,
            appqty=appqty, reason=reason, dt=dt
        ))

# current stock — spinach intentionally low to trigger urgent restock
stocklevels = {
    "Tomatoes":    6.0,
    "Onions":      12.0,
    "Potatoes":    18.0,
    "Bread":       5.0,
    "Milk":        10.0,
    "Eggs":        24.0,
    "Rice":        30.0,
    "Cooking Oil": 8.0,
    "Bananas":     4.5,
    "Spinach":     1.5,
}
for it in items:
    s.add(Stock(itemid=it.id, qty=stocklevels.get(it.name, 10.0)))

s.commit()
s.close()
print(f"seed complete: {len(items)} items, 45 days of sales, 13 discards, purchases + approvals")
print(f"db: {DBPATH}")

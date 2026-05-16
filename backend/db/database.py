from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker
from db.models import Base, Setting
import os

defaultdb = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "stockpilot.db"))
dbpath = os.environ.get("STOCKPILOT_DB", defaultdb)
os.makedirs(os.path.dirname(dbpath), exist_ok=True)
engine = create_engine(f"sqlite:///{dbpath}", echo=False)

@event.listens_for(engine, "connect")
def enablefk(dbapi_conn, rec):
    cursor = dbapi_conn.cursor()
    cursor.execute("PRAGMA foreign_keys=ON")
    cursor.close()


Session = sessionmaker(bind=engine)


def initdb():
    Base.metadata.create_all(engine)
    s = Session()
    if s.query(Setting).count() == 0:
        defaults = {
            "storename":  "My Store",
            "country":    "India",
            "city":       "",
            "currency":   "INR",
            "lat":        "",
            "lng":        "",
            "peaktime":   "morning",
            "dayslogged": "0",
            "setupdone":  "false",
        }
        for k, v in defaults.items():
            s.add(Setting(key=k, val=v))
        s.commit()
    s.close()


def getsession():
    s = Session()
    try:
        yield s
    except Exception:
        s.rollback()
        raise
    finally:
        s.close()

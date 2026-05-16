from sqlalchemy import Column, Integer, Float, String, Boolean, DateTime, ForeignKey, Date
from sqlalchemy.orm import declarative_base, relationship
from datetime import datetime, date, timezone

Base = declarative_base()


def utcnow():
    return datetime.now(timezone.utc)


class Item(Base):
    __tablename__ = "items"

    id = Column(Integer, primary_key=True)
    name = Column(String, nullable=False)
    unit = Column(String, default="kg")
    shelfdays = Column(Integer, default=7)
    cost = Column(Float, default=0)
    isdefault = Column(Boolean, default=False)
    createdat = Column(DateTime, default=utcnow)

    stock = relationship("Stock", back_populates="item", uselist=False, cascade="all, delete-orphan")
    sales = relationship("Sale", back_populates="item", cascade="all, delete-orphan")
    discards = relationship("Discard", back_populates="item", cascade="all, delete-orphan")
    approvals = relationship("Approval", back_populates="item", cascade="all, delete-orphan")
    purchases = relationship("Purchase", back_populates="item", cascade="all, delete-orphan")


class Stock(Base):
    __tablename__ = "stock"

    id = Column(Integer, primary_key=True)
    itemid = Column(Integer, ForeignKey("items.id", ondelete="CASCADE"), unique=True)
    qty = Column(Float, default=0)
    updatedat = Column(DateTime, default=utcnow, onupdate=utcnow)

    item = relationship("Item", back_populates="stock")


class Sale(Base):
    __tablename__ = "sales"

    id = Column(Integer, primary_key=True)
    dt = Column(Date, default=date.today)
    itemid = Column(Integer, ForeignKey("items.id", ondelete="CASCADE"))
    qtysold = Column(Float, nullable=False)
    price = Column(Float, nullable=False)
    createdat = Column(DateTime, default=utcnow)

    item = relationship("Item", back_populates="sales")


class Discard(Base):
    __tablename__ = "discards"

    id = Column(Integer, primary_key=True)
    dt = Column(Date, default=date.today)
    itemid = Column(Integer, ForeignKey("items.id", ondelete="CASCADE"))
    qty = Column(Float, nullable=False)
    reason = Column(String, default="expired")
    cost = Column(Float, default=0)
    createdat = Column(DateTime, default=utcnow)

    item = relationship("Item", back_populates="discards")


class Approval(Base):
    __tablename__ = "approvals"

    id = Column(Integer, primary_key=True)
    dt = Column(Date, default=date.today)
    itemid = Column(Integer, ForeignKey("items.id", ondelete="CASCADE"))
    recqty = Column(Float, nullable=False)
    appqty = Column(Float, nullable=False)
    reason = Column(String, default="")
    createdat = Column(DateTime, default=utcnow)

    item = relationship("Item", back_populates="approvals")


class Setting(Base):
    __tablename__ = "settings"

    id = Column(Integer, primary_key=True)
    key = Column(String, unique=True, nullable=False)
    val = Column(String, default="")


class Purchase(Base):
    __tablename__ = "purchases"

    id = Column(Integer, primary_key=True)
    dt = Column(Date, default=date.today)
    itemid = Column(Integer, ForeignKey("items.id", ondelete="CASCADE"))
    qty = Column(Float, nullable=False)       # quantity received
    unitcost = Column(Float, default=0)       # cost per unit paid to supplier
    supplier = Column(String, default="")    # optional supplier name
    note = Column(String, default="")
    createdat = Column(DateTime, default=utcnow)

    item = relationship("Item", back_populates="purchases")

import os
import sys
from contextlib import asynccontextmanager

# add backend to path
sys.path.insert(0, os.path.dirname(__file__))

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse, JSONResponse
from db.database import initdb
from routers import items, sales, discards, plan, settings, dash, scan, purchases


@asynccontextmanager
async def lifespan(app):
    initdb()
    print("stockpilot v2 ready")
    yield

app = FastAPI(title="StockPilot", version="2.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

# register api routes
app.include_router(items.r)
app.include_router(sales.r)
app.include_router(discards.r)
app.include_router(purchases.r)
app.include_router(plan.r)
app.include_router(settings.r)
app.include_router(dash.r)
app.include_router(scan.r)

# serve react build if it exists
distpath = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "frontend", "dist"))
if os.path.isdir(distpath):
    assetspath = os.path.join(distpath, "assets")
    if os.path.isdir(assetspath):
        app.mount("/assets", StaticFiles(directory=assetspath), name="assets")

    @app.get("/{path:path}")
    async def servespa(path: str):
        # don't intercept api routes
        if path.startswith("api/"):
            return JSONResponse({"error": "not found"}, status_code=404)
        filepath = os.path.join(distpath, path)
        if os.path.isfile(filepath):
            return FileResponse(filepath)
        return FileResponse(os.path.join(distpath, "index.html"))


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)

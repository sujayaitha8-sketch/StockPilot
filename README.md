# StockPilot ZeroWaste

**Offline AI Inventory Assistant for Small Food Vendors**

StockPilot ZW is an offline-first AI inventory assistant for small grocery and produce stores. It helps a shop owner track stock, scan receipts, forecast demand, approve purchase quantities, and measure food waste impact.

The project was built for the Intel AI Global Impact Festival 2026. The goal is simple: give small retailers a practical forecasting tool that large chains already have, without requiring a GPU, cloud database, or enterprise software in order to reduce one of their biggest yet overlooked issues, Food waste.

Live demo:

```text
https://stockpilot-68n5.onrender.com
```

Note: the Render demo runs on Render cloud hardware. Intel hardware detection and Intel acceleration benchmarks should be shown from a local Intel machine.

## Problem

Small food retailers often decide what to buy using memory, notebooks, or guesswork. That creates two losses:

- overbuying, which causes spoilage and wasted money
- underbuying, which causes stockouts and missed sales

StockPilot turns daily sales and stock history into a purchase plan that the owner can review and override.

## Core Workflow

1. Set up store items and current stock.
2. Record sales manually or by scanning a receipt.
3. Generate an AI purchase plan for the next 1 to 30 days.
4. Review the recommendation, edit quantities, and approve the plan.
5. Track waste, deliveries, revenue, and impact over time.

The app never places an order automatically. The owner stays in control.

## Features

- Inventory catalog with item name, unit, shelf life, cost, and stock level
- Daily sales logging with undo support
- Receipt scanning with local OCR and review before import
- Stock received page for supplier deliveries
- Discard logging with waste cost calculation
- AI plan with urgency sorting, demand range, confidence, and explanation
- Human-in-the-loop learning from owner overrides
- Weather-aware spoilage adjustment for short-shelf-life items
- Impact report with waste cost, CO2 equivalent, meals equivalent, and revenue trend
- Settings for store name, country, currency, location, and peak sales time
- Technical results page for Intel pipeline and benchmark evidence

## AI Pipeline

StockPilot uses a staged AI pipeline designed to run on standard CPU hardware:

1. Receipt preprocessing: OpenCV image processing
2. Receipt OCR: RapidOCR through ONNX Runtime
3. Forecast training: scikit-learn RandomForestRegressor with Intel Extension for Scikit-learn
4. Forecast inference: OpenVINO export and runtime fallback to scikit-learn if needed

Forecasting strategy:

- fewer than 3 days of data: category prior
- 3 to 13 days of data: rolling average
- 14 or more days of data: random forest model using lag, rolling, and calendar features

Each plan item reports the method used, so the owner can see whether a recommendation is based on defaults, rolling averages, or trained model inference.

## Responsible AI

StockPilot is designed around owner control and transparent recommendations:

- no order is placed without approval
- receipt scans are reviewed before saving
- forecast method and confidence are visible
- owner overrides are logged and used as feedback
- local mode works without cloud OCR
- no customer demographic data is collected
- store data is stored in SQLite for simple local deployment

## Tech Stack

Backend:

- FastAPI
- SQLAlchemy
- SQLite
- pandas
- scikit-learn
- scikit-learn-intelex
- OpenVINO
- ONNX Runtime
- RapidOCR
- OpenCV

Frontend:

- React
- TypeScript
- Vite
- Tailwind CSS
- TanStack Query
- Recharts
- Framer Motion

Deployment:

- Render web service
- persistent SQLite path through `STOCKPILOT_DB`
- React build served by FastAPI in production

## Local Setup

Use Python 3.12. Python 3.14 is too new for this dependency set and may force packages such as pandas to build from source.

### 1. Backend

From the project root:

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r backend\requirements.txt
```

Create demo data:

```powershell
cd backend
python seed.py
```

Start the backend:

```powershell
python main.py
```

Backend runs at:

```text
http://localhost:8000
```

### 2. Frontend

Open a second terminal:

```powershell
cd frontend
npm install
npm run dev
```

Frontend runs at:

```text
http://localhost:3000
```

## Demo Data

`backend/seed.py` creates:

- 10 grocery items
- 45 days of sales
- discard events
- purchase history
- approval history
- current stock levels

`seed.py` deletes and recreates the local SQLite database. Use it for local testing only. Do not run it as a production start command.

## Render Deployment

This repository includes `render.yaml`.

Build command:

```bash
cd frontend && npm ci && npm run build && cd ../backend && pip install -r requirements.txt
```

Start command:

```bash
cd backend && uvicorn main:app --host 0.0.0.0 --port $PORT
```

Recommended environment variables:

```text
PYTHON_VERSION=3.12.10
STOCKPILOT_DB=/opt/render/project/src/backend/data/stockpilot.db
```

For persistent data on Render, use a paid instance with a disk mounted at:

```text
/opt/render/project/src/backend/data
```

Render Free can host the app, but it does not provide persistent disks. Use the Free deployment as a live prototype link, not as the main long-term database.

## Useful URLs

Local frontend:

```text
http://localhost:3000
```

Local backend:

```text
http://localhost:8000
```

Backend health check by API behavior:

```text
http://localhost:8000/api/dash/
```

Live prototype:

```text
https://stockpilot-68n5.onrender.com
```

## Suggested Demo Path

1. Open Dashboard.
2. Go to AI Plan.
3. Generate a 7-day plan.
4. Expand an urgent item and show the explanation.
5. Override one quantity and approve the plan.
6. Go to Scan Receipt and upload a receipt image.
7. Review the extracted rows and confirm import.
8. Open Impact Report.
9. Mention the live Render URL as deployment proof.

Use the local Intel machine for benchmark and hardware proof. Use Render for accessibility and deployment proof.

## Project Status

StockPilot is a working prototype. The current version is intended for competition demonstration, validation with small store owners, and further pilot testing. A production version should simplify the owner interface, improve mobile responsiveness, add stronger authentication, and use a managed database for multi-store deployment.

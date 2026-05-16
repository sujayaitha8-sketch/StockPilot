# receipt ocr engine - hybrid local/cloud architecture
#
# local mode  (default, offline):
#   opencv (intel ipp) preprocessing
#   -> rapidocr via onnx runtime (uses intel mkldnn/onednn on intel cpu)
#   -> spatial line reconstruction + catalog fuzzy match
#   ~1-3s on intel core i5, 50-80mb, fully offline
#
# cloud mode  (optional, needs internet + gemini api key):
#   opencv (intel ipp) preprocessing
#   -> gemini flash vision -> structured json
#   -> catalog fuzzy match
#
# intel pipeline stages:
#   1. opencv/ipp  - image preprocessing
#   2. onnxruntime/mkldnn  - rapidocr text detection + recognition
#   3. sklearnex  - demand forecast feature engineering
#   4. openvino  - demand forecast inference

import numpy as np
import re
import cv2
import time
import json
import os
import base64

_rapidreader = None


def getrapid():
    global _rapidreader
    if _rapidreader is None:
        from rapidocr_onnxruntime import RapidOCR
        _rapidreader = RapidOCR()
    return _rapidreader


def preprocess(imgbytes, maxdim=1600):
    """
    opencv preprocessing pipeline (uses intel ipp acceleration on intel cpus)
    1. decode jpeg/png
    2. resize: cap at maxdim px longest side
    3. grayscale
    4. clahe: adaptive contrast (fixes uneven phone lighting)
    5. denoise: fast non-local means (removes camera noise)
    """
    arr = np.frombuffer(imgbytes, dtype=np.uint8)
    img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if img is None:
        return None, None

    h, w = img.shape[:2]
    if max(h, w) > maxdim:
        scale = maxdim / max(h, w)
        img = cv2.resize(img, (int(w * scale), int(h * scale)),
                         interpolation=cv2.INTER_AREA)

    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    c = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8))
    enhanced = c.apply(gray)
    clean = cv2.fastNlMeansDenoising(enhanced, h=10)

    _, buf = cv2.imencode('.jpg', img, [cv2.IMWRITE_JPEG_QUALITY, 92])
    return clean, buf.tobytes()


def localocr(imgbytes):
    """
    runs rapidocr on preprocessed grayscale image.
    preserves bounding box coordinates to reconstruct full receipt lines
    before parsing — so word fragments are grouped spatially, not treated
    as individual items.
    """
    t0 = time.perf_counter()
    gray, _ = preprocess(imgbytes)
    if gray is None:
        return [], [], 0

    reader = getrapid()
    result, _ = reader(gray)
    scanms = round((time.perf_counter() - t0) * 1000)

    if not result:
        return [], [], scanms

    lines = buildlines(result, gray.shape[0])
    return lines, [line[0] for line in lines], scanms


def boxpos(box):
    """extract y centroid and x left edge from rapidocr bbox"""
    try:
        ycenter = (float(box[0][1]) + float(box[2][1])) / 2
        xleft = min(float(box[0][0]), float(box[3][0]))
        return ycenter, xleft
    except (TypeError, ValueError, IndexError):
        return None


def buildlines(result, imgheight):
    """
    group rapidocr detections into logical receipt lines using y-coordinate
    proximity, then sort each group left-to-right by x position.
    gap threshold is 1.2% of image height — tuned for standard receipts.
    """
    ygap = imgheight * 0.012
    detections = []

    for row in result:
        if not row or len(row) < 3:
            continue
        pos = boxpos(row[0])
        text = str(row[1]).strip()
        if pos is None or not text:
            continue
        ycenter, xleft = pos
        detections.append({
            "text": text,
            "conf": float(row[2]),
            "ycenter": ycenter,
            "xleft": xleft,
        })

    detections.sort(key=lambda d: d["ycenter"])
    linegroups = []
    lasty = None

    for det in detections:
        if lasty is None or abs(det["ycenter"] - lasty) > ygap:
            linegroups.append([det])
        else:
            linegroups[-1].append(det)
        lasty = det["ycenter"]

    lines = []
    for group in linegroups:
        group.sort(key=lambda d: d["xleft"])
        text = " ".join(d["text"] for d in group).strip()
        conf = sum(d["conf"] for d in group) / len(group)
        if text:
            lines.append((text, conf))
    return lines


def cloudocr(imgbytes):
    """
    sends receipt image to gemini flash vision api.
    requires GEMINI_API_KEY env var and internet connection.
    """
    import urllib.request
    import urllib.error

    apikey = os.environ.get("GEMINI_API_KEY", "")
    if not apikey:
        raise RuntimeError("GEMINI_API_KEY not set - cannot use cloud mode")

    t0 = time.perf_counter()
    _, jpegbytes = preprocess(imgbytes)
    if jpegbytes is None:
        return [], [], 0

    b64 = base64.b64encode(jpegbytes).decode()

    prompt = (
        "Analyze this receipt or bill from a small grocery store. "
        "Extract every product line item. Return ONLY a valid JSON array:\n"
        '[{"name": "item name as written", "qty": 1.0, "price": 40.0}, ...]\n\n'
        "Rules:\n"
        "- qty: quantity sold (float, default 1.0 if not shown)\n"
        "- price: unit price (float, 0.0 if not visible)\n"
        "- strip currency symbols from price\n"
        "- skip total lines, tax, store name, date, receipt number\n"
        "- if no items found return: []\n"
        "Return ONLY the JSON array. No markdown. No explanation."
    )

    payload = json.dumps({
        "contents": [{"parts": [
            {"text": prompt},
            {"inline_data": {"mime_type": "image/jpeg", "data": b64}}
        ]}],
        "generationConfig": {"temperature": 0.1, "maxOutputTokens": 1024}
    }).encode()

    url = (
        "https://generativelanguage.googleapis.com/v1beta/models/"
        f"gemini-2.0-flash:generateContent?key={apikey}"
    )
    req = urllib.request.Request(
        url, data=payload, headers={"Content-Type": "application/json"}
    )

    try:
        with urllib.request.urlopen(req, timeout=20) as resp:
            result = json.loads(resp.read())
    except urllib.error.HTTPError as e:
        body = e.read().decode()[:200]
        raise RuntimeError(f"gemini api error {e.code}: {body}")

    scanms = round((time.perf_counter() - t0) * 1000)

    text = result["candidates"][0]["content"]["parts"][0]["text"].strip()
    text = re.sub(r"^```(?:json)?\s*", "", text, flags=re.MULTILINE)
    text = re.sub(r"\s*```$", "", text, flags=re.MULTILINE).strip()

    try:
        items = json.loads(text)
    except json.JSONDecodeError:
        m = re.search(r'\[.*\]', text, re.DOTALL)
        items = json.loads(m.group()) if m else []

    if not isinstance(items, list):
        items = []

    rawlines = [str(r.get("name", "")) for r in items if r.get("name")]
    return items, rawlines, scanms


numre = re.compile(
    r"(?:[\u20b9\$\u00a5\u20ac\u00a3]|rs\.?|inr\s*)?(\d+(?:\.\d{1,2})?)",
    re.IGNORECASE
)
fullnumre = re.compile(
    r"(?:[\u20b9\$\u00a5\u20ac\u00a3]|rs\.?|inr\s*)?\d+(?:\.\d{1,2})?",
    re.IGNORECASE
)
tokenre = re.compile(
    r"(?:[\u20b9\$\u00a5\u20ac\u00a3]|rs\.?|inr\s*)?\d+(?:\.\d{1,2})?|[a-zA-Z]+",
    re.IGNORECASE
)
wordre = re.compile(r"[a-zA-Z]+")
unitwords = {
    "kg", "l", "ltr", "litre", "pcs", "pc", "piece", "g", "gm",
    "gram", "ml", "dozen", "dz", "pack", "pkt",
}


def buildcatalog(items):
    catalog = {}
    wordmap = {}
    for it in items:
        n = it.name.lower()
        catalog[n] = it
        for w in wordre.findall(n):
            if len(w) > 2:
                wordmap.setdefault(w, []).append(it)
    return catalog, wordmap


def matchline(text, catalog, wordmap):
    """fuzzy match text against catalog — exact, substring, word, partial"""
    tl = text.lower()
    for name, it in catalog.items():
        if name in tl or tl in name:
            return it
    for w in wordre.findall(tl):
        if w in wordmap:
            return wordmap[w][0]
    for w in wordre.findall(tl):
        if len(w) <= 3:
            continue
        for part, its in wordmap.items():
            if len(part) <= 3:
                continue
            if w in part or part in w:
                return its[0]
    return None


def skipline(text):
    """return true for non-item lines: headers, totals, dates, tax lines"""
    low = text.lower().strip()
    tight = re.sub(r"\s+", "", low)
    if len(tight) < 2:
        return True
    if re.search(r"\b\d{1,2}[-/]\d{1,2}[-/]\d{2,4}\b", low):
        return True
    if re.search(r"\b\d{4}[-/]\d{1,2}[-/]\d{1,2}\b", low):
        return True
    if "#" in low:
        return True
    groups = (
        ("bill", "receipt", "invoice", "tel", "phone", "mobile", "mob"),
        ("cash", "card", "upi", "payment", "paid"),
        ("total", "subtotal", "grand total", "amount"),
        ("gst", "vat", "tax", "cgst", "sgst"),
        ("thank", "thanks"),
    )
    for group in groups:
        if any(term in low for term in group):
            return True
    letters = "".join(wordre.findall(text))
    if letters and not re.search(r"\d", text) and letters == letters.upper():
        return True
    return False


def splitnums(text):
    """
    separate item name tokens from number tokens in a reconstructed line.
    name = leftmost alphabetic tokens before first number.
    nums = all number tokens in order (qty, unit price, total).
    unitseen = whether a unit word was adjacent to first number.
    """
    tokens = tokenre.findall(text)
    nums = []
    words = []
    seen = False
    unitseen = False

    for token in tokens:
        clean = token.strip()
        if fullnumre.fullmatch(clean):
            found = numre.search(clean)
            if found:
                nums.append(found.group(1))
            seen = True
            continue
        word = clean.lower()
        if seen and word in unitwords:
            unitseen = True
        if not seen and word not in unitwords and wordre.fullmatch(clean):
            words.append(clean)

    return " ".join(words).strip(), nums, unitseen


def parseqtyprice(nums, unitseen=False):
    """
    pick qty and unit price from ordered number list.
    for 3+ numbers (qty, rate, total): return qty + rate, not total.
    for 2 numbers: return qty + rate.
    for 1 number: infer from magnitude.
    """
    if not nums:
        return 1.0, 0.0
    if len(nums) == 1:
        v = float(nums[0])
        if unitseen:
            return v, 0.0
        return (1.0, v) if v > 10 else (v, 0.0)
    return float(nums[0]), float(nums[1])


def parseline(text):
    name, nums, unitseen = splitnums(text)
    qty, price = parseqtyprice(nums, unitseen)
    return name, qty, price, bool(nums)


def matchlocallines(lines, dbitems):
    """
    match spatially-reconstructed receipt lines to catalog items.
    lines: [(text, confidence), ...]
    returns list of row dicts for the frontend review table.
    """
    catalog, wordmap = buildcatalog(dbitems)
    rows = []

    for text, conf in lines:
        text = text.strip()
        if not text or conf < 0.25 or skipline(text):
            continue

        name, qty, price, hasnums = parseline(text)
        if not name or not hasnums:
            continue

        matched = matchline(name, catalog, wordmap)
        outconf = 0.5 if matched is None else conf
        if matched is not None and qty > 0:
            outconf = max(outconf, 0.7)

        rows.append({
            "raw": text,
            "conf": round(outconf, 2),
            "itemid": matched.id if matched else None,
            "itemname": matched.name if matched else name[:40],
            "qty": round(max(0.0, qty), 2),
            "price": round(max(0.0, price), 2),
            "matched": matched is not None,
        })

    return rows


def matchcloudrows(geminirows, dbitems):
    """match gemini-extracted item names to catalog items"""
    catalog, wordmap = buildcatalog(dbitems)
    rows = []

    for g in geminirows:
        rawname = str(g.get("name", "")).strip()
        if not rawname:
            continue

        qty = float(g.get("qty") or 1.0)
        price = float(g.get("price") or 0.0)
        matched = matchline(rawname, catalog, wordmap)

        rows.append({
            "raw": rawname,
            "conf": 0.95 if matched else 0.60,
            "itemid": matched.id if matched else None,
            "itemname": matched.name if matched else rawname[:40],
            "qty": round(max(0.0, qty), 2),
            "price": round(max(0.0, price), 2),
            "matched": matched is not None,
        })

    return rows


def runocr(imgbytes, dbitems, mode="local"):
    """
    dispatch to local or cloud ocr pipeline.

    returns dict:
      rows       - parsed row dicts for frontend review table
      rawlines   - reconstructed line strings (for debug view)
      scanms     - wall time in milliseconds
      provider   - "local" | "cloud"
      matchcount - rows with catalog match
      fieldcount - total rows returned
    """
    if mode == "cloud":
        geminirows, rawlines, scanms = cloudocr(imgbytes)
        rows = matchcloudrows(geminirows, dbitems)
        provider = "cloud"
    else:
        lines, rawlines, scanms = localocr(imgbytes)
        rows = matchlocallines(lines, dbitems)
        provider = "local"

    matchcount = sum(1 for r in rows if r["matched"])

    return {
        "rows": rows,
        "rawlines": rawlines,
        "scanms": scanms,
        "provider": provider,
        "matchcount": matchcount,
        "fieldcount": len(rows),
    }

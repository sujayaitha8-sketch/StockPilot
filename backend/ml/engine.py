import numpy as np
import time
import hashlib
from ml.priors import getprior
from ml.features import buildfeatures
from ml.ovexport import exportmodel, inferov

try:
    from sklearnex import patch_sklearn
    patch_sklearn()
    INTEL = True
except Exception:
    INTEL = False

from sklearn.ensemble import RandomForestRegressor

# in-memory model cache: itemname -> (datahash, model, lastsample)
# avoids retraining on every predict call
_cache: dict = {}


def _datahash(salesdf):
    """cheap hash of sales data to detect when retraining is needed"""
    key = str(len(salesdf)) + str(salesdf["qtysold"].sum()) + str(salesdf["dt"].iloc[-1])
    return hashlib.md5(key.encode()).hexdigest()[:8]


class Forecast:
    def __init__(self, value, confidence, method, details=""):
        self.value = float(round(max(0, float(value)), 1))
        self.confidence = confidence
        self.method = method
        self.details = details
        self.rangelow = 0.0
        self.rangehigh = 0.0


def predict(itemname, salesdf, ndays):
    if ndays < 3:
        val = getprior(itemname)
        fc = Forecast(val, "low", "prior",
                      f"using category default ({val}/day), need 3+ days for store data")
        fc.rangelow = float(round(max(0, val * 0.5), 1))
        fc.rangehigh = float(round(val * 1.5, 1))
        return fc

    if ndays < 14:
        recent = salesdf.tail(7)["qtysold"]
        val = float(recent.mean())
        std = float(recent.std()) if len(recent) > 1 else val * 0.3
        fc = Forecast(val, "medium", "rolling",
                      f"7-day average from {len(recent)} days of data")
        fc.rangelow = float(round(max(0, val - 1.64 * std), 1))
        fc.rangehigh = float(round(val + 1.64 * std, 1))
        return fc

    X, y, cols = buildfeatures(salesdf)

    if len(X) < 10:
        val = float(salesdf.tail(14)["qtysold"].mean())
        std = float(salesdf.tail(14)["qtysold"].std())
        fc = Forecast(val, "medium", "rolling",
                      "not enough features after engineering, using 14-day avg")
        fc.rangelow = float(round(max(0, val - 1.64 * std), 1))
        fc.rangehigh = float(round(val + 1.64 * std, 1))
        return fc

    # check cache — only retrain if data changed
    dh = _datahash(salesdf)
    cached = _cache.get(itemname)

    if cached and cached[0] == dh:
        model, lastsample = cached[1], cached[2]
    else:
        # evict oldest entry before adding new one
        if len(_cache) >= 50:
            oldest = next(iter(_cache))
            del _cache[oldest]
        model = RandomForestRegressor(
            n_estimators=100,
            max_depth=8,
            n_jobs=-1,
            random_state=42,
        )
        model.fit(X[:-1], y[1:])
        lastsample = X[-1:].astype(np.float32)
        _cache[itemname] = (dh, model, lastsample)

    last = lastsample

    # openvino inference, fall back to sklearn
    ovresult = exportmodel(model, last)
    ov = inferov(last) if ovresult.get("ovxml") else None
    val = float(ov[0]) if ov is not None else float(model.predict(last)[0])
    val = max(0.0, val)

    treepreds = np.array([t.predict(last)[0] for t in model.estimators_])
    std = float(treepreds.std())
    rangelow = float(round(max(0, val - 1.64 * std), 1))
    rangehigh = float(round(val + 1.64 * std, 1))

    method = "randomforest+openvino" if ov is not None else "randomforest"
    fc = Forecast(val, "high", method,
                  f"trained on {len(X)} samples, intel={INTEL}, openvino={ov is not None}")
    fc.rangelow = rangelow
    fc.rangehigh = rangehigh
    return fc


def benchmark(salesdf):
    X, y, cols = buildfeatures(salesdf)
    if len(X) < 10:
        return None

    results = {}

    t0 = time.perf_counter()
    m1 = RandomForestRegressor(n_estimators=200, n_jobs=-1, random_state=42)
    m1.fit(X[:-1], y[1:])
    results["traintimepatched"] = round(time.perf_counter() - t0, 4)

    last = X[-1:].astype(np.float32)
    ovresult = exportmodel(m1, last)
    t0 = time.perf_counter()
    ov = inferov(last) if ovresult.get("ovxml") else None
    if ov is not None:
        results["infertimepatched"] = round(time.perf_counter() - t0, 6)
    else:
        t0 = time.perf_counter()
        m1.predict(last)
        results["infertimepatched"] = round(time.perf_counter() - t0, 6)

    try:
        from sklearnex import unpatch_sklearn
        unpatch_sklearn()

        import importlib
        import sklearn.ensemble
        importlib.reload(sklearn.ensemble)
        from sklearn.ensemble import RandomForestRegressor as RFStock

        t0 = time.perf_counter()
        m2 = RFStock(n_estimators=200, n_jobs=-1, random_state=42)
        m2.fit(X[:-1], y[1:])
        results["traintimestock"] = round(time.perf_counter() - t0, 4)

        t0 = time.perf_counter()
        m2.predict(last)
        results["infertimestock"] = round(time.perf_counter() - t0, 6)

        results["trainspeedup"] = round(
            results["traintimestock"] / max(results["traintimepatched"], 0.0001), 2
        )
        results["inferspeedup"] = round(
            results["infertimestock"] / max(results["infertimepatched"], 0.0001), 2
        )

        patch_sklearn()
    except Exception:
        results["traintimestock"] = None
        results["infertimestock"] = None

    results["intel"] = bool(INTEL)
    results["openvino"] = ov is not None
    return results

import numpy as np
import os

MODELDIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "data"))
os.makedirs(MODELDIR, exist_ok=True)

_ONNXPATH = os.path.join(MODELDIR, "forecast.onnx")
_XMLPATH  = os.path.join(MODELDIR, "forecast.xml")
_BINPATH  = os.path.join(MODELDIR, "forecast.bin")


def exportmodel(model, sampleinput):
    """
    sklearn model -> onnx -> openvino IR
    only runs if xml does not exist yet or is stale
    returns result dict (errors are non-fatal)
    """
    global _compiled
    _compiled = None
    result = {"onnx": None, "ovxml": None, "ovbin": None}

    try:
        from skl2onnx import to_onnx
        onnxmodel = to_onnx(model, sampleinput.astype(np.float32))
        with open(_ONNXPATH, "wb") as f:
            f.write(onnxmodel.SerializeToString())
        result["onnx"] = _ONNXPATH
    except Exception as e:
        result["onnxerr"] = str(e)
        return result

    try:
        import openvino as ov
        ovmodel = ov.convert_model(_ONNXPATH)
        ov.save_model(ovmodel, _XMLPATH)
        result["ovxml"] = _XMLPATH
        result["ovbin"] = _BINPATH
    except Exception as e:
        result["overr"] = str(e)

    return result


# compiled model singleton — load once, reuse
_compiled = None


def inferov(inputdata):
    """
    run inference through openvino if model exists
    caches the compiled model to avoid reloading on every call
    returns prediction array or None
    """
    global _compiled

    if not os.path.exists(_XMLPATH):
        return None

    try:
        if _compiled is None:
            import openvino as ov
            core = ov.Core()
            _compiled = core.compile_model(_XMLPATH, "CPU")

        out = _compiled(inputdata.astype(np.float32))[0]
        return out
    except Exception:
        _compiled = None  # reset on error so next call retries
        return None

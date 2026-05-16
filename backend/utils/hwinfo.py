import platform
import psutil


def gethwinfo():
    info = {
        "os": platform.system(),
        "arch": platform.machine(),
        "cpu": platform.processor() or "unknown",
        "cores": psutil.cpu_count(logical=False) or 0,
        "threads": psutil.cpu_count(logical=True) or 0,
        "ramgb": round(psutil.virtual_memory().total / (1024 ** 3), 1),
    }

    # try py-cpuinfo for better brand string
    try:
        import cpuinfo
        ci = cpuinfo.get_cpu_info()
        info["cpu"] = ci.get("brand_raw", info["cpu"])
        info["isintel"] = "intel" in info["cpu"].lower()
    except ImportError:
        info["isintel"] = "intel" in info["cpu"].lower()

    return info


def cpuusage():
    return {
        "cpupct": psutil.cpu_percent(interval=0.1),
        "rampct": psutil.virtual_memory().percent,
        "ramusedgb": round(psutil.virtual_memory().used / (1024 ** 3), 2),
    }

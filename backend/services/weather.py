import httpx

baseurl = "https://api.open-meteo.com/v1/forecast"


async def getweather(lat, lng):
    """fetch tomorrow's weather, returns dict or None"""
    if not lat or not lng:
        return None

    try:
        params = {
            "latitude": lat,
            "longitude": lng,
            "daily": "temperature_2m_max,temperature_2m_min,relative_humidity_2m_max,precipitation_probability_max",
            "timezone": "auto",
            "forecast_days": 2,
        }
        async with httpx.AsyncClient(timeout=5) as c:
            r = await c.get(baseurl, params=params)
            r.raise_for_status()
            d = r.json()

        daily = d.get("daily", {})

        def safeget(key):
            arr = daily.get(key, [])
            return arr[1] if len(arr) > 1 else (arr[0] if arr else None)

        return {
            "tempmax": safeget("temperature_2m_max"),
            "tempmin": safeget("temperature_2m_min"),
            "humidity": safeget("relative_humidity_2m_max"),
            "rainpct": safeget("precipitation_probability_max"),
        }
    except Exception:
        return None


def spoilagerisk(weather, shelfdays):
    """returns true if conditions suggest faster spoilage"""
    if not weather:
        return False
    temp = weather.get("tempmax") or 0
    hum = weather.get("humidity") or 0
    return temp > 32 and hum > 75 and shelfdays <= 3

import pandas as pd
import numpy as np


def buildfeatures(salesdf):
    """takes a df with columns [dt, qtysold] sorted by dt, returns X, y"""
    df = salesdf.copy()
    df = df.sort_values("dt").reset_index(drop=True)

    df["lag1"] = df["qtysold"].shift(1)
    df["lag7"] = df["qtysold"].shift(7)
    df["lag14"] = df["qtysold"].shift(14)

    df["roll7"] = df["qtysold"].rolling(7, min_periods=3).mean()
    df["roll7std"] = df["qtysold"].rolling(7, min_periods=3).std().fillna(0)
    df["roll14"] = df["qtysold"].rolling(14, min_periods=7).mean()

    dates = pd.to_datetime(df["dt"])
    df["dow"] = dates.dt.dayofweek
    df["isweekend"] = (df["dow"] >= 5).astype(int)
    df["dom"] = dates.dt.day
    df["woy"] = dates.dt.isocalendar().week.astype(int)

    # fill lag nans with rolling avg where possible
    df["lag7"] = df["lag7"].fillna(df["roll7"])
    df["lag14"] = df["lag14"].fillna(df["roll14"])

    df = df.dropna().reset_index(drop=True)

    cols = ["lag1", "lag7", "lag14", "roll7", "roll7std", "roll14",
            "dow", "isweekend", "dom", "woy"]

    X = df[cols].values.astype(np.float32)
    y = df["qtysold"].values.astype(np.float32)

    return X, y, cols

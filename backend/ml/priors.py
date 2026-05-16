# default daily demand when store has no sales history
# sourced from field research on kirana stores

priors = {
    "milk 500ml": 8.0,
    "milk 1l": 5.0,
    "bread": 6.0,
    "eggs 12pc": 4.0,
    "rice 1kg": 3.0,
    "potatoes": 5.0,
    "tomatoes": 4.0,
    "onions": 3.5,
    "bananas": 5.0,
    "apples": 3.0,
    "spinach": 2.5,
    "carrots": 2.5,
    "cucumber": 3.0,
    "yogurt": 4.0,
    "paneer": 2.0,
}

FALLBACK = 3.0


def getprior(name):
    key = name.lower().strip()
    for k, v in priors.items():
        if k in key or (len(key) > 2 and key in k):
            return v
    return FALLBACK

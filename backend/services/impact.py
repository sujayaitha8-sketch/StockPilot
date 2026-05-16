# 2.5 kg co2e per kg food waste (WRAP 2016)
co2perkg = 2.5

# avg meal weight ~0.4kg
kgpermeal = 0.4


def calcimpact(kgsaved):
    return {
        "kgsaved": round(kgsaved, 1),
        "co2avoided": round(kgsaved * co2perkg, 1),
        "mealsrescued": max(0, int(kgsaved / kgpermeal)),
    }


"""The mid-game calls' chances fitted and checked (docs/design-round/midgame-calls.md): from midgame-chances.js's rows, how likely each
answer was at its moment, learned from 2025's weeks 1 to 9 alone, then held against weeks 10 to 18 and Week 15 of 2026.
   python scripts/dev-test/midgame-chances.py [--write]     --write: src/new/dev/midgame-lab/chances.json, fitted on the whole of 2025"""
import json
import sys

import numpy as np

R = json.load(open(".ui-atlas/midgame/chances-rows.json"))
C = json.load(open(".ui-atlas/midgame/ratios.json"))
ENDS = ["Touchdown", "Field goal", "Punt", "Turnover", "Missed", "None"]


def feats(togo, left, period, lead, off, dfn):
    """A drive at its start: where, how long the half has, how the score stands late, how good the two attacks are meant to be."""
    x = (togo if togo is not None else 70) / 100
    late = 1.0 if period == 4 and left < 480 else 0.0
    return [1, x, x * x, 1.0 if togo is None else 0.0, min(left, 420) / 420, 1.0 if left < 150 else 0.0, late * (lead < 0), late * (lead > 0), late * (lead < -8), (off - 290) / 60, (dfn - 290) / 60]


def soft(z):
    e = np.exp(z - z.max(1, keepdims=True))
    return e / e.sum(1, keepdims=True)


def fit(X, Y, k, l2=1.0, steps=4000, lr=0.4):
    W = np.zeros((X.shape[1], k))
    V = np.zeros_like(W)
    T = np.eye(k)[Y]
    for _ in range(steps):
        G = X.T @ (soft(X @ W) - T) / len(X) + l2 * np.r_[np.zeros((1, k)), W[1:]] / len(X)
        V = 0.9 * V - lr * G
        W += V
    return W


def drive_model(sets):
    # Each drive after a kickoff twice: from where it began, and as it's asked, before the kick (where it'll begin isn't known).
    X, Y = [], []
    for d in R["drives"]:
        if d["set"] not in sets:
            continue
        for togo in [d["togo"]] + ([None] if d["kick"] else []):
            X.append(feats(togo, d["left"], d["period"], d["lead"], d["off"], d["def"]))
            Y.append(ENDS.index(d["end"]))
    return fit(np.array(X, float), np.array(Y), len(ENDS))


def drive_p(W, togo, left, period, lead, off, dfn):
    return soft(np.array([feats(togo, left, period, lead, off, dfn)], float) @ W)[0]


def ratio_table(sets):
    """What a number came to over what was expected, as 41 steps from least to most, by what's counted and how the score stood."""
    t = {}
    for r in C:
        if r["set"] in sets and r["base"] > 0:
            t.setdefault(f'{r["stat"]}:{r["cell"]}', []).append(r["got"] / r["base"])
    return {k: [round(float(x), 3) for x in np.quantile(v, np.linspace(0, 1, 41))] for k, v in t.items() if len(v) >= 40}


def reach_p(T, stat, cell, need, base):
    q = T.get(f"{stat}:{cell}")
    if not q:
        return 0.5
    below = np.interp(need / base, np.array(q) + np.arange(41) * 1e-9, np.linspace(0, 1, 41))
    return float(np.clip(1 - below, 0.03, 0.97))


def one(xs):
    m = max(1, max(abs(x) for x, _ in xs))
    W = fit(np.array([[1, x / m] for x, _ in xs], float), np.array([int(y) for _, y in xs]), 2, 1.0, 3000, 0.5)
    w = W[:, 1] - W[:, 0]
    return [round(float(w[0]), 4), round(float(w[1] / m), 6)]


def simple(sets):
    """The rest: how often it comes true, moved by the one thing that matters to it."""
    A = [a for a in R["asked"] if a["set"] in sets and a["answer"] not in ("off", None)]
    of = lambda k: [a for a in A if a["kind"] == k]
    return {
        "touchdown": round(float(np.mean([a["answer"] == "yes" for a in of("touchdown")])), 3),
        "again": one([(a["left"], a["answer"] == "yes") for a in of("again")]),
        "next": one([((a["off"] - a["def"]) / 60, a["answer"] == a["ball"]) for a in of("next")]),
    }


def sig(w, x):
    return float(1 / (1 + np.exp(-(w[0] + w[1] * x))))


def models(sets):
    return drive_model(sets), ratio_table(sets), simple(sets)


def price(M, a):
    """Each answer's chance on one question asked."""
    W, T, S = M
    k = a["kind"]
    yes_no = lambda y: {"yes": y, "no": 1 - y}
    if k == "drive":
        p = drive_p(W, a["togo"], a["left"] + (900 if a["period"] % 2 else 0), a["period"], a["lead"], a["off"], a["def"])
        return yes_no(float(p[0] + p[1]))
    if k in ("player", "points"):
        # Points land on their totals (7, 10...), so a total is reached from a point and a half under it.
        return yes_no(reach_p(T, a["stat"], a["basis"]["cell"], a["need"] - (1.5 if k == "points" else 0), a["basis"]["base"]))
    if k == "touchdown":
        return yes_no(S["touchdown"])
    if k == "again":
        return yes_no(sig(S["again"], a["left"]))
    if k == "half":
        # Nothing known at the half (who's ahead, whose attack was meant to be better) said who'd score more in the 2nd: even.
        return {v: 0.5 for v in a["answers"]}
    y = sig(S["next"], (a["off"] - a["def"]) / 60)
    return {v: (y if v == a["ball"] else 1 - y) for v in a["answers"]}


def calib(pairs, name):
    print(f"{name} ({len(pairs)} answers)")
    out = []
    for lo in range(0, 100, 10):
        s = [(p, y) for p, y in pairs if lo <= p * 100 < lo + 10]
        if len(s) < 12:
            continue
        said, came = sum(p for p, _ in s) / len(s), sum(y for _, y in s) / len(s)
        out.append({"band": f"{lo}-{lo + 10}%", "n": len(s), "said": round(said, 3), "came": round(came, 3)})
        print(f"   said {said:4.0%}  came true {came:4.0%}  of {len(s)}")
    return out


def main():
    M = models({"fit"})
    rep = {}
    for label, sets in (("2025, weeks 10 to 18", {"check"}), ("Week 15 of 2026", {"2026"})):
        print("==", label)
        four = []
        for d in R["drives"]:
            if d["set"] not in sets or d["end"] == "None":
                continue
            p = drive_p(M[0], None if d["kick"] else d["togo"], d["left"], d["period"], d["lead"], d["off"], d["def"])
            # As a call counts it: a field goal try is a field goal, made or not; the half running out counts for nobody.
            v = {"Touchdown": p[0], "Field goal": p[1] + p[4], "Punt": p[2], "Turnover": p[3]}
            t = sum(v.values())
            e = "Field goal" if d["end"] == "Missed" else d["end"]
            four += [(v[x] / t, x == e) for x in v]
        A = [a for a in R["asked"] if a["set"] in sets and a["answer"] not in ("off", None)]
        rep[label] = {"four": calib(four, "a drive's four endings"), "two": calib([(p, v == a["answer"]) for a in A for v, p in price(M, a).items()], "the two-answer questions")}
        by = {}
        for a in A:
            by.setdefault(a["kind"], []).append(max(price(M, a).values()))
        rep[label]["fair"] = {}
        for k, v in sorted(by.items()):
            f, u = sum(x <= 0.6 for x in v) / len(v), sum(x > 0.7 for x in v) / len(v)
            rep[label]["fair"][k] = [len(v), round(f, 2), round(u, 2)]
            print(f"   {k:10}{len(v):5}  no answer over 60%: {f:4.0%}   one over 70%: {u:4.0%}")
    json.dump(rep, open(".ui-atlas/midgame/chances-report.json", "w"), indent=1)
    if "--write" in sys.argv:
        W, T, S = models({"fit", "check"})
        json.dump({"from": "2025's 272 regular-season games", "ends": ENDS, "drive": np.round(W, 4).tolist(), "reach": T, **S}, open("src/new/dev/midgame-lab/chances.json", "w"))
        for t in (None, 80, 65, 40):
            print("from a kickoff" if t is None else f"{t} yards to go", {e: round(float(x), 2) for e, x in zip(ENDS, drive_p(W, t, 1200, 1, 0, 290, 290))})


main()

"""Prototype of the Food Web Lab simulation (ported 1:1 to EcoSim.cs). Every species starts at 1.0 (normal)."""
import json, math, sys

GROUP_TEMP = {}   # filled from data: tolerance to warming in degrees C

class Sim:
    def __init__(self, place, critters, fish, key):
        self.key = key
        self.nodes = list(place["nodes"])
        self.food = {n: [] for n in self.nodes}; self.eaters = {n: [] for n in self.nodes}; self.homes = {n: [] for n in self.nodes}
        for f, e in place["eats"]:
            self.food[e].append(f); self.eaters[f].append(e)
        for s, h in place["homes"]:
            self.homes[s].append(h)
        self.invader = place["event"]["target"] if place["event"]["kind"] == "invader" else None
        self.fishery = place["fishery"]
        self.info = {}
        for n in self.nodes:
            c = critters.get(n); f = fish.get(n)
            self.info[n] = dict(name=(c or f or {"name": n})["name"] if (c or f) else n, abstract=not (c or f))
        # trophic level
        tl = {n: 1.0 for n in self.nodes}
        for _ in range(30):
            for n in self.nodes:
                fd = [x for x in self.food[n] if x != "decomp" and not self.is_producer(x) or self.is_producer(x)]
                if self.food[n] and not self.is_producer(n): tl[n] = 1 + sum(tl[x] for x in self.food[n]) / len(self.food[n])
        self.tl = tl
        self.B = {n: 1.0 for n in self.nodes}
        if self.invader: self.B[self.invader] = 0.0
        self.locked = {}
        self.temp = 0.0; self.nutrients = 0.0; self.toxic = 0.0; self.fishing = 0.0; self.invaded = False

    def is_producer(self, n):
        return n in ("phyto", "kelp", "seagrass", "reefalgae", "floodforest", "waterweed", "grass", "mangrove") or \
               (not self.food[n] and n not in ("seaice",))

    def tolerance(self, n):
        if n == "coral": return 1.0
        if n in ("seaice",): return 0.0
        if n in ("polarbear", "ringedseal", "PolarCod", "krill", "adelie", "ArcticChar", "AntarcticSilverfish", "MackerelIcefish", "kelp", "AtlanticCod"):
            return 1.5
        return 3.0

    def step(self, dt=0.05):
        B = self.B; nb = dict(B)
        oxygen_debt = max(0.0, B.get("phyto", 1.0) - 1.6) * 0.9 if self.nutrients > 0 else 0.0
        for n in self.nodes:
            if n in self.locked: nb[n] = self.locked[n]; continue
            if n == "seaice":
                nb[n] += (max(0.0, 1 - self.temp / 4.0) - B[n]) * dt * 2; continue
            if n == self.invader and not self.invaded: nb[n] = 0.0; continue
            if n == "decomp":
                dead = [B[x] for x in self.food[n]] or [1.0]
                nb[n] += (sum(dead) / len(dead) - B[n]) * dt * 2; continue
            prod = self.is_producer(n)
            if prod:
                F = 1.0 + 0.8 * self.nutrients * (1.0 if n in ("phyto", "reefalgae", "waterweed") else -0.5)
                nut = [B[x] for x in self.food[n]]
                if nut: F += 0.4 * (sum(nut) / len(nut) - 1)
            else:
                fd = [B[x] for x in self.food[n] if x != self.invader or self.invaded]   # an invader isn't food until it arrives
                F = sum(fd) / len(fd) if fd else 1.0
            eat = [B[x] for x in self.eaters[n] if not (x == self.invader and not self.invaded)]
            base_eaters = [x for x in self.eaters[n] if x != self.invader]
            P = (sum(eat) / len(base_eaters)) if base_eaters else 1.0
            if self.invader and self.invaded and self.invader in self.eaters[n]:
                P += B[self.invader] * 0.8
            hm = [B[x] for x in self.homes[n]]
            Hm = sum(hm) / len(hm) if hm else 1.0
            g = 1.0 * (F - 1) - 1.3 * (P - 1) + 0.8 * (Hm - 1) - 0.45 * (B[n] - 1)
            g -= 0.45 * max(0.0, self.temp - self.tolerance(n))
            if n == "coral" and self.temp > 1.0: g -= 0.8 * (self.temp - 1.0)
            g -= self.toxic * 0.14 * max(0.0, self.tl[n] - 1.5) ** 1.5
            if not prod and n not in ("seaotter", "orca", "humpback", "polarbear", "brownbear") and self.group(n) not in ("bird", "mammal"):
                g -= oxygen_debt
            if n == self.fishery: g -= 1.4 * self.fishing
            if n == self.invader and self.invaded: g += 0.5 * (1.2 - B[n])   # no natural enemies yet
            r = 1.2 if prod else max(0.35, 1.2 - 0.25 * (self.tl[n] - 2))
            nb[n] = max(0.0, min(4.0, B[n] + dt * r * max(B[n], 0.02) * g))
            if B[n] == 0 and n != self.invader: nb[n] = 0.0
        self.B = nb

    def group(self, n): return GROUPS.get(n, "fish")

    def run(self, steps=600):
        for _ in range(steps): self.step()
        return self.B

def report(sim, title, keys=None, thresh=0.15):
    ch = sorted(((n, b) for n, b in sim.B.items() if abs(b - 1) > thresh and not (n == sim.invader and not sim.invaded)), key=lambda x: -abs(x[1] - 1))
    print(f"  {title}: " + ", ".join(f"{n} {b:.2f}" for n, b in ch[:9]))

if __name__ == "__main__":
    D = json.load(open(sys.argv[1]))
    fish = {m["file"]: m for m in json.load(open(sys.argv[2]))}
    crit = {c["key"]: c for c in D["critters"]}
    GROUPS = {k: c["group"] for k, c in crit.items()}
    def mk(r): return Sim(D["places"][r], crit, fish, r)
    s = mk("north-pacific"); s.locked["seaotter"] = 0.0; s.run(); report(s, "NP remove otters")
    s = mk("north-pacific"); s.run(); report(s, "NP baseline (should be ~1)", thresh=0.05)
    s = mk("north-atlantic"); s.fishing = 0.8; s.run(); report(s, "NA overfish cod")
    s = mk("coral-triangle"); s.temp = 2.5; s.run(); report(s, "CT +2.5C")
    s = mk("great-lakes"); s.invaded = True; s.B["zebramussel"] = 0.3; s.run(); report(s, "GL zebra mussels")
    s = mk("mediterranean"); s.nutrients = 0.9; s.run(); report(s, "Med nutrient pollution")
    s = mk("southern-ocean"); s.temp = 2.5; s.run(); report(s, "SO +2.5C")
    s = mk("arctic"); s.temp = 3; s.run(); report(s, "Arctic +3C")
    s = mk("amazon"); s.locked["caiman"] = 0.0; s.run(); report(s, "Amazon remove caiman")
    s = mk("humboldt"); s.toxic = 0.8; s.run(); report(s, "Humboldt toxic")
    s = mk("caribbean"); s.invaded = True; s.B["RedLionfish"] = 0.3; s.run(); report(s, "Caribbean lionfish")

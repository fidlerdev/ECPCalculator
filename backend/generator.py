from __future__ import annotations

import random

from faker import Faker
from sqlalchemy import delete
from sqlalchemy.orm import Session

from esp_model import ESPOptimizer, ESPDigitalTwin, NOMINAL_FREQUENCY_HZ, WellModel
from models import ESP

faker = Faker("ru_RU")

REGION_BBOXES: list[tuple[str, float, float, float, float]] = [
    ("ХМАО", 60.0, 62.0, 70.0, 75.0),
    ("ЯНАО", 65.0, 67.0, 70.0, 78.0),
    ("Татарстан", 54.5, 55.5, 49.0, 52.0),
    ("Башкортостан", 53.5, 55.0, 54.0, 56.0),
    ("Самарская область", 53.0, 54.0, 50.0, 52.0),
    ("Пермский край", 57.0, 59.0, 54.0, 58.0),
    ("Оренбургская область", 51.0, 53.0, 54.0, 60.0),
]

Q_GRID = [0, 50, 100, 150, 200, 250, 300]

STATUSES = [
    ("Работает", 0.72),
    ("Плановый ремонт", 0.18),
    ("Авария", 0.10),
]


def _pick_status(rng: random.Random) -> str:
    r = rng.random()
    acc = 0.0
    for name, w in STATUSES:
        acc += w
        if r <= acc:
            return name
    return STATUSES[0][0]


def _build_passport(rng: random.Random) -> tuple[list[float], list[float], list[float], list[float]]:
    max_head = rng.uniform(600, 1500)
    max_eta = rng.uniform(0.32, 0.58)
    q_peak = rng.uniform(160, 240)
    heads: list[float] = []
    etas: list[float] = []
    powers: list[float] = []
    for q in Q_GRID:
        h = max_head * (1 - (q / 350.0) ** 2) + rng.gauss(0, 12)
        h = max(h, 80.0)
        eta = max_eta * max(0.1, 1.0 - 0.45 * ((q - q_peak) / 180.0) ** 2) + rng.gauss(0, 0.015)
        eta = max(0.08, min(0.62, eta))
        p = (q * h) / (367.0 * max(eta, 0.1)) * rng.uniform(0.92, 1.08)
        p = max(p, 0.5)
        heads.append(round(h, 2))
        etas.append(round(eta, 4))
        powers.append(round(p, 3))
    return list(map(float, Q_GRID)), heads, etas, powers


def _random_point_in_region(rng: random.Random) -> tuple[str, float, float]:
    name, lat_min, lat_max, lon_min, lon_max = rng.choice(REGION_BBOXES)
    lat = rng.uniform(lat_min, lat_max)
    lon = rng.uniform(lon_min, lon_max)
    return name, lat, lon


def generate_all(db: Session, clear_existing: bool = True, count: int | None = None) -> int:
    if count is None:
        count = random.randint(22, 48)
    rng = random.Random()
    rng.seed()

    if clear_existing:
        db.execute(delete(ESP))
        db.commit()

    rows: list[ESP] = []
    for _ in range(count):
        region, lat, lon = _random_point_in_region(rng)
        flow_c, head_c, eta_c, pow_c = _build_passport(rng)
        nominal = NOMINAL_FREQUENCY_HZ
        twin = ESPDigitalTwin(flow_c, head_c, eta_c, pow_c, nominal_frequency_hz=nominal)

        static_head = rng.uniform(300, 800)
        model_type = rng.choice(["linear", "quadratic"])
        if model_type == "linear":
            k = rng.uniform(0.08, 0.28)
        else:
            k = rng.uniform(0.00015, 0.0009)

        current_frequency = rng.uniform(45, 55)
        try:
            q_try = rng.uniform(
                max(flow_c[1], 5) * (current_frequency / nominal),
                min(flow_c[-2], 280) * (current_frequency / nominal),
            )
            well = WellModel(static_head, k, model_type)
            opt = ESPOptimizer(twin, well)
            op = opt.find_operating_point(current_frequency)
            current_flow = op.flow
            current_head = op.head
            current_efficiency = op.efficiency
            current_power = op.power
        except (ValueError, RuntimeError):
            q_nom = rng.choice(flow_c[1:-1])
            current_flow = float(q_nom * (current_frequency / nominal))
            current_head = twin.get_head(current_flow, current_frequency)
            current_efficiency = twin.get_efficiency(current_flow, current_frequency)
            current_power = twin.get_power(current_flow, current_frequency)

        name = f"ЭЦН-{rng.randint(3, 9)}-{rng.randint(80, 200)}-{rng.randint(900, 1400)}"
        well_name = f"Скв.{faker.bothify(text='##-??').upper()}-{rng.randint(1, 9)}"

        esp = ESP(
            name=name,
            well_name=well_name,
            lat=lat,
            lon=lon,
            region=region,
            status=_pick_status(rng),
            nominal_frequency_hz=nominal,
            flow_curve=flow_c,
            head_curve=head_c,
            efficiency_curve=eta_c,
            power_curve=pow_c,
            current_frequency=round(current_frequency, 2),
            current_flow=round(current_flow, 3),
            current_head=round(current_head, 3),
            current_efficiency=round(current_efficiency, 4),
            current_power=round(current_power, 3),
            static_head=round(static_head, 2),
            productivity_coefficient=round(k, 6),
            model_type=model_type,
        )
        rows.append(esp)

    db.add_all(rows)
    db.commit()
    return len(rows)

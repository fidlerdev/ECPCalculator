"""
Цифровой двойник ЭЦН: интерполяция паспортных кривых при 50 Гц и законы подобия
по частоте (Q∝f, H∝f², P∝f³; КПД берём по эквивалентному Q на номинальной сетке).
"""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np
from scipy.interpolate import PchipInterpolator
from scipy.optimize import brentq

NOMINAL_FREQUENCY_HZ = 50.0


class ESPDigitalTwin:
    def __init__(
        self,
        flow_curve: list[float],
        head_curve: list[float],
        efficiency_curve: list[float],
        power_curve: list[float],
        nominal_frequency_hz: float = NOMINAL_FREQUENCY_HZ,
    ) -> None:
        self.q = np.asarray(flow_curve, dtype=float)
        self.nominal = float(nominal_frequency_hz)
        if len({len(flow_curve), len(head_curve), len(efficiency_curve), len(power_curve)}) != 1:
            raise ValueError("Кривые должны быть одинаковой длины")

        h = np.asarray(head_curve, dtype=float)
        eta = np.clip(np.asarray(efficiency_curve, dtype=float), 1e-6, 0.99)
        p = np.maximum(np.asarray(power_curve, dtype=float), 1e-6)
        self.power_curve = p

        self._h = PchipInterpolator(self.q, h, extrapolate=False)
        self._eta = PchipInterpolator(self.q, eta, extrapolate=False)
        self._p = PchipInterpolator(self.q, p, extrapolate=False)

    def _q_at_nominal(self, flow: float, frequency_hz: float) -> float:
        if frequency_hz <= 0:
            raise ValueError("Частота должна быть положительной")
        return flow * (self.nominal / frequency_hz)

    def get_head(self, flow: float, frequency_hz: float) -> float:
        qn = float(np.clip(self._q_at_nominal(flow, frequency_hz), self.q.min(), self.q.max()))
        h0 = float(self._h(qn))
        return h0 * (frequency_hz / self.nominal) ** 2

    def get_efficiency(self, flow: float, frequency_hz: float) -> float:
        qn = float(np.clip(self._q_at_nominal(flow, frequency_hz), self.q.min(), self.q.max()))
        return float(self._eta(qn))

    def get_power(self, flow: float, frequency_hz: float) -> float:
        qn = float(np.clip(self._q_at_nominal(flow, frequency_hz), self.q.min(), self.q.max()))
        p0 = float(self._p(qn))
        return p0 * (frequency_hz / self.nominal) ** 3

    def max_flow_at_frequency(self, frequency_hz: float) -> float:
        return float(self.q.max() * (frequency_hz / self.nominal))


class WellModel:
    def __init__(self, static_head: float, productivity_coefficient: float, model_type: str) -> None:
        self.static_head = float(static_head)
        self.k = float(productivity_coefficient)
        self.model_type = model_type.lower().strip()
        if self.model_type not in ("linear", "quadratic"):
            raise ValueError("model_type должен быть linear или quadratic")

    def get_required_head(self, flow: float) -> float:
        q = max(float(flow), 0.0)
        if self.model_type == "linear":
            return self.static_head + self.k * q
        return self.static_head + self.k * q * q


@dataclass
class OperatingPoint:
    flow: float
    head: float
    efficiency: float
    power: float
    frequency_hz: float


class ESPOptimizer:
    def __init__(self, pump: ESPDigitalTwin, well: WellModel) -> None:
        self.pump = pump
        self.well = well

    def _residual(self, flow: float, frequency_hz: float) -> float:
        return self.pump.get_head(flow, frequency_hz) - self.well.get_required_head(flow)

    def find_operating_point(self, frequency_hz: float) -> OperatingPoint:
        q_phys_lo = max(self.pump.q.min() * (frequency_hz / self.pump.nominal), 1e-3)
        # Не рассматриваем микродебиты: иначе оптимум «прилипает» к шумовой ветке кривой
        q_min = max(25.0, q_phys_lo)
        q_max = min(self.pump.max_flow_at_frequency(frequency_hz), self.pump.q.max() * 1.05)

        if q_max <= q_min + 1e-3:
            raise ValueError("Недопустимый диапазон дебита для заданной частоты")

        grid = np.linspace(q_min, q_max, 300)
        residuals = np.array([self._residual(q, frequency_hz) for q in grid])
        signs = np.sign(residuals)
        bracket_idx = np.where(signs[:-1] * signs[1:] <= 0)[0]
        if len(bracket_idx) == 0:
            raise ValueError("Нет пересечения характеристик насоса и скважины")

        i = int(bracket_idx[0])
        a, b = float(grid[i]), float(grid[i + 1])

        def f(q: float) -> float:
            return self._residual(q, frequency_hz)

        q_star = brentq(f, a, b, maxiter=200)
        h = self.pump.get_head(q_star, frequency_hz)
        eta = self.pump.get_efficiency(q_star, frequency_hz)
        p = self.pump.get_power(q_star, frequency_hz)
        return OperatingPoint(
            flow=float(q_star),
            head=float(h),
            efficiency=float(eta),
            power=float(p),
            frequency_hz=float(frequency_hz),
        )

    def power_cap_kw(self, freq_max_hz: float, power_factor: float) -> float:
        """Верхняя граница мощности (кВт): паспортный максимум × коэффициент × (f/f_nom)³ на верхней частоте."""
        p_pass = float(np.max(self.pump.power_curve))
        return p_pass * float(power_factor) * (float(freq_max_hz) / self.pump.nominal) ** 3

    def _q_nominal(self, flow: float, frequency_hz: float) -> float:
        return flow * (self.pump.nominal / max(frequency_hz, 1e-6))

    def is_feasible(
        self,
        op: OperatingPoint,
        *,
        eta_min: float,
        power_cap: float,
        q_nominal_frac_max: float = 0.97,
    ) -> bool:
        if op.efficiency < eta_min or op.power > power_cap:
            return False
        qn = self._q_nominal(op.flow, op.frequency_hz)
        if qn > self.pump.q.max() * q_nominal_frac_max:
            return False
        return True

    def find_optimal_frequency_max_flow(
        self,
        freq_min: float,
        freq_max: float,
        *,
        eta_min: float = 0.25,
        power_factor: float = 1.15,
        sweep_steps: int = 72,
    ) -> tuple[OperatingPoint, list[dict], float]:
        """
        Подбор частоты: максимизация дебита при ограничениях (КПД, мощность, запас до обрыва кривой).
        Возвращает лучшую точку, размеченный sweep (feasible), и расчётный power_cap.
        """
        if freq_max <= freq_min:
            raise ValueError("freq_max должен быть больше freq_min")

        power_cap = self.power_cap_kw(freq_max, power_factor)
        freqs = np.linspace(freq_min, freq_max, max(sweep_steps, 16)).tolist()
        sweep_rows: list[dict] = []
        best: OperatingPoint | None = None

        for fhz in freqs:
            try:
                op = self.find_operating_point(float(fhz))
            except (ValueError, RuntimeError):
                continue
            feasible = self.is_feasible(op, eta_min=eta_min, power_cap=power_cap)
            sweep_rows.append(
                {
                    "frequency_hz": round(op.frequency_hz, 4),
                    "flow": round(op.flow, 4),
                    "head": round(op.head, 4),
                    "efficiency": round(op.efficiency, 5),
                    "power": round(op.power, 4),
                    "feasible": feasible,
                }
            )
            if not feasible:
                continue
            if best is None or op.flow > best.flow:
                best = op
            elif best is not None and abs(op.flow - best.flow) < 1e-3 and op.efficiency > best.efficiency:
                best = op

        if best is None:
            raise ValueError(
                "Нет допустимого режима: ослабьте eta_min / power_factor или расширьте диапазон частот"
            )

        return best, sweep_rows, power_cap

    def analyze_frequency_sweep(self, frequencies: list[float]) -> list[OperatingPoint]:
        out: list[OperatingPoint] = []
        for fhz in frequencies:
            try:
                out.append(self.find_operating_point(float(fhz)))
            except (ValueError, RuntimeError):
                continue
        if not out:
            raise ValueError("Не удалось найти рабочие точки ни на одной частоте из списка")
        return out


def passport_table(
    flow_curve: list[float],
    head_curve: list[float],
    efficiency_curve: list[float],
    power_curve: list[float],
) -> list[dict[str, float]]:
    return [
        {
            "q": float(flow_curve[i]),
            "head": float(head_curve[i]),
            "efficiency": float(efficiency_curve[i]),
            "power": float(power_curve[i]),
        }
        for i in range(len(flow_curve))
    ]


def system_curves_table(
    pump: ESPDigitalTwin,
    well: WellModel,
    frequency_hz: float,
    n_points: int = 96,
) -> tuple[list[dict[str, float]], dict[str, float] | None]:
    """Точки H_насос(Q) и H_скв(Q) + рабочая точка (если есть пересечение)."""
    fhz = float(frequency_hz)
    q_min = max(25.0, float(pump.q.min()) * fhz / pump.nominal)
    q_max = min(pump.max_flow_at_frequency(fhz), float(pump.q.max()) * 1.02)
    if q_max <= q_min + 1e-3:
        return [], None

    qs = np.linspace(q_min, q_max, n_points)
    rows: list[dict[str, float]] = []
    for q in qs:
        qf = float(q)
        rows.append(
            {
                "q": round(qf, 4),
                "h_pump": round(pump.get_head(qf, fhz), 4),
                "h_well": round(well.get_required_head(qf), 4),
            }
        )

    opt_dict: dict[str, float] | None = None
    try:
        op = ESPOptimizer(pump, well).find_operating_point(fhz)
        opt_dict = {
            "q": round(op.flow, 4),
            "h": round(op.head, 4),
            "efficiency": round(op.efficiency, 5),
            "power": round(op.power, 4),
            "frequency_hz": round(op.frequency_hz, 4),
        }
    except (ValueError, RuntimeError):
        pass

    return rows, opt_dict

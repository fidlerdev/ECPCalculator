from __future__ import annotations

import os
from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator
from sqlalchemy.orm import Session

from database import Base, engine, get_db
from esp_model import (
    ESPDigitalTwin,
    ESPOptimizer,
    WellModel,
    passport_table,
    system_curves_table,
)
from generator import generate_all
import models  # noqa: F401 — регистрация ORM-моделей
from models import ESP


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(bind=engine)
    yield


app = FastAPI(title="ECP Calculator API", lifespan=lifespan)

_cors_raw = os.environ.get("CORS_ORIGINS", "").strip()
if _cors_raw:
    _allow_origins = [o.strip() for o in _cors_raw.split(",") if o.strip()]
else:
    _allow_origins = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:35173",
        "http://127.0.0.1:35173",
    ]

app.add_middleware(
    CORSMiddleware,
    allow_origins=_allow_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class ESPBriefOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    well_name: str
    lat: float
    lon: float
    region: str
    status: str
    current_flow: float
    current_frequency: float


class ESPDetailOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    well_name: str
    lat: float
    lon: float
    region: str
    status: str
    nominal_frequency_hz: float
    flow_curve: list[float]
    head_curve: list[float]
    efficiency_curve: list[float]
    power_curve: list[float]
    current_frequency: float
    current_flow: float
    current_head: float
    current_efficiency: float
    current_power: float
    static_head: float
    productivity_coefficient: float
    model_type: str


class PassportPointOut(BaseModel):
    q: float
    head: float
    efficiency: float
    power: float


class SystemPointOut(BaseModel):
    q: float
    h_pump: float
    h_well: float


class OperatingSnapOut(BaseModel):
    q: float
    h: float
    efficiency: float
    power: float
    frequency_hz: float


class SweepPointOut(BaseModel):
    frequency_hz: float
    flow: float
    head: float
    efficiency: float
    power: float
    feasible: bool


class OptimizeRequest(BaseModel):
    freq_min: float = Field(default=30.0, ge=5.0, le=100.0)
    freq_max: float = Field(default=60.0, ge=5.0, le=100.0)
    eta_min: float = Field(default=0.25, ge=0.05, le=0.95)
    power_factor: float = Field(default=1.15, ge=1.0, le=2.0)
    sweep_steps: int = Field(default=72, ge=16, le=200)


class OptimizeResponse(BaseModel):
    optimal_frequency_hz: float
    expected_flow: float
    expected_head: float
    expected_efficiency: float
    expected_power: float
    power_cap_kw: float
    eta_min: float
    power_factor: float
    sweep: list[SweepPointOut]
    chart_passport: list[PassportPointOut]
    chart_system_current: list[SystemPointOut]
    chart_system_optimal: list[SystemPointOut]
    operating_current: OperatingSnapOut | None
    operating_optimal: OperatingSnapOut


class CurvesResponse(BaseModel):
    frequency_hz: float
    passport: list[PassportPointOut]
    system: list[SystemPointOut]
    operating: OperatingSnapOut | None


class GenerateResponse(BaseModel):
    status: str
    count: int


class ESPCreateIn(BaseModel):
    name: str = Field(..., min_length=1, max_length=128)
    well_name: str = Field(..., min_length=1, max_length=128)
    lat: float = Field(..., ge=-90, le=90)
    lon: float = Field(..., ge=-180, le=180)
    region: str = Field(..., min_length=1, max_length=64)
    status: str = Field(..., min_length=1, max_length=32)
    nominal_frequency_hz: float = Field(default=50.0, ge=35.0, le=65.0)
    flow_curve: list[float]
    head_curve: list[float]
    efficiency_curve: list[float]
    power_curve: list[float]
    current_frequency: float = Field(..., ge=5.0, le=100.0)
    current_flow: float = Field(..., ge=0.0)
    current_head: float = Field(..., ge=0.0)
    current_efficiency: float = Field(..., ge=0.01, le=0.99)
    current_power: float = Field(..., ge=0.0)
    static_head: float = Field(..., ge=0.0)
    productivity_coefficient: float = Field(..., ge=0.0)
    model_type: str

    @field_validator("model_type")
    @classmethod
    def _model_type_ok(cls, v: str) -> str:
        t = v.lower().strip()
        if t not in ("linear", "quadratic"):
            raise ValueError("model_type: linear или quadratic")
        return t

    @model_validator(mode="after")
    def _same_length_and_twin(self) -> ESPCreateIn:
        n = len(self.flow_curve)
        if n < 3:
            raise ValueError("В паспорте нужно минимум 3 точки")
        if len(self.head_curve) != n or len(self.efficiency_curve) != n or len(self.power_curve) != n:
            raise ValueError("Длины flow/head/efficiency/power должны совпадать")
        try:
            ESPDigitalTwin(
                self.flow_curve,
                self.head_curve,
                self.efficiency_curve,
                self.power_curve,
                nominal_frequency_hz=self.nominal_frequency_hz,
            )
        except Exception as e:
            raise ValueError(f"Паспорт не проходит проверку цифрового двойника: {e}") from e
        return self


def _build_optimizer(row: ESP) -> ESPOptimizer:
    pump = ESPDigitalTwin(
        row.flow_curve,
        row.head_curve,
        row.efficiency_curve,
        row.power_curve,
        nominal_frequency_hz=row.nominal_frequency_hz,
    )
    well = WellModel(row.static_head, row.productivity_coefficient, row.model_type)
    return ESPOptimizer(pump, well)


@app.get("/api/esps", response_model=list[ESPBriefOut])
def list_esps(db: Session = Depends(get_db)):
    rows = db.query(ESP).order_by(ESP.id).all()
    return rows


@app.post("/api/esps", response_model=ESPDetailOut)
def create_esp(body: ESPCreateIn, db: Session = Depends(get_db)):
    row = ESP(
        name=body.name.strip(),
        well_name=body.well_name.strip(),
        lat=body.lat,
        lon=body.lon,
        region=body.region.strip(),
        status=body.status.strip(),
        nominal_frequency_hz=body.nominal_frequency_hz,
        flow_curve=[float(x) for x in body.flow_curve],
        head_curve=[float(x) for x in body.head_curve],
        efficiency_curve=[float(x) for x in body.efficiency_curve],
        power_curve=[float(x) for x in body.power_curve],
        current_frequency=body.current_frequency,
        current_flow=body.current_flow,
        current_head=body.current_head,
        current_efficiency=body.current_efficiency,
        current_power=body.current_power,
        static_head=body.static_head,
        productivity_coefficient=body.productivity_coefficient,
        model_type=body.model_type,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


@app.get("/api/esps/{esp_id}", response_model=ESPDetailOut)
def get_esp(esp_id: int, db: Session = Depends(get_db)):
    row = db.get(ESP, esp_id)
    if row is None:
        raise HTTPException(status_code=404, detail="ЭЦН не найден")
    return row


@app.get("/api/esps/{esp_id}/curves", response_model=CurvesResponse)
def get_esp_curves(
    esp_id: int,
    frequency_hz: float | None = None,
    db: Session = Depends(get_db),
):
    row = db.get(ESP, esp_id)
    if row is None:
        raise HTTPException(status_code=404, detail="ЭЦН не найден")
    fhz = float(frequency_hz) if frequency_hz is not None else float(row.current_frequency)

    pump = ESPDigitalTwin(
        row.flow_curve,
        row.head_curve,
        row.efficiency_curve,
        row.power_curve,
        nominal_frequency_hz=row.nominal_frequency_hz,
    )
    well = WellModel(row.static_head, row.productivity_coefficient, row.model_type)

    passport = [PassportPointOut(**p) for p in passport_table(row.flow_curve, row.head_curve, row.efficiency_curve, row.power_curve)]
    sys_rows, op = system_curves_table(pump, well, fhz)
    system = [SystemPointOut(**r) for r in sys_rows]
    operating = OperatingSnapOut(**op) if op else None

    return CurvesResponse(
        frequency_hz=round(fhz, 4),
        passport=passport,
        system=system,
        operating=operating,
    )


@app.post("/api/esps/{esp_id}/optimize", response_model=OptimizeResponse)
def optimize_esp(esp_id: int, body: OptimizeRequest, db: Session = Depends(get_db)):
    if body.freq_max <= body.freq_min:
        raise HTTPException(status_code=422, detail="freq_max должен быть больше freq_min")
    row = db.get(ESP, esp_id)
    if row is None:
        raise HTTPException(status_code=404, detail="ЭЦН не найден")
    opt = _build_optimizer(row)
    pump = ESPDigitalTwin(
        row.flow_curve,
        row.head_curve,
        row.efficiency_curve,
        row.power_curve,
        nominal_frequency_hz=row.nominal_frequency_hz,
    )
    well = WellModel(row.static_head, row.productivity_coefficient, row.model_type)
    try:
        best, sweep, p_cap = opt.find_optimal_frequency_max_flow(
            body.freq_min,
            body.freq_max,
            eta_min=body.eta_min,
            power_factor=body.power_factor,
            sweep_steps=body.sweep_steps,
        )
    except ValueError as e:
        raise HTTPException(status_code=422, detail=str(e)) from e

    passport = [PassportPointOut(**p) for p in passport_table(row.flow_curve, row.head_curve, row.efficiency_curve, row.power_curve)]

    sys_cur, op_cur = system_curves_table(pump, well, float(row.current_frequency))
    sys_opt, _op_opt_extra = system_curves_table(pump, well, float(best.frequency_hz))

    operating_current = OperatingSnapOut(**op_cur) if op_cur else None
    operating_optimal = OperatingSnapOut(
        q=round(best.flow, 4),
        h=round(best.head, 4),
        efficiency=round(best.efficiency, 5),
        power=round(best.power, 4),
        frequency_hz=round(best.frequency_hz, 4),
    )

    return OptimizeResponse(
        optimal_frequency_hz=round(best.frequency_hz, 4),
        expected_flow=round(best.flow, 4),
        expected_head=round(best.head, 4),
        expected_efficiency=round(best.efficiency, 5),
        expected_power=round(best.power, 4),
        power_cap_kw=round(p_cap, 4),
        eta_min=body.eta_min,
        power_factor=body.power_factor,
        sweep=[SweepPointOut(**s) for s in sweep],
        chart_passport=passport,
        chart_system_current=[SystemPointOut(**r) for r in sys_cur],
        chart_system_optimal=[SystemPointOut(**r) for r in sys_opt],
        operating_current=operating_current,
        operating_optimal=operating_optimal,
    )


@app.post("/api/generate-test-data", response_model=GenerateResponse)
def generate_test_data(db: Session = Depends(get_db)):
    n = generate_all(db, clear_existing=True)
    return GenerateResponse(status="generated", count=n)


@app.get("/health")
def health():
    return {"ok": True}

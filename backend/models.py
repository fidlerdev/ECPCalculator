from sqlalchemy import Float, Integer, String
from sqlalchemy.dialects.sqlite import JSON
from sqlalchemy.orm import Mapped, mapped_column

from database import Base


class ESP(Base):
    __tablename__ = "esps"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(128), nullable=False)
    well_name: Mapped[str] = mapped_column(String(128), nullable=False)
    lat: Mapped[float] = mapped_column(Float, nullable=False)
    lon: Mapped[float] = mapped_column(Float, nullable=False)
    region: Mapped[str] = mapped_column(String(64), nullable=False)
    status: Mapped[str] = mapped_column(String(32), nullable=False)

    # Паспортные кривые при номинальной частоте (Гц), списки одинаковой длины
    nominal_frequency_hz: Mapped[float] = mapped_column(Float, default=50.0)
    flow_curve: Mapped[list] = mapped_column(JSON, nullable=False)  # м³/сут
    head_curve: Mapped[list] = mapped_column(JSON, nullable=False)  # м
    efficiency_curve: Mapped[list] = mapped_column(JSON, nullable=False)  # доля 0–1
    power_curve: Mapped[list] = mapped_column(JSON, nullable=False)  # кВт

    current_frequency: Mapped[float] = mapped_column(Float, nullable=False)
    current_flow: Mapped[float] = mapped_column(Float, nullable=False)
    current_head: Mapped[float] = mapped_column(Float, nullable=False)
    current_efficiency: Mapped[float] = mapped_column(Float, nullable=False)
    current_power: Mapped[float] = mapped_column(Float, nullable=False)

    static_head: Mapped[float] = mapped_column(Float, nullable=False)
    productivity_coefficient: Mapped[float] = mapped_column(Float, nullable=False)
    model_type: Mapped[str] = mapped_column(String(16), nullable=False)  # linear | quadratic

    # TODO: таблица History для журнала режимов

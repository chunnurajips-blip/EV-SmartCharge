
from pydantic import BaseModel, EmailStr, Field, ConfigDict ,model_validator
from typing import Literal


class UserRegister(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    role: Literal["user", "station_owner"] = "user"


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class UserResponse(BaseModel):
    id: str
    name: str
    email: EmailStr
    role: str


class OwnerStationUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    available_chargers: int = Field(ge=0)
    charging_type: Literal[
        "Fast Charging",
        "Normal Charging",
        "Slow Charging"
    ]

    @model_validator(mode="after")
    def validate_update(self):
        if self.available_chargers is None:
            raise ValueError("Available chargers are required")

        return self


class CapacityExpansionRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    requested_total_chargers: int = Field(gt=0)
    reason: str = Field(min_length=10, max_length=500)

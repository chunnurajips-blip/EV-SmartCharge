import os
from fastapi import FastAPI, HTTPException, Depends
from auth_dependencies import require_admin
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from database import db
from fastapi.encoders import jsonable_encoder
from auth_routes import router as auth_router
from admin_routes import router as admin_router
from owner_routes import router as owner_router
from session_routes import router as session_router
from external_station_routes import router as external_station_router

app = FastAPI(
    title="EV-SmartCharge API",
    description="Backend API for EV Charging Demand Prediction and Smart Station Availability Network",
    version="1.0.0"
)

app.include_router(auth_router)
app.include_router(admin_router)
app.include_router(owner_router)
app.include_router(session_router)
app.include_router(external_station_router)

# Allow React frontend to communicate with FastAPI
FRONTEND_URL = os.getenv("FRONTEND_URL")

ALLOWED_ORIGINS = ["http://localhost:5173"]

if FRONTEND_URL:
    ALLOWED_ORIGINS.append(FRONTEND_URL.rstrip("/"))

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class ChargingStation(BaseModel):
    id: int
    name: str
    location: str
    latitude: float
    longitude: float
    total_chargers: int = Field(gt=0)
    available_chargers: int = Field(ge=0)
    charging_type: str

@app.get("/")
def home():
    return {
        "message": "Welcome to EV-SmartCharge API"
    }


@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "message": "EV-SmartCharge backend is running successfully"
    }





@app.get("/stations")
def get_charging_stations():

    collection = db["charging_stations"]

    stations = list(collection.find({}, {"_id": 0}))

    return {
        "total_stations": len(stations),
        "stations": stations
    }

@app.post("/stations")
def add_charging_station(
    station: ChargingStation,
    current_admin: dict = Depends(require_admin)
):

    collection = db["charging_stations"]

    # Check duplicate ID
    if collection.find_one({"id": station.id}):
        raise HTTPException(
            status_code=409,
            detail="Station with this ID already exists"
        )

    # Validate availability
    if station.available_chargers > station.total_chargers:
        raise HTTPException(
            status_code=400,
            detail="Available chargers cannot exceed total chargers"
        )

    # Prepare station data
    station_data = station.model_dump()

    station_data["status"] = (
        "Full" if station_data["available_chargers"] == 0
        else "Available"
    )

    # Save to MongoDB
    collection.insert_one(station_data)

    # Fetch saved record without MongoDB's internal ObjectId
    saved_station = collection.find_one(
        {"id": station.id},
        {"_id": 0}
    )

    return jsonable_encoder({
        "message": "Charging station added successfully",
        "station": saved_station
    })


from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from pymongo import ReturnDocument

from database import db
from auth_dependencies import require_approved_owner
from schemas import OwnerStationUpdate, CapacityExpansionRequest

router = APIRouter(
    prefix="/owner",
    tags=["Station Owner"]
)

stations_collection = db["charging_stations"]
capacity_requests_collection = db["capacity_requests"]


@router.get("/stations")
def get_owner_stations(
    current_user: dict = Depends(require_approved_owner)
):
    owner_id = str(current_user["_id"])

    stations = list(
        stations_collection.find(
            {"owner_id": owner_id},
            {
                "_id": 0,
                "owner_id": 0,
                "assigned_by": 0
            }
        )
    )

    return {
        "owner_name": current_user["name"],
        "total_stations": len(stations),
        "stations": stations
    }



@router.put("/stations/{station_id}")
def update_owner_station(
    station_id: int,
    station_update: OwnerStationUpdate,
    current_user: dict = Depends(require_approved_owner)
):
    owner_id = str(current_user["_id"])

    # Find only a station belonging to this owner
    station = stations_collection.find_one({
        "id": station_id,
        "owner_id": owner_id
    })

    if not station:
        raise HTTPException(
            status_code=404,
            detail="Station not found or you do not own this station"
        )

    # Prevent available chargers from exceeding total chargers
    if station_update.available_chargers > station["total_chargers"]:
        raise HTTPException(
            status_code=400,
            detail="Available chargers cannot exceed total chargers"
        )

    # Calculate status automatically
    new_status = (
        "Full" if station_update.available_chargers == 0
        else "Available"
    )

    # Update only the permitted fields, with ownership enforced
    updated_station = stations_collection.find_one_and_update(
        {
            "id": station_id,
            "owner_id": owner_id,
            "total_chargers": station["total_chargers"]
        },
        {
            "$set": {
                "available_chargers": station_update.available_chargers,
                "charging_type": station_update.charging_type,
                "status": new_status
            }
        },
        return_document=ReturnDocument.AFTER,
        projection={"_id": 0, "owner_id": 0, "assigned_by": 0}
    )

    if not updated_station:
        raise HTTPException(
            status_code=409,
            detail="Station changed during update. Please try again."
        )

    return {
        "message": "Station updated successfully",
        "station": updated_station
    }



@router.post("/stations/{station_id}/capacity-requests")
def create_capacity_request(
    station_id: int,
    request: CapacityExpansionRequest,
    current_user: dict = Depends(require_approved_owner)
):
    owner_id = str(current_user["_id"])

    # Verify that this station belongs to the logged-in owner
    station = stations_collection.find_one({
        "id": station_id,
        "owner_id": owner_id
    })

    if not station:
        raise HTTPException(
            status_code=404,
            detail="Station not found or you do not own this station"
        )

    current_capacity = station["total_chargers"]
    requested_capacity = request.requested_total_chargers

    # Expansion must actually increase capacity
    if requested_capacity <= current_capacity:
        raise HTTPException(
            status_code=400,
            detail="Requested capacity must be greater than current capacity"
        )

    # Prevent multiple pending requests for the same station
    existing_request = capacity_requests_collection.find_one({
        "station_id": station_id,
        "owner_id": owner_id,
        "status": "pending"
    })

    if existing_request:
        raise HTTPException(
            status_code=409,
            detail="A pending capacity request already exists for this station"
        )

    now = datetime.now(timezone.utc)

    request_data = {
        "station_id": station_id,
        "station_name": station["name"],
        "owner_id": owner_id,
        "owner_name": current_user["name"],
        "current_capacity": current_capacity,
        "requested_capacity": requested_capacity,
        "additional_chargers": requested_capacity - current_capacity,
        "reason": request.reason,
        "status": "pending",
        "reviewed_by": None,
        "reviewed_at": None,
        "created_at": now
    }

    result = capacity_requests_collection.insert_one(request_data)

    return {
        "message": "Capacity expansion request submitted successfully",
        "request_id": str(result.inserted_id),
        "station_id": station_id,
        "current_capacity": current_capacity,
        "requested_capacity": requested_capacity,
        "status": "pending"
    }

@router.get("/capacity-requests")
def get_owner_capacity_requests(
    current_user: dict = Depends(require_approved_owner)
):
    owner_id = str(current_user["_id"])

    requests = list(
        capacity_requests_collection.find(
            {"owner_id": owner_id},
            {"_id": 0}
        ).sort("created_at", -1)
    )

    return {
        "total_requests": len(requests),
        "requests": requests
    }
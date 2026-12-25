from datetime import datetime, timezone
from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException

from database import db
from auth_dependencies import require_admin

router = APIRouter(prefix="/admin", tags=["Platform Admin"])

users_collection = db["users"]
stations_collection = db["charging_stations"]
capacity_requests_collection = db["capacity_requests"]
sessions_collection = db["charging_sessions"]


@router.get("/owner-requests")
def get_owner_requests(
    admin: dict = Depends(require_admin)
):
    requests = list(
        users_collection.find(
            {
                "role": "station_owner",
                "owner_status": "pending"
            },
            {
                "password": 0
            }
        )
    )

    return {
        "total_requests": len(requests),
        "requests": [
            {
                "id": str(owner["_id"]),
                "name": owner["name"],
                "email": owner["email"],
                "owner_status": owner["owner_status"],
                "created_at": owner.get("created_at")
            }
            for owner in requests
        ]
    }


@router.post("/owners/{user_id}/approve")
def approve_owner(
    user_id: str,
    admin: dict = Depends(require_admin)
):
    if not ObjectId.is_valid(user_id):
        raise HTTPException(
            status_code=400,
            detail="Invalid user ID"
        )

    owner = users_collection.find_one({
        "_id": ObjectId(user_id),
        "role": "station_owner"
    })

    if not owner:
        raise HTTPException(
            status_code=404,
            detail="Station owner not found"
        )

    if owner.get("owner_status") != "pending":
        raise HTTPException(
            status_code=409,
            detail="This owner request is not pending"
        )

    users_collection.update_one(
        {
            "_id": ObjectId(user_id),
            "role": "station_owner",
            "owner_status": "pending"
        },
        {
            "$set": {
                "owner_status": "approved",
                "approved_by": str(admin["_id"])
            }
        }
    )

    return {
        "message": "Station owner approved successfully",
        "owner_id": user_id,
        "owner_status": "approved"
    }


@router.post("/owners/{user_id}/reject")
def reject_owner(
    user_id: str,
    admin: dict = Depends(require_admin)
):
    if not ObjectId.is_valid(user_id):
        raise HTTPException(
            status_code=400,
            detail="Invalid user ID"
        )

    owner = users_collection.find_one({
        "_id": ObjectId(user_id),
        "role": "station_owner"
    })

    if not owner:
        raise HTTPException(
            status_code=404,
            detail="Station owner not found"
        )

    if owner.get("owner_status") != "pending":
        raise HTTPException(
            status_code=409,
            detail="This owner request is not pending"
        )

    users_collection.update_one(
        {
            "_id": ObjectId(user_id),
            "role": "station_owner",
            "owner_status": "pending"
        },
        {
            "$set": {
                "owner_status": "rejected",
                "rejected_by": str(admin["_id"])
            }
        }
    )

    return {
        "message": "Station owner request rejected",
        "owner_id": user_id,
        "owner_status": "rejected"
    }

@router.post("/stations/{station_id}/assign/{owner_id}")
def assign_station_to_owner(
    station_id: int,
    owner_id: str,
    admin: dict = Depends(require_admin)
):
    # Validate owner ID
    if not ObjectId.is_valid(owner_id):
        raise HTTPException(
            status_code=400,
            detail="Invalid owner ID"
        )

    # Find approved station owner
    owner = users_collection.find_one({
        "_id": ObjectId(owner_id),
        "role": "station_owner",
        "owner_status": "approved",
        "is_active": True
    })

    if not owner:
        raise HTTPException(
            status_code=404,
            detail="Approved station owner not found"
        )

    # Find charging station
    station = stations_collection.find_one({
        "id": station_id
    })

    if not station:
        raise HTTPException(
            status_code=404,
            detail="Charging station not found"
        )

    # Prevent accidental reassignment
    if station.get("owner_id"):
        raise HTTPException(
            status_code=409,
            detail="This station is already assigned to an owner"
        )

    # Assign station
    result = stations_collection.update_one(
        {
            "_id": station["_id"],
            "owner_id": {"$exists": False}
        },
        {
            "$set": {
                "owner_id": str(owner["_id"]),
                "assigned_by": str(admin["_id"]),
                "assigned_at": datetime.now(timezone.utc)
            }
        }
    )

    if result.modified_count == 0:
        raise HTTPException(
            status_code=409,
            detail="Station assignment could not be completed"
        )

    return {
        "message": "Station assigned successfully",
        "station_id": station_id,
        "station_name": station["name"],
        "owner_id": str(owner["_id"]),
        "owner_name": owner["name"]
    }



# ==========================================
# GET APPROVED STATION OWNERS
# ==========================================

@router.get("/approved-owners")
def get_approved_owners(
    admin: dict = Depends(require_admin)
):
    owners = list(
        users_collection.find(
            {
                "role": "station_owner",
                "owner_status": "approved",
                "is_active": True
            },
            {
                "password": 0
            }
        )
    )

    return {
        "total_owners": len(owners),
        "owners": [
            {
                "id": str(owner["_id"]),
                "name": owner["name"],
                "email": owner["email"],
                "owner_status": owner["owner_status"]
            }
            for owner in owners
        ]
    }


# ==========================================
# GET UNASSIGNED CHARGING STATIONS
# ==========================================

@router.get("/unassigned-stations")
def get_unassigned_stations(
    admin: dict = Depends(require_admin)
):
    stations = list(
        stations_collection.find(
            {
                "owner_id": {"$exists": False}
            },
            {
                "_id": 0,
                "owner_id": 0,
                "assigned_by": 0
            }
        )
    )

    return {
        "total_stations": len(stations),
        "stations": stations
    }


# ==========================================
# GET PENDING CAPACITY EXPANSION REQUESTS
# ==========================================

@router.get("/capacity-requests")
def get_capacity_requests(
    admin: dict = Depends(require_admin)
):
    requests = list(
        capacity_requests_collection.find(
            {"status": "pending"}
        ).sort("created_at", -1)
    )

    return {
        "total_requests": len(requests),
        "requests": [
            {
                "id": str(req["_id"]),
                "station_id": req["station_id"],
                "station_name": req["station_name"],
                "owner_id": req["owner_id"],
                "owner_name": req["owner_name"],
                "current_capacity": req["current_capacity"],
                "requested_capacity": req["requested_capacity"],
                "additional_chargers": req["additional_chargers"],
                "reason": req["reason"],
                "status": req["status"],
                "created_at": req.get("created_at")
            }
            for req in requests
        ]
    }


# ==========================================
# APPROVE CAPACITY EXPANSION REQUEST
# ==========================================

@router.post("/capacity-requests/{request_id}/approve")
def approve_capacity_request(
    request_id: str,
    admin: dict = Depends(require_admin)
):
    if not ObjectId.is_valid(request_id):
        raise HTTPException(
            status_code=400,
            detail="Invalid capacity request ID"
        )

    request = capacity_requests_collection.find_one({
        "_id": ObjectId(request_id),
        "status": "pending"
    })

    if not request:
        raise HTTPException(
            status_code=404,
            detail="Pending capacity request not found"
        )

    station = stations_collection.find_one({
        "id": request["station_id"],
        "owner_id": request["owner_id"]
    })

    if not station:
        raise HTTPException(
            status_code=404,
            detail="Assigned charging station not found"
        )

    current_capacity = station["total_chargers"]
    requested_capacity = request["requested_capacity"]
    current_available = station["available_chargers"]

    # Prevent approval of an outdated request
    if current_capacity != request["current_capacity"]:
        raise HTTPException(
            status_code=409,
            detail="Station capacity has changed since this request was submitted"
        )

    if requested_capacity <= current_capacity:
        raise HTTPException(
            status_code=400,
            detail="Requested capacity must be greater than current capacity"
        )

    additional_chargers = requested_capacity - current_capacity

    # Preserve existing occupied chargers
    new_available = current_available + additional_chargers

    if new_available > requested_capacity:
        raise HTTPException(
            status_code=400,
            detail="Invalid station charger availability"
        )

    now = datetime.now(timezone.utc)

    # Claim the request to prevent simultaneous approvals
    claim_result = capacity_requests_collection.update_one(
        {
            "_id": ObjectId(request_id),
            "status": "pending"
        },
        {
            "$set": {
                "status": "processing"
            }
        }
    )

    if claim_result.modified_count == 0:
        raise HTTPException(
            status_code=409,
            detail="This capacity request is already being processed"
        )

    # Update station only if its capacity and availability are unchanged
    station_result = stations_collection.update_one(
        {
            "_id": station["_id"],
            "total_chargers": current_capacity,
            "available_chargers": current_available,
            "owner_id": request["owner_id"]
        },
        {
            "$set": {
                "total_chargers": requested_capacity,
                "available_chargers": new_available,
                "status": "Full" if new_available == 0 else "Available"
            }
        }
    )

    if station_result.modified_count == 0:
        capacity_requests_collection.update_one(
            {
                "_id": ObjectId(request_id),
                "status": "processing"
            },
            {
                "$set": {"status": "pending"}
            }
        )

        raise HTTPException(
            status_code=409,
            detail="Station data changed. Please review the request again."
        )

    # Mark request as approved
    capacity_requests_collection.update_one(
        {
            "_id": ObjectId(request_id),
            "status": "processing"
        },
        {
            "$set": {
                "status": "approved",
                "reviewed_by": str(admin["_id"]),
                "reviewed_at": now
            }
        }
    )

    return {
        "message": "Capacity expansion request approved successfully",
        "station_id": request["station_id"],
        "previous_capacity": current_capacity,
        "new_capacity": requested_capacity,
        "new_available_chargers": new_available,
        "status": "approved"
    }


# ==========================================
# REJECT CAPACITY EXPANSION REQUEST
# ==========================================

@router.post("/capacity-requests/{request_id}/reject")
def reject_capacity_request(
    request_id: str,
    admin: dict = Depends(require_admin)
):
    if not ObjectId.is_valid(request_id):
        raise HTTPException(
            status_code=400,
            detail="Invalid capacity request ID"
        )

    now = datetime.now(timezone.utc)

    result = capacity_requests_collection.update_one(
        {
            "_id": ObjectId(request_id),
            "status": "pending"
        },
        {
            "$set": {
                "status": "rejected",
                "reviewed_by": str(admin["_id"]),
                "reviewed_at": now
            }
        }
    )

    if result.modified_count == 0:
        raise HTTPException(
            status_code=404,
            detail="Pending capacity request not found"
        )

    return {
        "message": "Capacity expansion request rejected",
        "request_id": request_id,
        "status": "rejected"
    }


@router.get("/charging-sessions")
def get_all_charging_sessions(
    admin: dict = Depends(require_admin)
):
    sessions = list(
        sessions_collection.find().sort("started_at", -1)
    )

    session_history = []

    for session in sessions:
        session_history.append({
            "session_id": str(session["_id"]),
            "user_id": session["user_id"],
            "station_id": session["station_id"],
            "station_name": session["station_name"],
            "energy_consumed_kwh": session.get(
                "energy_consumed_kwh", 0.0
            ),
            "duration_minutes": session.get(
                "duration_minutes"
            ),
            "started_at": session.get("started_at"),
            "ended_at": session.get("ended_at"),
            "status": session.get("status")
        })

    return {
        "total_sessions": len(session_history),
        "active_sessions": sum(
            1 for session in session_history
            if session["status"] == "active"
        ),
        "completed_sessions": sum(
            1 for session in session_history
            if session["status"] == "completed"
        ),
        "sessions": session_history
    }

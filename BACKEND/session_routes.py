
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from pymongo import ReturnDocument

from database import db
from auth_dependencies import get_current_user

router = APIRouter(
    prefix="/sessions",
    tags=["Charging Sessions"]
)

sessions_collection = db["charging_sessions"]
stations_collection = db["charging_stations"]


class ChargingSessionCreate(BaseModel):
    station_id: int = Field(gt=0)


@router.post("/start")
def start_charging_session(
    session: ChargingSessionCreate,
    current_user: dict = Depends(get_current_user)
):
    user_id = str(current_user["_id"])

    # Prevent another active session for this user
    existing_session = sessions_collection.find_one({
        "user_id": user_id,
        "status": "active"
    })

    if existing_session:
        raise HTTPException(
            status_code=409,
            detail="You already have an active charging session"
        )

    # Check whether the station exists
    station = stations_collection.find_one({
        "id": session.station_id
    })

    if not station:
        raise HTTPException(
            status_code=404,
            detail="Charging station not found"
        )

    # Atomically reserve one available charger
    updated_station = stations_collection.find_one_and_update(
        {
            "id": session.station_id,
            "available_chargers": {"$gt": 0}
        },
        [
            {
                "$set": {
                    "available_chargers": {
                        "$subtract": ["$available_chargers", 1]
                    },
                    "status": {
                        "$cond": [
                            {
                                "$lte": [
                                    {
                                        "$subtract": [
                                            "$available_chargers", 1
                                        ]
                                    },
                                    0
                                ]
                            },
                            "Full",
                            "Available"
                        ]
                    }
                }
            }
        ],
        return_document=ReturnDocument.AFTER
    )

    if not updated_station:
        raise HTTPException(
            status_code=409,
            detail="No chargers are currently available"
        )

    # Create session record
    now = datetime.now(timezone.utc)

    session_data = {
        "user_id": user_id,
        "station_id": updated_station["id"],
        "station_name": updated_station["name"],
        "energy_consumed_kwh": 0.0,
        "started_at": now,
        "ended_at": None,
        "duration_minutes": None,
        "status": "active"
    }

    try:
        result = sessions_collection.insert_one(session_data)
    except Exception:
        # Restore charger availability if session creation fails
        stations_collection.update_one(
            {"_id": updated_station["_id"]},
            [
                {
                    "$set": {
                        "available_chargers": {
                            "$add": ["$available_chargers", 1]
                        },
                        "status": {
                            "$cond": [
                                {
                                    "$gte": [
                                        {
                                            "$add": [
                                                "$available_chargers", 1
                                            ]
                                        },
                                        "$total_chargers"
                                    ]
                                },
                                "Full",
                                "Available"
                            ]
                        }
                    }
                }
            ]
        )
        raise

    return {
        "message": "Charging session started successfully",
        "session_id": str(result.inserted_id),
        "station_name": updated_station["name"],
        "started_at": now,
        "status": "active"
    }



@router.post("/{session_id}/end")
def end_charging_session(
    session_id: str,
    current_user: dict = Depends(get_current_user)
):
    from bson import ObjectId
    from datetime import datetime, timezone

    # Validate session ID
    if not ObjectId.is_valid(session_id):
        raise HTTPException(
            status_code=400,
            detail="Invalid session ID"
        )

    # Find the user's active session
    session = sessions_collection.find_one({
        "_id": ObjectId(session_id),
        "user_id": str(current_user["_id"]),
        "status": "active"
    })

    if not session:
        raise HTTPException(
            status_code=404,
            detail="Active charging session not found"
        )

    now = datetime.now(timezone.utc)

    started_at = session["started_at"]

    if started_at.tzinfo is None:
        started_at = started_at.replace(tzinfo=timezone.utc)

    duration_minutes = max(
        1,
        int((now - started_at).total_seconds() / 60)
    )

    # Simulated energy consumption
    energy_consumed_kwh = round(duration_minutes * 0.25, 2)

    # Complete the session
    updated_session = sessions_collection.find_one_and_update(
        {
            "_id": ObjectId(session_id),
            "user_id": str(current_user["_id"]),
            "status": "active"
        },
        {
            "$set": {
                "ended_at": now,
                "duration_minutes": duration_minutes,
                "energy_consumed_kwh": energy_consumed_kwh,
                "status": "completed"
            }
        },
        return_document=ReturnDocument.AFTER
    )

    if not updated_session:
        raise HTTPException(
            status_code=409,
            detail="Session has already ended"
        )

    # Release one charger
    stations_collection.update_one(
        {
    "id": session["station_id"],
    "$expr": {
        "$lt": ["$available_chargers", "$total_chargers"]
    }
},
        {
            "$inc": {
                "available_chargers": 1
            }
        }
    )

    return {
        "message": "Charging session completed successfully",
        "session_id": session_id,
        "station_name": session["station_name"],
        "energy_consumed_kwh": energy_consumed_kwh,
        "duration_minutes": duration_minutes,
        "ended_at": now,
        "status": "completed"
    }


@router.get("/my-sessions")
def get_my_charging_sessions(
    current_user: dict = Depends(get_current_user)
):
    user_id = str(current_user["_id"])

    sessions = list(
        sessions_collection.find(
            {"user_id": user_id}
        ).sort("started_at", -1)
    )

    history = []

    for session in sessions:
        history.append({
            "session_id": str(session["_id"]),
            "station_id": session["station_id"],
            "station_name": session["station_name"],
            "energy_consumed_kwh": session.get(
                "energy_consumed_kwh", 0.0
            ),
            "duration_minutes": session.get(
                "duration_minutes"
            ),
            "started_at": session["started_at"],
            "ended_at": session.get("ended_at"),
            "status": session["status"]
        })

    return {
        "total_sessions": len(history),
        "sessions": history
    }

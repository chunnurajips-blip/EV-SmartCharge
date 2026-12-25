
from fastapi import APIRouter, HTTPException
import requests

router = APIRouter(
    prefix="/external-stations",
    tags=["External Charging Stations"]
)

VDYUT_API_URL = "https://api.vdyut.in/ocpi/2.2.1/locations?offset=0&limit=100"


@router.get("/vdyut")
def get_vdyut_stations():
    try:
        response = requests.get(
            VDYUT_API_URL,
            timeout=20
        )

        response.raise_for_status()
        data = response.json()

        locations = data.get("data", [])

        stations = []

        for location in locations:
            if not location.get("publish", False):
                continue

            coordinates = location.get("coordinates", {})

            latitude = coordinates.get("latitude")
            longitude = coordinates.get("longitude")

            if latitude is None or longitude is None:
                continue

            evses = location.get("evses", [])

            available_count = sum(
                1 for evse in evses
                if evse.get("status") == "AVAILABLE"
            )

            stations.append({
                "source": "VDYUT",
                "external_id": location.get("id"),
                "name": location.get("name"),
                "address": location.get("address"),
                "city": location.get("city"),
                "postal_code": location.get("postal_code"),
                "latitude": float(latitude),
                "longitude": float(longitude),
                "total_evse": len(evses),
                "available_evse": available_count,
                "availability": (
                    "Available" if available_count > 0
                    else "Unknown"
                ),
                "charging_type": "DC"
            })

        return {
            "total_stations": len(stations),
            "stations": stations
        }

    except requests.RequestException:
        raise HTTPException(
            status_code=502,
            detail="Unable to fetch charging stations from VDYUT."
        )

    except (ValueError, TypeError):
        raise HTTPException(
            status_code=502,
            detail="Invalid charging station data received from VDYUT."
        )

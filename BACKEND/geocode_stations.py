
import argparse
import time
import requests

from database import db

stations_collection = db["charging_stations"]

NOMINATIM_URL = "https://nominatim.openstreetmap.org/search"

HEADERS = {
    "User-Agent": "EV-SmartCharge-CollegeProject/1.0"
}


def geocode_location(location):
    params = {
        "q": f"{location}, India",
        "format": "jsonv2",
        "limit": 1,
        "countrycodes": "in"
    }

    response = requests.get(
        NOMINATIM_URL,
        params=params,
        headers=HEADERS,
        timeout=20
    )

    response.raise_for_status()

    results = response.json()

    if not results:
        return None

    result = results[0]

    return {
        "latitude": float(result["lat"]),
        "longitude": float(result["lon"]),
        "display_name": result["display_name"]
    }


def main():
    parser = argparse.ArgumentParser()

    parser.add_argument(
        "--apply",
        action="store_true",
        help="Save coordinates to MongoDB"
    )

    args = parser.parse_args()

    stations = list(
        stations_collection.find(
            {},
            {
                "_id": 0,
                "id": 1,
                "name": 1,
                "location": 1,
                "latitude": 1,
                "longitude": 1
            }
        ).sort("id", 1)
    )

    print("\nEV-SmartCharge Station Geocoding")
    print("=" * 55)

    if not args.apply:
        print("PREVIEW MODE: MongoDB will NOT be modified.\n")
    else:
        print("APPLY MODE: Coordinates will be saved to MongoDB.\n")

    for station in stations:
        station_id = station["id"]
        name = station.get("name", "Unknown")
        location = station.get("location", "")

        print(f"\nStation ID: {station_id}")
        print(f"Name: {name}")
        print(f"Location: {location}")

        if station.get("latitude") is not None and station.get("longitude") is not None:
            print("Coordinates already exist. Skipping.")
            continue

        try:
            result = geocode_location(location)

            if not result:
                print("No matching location found. Skipping.")
                continue

            latitude = result["latitude"]
            longitude = result["longitude"]

            print(f"Latitude: {latitude}")
            print(f"Longitude: {longitude}")
            print(f"Matched location: {result['display_name']}")

            if args.apply:
                stations_collection.update_one(
                    {"id": station_id},
                    {
                        "$set": {
                            "latitude": latitude,
                            "longitude": longitude
                        }
                    }
                )

                print("Coordinates saved successfully.")
            else:
                print("Preview only. No database changes made.")

        except requests.RequestException as error:
            print(f"Geocoding request failed: {error}")

        except (ValueError, KeyError, TypeError) as error:
            print(f"Invalid geocoding result: {error}")

        # Respect Nominatim's public service usage policy.
        time.sleep(1.1)

    print("\n" + "=" * 55)
    print("Geocoding process finished.")


if __name__ == "__main__":
    main()

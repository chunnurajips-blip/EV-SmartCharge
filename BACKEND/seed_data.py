from database import db

charging_stations = [
    {
        "id": 1,
        "name": "Bhopal EV Charging Hub",
        "location": "MP Nagar, Bhopal",
        "total_chargers": 5,
        "available_chargers": 3,
        "charging_type": "Fast Charging",
        "status": "Available"
    },
    {
        "id": 2,
        "name": "Indore Smart Charging Station",
        "location": "Vijay Nagar, Indore",
        "total_chargers": 4,
        "available_chargers": 0,
        "charging_type": "Normal Charging",
        "status": "Full"
    },
    {
        "id": 3,
        "name": "Patna EV Charging Point",
        "location": "Bailey Road, Patna",
        "total_chargers": 6,
        "available_chargers": 2,
        "charging_type": "Fast Charging",
        "status": "Available"
    }
]

collection = db["charging_stations"]

# Prevent duplicate sample records when running the script again
for station in charging_stations:
    collection.update_one(
        {"id": station["id"]},
        {"$setOnInsert": station},
        upsert=True
    )

print("Charging station sample data inserted successfully!")
print("Total stations:", collection.count_documents({}))
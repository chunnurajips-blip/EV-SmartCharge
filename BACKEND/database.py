import os
from pymongo import MongoClient
from dotenv import load_dotenv

# Load environment variables from .env
load_dotenv()

# Get MongoDB connection string
MONGODB_URL = os.getenv("MONGODB_URL")

if not MONGODB_URL:
    raise ValueError("MONGODB_URL is missing from the .env file")

# Connect to MongoDB Atlas
client = MongoClient(
    MONGODB_URL,
    serverSelectionTimeoutMS=5000
)

# Select project database
db = client["ev_smartcharge"]

# Test database connection
def check_database_connection():
    client.admin.command("ping")
    return True
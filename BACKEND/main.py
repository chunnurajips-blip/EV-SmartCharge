from fastapi import FastAPI

app = FastAPI(title="EV SmartCharge API")

@app.get("/")
def home():
    return {"message": "EV SmartCharge Backend Running"}

@app.get("/health")
def health():
    return {"status": "healthy"}
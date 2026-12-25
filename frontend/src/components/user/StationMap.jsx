import { useEffect, useState } from "react";
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  Polyline,
  CircleMarker,
  useMap,
} from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import "./StationMap.css";

import { getPublicStations, getExternalStations } from "../../services/api";

function getStationAvailability(station) {
  const availableValue = station.external
    ? station.available_evse
    : station.available_chargers;

  const totalValue = station.external
    ? station.total_evse
    : station.total_chargers;

  const available =
    availableValue !== null && availableValue !== undefined
      ? Number(availableValue)
      : NaN;

  const total =
    totalValue !== null && totalValue !== undefined ? Number(totalValue) : NaN;

  let status = "Unknown";
  let statusClass = "availability-unknown";

  if (Number.isFinite(available) && available > 0) {
    status = "Available";
    statusClass = "availability-available";
  } else if (
    !station.external &&
    Number.isFinite(total) &&
    total > 0 &&
    Number.isFinite(available) &&
    available <= 0
  ) {
    status = "Full";
    statusClass = "availability-full";
  }

  const percentage =
    Number.isFinite(available) && Number.isFinite(total) && total > 0
      ? Math.min(100, Math.max(0, (available / total) * 100))
      : null;

  return {
    available: Number.isFinite(available) ? available : null,
    total: Number.isFinite(total) ? total : null,
    percentage,
    status,
    statusClass,
  };
}

function createStationIcon(station) {
  const sourceClass = station.external
    ? "external-marker"
    : "registered-marker";

  const availability = getStationAvailability(station);

  return L.divIcon({
    className: "custom-station-marker",
    html: `
      <div class="station-marker ${sourceClass}">
        <span class="station-availability-dot ${availability.statusClass}"></span>
      </div>
    `,
    iconSize: [24, 24],
    iconAnchor: [12, 12],
    popupAnchor: [0, -12],
  });
}

function MapView({ locations }) {
  const map = useMap();

  useEffect(() => {
    if (locations.length > 0) {
      const bounds = L.latLngBounds(locations);

      map.fitBounds(bounds, {
        padding: [40, 40],
        maxZoom: 13,
      });
    }
  }, [locations, map]);

  return null;
}

function StationMap() {
  const [registeredStations, setRegisteredStations] = useState([]);
  const [externalStations, setExternalStations] = useState([]);

  const [userPosition, setUserPosition] = useState(null);
  const [selectedStation, setSelectedStation] = useState(null);

  const [routeCoordinates, setRouteCoordinates] = useState([]);
  const [routeInfo, setRouteInfo] = useState(null);

  const [loading, setLoading] = useState(true);
  const [locationLoading, setLocationLoading] = useState(false);
  const [routeLoading, setRouteLoading] = useState(false);

  const [error, setError] = useState("");
  const [routeError, setRouteError] = useState("");

  useEffect(() => {
    const loadStations = async () => {
      try {
        setLoading(true);
        setError("");

        const [registeredData, externalData] = await Promise.all([
          getPublicStations(),
          getExternalStations(),
        ]);

        setRegisteredStations(
          Array.isArray(registeredData)
            ? registeredData
            : registeredData.stations || [],
        );

        setExternalStations(externalData.stations || []);
      } catch (err) {
        setError(err.message || "Unable to load charging stations.");
      } finally {
        setLoading(false);
      }
    };

    loadStations();
  }, []);

  const allStations = [
    ...registeredStations.map((station) => ({
      ...station,
      source: "EV-SmartCharge",
      external: false,
    })),
    ...externalStations.map((station) => ({
      ...station,
      source: "External Network",
      external: true,
    })),
  ];

  const mappedStations = allStations.filter(
    (station) =>
      station.latitude !== null &&
      station.longitude !== null &&
      station.latitude !== undefined &&
      station.longitude !== undefined &&
      Number.isFinite(Number(station.latitude)) &&
      Number.isFinite(Number(station.longitude)),
  );

  const mapLocations = [
    ...mappedStations.map((station) => [
      Number(station.latitude),
      Number(station.longitude),
    ]),
    ...(userPosition ? [userPosition] : []),
  ];

  const findMyLocation = () => {
    if (!navigator.geolocation) {
      setError("Geolocation is not supported by this browser.");
      return;
    }

    setLocationLoading(true);
    setError("");

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setUserPosition([position.coords.latitude, position.coords.longitude]);

        setSelectedStation(null);
        setRouteCoordinates([]);
        setRouteInfo(null);
        setRouteError("");

        setLocationLoading(false);
      },
      (err) => {
        const messages = {
          1: "Location permission denied. Please allow location access.",
          2: "Your current location is unavailable.",
          3: "Location request timed out. Please try again.",
        };

        setError(messages[err.code] || "Unable to get your location.");
        setLocationLoading(false);
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0,
      },
    );
  };

  const showRoute = async (station) => {
    if (!userPosition) {
      setRouteError("Find your current location before requesting a route.");
      return;
    }

    const destination = [Number(station.latitude), Number(station.longitude)];

    setSelectedStation(station);
    setRouteCoordinates([]);
    setRouteInfo(null);
    setRouteError("");
    setRouteLoading(true);

    try {
      const [userLat, userLon] = userPosition;
      const [stationLat, stationLon] = destination;

      const routeUrl =
        `https://router.project-osrm.org/route/v1/driving/` +
        `${userLon},${userLat};${stationLon},${stationLat}` +
        "?overview=full&geometries=geojson";

      const response = await fetch(routeUrl);

      if (!response.ok) {
        throw new Error("Routing service is unavailable.");
      }

      const data = await response.json();

      if (data.code !== "Ok" || !data.routes?.length) {
        throw new Error("No driving route found for this station.");
      }

      const route = data.routes[0];

      setRouteCoordinates(
        route.geometry.coordinates.map(([longitude, latitude]) => [
          latitude,
          longitude,
        ]),
      );

      setRouteInfo({
        distance: (route.distance / 1000).toFixed(1),
        duration: Math.round(route.duration / 60),
      });
    } catch (err) {
      setRouteError(err.message || "Unable to calculate the driving route.");
    } finally {
      setRouteLoading(false);
    }
  };

  const openExternalNavigation = () => {
    if (!userPosition || !selectedStation) return;

    const [latitude, longitude] = userPosition;

    const destination = `${selectedStation.latitude},${selectedStation.longitude}`;

    const mapsUrl =
      `https://www.google.com/maps/dir/?api=1` +
      `&origin=${latitude},${longitude}` +
      `&destination=${destination}` +
      `&travelmode=driving`;

    window.open(mapsUrl, "_blank", "noopener,noreferrer");
  };

  return (
    <div className="station-map-page">
      <div className="station-map-header">
        <div>
          <h2>Charging Station Map</h2>
          <p>Find charging stations and navigate to them.</p>
        </div>

        <button
          className="map-location-button"
          onClick={findMyLocation}
          disabled={locationLoading}
        >
          {locationLoading ? "Finding Location..." : "Find My Location"}
        </button>
      </div>

      <div className="station-map-summary">
        <div className="map-stat-card">
          <span>Registered Stations</span>
          <strong>{registeredStations.length}</strong>
        </div>

        <div className="map-stat-card">
          <span>External Stations</span>
          <strong>{externalStations.length}</strong>
        </div>

        <div className="map-stat-card">
          <span>Stations on Map</span>
          <strong>{mappedStations.length}</strong>
        </div>
      </div>

      {loading && <p className="map-message">Loading charging stations...</p>}

      {error && <p className="map-error">{error}</p>}

      {!loading && !error && (
        <>
          <div className="map-legend">
            <span>
              <i className="legend-dot registered-dot"></i>
              EV-SmartCharge
            </span>

            <span>
              <i className="legend-dot external-dot"></i>
              External Network
            </span>

            <span>
              <i className="legend-dot user-dot"></i>
              Your Location
            </span>

            <span>
              <i className="legend-dot availability-available"></i>
              Chargers Available
            </span>

            <span>
              <i className="legend-dot availability-full"></i>
              Full
            </span>

            <span>
              <i className="legend-dot availability-unknown"></i>
              Unknown
            </span>
          </div>

          {mappedStations.length > 0 || userPosition ? (
            <MapContainer
              center={userPosition || [22.9734, 78.6569]}
              zoom={userPosition ? 12 : 5}
              scrollWheelZoom={true}
              className="station-leaflet-map"
            >
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />

              <MapView locations={mapLocations} />

              {userPosition && (
                <CircleMarker
                  center={userPosition}
                  radius={9}
                  pathOptions={{
                    color: "#ffffff",
                    fillColor: "#9333ea",
                    fillOpacity: 1,
                    weight: 3,
                  }}
                >
                  <Popup>Your Current Location</Popup>
                </CircleMarker>
              )}

              {mappedStations.map((station, index) => {
                const availability = getStationAvailability(station);

                return (
                  <Marker
                    key={`${station.source}-${station.id || station.external_id || index}`}
                    position={[
                      Number(station.latitude),
                      Number(station.longitude),
                    ]}
                    icon={createStationIcon(station)}
                  >
                    <Popup>
                      <div className="station-map-popup">
                        <div className="popup-heading">
                          <strong>{station.name || "Charging Station"}</strong>

                          <span className="popup-network">
                            {station.source}
                          </span>
                        </div>

                        <p className="popup-address">
                          {station.address ||
                            station.location ||
                            station.city ||
                            "Address unavailable"}
                        </p>

                        <div className="popup-availability">
                          <div className="popup-availability-heading">
                            <span>Availability Status</span>

                            <strong
                              className={`popup-status ${availability.statusClass}`}
                            >
                              {availability.status}
                            </strong>
                          </div>

                          <div className="popup-charger-count">
                            <strong>
                              {availability.available ?? "?"}
                              {" / "}
                              {availability.total ?? "?"}
                            </strong>

                            <span>
                              {station.external
                                ? "Available EVSEs"
                                : "Available Chargers"}
                            </span>
                          </div>

                          <div className="popup-progress-track">
                            <div
                              className={`popup-progress-fill ${availability.statusClass}`}
                              style={{
                                width: `${availability.percentage ?? 0}%`,
                              }}
                            ></div>
                          </div>

                          <span className="popup-percentage">
                            {availability.percentage !== null
                              ? `${availability.percentage.toFixed(0)}% available`
                              : "Availability percentage unavailable"}
                          </span>
                        </div>

                        <div className="popup-details">
                          <div>
                            <span>Charging Type</span>
                            <strong>
                              {station.charging_type || "Unknown"}
                            </strong>
                          </div>

                          <div>
                            <span>Network</span>
                            <strong>{station.source}</strong>
                          </div>
                        </div>

                        <button
                          className="station-route-button"
                          onClick={() => showRoute(station)}
                          disabled={!userPosition || routeLoading}
                        >
                          {routeLoading && selectedStation === station
                            ? "Calculating Route..."
                            : "Get Driving Route"}
                        </button>

                        {!userPosition && (
                          <p className="popup-location-hint">
                            Find your location to get driving directions.
                          </p>
                        )}
                      </div>
                    </Popup>
                  </Marker>
                );
              })}

              {routeCoordinates.length > 0 && (
                <Polyline
                  positions={routeCoordinates}
                  pathOptions={{
                    color: "#2684ff",
                    weight: 6,
                    opacity: 0.85,
                  }}
                />
              )}
            </MapContainer>
          ) : (
            <p className="map-message">
              No stations with coordinates are available yet. Find your location
              or add station coordinates.
            </p>
          )}

          {routeError && <p className="map-error">{routeError}</p>}

          {routeInfo && selectedStation && (
            <div className="map-route-info">
              <h3>Route to {selectedStation.name}</h3>

              <p>
                Distance: <strong>{routeInfo.distance} km</strong>
              </p>

              <p>
                Estimated driving time:{" "}
                <strong>
                  {routeInfo.duration < 60
                    ? `${routeInfo.duration} minutes`
                    : `${Math.floor(routeInfo.duration / 60)} hr ${
                        routeInfo.duration % 60
                      } min`}
                </strong>
              </p>

              <button
                className="station-route-button"
                onClick={openExternalNavigation}
              >
                Open Google Maps Navigation
              </button>
            </div>
          )}

          <p className="map-coordinate-note">
            Routes and travel times are estimates. Live traffic is not included.
            External station availability is reported by its data provider.
          </p>
        </>
      )}
    </div>
  );
}

export default StationMap;

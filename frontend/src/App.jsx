import { useEffect, useState } from "react";
const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000"
).replace(/\/+$/, "");
import "./App.css";

import Login from "./components/auth/login";
import Register from "./components/auth/Register";
import OwnerDashboard from "./components/owner/OwnerDashboard";
import AdminDashboard from "./components/admin/AdminDashboard";
import UserDashboard from "./components/user/UserDashboard";

import {
  getToken,
  getCurrentUser,
  logoutUser,
  createStation,
} from "./services/api";

function App() {
  // Authentication state
  const [currentUser, setCurrentUser] = useState(null);
  const [authPage, setAuthPage] = useState("dashboard");
  const [checkingSession, setCheckingSession] = useState(true);

  // Restore the authenticated session after page refresh
  useEffect(() => {
    const restoreSession = async () => {
      if (!getToken()) {
        setCheckingSession(false);
        return;
      }

      try {
        const data = await getCurrentUser();
        setCurrentUser(data);
      } catch {
        logoutUser();
        setCurrentUser(null);
      } finally {
        setCheckingSession(false);
      }
    };

    restoreSession();
  }, []);
  const [backendStatus, setBackendStatus] = useState("Checking...");
  const [backendMessage, setBackendMessage] = useState("");

  const [stations, setStations] = useState([]);
  const [loadingStations, setLoadingStations] = useState(true);
  const [stationError, setStationError] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");

  const [showAddForm, setShowAddForm] = useState(false);
  const [addingStation, setAddingStation] = useState(false);
  const [formMessage, setFormMessage] = useState("");
  const [formError, setFormError] = useState("");

  const [newStation, setNewStation] = useState({
    id: "",
    name: "",
    location: "",
    total_chargers: "",
    available_chargers: "",
    charging_type: "Fast Charging",
  });

  useEffect(() => {
    // Backend health check
    fetch(`${API_BASE_URL}/health`)
      .then((response) => {
        if (!response.ok) {
          throw new Error("Backend request failed");
        }
        return response.json();
      })
      .then((data) => {
        setBackendStatus(data.status);
        setBackendMessage(data.message);
      })
      .catch(() => {
        setBackendStatus("Disconnected");
        setBackendMessage("Cannot connect to FastAPI backend.");
      });

    // Fetch charging stations
    fetch(`${API_BASE_URL}/stations`)
      .then((response) => {
        if (!response.ok) {
          throw new Error("Failed to fetch charging stations");
        }
        return response.json();
      })
      .then((data) => {
        setStations(data.stations);
        setLoadingStations(false);
      })
      .catch((error) => {
        setStationError(error.message);
        setLoadingStations(false);
      });
  }, []);

  // Handle form input changes
  const handleStationChange = (e) => {
    const { name, value } = e.target;

    setNewStation((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  // Submit new charging station
  const handleAddStation = async (e) => {
    e.preventDefault();

    setAddingStation(true);
    setFormMessage("");
    setFormError("");

    try {
      const stationData = {
        ...newStation,
        id: Number(newStation.id),
        total_chargers: Number(newStation.total_chargers),
        available_chargers: Number(newStation.available_chargers),
      };

      const data = await createStation(stationData);

      // Refresh station list from MongoDB through FastAPI
      const stationsResponse = await fetch(`${API_BASE_URL}/stations`);

      if (!stationsResponse.ok) {
        throw new Error("Station added, but dashboard refresh failed");
      }

      const stationsData = await stationsResponse.json();

      setStations(stationsData.stations);
      setFormMessage("Charging station added successfully!");

      setNewStation({
        id: "",
        name: "",
        location: "",
        total_chargers: "",
        available_chargers: "",
        charging_type: "Fast Charging",
      });

      setShowAddForm(false);
    } catch (error) {
      setFormError(error.message);
    } finally {
      setAddingStation(false);
    }
  };

  // Dynamic dashboard statistics
  const totalStations = stations.length;

  const totalChargers = stations.reduce(
    (total, station) => total + station.total_chargers,
    0,
  );

  const availableChargers = stations.reduce(
    (total, station) => total + station.available_chargers,
    0,
  );

  const fullStations = stations.filter(
    (station) => station.status === "Full",
  ).length;

  // Search and filter charging stations
  const filteredStations = stations.filter((station) => {
    const matchesSearch =
      station.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      station.location.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesStatus =
      statusFilter === "All" ||
      (statusFilter === "Available" && station.available_chargers > 0) ||
      (statusFilter === "Full" && station.available_chargers === 0);

    return matchesSearch && matchesStatus;
  });

  // Additional dashboard analytics
  const occupiedChargers = totalChargers - availableChargers;

  const availableStations = stations.filter(
    (station) => station.available_chargers > 0,
  ).length;

  const networkAvailability =
    totalChargers > 0
      ? Math.round((availableChargers / totalChargers) * 100)
      : 0;

  const networkUtilization =
    totalChargers > 0
      ? Math.round((occupiedChargers / totalChargers) * 100)
      : 0;

  // Show a loading screen while restoring the session
  if (checkingSession) {
    return (
      <main className="auth-page">
        <div className="auth-card">
          <h2>EV-SmartCharge</h2>
          <p>Restoring your session...</p>
        </div>
      </main>
    );
  }

  // Login page
  if (authPage === "login") {
    return (
      <Login
        onLoginSuccess={(user) => {
          setCurrentUser(user);
          setAuthPage("dashboard");
        }}
        onSwitchToRegister={() => setAuthPage("register")}
      />
    );
  }

  // Registration page
  if (authPage === "register") {
    return (
      <Register
        onRegistrationSuccess={() => setAuthPage("login")}
        onSwitchToLogin={() => setAuthPage("login")}
      />
    );
  }

  // Platform Admin dashboard
  if (currentUser?.role === "admin") {
    return (
      <AdminDashboard
        currentUser={currentUser}
        onLogout={() => {
          logoutUser();
          setCurrentUser(null);
          setAuthPage("dashboard");
        }}
      />
    );
  }

  // Station Owner dashboard
  if (currentUser?.role === "station_owner") {
    return (
      <OwnerDashboard
        currentUser={currentUser}
        onLogout={() => {
          logoutUser();
          setCurrentUser(null);
          setAuthPage("dashboard");
        }}
      />
    );
  }

  // Normal User dashboard
  if (currentUser?.role === "user") {
    return (
      <UserDashboard
        currentUser={currentUser}
        onLogout={() => {
          logoutUser();
          setCurrentUser(null);
          setAuthPage("dashboard");
        }}
      />
    );
  }

  return (
    <div className="app">
      {/* Top Navigation */}
      <header className="dashboard-header">
        <div className="brand-section">
          <div className="brand-icon">⚡</div>
          <div>
            <h1>EV-SmartCharge</h1>
            <span>INTELLIGENT MOBILITY NETWORK</span>
          </div>
        </div>

        <div className="header-right">
          <div
            className={`connection-indicator ${
              backendStatus === "healthy" ? "connected" : "disconnected"
            }`}
          >
            <span className="connection-dot"></span>
            {backendStatus === "healthy" ? "System Online" : backendStatus}
          </div>

          {currentUser ? (
            <div className="user-session">
              <span className="header-label">
                {currentUser.name} · {currentUser.role}
              </span>

              <button
                type="button"
                className="auth-header-button"
                onClick={() => {
                  logoutUser();
                  setCurrentUser(null);
                  setAuthPage("dashboard");
                }}
              >
                Logout
              </button>
            </div>
          ) : (
            <div className="user-session">
              <button
                type="button"
                className="auth-header-button"
                onClick={() => setAuthPage("login")}
              >
                Sign In
              </button>

              <button
                type="button"
                className="auth-header-button auth-register-button"
                onClick={() => setAuthPage("register")}
              >
                Create Account
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Hero Section */}
      <section className="hero-section">
        <div className="hero-content">
          <span className="hero-tag">NEXT GENERATION EV INFRASTRUCTURE</span>

          <h2>
            Powering a<span> Sustainable Future.</span>
          </h2>

          <p>
            Intelligent EV charging infrastructure, real-time station
            availability and data-driven energy management.
          </p>

          <div className="hero-status">
            <span>●</span>
            {backendMessage || "Connecting to energy network..."}
          </div>
        </div>

        <div className="hero-visual">
          <div className="energy-orbit orbit-one"></div>
          <div className="energy-orbit orbit-two"></div>
          <div className="energy-core">⚡</div>
          <span className="orbit-label">CLEAN ENERGY</span>
        </div>
      </section>

      {/* Dashboard Analytics */}
      <section className="dashboard-section">
        <div className="section-heading">
          <div>
            <span className="section-tag">NETWORK OVERVIEW</span>
            <h2>Infrastructure Analytics</h2>
          </div>
          <span className="data-label">LIVE DATABASE METRICS</span>
        </div>

        <div className="stats-container">
          <div className="stat-card stat-green">
            <div className="stat-top">
              <span>Total Stations</span>
              <span className="stat-icon">⌖</span>
            </div>
            <h3>{totalStations}</h3>
            <p>Charging locations</p>
          </div>

          <div className="stat-card stat-blue">
            <div className="stat-top">
              <span>Total Chargers</span>
              <span className="stat-icon">⚡</span>
            </div>
            <h3>{totalChargers}</h3>
            <p>Network capacity</p>
          </div>

          <div className="stat-card stat-cyan">
            <div className="stat-top">
              <span>Available Chargers</span>
              <span className="stat-icon">✓</span>
            </div>
            <h3>{availableChargers}</h3>
            <p>Ready for EV charging</p>
          </div>

          <div className="stat-card stat-orange">
            <div className="stat-top">
              <span>Full Stations</span>
              <span className="stat-icon">!</span>
            </div>
            <h3>{fullStations}</h3>
            <p>No available chargers</p>
          </div>
        </div>
      </section>

      {/* Network Intelligence */}
      <section className="dashboard-section">
        <div className="section-heading">
          <div>
            <span className="section-tag">ENERGY INTELLIGENCE</span>
            <h2>Network Performance</h2>
          </div>
        </div>

        <div className="intelligence-grid">
          <div className="intelligence-card">
            <span className="intelligence-label">CHARGER AVAILABILITY</span>

            <div className="metric-value">{networkAvailability}%</div>

            <div className="metric-track">
              <div
                className="metric-fill availability-fill"
                style={{ width: `${networkAvailability}%` }}
              ></div>
            </div>

            <p>{availableChargers} chargers currently available</p>
          </div>

          <div className="intelligence-card">
            <span className="intelligence-label">NETWORK UTILIZATION</span>

            <div className="metric-value">{networkUtilization}%</div>

            <div className="metric-track">
              <div
                className="metric-fill utilization-fill"
                style={{ width: `${networkUtilization}%` }}
              ></div>
            </div>

            <p>{occupiedChargers} chargers currently occupied</p>
          </div>

          <div className="intelligence-card">
            <span className="intelligence-label">ACTIVE LOCATIONS</span>

            <div className="metric-value">
              {availableStations}
              <span className="metric-total"> / {totalStations}</span>
            </div>

            <div className="metric-track">
              <div
                className="metric-fill locations-fill"
                style={{
                  width: `${
                    totalStations > 0
                      ? (availableStations / totalStations) * 100
                      : 0
                  }%`,
                }}
              ></div>
            </div>

            <p>Stations with available chargers</p>
          </div>
        </div>
      </section>

      {/* Charging Station Management */}
      <section className="dashboard-section station-section">
        <div className="section-heading station-heading">
          <div>
            <span className="section-tag">INFRASTRUCTURE MANAGEMENT</span>
            <h2>Charging Network</h2>
            <p>Monitor and manage your EV charging locations.</p>
          </div>
        </div>

        {/* Add New Station Button */}
        {currentUser?.role === "admin" && (
          <div className="station-actions">
            <button
              type="button"
              className="add-station-button"
              onClick={() => {
                setShowAddForm((prev) => !prev);
                setFormMessage("");
                setFormError("");
              }}
            >
              {showAddForm ? "Cancel" : "+ Add New Station"}
            </button>
          </div>
        )}

        {/* Form Messages */}
        {formMessage && <p className="form-success">{formMessage}</p>}
        {formError && <p className="form-error">{formError}</p>}

        {/* Add Station Form */}
        {currentUser?.role === "admin" && showAddForm && (
          <form className="station-form" onSubmit={handleAddStation}>
            <h3>Add New Charging Station</h3>

            <div className="station-form-grid">
              <input
                name="id"
                type="number"
                min="1"
                placeholder="Station ID"
                value={newStation.id}
                onChange={handleStationChange}
                required
              />

              <input
                name="name"
                type="text"
                placeholder="Station Name"
                value={newStation.name}
                onChange={handleStationChange}
                required
              />

              <input
                name="location"
                type="text"
                placeholder="Location"
                value={newStation.location}
                onChange={handleStationChange}
                required
              />

              <input
                name="total_chargers"
                type="number"
                min="1"
                placeholder="Total Chargers"
                value={newStation.total_chargers}
                onChange={handleStationChange}
                required
              />

              <input
                name="available_chargers"
                type="number"
                min="0"
                placeholder="Available Chargers"
                value={newStation.available_chargers}
                onChange={handleStationChange}
                required
              />

              <select
                name="charging_type"
                value={newStation.charging_type}
                onChange={handleStationChange}
              >
                <option value="Fast Charging">Fast Charging</option>
                <option value="Normal Charging">Normal Charging</option>
              </select>
            </div>

            <button type="submit" disabled={addingStation}>
              {addingStation ? "Adding..." : "Save Station"}
            </button>
          </form>
        )}

        {/* Search and Filters */}
        <div className="station-filters">
          <input
            type="text"
            placeholder="⌕  Search stations or locations..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="station-search"
          />

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="status-filter"
          >
            <option value="All">All Stations</option>
            <option value="Available">Available</option>
            <option value="Full">Full</option>
          </select>
        </div>

        {loadingStations && (
          <p className="loading-message">Loading charging network...</p>
        )}

        {stationError && <p className="form-error">{stationError}</p>}

        {!loadingStations && !stationError && (
          <>
            <div className="station-results-heading">
              <span>{filteredStations.length} stations found</span>
              <span>LIVE NETWORK DATA</span>
            </div>

            <div className="stations-container">
              {filteredStations.map((station) => {
                const availability =
                  station.total_chargers > 0
                    ? Math.round(
                        (station.available_chargers / station.total_chargers) *
                          100,
                      )
                    : 0;

                const isAvailable = station.available_chargers > 0;

                return (
                  <div className="station-card" key={station.id}>
                    <div className="station-card-top">
                      <span className="station-card-icon">⚡</span>

                      <span
                        className={`status-badge ${
                          isAvailable ? "available" : "full"
                        }`}
                      >
                        {isAvailable ? "Available" : "Full"}
                      </span>
                    </div>

                    <h3>{station.name}</h3>

                    <p className="station-location">
                      <span>⌖</span> {station.location}
                    </p>

                    <div className="station-type">{station.charging_type}</div>

                    <div className="station-divider"></div>

                    <div className="charger-info">
                      <span>Available Chargers</span>
                      <strong>
                        {station.available_chargers} / {station.total_chargers}
                      </strong>
                    </div>

                    <div className="progress-bar">
                      <div
                        className={`progress-fill ${
                          isAvailable ? "available-fill" : "full-fill"
                        }`}
                        style={{ width: `${availability}%` }}
                      ></div>
                    </div>

                    <div className="station-card-footer">
                      <span>Charger availability</span>
                      <strong>{availability}%</strong>
                    </div>
                  </div>
                );
              })}

              {filteredStations.length === 0 && (
                <p className="no-stations">
                  No charging stations found. Try changing your search or
                  filter.
                </p>
              )}
            </div>
          </>
        )}
      </section>

      {/* Future Intelligence Preview */}
      <section className="future-section">
        <div>
          <span className="section-tag">COMING NEXT</span>
          <h2>Predictive Energy Intelligence</h2>
          <p>
            Moving beyond station monitoring towards intelligent charging demand
            forecasting, smart recommendations and future infrastructure
            planning.
          </p>
        </div>

        <div className="future-icon">◈</div>
      </section>

      {/* Footer */}
      <footer className="dashboard-footer">
        <span>EV-SmartCharge © 2026</span>
        <span>Building a cleaner mobility future.</span>
      </footer>
    </div>
  );
}

export default App;

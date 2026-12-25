import { useCallback, useEffect, useState } from "react";
import {
  getPublicStations,
  startChargingSession,
  endChargingSession,
  getMyChargingSessions,
} from "../../services/api";
import "./UserDashboard.css";
import StationMap from "./StationMap";

function UserDashboard({ currentUser, onLogout }) {
  const [stations, setStations] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionLoading, setActionLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [activePage, setActivePage] = useState("stations");

  const loadDashboard = useCallback(async () => {
    try {
      setError("");

      const [stationData, sessionData] = await Promise.all([
        getPublicStations(),
        getMyChargingSessions(),
      ]);

      setStations(stationData.stations || []);
      setSessions(sessionData.sessions || []);
    } catch (err) {
      setError(err.message || "Unable to load dashboard.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const activeSession = sessions.find((session) => session.status === "active");

  const completedSessions = sessions.filter(
    (session) => session.status === "completed",
  );

  const totalEnergy = completedSessions.reduce(
    (total, session) => total + Number(session.energy_consumed_kwh || 0),
    0,
  );

  const handleStartSession = async (stationId) => {
    if (actionLoading) return;

    try {
      setActionLoading(true);
      setMessage("");
      setError("");

      const result = await startChargingSession(stationId);

      setMessage(result.message || "Charging session started successfully.");

      await loadDashboard();
      setActivePage("overview");
    } catch (err) {
      setError(err.message || "Unable to start charging session.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleEndSession = async () => {
    if (!activeSession || actionLoading) return;

    const confirmed = window.confirm(
      "Are you sure you want to end this charging session?",
    );

    if (!confirmed) return;

    try {
      setActionLoading(true);
      setMessage("");
      setError("");

      const result = await endChargingSession(activeSession.session_id);

      setMessage(result.message || "Charging session completed.");

      await loadDashboard();
      setActivePage("history");
    } catch (err) {
      setError(err.message || "Unable to end charging session.");
    } finally {
      setActionLoading(false);
    }
  };

  const formatDate = (value) => {
    if (!value) return "—";

    return new Date(value).toLocaleString("en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
    });
  };

  if (loading) {
    return (
      <div className="user-loading-screen">
        <div className="user-loading-card">
          <h2>⚡ EV-SmartCharge</h2>
          <p>Loading your charging dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="user-dashboard">
      <aside className="user-sidebar">
        <div className="user-brand">
          <span className="user-brand-icon">⚡</span>
          <div>
            <h2>EV-SmartCharge</h2>
            <span>USER PORTAL</span>
          </div>
        </div>

        <nav className="user-navigation">
          <button
            className={activePage === "overview" ? "active" : ""}
            onClick={() => setActivePage("overview")}
          >
            ◈ Overview
          </button>

          <button
            className={activePage === "stations" ? "active" : ""}
            onClick={() => setActivePage("stations")}
          >
            ⚡ Find Stations
          </button>

          <button
            className={activePage === "map" ? "active" : ""}
            onClick={() => setActivePage("map")}
          >
            🗺 Station Map
          </button>

          <button
            className={activePage === "history" ? "active" : ""}
            onClick={() => setActivePage("history")}
          >
            ▤ Charging History
          </button>
        </nav>

        <div className="user-sidebar-bottom">
          <div className="user-profile">
            <div className="user-avatar">
              {currentUser?.name?.charAt(0)?.toUpperCase() || "U"}
            </div>

            <div>
              <strong>{currentUser?.name || "User"}</strong>
              <span>EV Customer</span>
            </div>
          </div>

          <button className="user-logout-button" onClick={onLogout}>
            ↗ Logout
          </button>
        </div>
      </aside>

      <main className="user-main">
        <header className="user-topbar">
          <div>
            <span className="user-eyebrow">CUSTOMER PORTAL</span>
            <h1>
              {activePage === "overview"
                ? "My Dashboard"
                : activePage === "stations"
                  ? "Find Charging Stations"
                  : activePage === "map"
                    ? "Station Map & Navigation"
                    : "Charging History"}
            </h1>
          </div>

          <button className="user-refresh-button" onClick={loadDashboard}>
            ↻ Refresh
          </button>
        </header>

        {message && <div className="user-success-message">{message}</div>}

        {error && <div className="user-error-message">{error}</div>}

        {activePage === "overview" && (
          <>
            <section className="user-welcome-card">
              <div>
                <span>WELCOME BACK</span>
                <h2>Hello, {currentUser?.name || "EV Driver"}!</h2>
                <p>
                  Your smart charging network is ready. Find a station and power
                  your journey.
                </p>
              </div>
              <div className="user-welcome-icon">⚡</div>
            </section>

            <section className="user-stat-grid">
              <div className="user-stat-card">
                <span>Total Sessions</span>
                <strong>{sessions.length}</strong>
              </div>

              <div className="user-stat-card">
                <span>Completed Sessions</span>
                <strong>{completedSessions.length}</strong>
              </div>

              <div className="user-stat-card">
                <span>Energy Consumed</span>
                <strong>{totalEnergy.toFixed(2)} kWh</strong>
              </div>

              <div className="user-stat-card">
                <span>Available Stations</span>
                <strong>
                  {
                    stations.filter((station) => station.available_chargers > 0)
                      .length
                  }
                </strong>
              </div>
            </section>

            <section className="user-content-card">
              <div className="user-section-heading">
                <div>
                  <span>CHARGING STATUS</span>
                  <h2>Active Charging Session</h2>
                </div>
                <span className="user-live-badge">LIVE STATUS</span>
              </div>

              {activeSession ? (
                <div className="user-active-session">
                  <div>
                    <span className="user-active-label">IN PROGRESS</span>
                    <h3>{activeSession.station_name}</h3>
                    <p>Session ID: {activeSession.session_id}</p>
                    <p>Started: {formatDate(activeSession.started_at)}</p>
                  </div>

                  <button
                    className="user-end-button"
                    onClick={handleEndSession}
                    disabled={actionLoading}
                  >
                    {actionLoading ? "Processing..." : "End Charging"}
                  </button>
                </div>
              ) : (
                <div className="user-empty-state">
                  <span>🔌</span>
                  <h3>No Active Charging Session</h3>
                  <p>Find a nearby charging station to start charging.</p>
                  <button onClick={() => setActivePage("stations")}>
                    Find Stations
                  </button>
                </div>
              )}
            </section>

            <section className="user-content-card">
              <div className="user-section-heading">
                <div>
                  <span>NETWORK</span>
                  <h2>Available Charging Stations</h2>
                </div>

                <button
                  className="user-text-button"
                  onClick={() => setActivePage("stations")}
                >
                  View All →
                </button>
              </div>

              <div className="user-station-grid">
                {stations
                  .filter((station) => station.available_chargers > 0)
                  .slice(0, 3)
                  .map((station) => (
                    <div className="user-station-card" key={station.id}>
                      <span className="user-station-icon">⚡</span>
                      <h3>{station.name}</h3>
                      <p>{station.location}</p>
                      <span className="user-availability">
                        {station.available_chargers} chargers available
                      </span>
                    </div>
                  ))}

                {stations.filter((station) => station.available_chargers > 0)
                  .length === 0 && (
                  <p>No available charging stations currently.</p>
                )}
              </div>
            </section>
          </>
        )}

        {activePage === "stations" && (
          <section className="user-content-card">
            <div className="user-section-heading">
              <div>
                <span>CHARGING NETWORK</span>
                <h2>Choose Your Charging Station</h2>
              </div>
            </div>

            {activeSession && (
              <div className="user-info-message">
                You already have an active charging session. End it before
                starting another session.
              </div>
            )}

            <div className="user-station-grid">
              {stations.map((station) => {
                const available = station.available_chargers > 0;

                return (
                  <div className="user-station-card" key={station.id}>
                    <div className="user-station-card-top">
                      <span className="user-station-icon">⚡</span>
                      <span
                        className={`user-availability-badge ${
                          available ? "available" : "full"
                        }`}
                      >
                        {available ? "Available" : "Full"}
                      </span>
                    </div>

                    <h3>{station.name}</h3>
                    <p>⌖ {station.location}</p>

                    <div className="user-station-detail">
                      <span>Charging Type</span>
                      <strong>{station.charging_type}</strong>
                    </div>

                    <div className="user-station-detail">
                      <span>Available Chargers</span>
                      <strong>
                        {station.available_chargers} / {station.total_chargers}
                      </strong>
                    </div>

                    <button
                      className="user-start-button"
                      disabled={
                        !available || Boolean(activeSession) || actionLoading
                      }
                      onClick={() => handleStartSession(station.id)}
                    >
                      {actionLoading
                        ? "Processing..."
                        : activeSession
                          ? "Session Already Active"
                          : available
                            ? "Start Charging"
                            : "Station Full"}
                    </button>
                  </div>
                );
              })}

              {stations.length === 0 && <p>No charging stations found.</p>}
            </div>
          </section>
        )}
        {activePage === "map" && <StationMap />}
        {activePage === "history" && (
          <section className="user-content-card">
            <div className="user-section-heading">
              <div>
                <span>MY ACTIVITY</span>
                <h2>Charging Session History</h2>
              </div>
            </div>

            {sessions.length === 0 ? (
              <div className="user-empty-state">
                <span>▤</span>
                <h3>No Charging History</h3>
                <p>Your charging sessions will appear here.</p>
              </div>
            ) : (
              <div className="user-table-wrapper">
                <table className="user-table">
                  <thead>
                    <tr>
                      <th>Station</th>
                      <th>Energy</th>
                      <th>Duration</th>
                      <th>Started At</th>
                      <th>Ended At</th>
                      <th>Status</th>
                    </tr>
                  </thead>

                  <tbody>
                    {sessions.map((session) => (
                      <tr key={session.session_id}>
                        <td>{session.station_name}</td>
                        <td>
                          {Number(session.energy_consumed_kwh || 0).toFixed(2)}{" "}
                          kWh
                        </td>
                        <td>
                          {session.duration_minutes == null
                            ? "In progress"
                            : `${session.duration_minutes} min`}
                        </td>
                        <td>{formatDate(session.started_at)}</td>
                        <td>{formatDate(session.ended_at)}</td>
                        <td>
                          <span
                            className={`user-history-status ${session.status}`}
                          >
                            {session.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        <footer className="user-footer">
          EV-SmartCharge © 2026 · Intelligent Mobility Network
        </footer>
      </main>
    </div>
  );
}

export default UserDashboard;

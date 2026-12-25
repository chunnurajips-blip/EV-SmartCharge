import { useCallback, useEffect, useState } from "react";
import {
  getOwnerRequests,
  approveOwner,
  rejectOwner,
  getApprovedOwners,
  getUnassignedStations,
  assignStation,
  getPublicStations,
  logoutUser,
} from "../../services/api";
import "./AdminDashboard.css";
import CapacityRequestManagement from "./CapacityRequestManagement";
import ChargingSessionManagement from "./ChargingSessionManagement";

function AdminDashboard({ currentUser, onLogout }) {
  const [activePage, setActivePage] = useState("overview");

  const [ownerRequests, setOwnerRequests] = useState([]);
  const [approvedOwners, setApprovedOwners] = useState([]);
  const [unassignedStations, setUnassignedStations] = useState([]);
  const [networkStations, setNetworkStations] = useState([]);

  const [selectedOwner, setSelectedOwner] = useState("");
  const [selectedStation, setSelectedStation] = useState("");

  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const loadDashboardData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [requestsData, ownersData, unassignedData, stationsData] =
        await Promise.all([
          getOwnerRequests(),
          getApprovedOwners(),
          getUnassignedStations(),
          getPublicStations(),
        ]);

      setOwnerRequests(requestsData.requests || []);
      setApprovedOwners(ownersData.owners || []);
      setUnassignedStations(unassignedData.stations || []);
      setNetworkStations(stationsData.stations || []);
    } catch (err) {
      setError(err.message || "Unable to load Admin dashboard.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  const handleOwnerAction = async (ownerId, action) => {
    setActionLoading(ownerId);
    setError("");
    setMessage("");

    try {
      if (action === "approve") {
        await approveOwner(ownerId);
        setMessage("Station Owner approved successfully.");
      } else {
        await rejectOwner(ownerId);
        setMessage("Station Owner request rejected.");
      }

      await loadDashboardData();
    } catch (err) {
      setError(err.message || "Owner action failed.");
    } finally {
      setActionLoading("");
    }
  };

  const handleAssignStation = async (event) => {
    event.preventDefault();

    if (!selectedStation || !selectedOwner) {
      setError("Please select both a station and an owner.");
      return;
    }

    setActionLoading("assignment");
    setError("");
    setMessage("");

    try {
      const result = await assignStation(
        Number(selectedStation),
        selectedOwner,
      );

      setMessage(result.message || "Station assigned successfully.");

      setSelectedStation("");
      setSelectedOwner("");

      await loadDashboardData();
    } catch (err) {
      setError(err.message || "Station assignment failed.");
    } finally {
      setActionLoading("");
    }
  };

  const totalStations = networkStations.length;

  const totalChargers = networkStations.reduce(
    (total, station) => total + Number(station.total_chargers || 0),
    0,
  );

  const availableChargers = networkStations.reduce(
    (total, station) => total + Number(station.available_chargers || 0),
    0,
  );

  const navigation = [
    { id: "overview", icon: "◫", label: "Overview" },
    { id: "owners", icon: "♙", label: "Owner Management" },
    { id: "assignment", icon: "⌖", label: "Station Assignment" },
    { id: "network", icon: "⌘", label: "Network Monitoring" },
    { id: "capacity", icon: "⚡", label: "Capacity Requests" },
    { id: "sessions", icon: "🔋", label: "Charging Sessions" },
    { id: "analytics", icon: "▥", label: "Analytics" },
  ];

  const pageTitles = {
    overview: "Platform Overview",
    owners: "Owner Management",
    assignment: "Station Assignment",
    network: "Network Monitoring",
    capacity: "Capacity Request Review",
    sessions: "Charging Session Monitoring",
    analytics: "Platform Analytics",
  };

  return (
    <div className="admin-layout">
      <aside className="admin-sidebar">
        <div className="admin-brand">
          <span className="admin-brand-icon">⚡</span>
          <div>
            <h2>EV-SmartCharge</h2>
            <span>PLATFORM CONTROL</span>
          </div>
        </div>

        <div className="admin-nav-label">MANAGEMENT</div>

        <nav className="admin-navigation">
          {navigation.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`admin-nav-item ${
                activePage === item.id ? "active" : ""
              }`}
              onClick={() => {
                setActivePage(item.id);
                setError("");
                setMessage("");
              }}
            >
              <span>{item.icon}</span>
              {item.label}
              {item.id === "owners" && ownerRequests.length > 0 && (
                <span className="admin-nav-count">{ownerRequests.length}</span>
              )}
            </button>
          ))}
        </nav>

        <div className="admin-sidebar-bottom">
          <div className="admin-profile">
            <div className="admin-avatar">
              {currentUser?.name?.charAt(0)?.toUpperCase() || "A"}
            </div>
            <div>
              <strong>{currentUser?.name || "Administrator"}</strong>
              <span>Platform Admin</span>
            </div>
          </div>

          <button
            type="button"
            className="admin-logout"
            onClick={() => {
              logoutUser();
              onLogout();
            }}
          >
            ↗ Logout
          </button>
        </div>
      </aside>

      <main className="admin-main">
        <header className="admin-topbar">
          <div>
            <span className="admin-breadcrumb">
              PLATFORM / {activePage.toUpperCase()}
            </span>
            <h1>{pageTitles[activePage]}</h1>
          </div>

          <button
            type="button"
            className="admin-refresh"
            onClick={loadDashboardData}
            disabled={loading}
          >
            ↻ {loading ? "Refreshing..." : "Refresh Data"}
          </button>
        </header>

        <section className="admin-content">
          {error && <div className="admin-alert error">{error}</div>}
          {message && <div className="admin-alert success">{message}</div>}

          {loading ? (
            <div className="admin-loading">Loading platform information...</div>
          ) : (
            <>
              {activePage === "overview" && (
                <>
                  <div className="admin-welcome">
                    <div>
                      <span className="admin-section-tag">CONTROL CENTER</span>
                      <h2>Welcome back, {currentUser?.name}</h2>
                      <p>
                        Monitor your charging network and manage platform
                        operations from one place.
                      </p>
                    </div>
                    <div className="admin-welcome-icon">◈</div>
                  </div>

                  <div className="admin-stat-grid">
                    <div className="admin-stat-card">
                      <span>Total Stations</span>
                      <strong>{totalStations}</strong>
                      <small>Registered locations</small>
                    </div>

                    <div className="admin-stat-card">
                      <span>Network Chargers</span>
                      <strong>{totalChargers}</strong>
                      <small>Total charging capacity</small>
                    </div>

                    <div className="admin-stat-card">
                      <span>Available Chargers</span>
                      <strong>{availableChargers}</strong>
                      <small>Currently available</small>
                    </div>

                    <div className="admin-stat-card">
                      <span>Approved Owners</span>
                      <strong>{approvedOwners.length}</strong>
                      <small>Active approved accounts</small>
                    </div>
                  </div>

                  <div className="admin-section-heading">
                    <div>
                      <span className="admin-section-tag">
                        PLATFORM OPERATIONS
                      </span>
                      <h2>Management Overview</h2>
                    </div>
                  </div>

                  <div className="admin-overview-grid">
                    <button
                      type="button"
                      className="admin-overview-card"
                      onClick={() => setActivePage("owners")}
                    >
                      <span className="admin-card-icon">♙</span>
                      <strong>Owner Requests</strong>
                      <span>{ownerRequests.length} pending requests</span>
                      <small>Review and manage owner access →</small>
                    </button>

                    <button
                      type="button"
                      className="admin-overview-card"
                      onClick={() => setActivePage("assignment")}
                    >
                      <span className="admin-card-icon">⌖</span>
                      <strong>Station Assignment</strong>
                      <span>
                        {unassignedStations.length} unassigned stations
                      </span>
                      <small>Assign stations to approved owners →</small>
                    </button>
                  </div>
                </>
              )}

              {activePage === "owners" && (
                <section className="admin-panel">
                  <div className="admin-section-heading">
                    <div>
                      <span className="admin-section-tag">
                        ACCESS MANAGEMENT
                      </span>
                      <h2>Pending Owner Requests</h2>
                    </div>
                    <span className="admin-total">
                      {ownerRequests.length} requests
                    </span>
                  </div>

                  {ownerRequests.length === 0 ? (
                    <p className="admin-empty">
                      No pending Station Owner requests.
                    </p>
                  ) : (
                    <div className="admin-table-wrapper">
                      <table className="admin-table">
                        <thead>
                          <tr>
                            <th>Owner</th>
                            <th>Email</th>
                            <th>Status</th>
                            <th>Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {ownerRequests.map((owner) => (
                            <tr key={owner.id}>
                              <td>{owner.name}</td>
                              <td>{owner.email}</td>
                              <td>
                                <span className="admin-status pending">
                                  Pending
                                </span>
                              </td>
                              <td>
                                <div className="admin-actions">
                                  <button
                                    type="button"
                                    className="admin-approve"
                                    disabled={Boolean(actionLoading)}
                                    onClick={() =>
                                      handleOwnerAction(owner.id, "approve")
                                    }
                                  >
                                    {actionLoading === owner.id
                                      ? "Processing..."
                                      : "Approve"}
                                  </button>

                                  <button
                                    type="button"
                                    className="admin-reject"
                                    disabled={Boolean(actionLoading)}
                                    onClick={() =>
                                      handleOwnerAction(owner.id, "reject")
                                    }
                                  >
                                    Reject
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  <div className="admin-section-heading">
                    <div>
                      <span className="admin-section-tag">
                        APPROVED ACCOUNTS
                      </span>
                      <h2>Approved Station Owners</h2>
                    </div>
                  </div>

                  <div className="admin-owner-list">
                    {approvedOwners.map((owner) => (
                      <div className="admin-owner-row" key={owner.id}>
                        <div className="admin-owner-avatar">
                          {owner.name.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <strong>{owner.name}</strong>
                          <span>{owner.email}</span>
                        </div>
                        <span className="admin-status approved">Approved</span>
                      </div>
                    ))}

                    {approvedOwners.length === 0 && (
                      <p className="admin-empty">No approved owners yet.</p>
                    )}
                  </div>
                </section>
              )}

              {activePage === "assignment" && (
                <section className="admin-panel">
                  <div className="admin-section-heading">
                    <div>
                      <span className="admin-section-tag">
                        NETWORK OWNERSHIP
                      </span>
                      <h2>Assign Charging Station</h2>
                      <p>
                        Assign an unassigned station to an approved Station
                        Owner.
                      </p>
                    </div>
                  </div>

                  <form
                    className="admin-assignment-form"
                    onSubmit={handleAssignStation}
                  >
                    <label>
                      Select Station
                      <select
                        value={selectedStation}
                        onChange={(event) =>
                          setSelectedStation(event.target.value)
                        }
                        required
                      >
                        <option value="">Choose an unassigned station</option>
                        {unassignedStations.map((station) => (
                          <option key={station.id} value={station.id}>
                            {station.name} — {station.location}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label>
                      Select Approved Owner
                      <select
                        value={selectedOwner}
                        onChange={(event) =>
                          setSelectedOwner(event.target.value)
                        }
                        required
                      >
                        <option value="">Choose an approved owner</option>
                        {approvedOwners.map((owner) => (
                          <option key={owner.id} value={owner.id}>
                            {owner.name} — {owner.email}
                          </option>
                        ))}
                      </select>
                    </label>

                    <button
                      type="submit"
                      disabled={
                        Boolean(actionLoading) ||
                        !unassignedStations.length ||
                        !approvedOwners.length
                      }
                    >
                      {actionLoading === "assignment"
                        ? "Assigning..."
                        : "Assign Station"}
                    </button>
                  </form>

                  <div className="admin-section-heading">
                    <div>
                      <span className="admin-section-tag">
                        AVAILABLE FOR ASSIGNMENT
                      </span>
                      <h2>Unassigned Stations</h2>
                    </div>
                    <span className="admin-total">
                      {unassignedStations.length} stations
                    </span>
                  </div>

                  <div className="admin-station-list">
                    {unassignedStations.map((station) => (
                      <div className="admin-station-row" key={station.id}>
                        <div>
                          <strong>{station.name}</strong>
                          <span>{station.location}</span>
                        </div>
                        <div className="admin-station-meta">
                          <span>{station.total_chargers} chargers</span>
                          <span>{station.charging_type}</span>
                        </div>
                      </div>
                    ))}

                    {unassignedStations.length === 0 && (
                      <p className="admin-empty">
                        All stations are currently assigned.
                      </p>
                    )}
                  </div>
                </section>
              )}

              {activePage === "network" && (
                <section className="admin-panel">
                  <div className="admin-section-heading">
                    <div>
                      <span className="admin-section-tag">INFRASTRUCTURE</span>
                      <h2>Charging Network</h2>
                    </div>
                  </div>

                  <div className="admin-station-list">
                    {networkStations.map((station) => (
                      <div className="admin-station-row" key={station.id}>
                        <div>
                          <strong>{station.name}</strong>
                          <span>{station.location}</span>
                        </div>
                        <div className="admin-station-meta">
                          <span>
                            {station.available_chargers} /{" "}
                            {station.total_chargers} available
                          </span>
                          <span>{station.status}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}
              {activePage === "capacity" && <CapacityRequestManagement />}
              {activePage === "sessions" && <ChargingSessionManagement />}
              {activePage === "analytics" && (
                <section className="admin-panel">
                  <span className="admin-section-tag">FUTURE INTELLIGENCE</span>
                  <h2>Platform Analytics</h2>
                  <p>
                    This module will grow to include historical charging
                    records, station utilization trends, demand forecasting and
                    infrastructure recommendations.
                  </p>
                  <p className="admin-empty">
                    Demand prediction will be introduced after sufficient
                    historical charging data has been collected.
                  </p>
                </section>
              )}
            </>
          )}
        </section>

        <footer className="admin-footer">
          EV-SmartCharge © 2026 · Platform Administration
        </footer>
      </main>
    </div>
  );
}

export default AdminDashboard;

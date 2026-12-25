import { useEffect, useState } from "react";
import {
  getOwnerStations,
  updateOwnerStation,
  createOwnerCapacityRequest,
  getOwnerCapacityRequests,
} from "../../services/api";

import CapacityRequestForm from "./CapacityRequestForm";
import CapacityRequestHistory from "./CapacityRequestHistory";

import "./OwnerDashboard.css";

function OwnerDashboard({ currentUser, onLogout }) {
  const [stations, setStations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editValues, setEditValues] = useState({});
  const [savingStation, setSavingStation] = useState(null);
  const [message, setMessage] = useState("");
  const [capacityRequests, setCapacityRequests] = useState([]);
  const [capacityLoading, setCapacityLoading] = useState(false);

  // Load stations only for approved owners.
  useEffect(() => {
    const loadStations = async () => {
      if (currentUser.owner_status !== "approved") {
        setLoading(false);
        return;
      }

      try {
        const data = await getOwnerStations();

        setStations(data.stations || []);

        const initialValues = {};

        (data.stations || []).forEach((station) => {
          initialValues[station.id] = {
            available_chargers: station.available_chargers,
            charging_type: station.charging_type,
          };
        });

        setEditValues(initialValues);

        // Load capacity request history
        await loadCapacityRequests();
      } catch (err) {
        setError(err.message || "Unable to load your stations.");
      } finally {
        setLoading(false);
      }
    };

    loadStations();
  }, [currentUser.owner_status]);

  const handleChange = (stationId, field, value) => {
    setEditValues((previous) => ({
      ...previous,
      [stationId]: {
        ...previous[stationId],
        [field]: value,
      },
    }));
  };

  const loadCapacityRequests = async () => {
    try {
      const data = await getOwnerCapacityRequests();
      setCapacityRequests(data.requests || []);
    } catch (err) {
      setError(err.message || "Unable to load capacity request history.");
    }
  };

  const handleCapacityRequest = async (requestData) => {
    setCapacityLoading(true);
    setError("");
    setMessage("");

    try {
      const { station_id, ...payload } = requestData;

      await createOwnerCapacityRequest(station_id, payload);

      setMessage("Capacity expansion request submitted successfully.");

      await loadCapacityRequests();
    } catch (err) {
      throw err;
    } finally {
      setCapacityLoading(false);
    }
  };

  const handleUpdate = async (stationId) => {
    setSavingStation(stationId);
    setError("");
    setMessage("");

    try {
      const values = editValues[stationId];

      const data = await updateOwnerStation(stationId, {
        available_chargers: Number(values.available_chargers),
        charging_type: values.charging_type,
      });

      setStations((previous) =>
        previous.map((station) =>
          station.id === stationId ? data.station : station,
        ),
      );

      setMessage(`Station ${data.station.name} updated successfully.`);
    } catch (err) {
      setError(err.message || "Unable to update station.");
    } finally {
      setSavingStation(null);
    }
  };

  return (
    <main className="owner-dashboard">
      <header className="owner-header">
        <div className="owner-brand">
          <span className="owner-brand-icon">⚡</span>
          <div>
            <h1>EV-SmartCharge</h1>
            <p>STATION OWNER PORTAL</p>
          </div>
        </div>

        <div className="owner-account">
          <span>{currentUser.name}</span>
          <button type="button" onClick={onLogout}>
            Logout
          </button>
        </div>
      </header>

      <section className="owner-welcome">
        <span className="section-tag">STATION MANAGEMENT</span>
        <h2>Welcome, {currentUser.name}</h2>
        <p>Monitor and update your assigned EV charging stations.</p>
      </section>

      {currentUser.owner_status === "pending" && (
        <section className="owner-status-panel pending">
          <h2>Approval Pending</h2>
          <p>
            Your Station Owner registration has been received. The Platform
            Admin must approve your account before you can manage stations.
          </p>
          <span>Account status: Pending</span>
        </section>
      )}

      {currentUser.owner_status === "rejected" && (
        <section className="owner-status-panel rejected">
          <h2>Registration Not Approved</h2>
          <p>
            Your Station Owner registration was not approved. Please contact the
            Platform Admin for further information.
          </p>
          <span>Account status: Rejected</span>
        </section>
      )}

      {currentUser.owner_status === "approved" && (
        <section className="owner-stations-section">
          <div className="owner-section-heading">
            <div>
              <span className="section-tag">YOUR INFRASTRUCTURE</span>
              <h2>Assigned Charging Stations</h2>
            </div>
            <span className="owner-station-count">
              {stations.length} Stations
            </span>
          </div>

          {loading && <p className="owner-info">Loading your stations...</p>}

          {error && <p className="owner-error">{error}</p>}

          {message && <p className="owner-success">{message}</p>}

          {!loading && !error && stations.length === 0 && (
            <div className="owner-empty">
              <h3>No Stations Assigned Yet</h3>
              <p>
                Your account is approved, but the Platform Admin has not
                assigned any charging stations to you yet.
              </p>
            </div>
          )}

          {!loading && stations.length > 0 && (
            <div className="owner-station-grid">
              {stations.map((station) => {
                const values = editValues[station.id];

                if (!values) return null;

                const availability =
                  station.total_chargers > 0
                    ? Math.round(
                        (station.available_chargers / station.total_chargers) *
                          100,
                      )
                    : 0;

                return (
                  <article className="owner-station-card" key={station.id}>
                    <div className="owner-card-top">
                      <span className="owner-card-icon">⚡</span>
                      <span
                        className={`owner-status-badge ${
                          station.status === "Full" ? "full" : "available"
                        }`}
                      >
                        {station.status}
                      </span>
                    </div>

                    <h3>{station.name}</h3>
                    <p className="owner-location">{station.location}</p>

                    <div className="owner-station-details">
                      <span>Total Chargers</span>
                      <strong>{station.total_chargers}</strong>
                    </div>

                    <div className="owner-station-details">
                      <span>Available Chargers</span>
                      <strong>
                        {station.available_chargers} / {station.total_chargers}
                      </strong>
                    </div>

                    <div className="owner-progress">
                      <div style={{ width: `${availability}%` }} />
                    </div>

                    <div className="owner-edit-form">
                      <label htmlFor={`available-${station.id}`}>
                        Update Available Chargers
                      </label>

                      <input
                        id={`available-${station.id}`}
                        type="number"
                        min="0"
                        max={station.total_chargers}
                        value={values.available_chargers}
                        onChange={(event) =>
                          handleChange(
                            station.id,
                            "available_chargers",
                            event.target.value,
                          )
                        }
                      />

                      <label htmlFor={`type-${station.id}`}>
                        Charging Type
                      </label>

                      <select
                        id={`type-${station.id}`}
                        value={values.charging_type}
                        onChange={(event) =>
                          handleChange(
                            station.id,
                            "charging_type",
                            event.target.value,
                          )
                        }
                      >
                        <option value="Fast Charging">Fast Charging</option>
                        <option value="Normal Charging">Normal Charging</option>
                        <option value="Slow Charging">Slow Charging</option>
                      </select>

                      <button
                        type="button"
                        disabled={savingStation === station.id}
                        onClick={() => handleUpdate(station.id)}
                      >
                        {savingStation === station.id
                          ? "Saving..."
                          : "Save Changes"}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {currentUser.owner_status === "approved" && (
        <section className="owner-capacity-section">
          <div className="owner-section-heading">
            <div>
              <span className="section-tag">INFRASTRUCTURE EXPANSION</span>
              <h2>Capacity Management</h2>
            </div>
          </div>

          <CapacityRequestForm
            stations={stations}
            onSubmit={handleCapacityRequest}
            loading={capacityLoading}
          />

          <CapacityRequestHistory requests={capacityRequests} />
        </section>
      )}

      <footer className="owner-footer">
        EV-SmartCharge © 2026 · Station Owner Portal
      </footer>
    </main>
  );
}

export default OwnerDashboard;

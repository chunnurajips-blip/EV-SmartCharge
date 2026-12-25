import { useCallback, useEffect, useState } from "react";
import { getAdminChargingSessions } from "../../services/api";

function ChargingSessionManagement() {
  const [data, setData] = useState({
    total_sessions: 0,
    active_sessions: 0,
    completed_sessions: 0,
    sessions: [],
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadSessions = useCallback(async () => {
    try {
      setError("");
      const result = await getAdminChargingSessions();
      setData(result);
    } catch (err) {
      setError(err.message || "Unable to load charging sessions.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  const totalEnergy = data.sessions.reduce(
    (total, session) => total + Number(session.energy_consumed_kwh || 0),
    0,
  );

  const formatDate = (value) => {
    if (!value) return "—";

    return new Date(value).toLocaleString("en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
    });
  };

  if (loading) {
    return (
      <div className="admin-content-card">Loading charging sessions...</div>
    );
  }

  return (
    <div className="admin-content-card">
      <div className="admin-section-heading">
        <div>
          <h2>Charging Session Monitoring</h2>
          <p>Monitor charging activity across the EV network.</p>
        </div>

        <button
          type="button"
          className="admin-primary-button"
          onClick={loadSessions}
        >
          Refresh
        </button>
      </div>

      {error && <div className="admin-error">{error}</div>}

      <div className="admin-stats-grid">
        <div className="admin-stat-card">
          <span>Total Sessions</span>
          <strong>{data.total_sessions}</strong>
        </div>

        <div className="admin-stat-card">
          <span>Active Sessions</span>
          <strong>{data.active_sessions}</strong>
        </div>

        <div className="admin-stat-card">
          <span>Completed Sessions</span>
          <strong>{data.completed_sessions}</strong>
        </div>

        <div className="admin-stat-card">
          <span>Total Energy Consumed</span>
          <strong>{totalEnergy.toFixed(2)} kWh</strong>
        </div>
      </div>

      <div className="admin-section-heading">
        <div>
          <h3>Charging Session History</h3>
          <p>All registered user charging sessions.</p>
        </div>
      </div>

      <div className="admin-table-wrapper">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Station</th>
              <th>User ID</th>
              <th>Energy</th>
              <th>Duration</th>
              <th>Started At</th>
              <th>Ended At</th>
              <th>Status</th>
            </tr>
          </thead>

          <tbody>
            {data.sessions.length === 0 ? (
              <tr>
                <td colSpan="7">No charging sessions found.</td>
              </tr>
            ) : (
              data.sessions.map((session) => (
                <tr key={session.session_id}>
                  <td>{session.station_name}</td>
                  <td>{session.user_id}</td>
                  <td>
                    {Number(session.energy_consumed_kwh || 0).toFixed(2)} kWh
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
                      className={`admin-session-status ${
                        session.status === "active" ? "active" : "completed"
                      }`}
                    >
                      {session.status}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default ChargingSessionManagement;

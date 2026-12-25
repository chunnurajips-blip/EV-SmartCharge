import { useState } from "react";

function CapacityRequestForm({ stations = [], onSubmit, loading = false }) {
  const [stationId, setStationId] = useState("");
  const [additionalChargers, setAdditionalChargers] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!stationId) {
      setError("Please select a charging station.");
      return;
    }

    const requestedCapacity = Number(additionalChargers);

    if (!Number.isInteger(requestedCapacity) || requestedCapacity <= 0) {
      setError("Enter a valid number of additional chargers.");
      return;
    }

    if (!reason.trim()) {
      setError("Please provide a reason for expansion.");
      return;
    }

    try {
      await onSubmit({
        station_id: stationId,
        requested_total_chargers: requestedCapacity,
        reason: reason.trim(),
      });

      setStationId("");
      setAdditionalChargers("");
      setReason("");
    } catch (err) {
      setError(err?.message || "Unable to submit capacity request.");
    }
  };

  return (
    <section className="capacity-request-section">
      <div className="capacity-request-header">
        <h3>Capacity Expansion Request</h3>
        <p>
          Request additional charger capacity for your assigned charging
          station.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="capacity-request-form">
        <div className="form-group">
          <label htmlFor="capacity-station">Charging Station</label>

          <select
            id="capacity-station"
            value={stationId}
            onChange={(e) => setStationId(e.target.value)}
            disabled={loading}
            required
          >
            <option value="">Select a station</option>

            {stations.map((station) => {
              const stationId = station.id || station._id;

              return (
                <option key={stationId} value={stationId}>
                  {station.name || station.station_name || stationId}
                </option>
              );
            })}
          </select>
        </div>

        <div className="form-group">
          <label htmlFor="additional-chargers">
            Requested Total Charger Capacity
          </label>

          <input
            id="additional-chargers"
            type="number"
            min="1"
            step="1"
            value={additionalChargers}
            onChange={(e) => setAdditionalChargers(e.target.value)}
            placeholder="Enter requested total charger capacity"
            disabled={loading}
            required
          />
        </div>

        <div className="form-group">
          <label htmlFor="capacity-reason">Reason for Expansion</label>

          <textarea
            id="capacity-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Explain why additional chargers are needed..."
            rows="4"
            disabled={loading}
            required
          />
        </div>

        {error && (
          <p className="capacity-request-error" role="alert">
            {error}
          </p>
        )}

        <button type="submit" disabled={loading || stations.length === 0}>
          {loading ? "Submitting..." : "Submit Capacity Request"}
        </button>

        {stations.length === 0 && (
          <p>No assigned charging stations available.</p>
        )}
      </form>
    </section>
  );
}

export default CapacityRequestForm;

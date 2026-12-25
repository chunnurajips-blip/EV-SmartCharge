import { useEffect, useState } from "react";

import {
  getAdminCapacityRequests,
  approveAdminCapacityRequest,
  rejectAdminCapacityRequest,
} from "../../services/api";

function CapacityRequestManagement() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const loadRequests = async () => {
    try {
      setError("");

      const data = await getAdminCapacityRequests();

      setRequests(data.requests || []);
    } catch (err) {
      setError(err.message || "Unable to load capacity requests.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRequests();
  }, []);

  const handleReview = async (requestId, action) => {
    const confirmed = window.confirm(
      `Are you sure you want to ${action} this capacity request?`,
    );

    if (!confirmed) return;

    setProcessingId(requestId);
    setError("");
    setMessage("");

    try {
      if (action === "approve") {
        await approveAdminCapacityRequest(requestId);
        setMessage("Capacity request approved successfully.");
      } else {
        await rejectAdminCapacityRequest(requestId);
        setMessage("Capacity request rejected successfully.");
      }

      await loadRequests();
    } catch (err) {
      setError(err.message || "Unable to process capacity request.");
    } finally {
      setProcessingId(null);
    }
  };

  if (loading) {
    return (
      <section className="capacity-admin-section">
        <p>Loading capacity requests...</p>
      </section>
    );
  }

  return (
    <section className="capacity-admin-section">
      <div className="capacity-admin-header">
        <div>
          <span className="section-tag">INFRASTRUCTURE MANAGEMENT</span>
          <h2>Capacity Request Review</h2>
          <p>Review and manage station capacity expansion requests.</p>
        </div>

        <button
          type="button"
          onClick={loadRequests}
          disabled={processingId !== null}
        >
          Refresh
        </button>
      </div>

      {error && (
        <p className="capacity-admin-error" role="alert">
          {error}
        </p>
      )}

      {message && (
        <p className="capacity-admin-message" role="status">
          {message}
        </p>
      )}

      {requests.length === 0 ? (
        <div className="capacity-admin-empty">
          <p>No capacity expansion requests found.</p>
        </div>
      ) : (
        <div className="capacity-admin-list">
          {requests.map((request) => {
            const requestId = request.id || request._id;
            const status = request.status?.toLowerCase();

            return (
              <article className="capacity-admin-card" key={requestId}>
                <div className="capacity-admin-card-header">
                  <div>
                    <h3>
                      {request.station_name ||
                        request.station_id ||
                        "Charging Station"}
                    </h3>

                    <p>
                      Owner:{" "}
                      {request.owner_name ||
                        request.owner_email ||
                        request.owner_id ||
                        "Station Owner"}
                    </p>
                  </div>

                  <span className={`capacity-status ${status || "pending"}`}>
                    {request.status || "Pending"}
                  </span>
                </div>

                <div className="capacity-admin-details">
                  <p>
                    <strong>Requested Total Capacity:</strong>{" "}
                    {request.requested_total_chargers ??
                      request.requested_capacity ??
                      "-"}
                  </p>

                  <p>
                    <strong>Reason:</strong> {request.reason || "-"}
                  </p>

                  <p>
                    <strong>Requested On:</strong>{" "}
                    {request.created_at
                      ? new Date(request.created_at).toLocaleDateString()
                      : "-"}
                  </p>

                  {request.review_remarks && (
                    <p>
                      <strong>Admin Remarks:</strong> {request.review_remarks}
                    </p>
                  )}
                </div>

                {status === "pending" && (
                  <div className="capacity-admin-actions">
                    <button
                      type="button"
                      className="capacity-approve-btn"
                      onClick={() => handleReview(requestId, "approve")}
                      disabled={processingId !== null}
                    >
                      {processingId === requestId ? "Processing..." : "Approve"}
                    </button>

                    <button
                      type="button"
                      className="capacity-reject-btn"
                      onClick={() => handleReview(requestId, "reject")}
                      disabled={processingId !== null}
                    >
                      Reject
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

export default CapacityRequestManagement;

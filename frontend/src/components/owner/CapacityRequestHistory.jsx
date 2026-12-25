function CapacityRequestHistory({ requests = [] }) {
  const getStatusClass = (status) => {
    switch (status?.toLowerCase()) {
      case "approved":
        return "approved";
      case "rejected":
        return "rejected";
      default:
        return "pending";
    }
  };

  return (
    <section className="capacity-history-section">
      <div className="capacity-history-header">
        <h3>Capacity Request History</h3>
        <p>Track your previous capacity expansion requests.</p>
      </div>

      {requests.length === 0 ? (
        <div className="capacity-history-empty">
          <p>No capacity expansion requests found.</p>
        </div>
      ) : (
        <div className="capacity-history-list">
          {requests.map((request) => (
            <article
              className="capacity-history-card"
              key={request.id || request._id}
            >
              <div className="capacity-history-card-header">
                <h4>
                  {request.station_name ||
                    request.station_id ||
                    "Charging Station"}
                </h4>

                <span
                  className={`capacity-status ${getStatusClass(
                    request.status,
                  )}`}
                >
                  {request.status || "Pending"}
                </span>
              </div>

              <div className="capacity-history-details">
                <p>
                  <strong>Previous Capacity:</strong>{" "}
                  {request.current_capacity ?? "-"}
                </p>

                <p>
                  <strong>Requested Total Capacity:</strong>{" "}
                  {request.requested_capacity ??
                    request.requested_total_chargers ??
                    "-"}
                </p>

                <p>
                  <strong>Additional Chargers:</strong>{" "}
                  {request.additional_chargers ?? "-"}
                </p>

                <p>
                  <strong>Requested On:</strong>{" "}
                  {request.created_at
                    ? new Date(request.created_at).toLocaleDateString()
                    : "-"}
                </p>

                {request.reason && (
                  <p>
                    <strong>Reason:</strong> {request.reason}
                  </p>
                )}

                {request.review_remarks && (
                  <p>
                    <strong>Admin Remarks:</strong> {request.review_remarks}
                  </p>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

export default CapacityRequestHistory;

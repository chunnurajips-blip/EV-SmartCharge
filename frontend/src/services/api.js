const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000"
).replace(/\/+$/, "");
const TOKEN_KEY = "ev_smartcharge_access_token";

// Store JWT for the current browser session.
export const saveToken = (token) => {
  sessionStorage.setItem(TOKEN_KEY, token);
};

// Retrieve JWT.
export const getToken = () => {
  return sessionStorage.getItem(TOKEN_KEY);
};

// Remove JWT during logout.
export const removeToken = () => {
  sessionStorage.removeItem(TOKEN_KEY);
};

// Common API request handler.
const apiRequest = async (endpoint, options = {}) => {
  const token = getToken();

  const headers = {
    ...(options.body ? { "Content-Type": "application/json" } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      data.detail || data.message || `Request failed (${response.status})`,
    );
  }

  return data;
};

// Authentication APIs.
export const registerUser = (userData) => {
  return apiRequest("/auth/register", {
    method: "POST",
    body: JSON.stringify(userData),
  });
};

export const loginUser = async (credentials) => {
  const data = await apiRequest("/auth/login", {
    method: "POST",
    body: JSON.stringify(credentials),
  });

  saveToken(data.access_token);

  return data;
};

export const getCurrentUser = () => {
  return apiRequest("/auth/me");
};

export const logoutUser = () => {
  removeToken();
};

// Public station APIs.
export const getPublicStations = () => {
  return apiRequest("/stations");
};

// External Charging Stations - VDYUT
export const getExternalStations = () => {
  return apiRequest("/external-stations/vdyut");
};

// Station Owner APIs.
export const getOwnerStations = () => {
  return apiRequest("/owner/stations");
};

export const updateOwnerStation = (stationId, stationData) => {
  return apiRequest(`/owner/stations/${stationId}`, {
    method: "PUT",
    body: JSON.stringify(stationData),
  });
};

// Platform Admin APIs.
export const getOwnerRequests = () => {
  return apiRequest("/admin/owner-requests");
};

export const approveOwner = (userId) => {
  return apiRequest(`/admin/owners/${userId}/approve`, {
    method: "POST",
  });
};

export const rejectOwner = (userId) => {
  return apiRequest(`/admin/owners/${userId}/reject`, {
    method: "POST",
  });
};

export const assignStation = (stationId, ownerId) => {
  return apiRequest(`/admin/stations/${stationId}/assign/${ownerId}`, {
    method: "POST",
  });
};

// Admin station creation.
export const createStation = (stationData) => {
  return apiRequest("/stations", {
    method: "POST",
    body: JSON.stringify(stationData),
  });
};

// Admin: Get approved station owners
export const getApprovedOwners = () => apiRequest("/admin/approved-owners");

// Admin: Get unassigned charging stations
export const getUnassignedStations = () =>
  apiRequest("/admin/unassigned-stations");

// Capacity Expansion - Station Owner

export const createOwnerCapacityRequest = (stationId, requestData) =>
  apiRequest(`/owner/stations/${stationId}/capacity-requests`, {
    method: "POST",
    body: JSON.stringify(requestData),
  });

export const getOwnerCapacityRequests = () =>
  apiRequest("/owner/capacity-requests");

// Capacity Expansion - Platform Admin

export const getAdminCapacityRequests = () =>
  apiRequest("/admin/capacity-requests");

export const approveAdminCapacityRequest = (requestId) =>
  apiRequest(`/admin/capacity-requests/${requestId}/approve`, {
    method: "POST",
  });

export const rejectAdminCapacityRequest = (requestId) =>
  apiRequest(`/admin/capacity-requests/${requestId}/reject`, {
    method: "POST",
  });

// Admin: Charging Session Monitoring
export const getAdminChargingSessions = () =>
  apiRequest("/admin/charging-sessions");

// User: Charging Session Management

export const startChargingSession = (stationId) =>
  apiRequest("/sessions/start", {
    method: "POST",
    body: JSON.stringify({
      station_id: stationId,
    }),
  });

export const endChargingSession = (sessionId) =>
  apiRequest(`/sessions/${sessionId}/end`, {
    method: "POST",
  });

export const getMyChargingSessions = () => apiRequest("/sessions/my-sessions");

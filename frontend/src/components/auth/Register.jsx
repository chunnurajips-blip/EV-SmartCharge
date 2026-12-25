import { useState } from "react";
import { registerUser } from "../../services/api";

function Register({ onRegistrationSuccess, onSwitchToLogin }) {
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
    role: "user",
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const handleChange = (event) => {
    const { name, value } = event.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    setLoading(true);
    setError("");
    setSuccess("");

    try {
      await registerUser({
        ...formData,
        name: formData.name.trim(),
        email: formData.email.trim(),
      });

      if (formData.role === "station_owner") {
        setSuccess(
          "Registration successful! Your Station Owner account is pending Admin approval.",
        );
      } else {
        setSuccess(
          "Registration successful! You can now sign in to your account.",
        );
      }

      setFormData({
        name: "",
        email: "",
        password: "",
        role: "user",
      });

      onRegistrationSuccess();
    } catch (err) {
      setError(err.message || "Registration failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="auth-page">
      <section className="auth-card">
        <div className="auth-brand">
          <div className="auth-brand-icon">⚡</div>
          <h1>EV-SmartCharge</h1>
          <p>INTELLIGENT MOBILITY NETWORK</p>
        </div>

        <div className="auth-heading">
          <span className="section-tag">JOIN OUR NETWORK</span>
          <h2>Create your account</h2>
          <p>Register to access intelligent EV charging services.</p>
        </div>

        {error && (
          <div className="auth-error" role="alert">
            {error}
          </div>
        )}

        {success && (
          <div className="auth-success" role="status">
            {success}
          </div>
        )}

        <form className="auth-form" onSubmit={handleSubmit}>
          <label htmlFor="register-name">Full name</label>
          <input
            id="register-name"
            name="name"
            type="text"
            placeholder="Enter your full name"
            value={formData.name}
            onChange={handleChange}
            autoComplete="name"
            minLength={2}
            maxLength={80}
            required
          />

          <label htmlFor="register-email">Email address</label>
          <input
            id="register-email"
            name="email"
            type="email"
            placeholder="Enter your email"
            value={formData.email}
            onChange={handleChange}
            autoComplete="email"
            required
          />

          <label htmlFor="register-password">Password</label>
          <input
            id="register-password"
            name="password"
            type="password"
            placeholder="Create a password (minimum 8 characters)"
            value={formData.password}
            onChange={handleChange}
            autoComplete="new-password"
            minLength={8}
            maxLength={128}
            required
          />

          <label htmlFor="register-role">Account type</label>
          <select
            id="register-role"
            name="role"
            value={formData.role}
            onChange={handleChange}
          >
            <option value="user">EV User</option>
            <option value="station_owner">Station Owner</option>
          </select>

          {formData.role === "station_owner" && (
            <p className="auth-info">
              Station Owner accounts require approval from the Platform Admin
              before station management access is granted.
            </p>
          )}

          <button type="submit" disabled={loading}>
            {loading ? "Creating account..." : "Create Account"}
          </button>
        </form>

        <div className="auth-switch">
          Already have an account?{" "}
          <button type="button" onClick={onSwitchToLogin}>
            Sign In
          </button>
        </div>

        <p className="auth-footer">Powering a sustainable mobility future.</p>
      </section>
    </main>
  );
}

export default Register;

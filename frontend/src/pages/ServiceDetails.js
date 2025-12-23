import React, { useEffect, useState } from "react";
import { getServiceDetails } from "../api";
import { useParams, Link } from "react-router-dom";
import Navbar from "../components/Navbar";
import "./ServiceDetails.css";

const ServiceDetails = () => {
  const { encodedUrl } = useParams();
  const decodedUrl = decodeURIComponent(encodedUrl);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadDetails = async () => {
      try {
        const res = await getServiceDetails(decodedUrl);
        if (!res.data.service) {
          setError("Aucune donnée disponible pour ce service");
        } else {
          setData(res.data);
        }
      } catch (err) {
        setError(err.response?.data?.error || "Erreur lors du chargement");
      } finally {
        setLoading(false);
      }
    };
    loadDetails();
  }, [decodedUrl]);

  const getStatusConfig = (status) => {
    if (status === "UP") return { color: "success", icon: "bi-check-circle-fill", label: "🟢 UP" };
    if (status === "DOWN" || status.startsWith("HTTP")) return { color: "danger", icon: "bi-x-circle-fill", label: "🔴 DOWN" };
    if (status === "TIMEOUT") return { color: "warning", icon: "bi-exclamation-triangle-fill", label: "⚠️ TIMEOUT" };
    return { color: "secondary", icon: "bi-question-circle-fill", label: "⚪ UNKNOWN" };
  };

  if (loading) {
    return (
      <div className="details-wrapper">
        <Navbar />
        <div className="loading-fullscreen">
          <div className="pulse-loader-large"></div>
          <p>Chargement des détails...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="details-wrapper">
        <Navbar />
        <div className="error-state">
          <i className="bi bi-exclamation-octagon fs-1"></i>
          <h3>Erreur</h3>
          <p>{error}</p>
          <Link to="/dashboard" className="btn-back">← Retour Dashboard</Link>
        </div>
      </div>
    );
  }

  const service = data.service;

  return (
    <div className="details-wrapper">
      <Navbar />
      <div className="details-container">
        {/* Header Service */}
        <div className="service-hero">
          <Link to="/dashboard" className="btn-back-hero">
            <i className="bi bi-arrow-left"></i> Dashboard
          </Link>
          
          <div className="hero-content">
            <div className="hero-main">
              <h1 className="service-title">{service.service_name}</h1>
              <p className="service-url">{service.url}</p>
            </div>
            <div className={`status-badge ${getStatusConfig(service.status).color}`}>
              <i className={`bi ${getStatusConfig(service.status).icon}`}></i>
              {getStatusConfig(service.status).label}
            </div>
          </div>
        </div>

        <div className="details-grid">
          {/* Performance Card */}
          <div className="info-card performance">
            <div className="card-header">
              <i className="bi bi-graph-up-arrow"></i>
              <h3>Performance</h3>
            </div>
            <div className="metrics-grid">
              <div className="metric-item">
                <span className="metric-label">Latence</span>
                <span className="metric-value">
                  {service.response_time != null ? `${service.response_time.toFixed(0)}ms` : '-'}
                </span>
              </div>
              <div className="metric-item">
                <span className="metric-label">Taux d'erreur</span>
                <span className="metric-value">{service.error_rate || 0}%</span>
              </div>
              <div className="metric-item">
                <span className="metric-label">Dernier check</span>
                <span className="metric-value">
                  {new Date(service.checked_at).toLocaleString('fr-FR')}
                </span>
              </div>
            </div>
          </div>

          {/* Sécurité Card */}
          <div className="info-card security">
            <div className="card-header">
              <i className="bi bi-shield-check"></i>
              <h3>Sécurité</h3>
            </div>
            <div className="metrics-grid">
              <div className="metric-item">
                <span className="metric-label">SSL</span>
                <span className={`metric-value ${service.ssl_valid ? 'success' : 'error'}`}>
                  {service.ssl_valid ? '🟢 Valide' : '🔴 Invalide'}
                </span>
              </div>
              <div className="metric-item">
                <span className="metric-label">Mot-clé</span>
                <span className={`metric-value ${service.keyword_found ? 'success' : 'error'}`}>
                  {service.keyword_found ? '🟢 Trouvé' : '🔴 Absent'}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Email Tests (si disponibles) */}
        {data.email_tests && (
          <div className="email-section">
            <div className="section-header">
              <i className="bi bi-envelope-check"></i>
              <h3>📧 Tests Email (AgileConseils)</h3>
            </div>
            <div className="email-grid">
              <div className={`email-card ${data.email_tests.contact.status === 'UP' ? 'success' : 'error'}`}>
                <div className="email-icon">
                  <i className="bi bi-person-lines-fill"></i>
                </div>
                <h4>Formulaire Contact</h4>
                <div className={`status-dot ${data.email_tests.contact.status === 'UP' ? 'success' : 'error'}`}></div>
                <p>{data.email_tests.contact.message}</p>
              </div>
              <div className={`email-card ${data.email_tests.candidature.status === 'UP' ? 'success' : 'error'}`}>
                <div className="email-icon">
                  <i className="bi bi-briefcase-fill"></i>
                </div>
                <h4>Candidature Spontanée</h4>
                <div className={`status-dot ${data.email_tests.candidature.status === 'UP' ? 'success' : 'error'}`}></div>
                <p>{data.email_tests.candidature.message}</p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ServiceDetails;

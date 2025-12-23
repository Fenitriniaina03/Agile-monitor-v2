// ServiceCard.jsx - Version Premium
import React from "react";
import { useNavigate } from "react-router-dom";
import "./ServiceCard.css";

const ServiceCard = ({ service }) => {
  const navigate = useNavigate();

  const getStatusConfig = (status) => {
    if (status === "UP")
      return { label: "UP", color: "success", icon: "bi-check-circle-fill", gradient: "from-emerald-400 to-teal-500" };
    if (status.startsWith("HTTP") || status === "DOWN")
      return { label: "DOWN", color: "danger", icon: "bi-x-circle-fill", gradient: "from-red-400 to-rose-500" };
    if (status === "TIMEOUT")
      return { label: "TIMEOUT", color: "warning", icon: "bi-exclamation-triangle-fill", gradient: "from-amber-400 to-orange-500" };
    return { label: "UNKNOWN", color: "secondary", icon: "bi-question-circle-fill", gradient: "from-slate-400 to-slate-500" };
  };

  const statusInfo = getStatusConfig(service.status);
  const uptime = service.response_time ? Math.min(100, (1000 / service.response_time) * 100).toFixed(1) : 0;

  return (
    <div className="service-card-premium">
      {/* Status Header */}
      <div className={`status-header ${statusInfo.color}`}>
        <div className="status-icon">
          <i className={`bi ${statusInfo.icon}`}></i>
        </div>
        <div className="status-info">
          <span className="status-label">{statusInfo.label}</span>
          <span className="status-time">
            {new Date(service.checked_at).toLocaleTimeString()}
          </span>
        </div>
      </div>

      {/* Content */}
      <div className="service-content">
        <div className="service-header">
          <h3 className="service-name">{service.service_name}</h3>
          <div className="uptime-circle" style={{'--uptime': `${uptime}%`}}>
            <span>{uptime}%</span>
          </div>
        </div>

        <div className="service-metrics">
          <div className="metric">
            <i className="bi bi-stopwatch"></i>
            <div>
              <span className="metric-label">Latence</span>
              <span className="metric-value">
                {service.response_time ? `${service.response_time.toFixed(0)}ms` : '-'}
              </span>
            </div>
          </div>
          <div className="metric ssl">
            <i className={service.ssl_valid ? 'bi bi-shield-check' : 'bi bi-shield-x'}></i>
            <div>
              <span className="metric-label">SSL</span>
              <span className={`metric-value ${service.ssl_valid ? 'success' : 'error'}`}>
                {service.ssl_valid ? 'Valide' : 'Invalide'}
              </span>
            </div>
          </div>
        </div>

        <button 
          className="details-btn"
          onClick={() => navigate(`/service/${encodeURIComponent(service.url)}`)}
        >
          <i className="bi bi-arrow-right"></i>
          Détails
        </button>
      </div>
    </div>
  );
};

export default ServiceCard;

import React, { useEffect, useState, useRef } from "react";
import ServiceCard from "../components/ServiceCard";
import Navbar from "../components/Navbar";
import { getLatestChecks } from "../api";
import "bootstrap/dist/css/bootstrap.min.css";
import "bootstrap-icons/font/bootstrap-icons.css";
import Swal from "sweetalert2";
import "./Dashboard.css"; // Nouveau CSS premium

const showToast = (message, type) => {
  Swal.fire({
    toast: true,
    position: "bottom-end",
    icon: type,
    title: message,
    showConfirmButton: false,
    timer: 4000,
    background: type === 'success' ? '#10b981' : '#ef4444',
    color: 'white',
  });
};

const normalizeUrl = (url) => url.replace(/\/$/, "");
const serviceNames = {
  "https://back-sirhi.agileinterim.mg/admin": "SIRHI Backend",
  "https://sirhi.agileinterim.mg": "SIRHI Frontend",
  "https://smart.agileconseils.com": "Smart Agile",
  "https://argos.agileinterim.mg/recrutement": "Argos Recrutement",
  "https://agileconseils.com": "Agile Conseils",
};

const computeDisplayStatus = (service, previousStatus) => {
  if (!previousStatus) return service.status;
  const isNowDown = service.status.startsWith("DOWN") || 
                   service.status.startsWith("HTTP") || 
                   !service.ssl_valid || 
                   !service.keyword_found;

  if (previousStatus === "UP" && isNowDown) return "EN_COURS";
  return service.status;
};

const Dashboard = () => {
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({ up: 0, down: 0 });
  const previousStatuses = useRef({});

  const fetchServices = async () => {
    try {
      const res = await getLatestChecks();
      const data = res.data || [];

      const latestResults = Object.values(
        data.reduce((acc, item) => {
          const key = normalizeUrl(item.url);
          if (!acc[key] || new Date(item.checked_at) > new Date(acc[key].checked_at)) {
            acc[key] = item;
          }
          return acc;
        }, {})
      );

      const resultsWithNames = latestResults.map((srv) => ({
        ...srv,
        service_name: serviceNames[normalizeUrl(srv.url)] || "Service Inconnu",
      }));

      // Calcul des stats
      const upCount = resultsWithNames.filter(s => s.status === "UP").length;
      const downCount = resultsWithNames.length - upCount;
      setStats({ up: upCount, down: downCount });

      resultsWithNames.forEach((service) => {
        const key = normalizeUrl(service.url);
        const previousStatus = previousStatuses.current[key];
        service.displayStatus = computeDisplayStatus(service, previousStatus);

        if (!previousStatus || previousStatus !== service.status) {
          if (service.status === "UP") {
            showToast(`${service.service_name} est UP ✅`, "success");
          } else {
            showToast(`${service.service_name} est DOWN (${service.status}) !`, "error");
          }
        }
        previousStatuses.current[key] = service.status;
      });

      setServices(resultsWithNames);
      setLoading(false);
    } catch (err) {
      console.error("Erreur lors du chargement :", err);
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchServices();
    const interval = setInterval(fetchServices, 30000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="dashboard-wrapper">
      <Navbar />
      <div className="dashboard-container">
        {/* Header Premium */}
        <div className="dashboard-header">
          <div className="header-content">
            <div className="header-title">
              <i className="bi bi-speedometer2 header-icon"></i>
              <h1>Agile Monitor</h1>
              <p className="header-subtitle">État en temps réel </p>
            </div>
            <div className="stats-grid">
              <div className="stat-card up">
                <i className="bi bi-check-circle-fill"></i>
                <div>
                  <span className="stat-number">{stats.up}</span>
                  <span className="stat-label">UP</span>
                </div>
              </div>
              <div className="stat-card down">
                <i className="bi bi-x-circle-fill"></i>
                <div>
                  <span className="stat-number">{stats.down}</span>
                  <span className="stat-label">DOWN</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Services Grid */}
        {loading ? (
          <div className="loading-container">
            <div className="pulse-loader"></div>
            <p>Analyse des services en cours...</p>
          </div>
        ) : services.length === 0 ? (
          <div className="empty-state">
            <i className="bi bi-server fs-1"></i>
            <h3>Aucun service détecté</h3>
            <p>Vos services seront automatiquement détectés</p>
          </div>
        ) : (
          <div className="services-grid">
            {services.map((service, index) => (
              <div className="service-wrapper" key={index}>
                <ServiceCard service={service} />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default Dashboard;

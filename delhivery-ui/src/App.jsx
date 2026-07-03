import React, { useState, useEffect } from "react";
import Sidebar from "./components/Sidebar";
import InspectorModal from "./components/InspectorModal";
import ConfigurationManager from "./components/ConfigurationManager";
import SortEventsLog from "./components/SortEventsLog";
import Parcels from "./components/parcels";
import TestAWB from "./components/TestAWB";
import BagManagement from "./components/BagManagement";
import BagLayout from "./components/BagLayout";
import BagSeal from "./components/BagSeal";

export default function App() {
  const API_BASE = import.meta.env.VITE_API_URL || "/api";
  const [isLoggedIn, setIsLoggedIn]         = useState(false);
  const [isSignupMode, setIsSignupMode]     = useState(false);
  const [usernameInput, setUsernameInput]   = useState("");
  const [passwordInput, setPasswordInput]   = useState("");
  const [authError, setAuthError]           = useState("");
  const [registeredUsers, setRegisteredUsers] = useState([]);
  const [currentTab, setCurrentTab]         = useState("raw-parcels");
  const [parcels, setParcels]               = useState([]);
  const [searchQuery, setSearchQuery]       = useState("");
  const [activeSearch, setActiveSearch]     = useState("");
  const [selectedPayload, setSelectedPayload] = useState(null);
  const [apiError, setApiError]             = useState(null);

  // Restore session on page load
  useEffect(() => {
    const restoreSession = async () => {
      const token = localStorage.getItem("sorter_token");
      if (!token) return;
      try {
        const res = await fetch(`${API_BASE}/auth/me`, { headers: { Authorization: `Bearer ${token}` } });
        const data = await res.json();
        if (res.ok && data.success) {
          setIsLoggedIn(true);
          setUsernameInput(data.user.username || "");
          localStorage.setItem("sorter_user", JSON.stringify(data.user));
        } else {
          localStorage.removeItem("sorter_token");
          localStorage.removeItem("sorter_user");
        }
      } catch (e) {
        localStorage.removeItem("sorter_token");
        localStorage.removeItem("sorter_user");
      }
    };
    restoreSession();
  }, []);

  useEffect(() => {
    if (!isLoggedIn || !["parcels","sort-events","raw-parcels"].includes(currentTab)) return;

    async function fetchSorterData() {
      try {
        const response = await fetch(`${API_BASE}/shipments`);
        if (!response.ok) throw new Error(`Status: ${response.status}`);
        const data = await response.json();
        if (Array.isArray(data)) setParcels(data);
        else if (data?.data && Array.isArray(data.data)) setParcels(data.data);
        else if (data?.shipments) setParcels(data.shipments);
        else setParcels([]);
        setApiError(null);
      } catch (err) {
        setApiError("Conveyor Offline: Failed to pull sorting data logs from backend");
      }
    }

    fetchSorterData();
    const t = setInterval(fetchSorterData, 2000);
    return () => clearInterval(t);
  }, [isLoggedIn, currentTab]);

  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setAuthError("");
    if (!usernameInput.trim() || !passwordInput.trim()) { setAuthError("Please fill out all fields."); return; }

    try {
      const endpoint = isSignupMode ? `${API_BASE}/auth/signup` : `${API_BASE}/auth/login`;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: usernameInput.trim(), password: passwordInput })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setAuthError(data.error || 'Authentication failed.');
        return;
      }

      if (isSignupMode) {
        setIsSignupMode(false);
        setPasswordInput("");
        alert('Account created successfully! Please login.');
        return;
      }

      // login success
      localStorage.setItem('sorter_token', data.token);
      localStorage.setItem('sorter_user', JSON.stringify(data.user || { username: usernameInput.trim() }));
      setIsLoggedIn(true);
      setUsernameInput(data.user?.username || usernameInput.trim());
      setPasswordInput("");
    } catch (err) {
      setAuthError(err.message || 'Authentication failed');
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('sorter_token');
    localStorage.removeItem('sorter_user');
    setIsLoggedIn(false); setCurrentTab("raw-parcels");
    setUsernameInput(""); setPasswordInput("");
  };

  const displayedRows = parcels.filter(item => {
    if (!item) return false;
    const waybill = item?.wbn || item?.waybill_number || "";
    return String(waybill).toLowerCase().includes(String(activeSearch).toLowerCase().trim());
  });

  const getUiPayload = (row) => row ? (row.payload?.delhivery || row.delhivery || row) : null;

  const tabTitle = {
    "raw-parcels":    ["Inbound Parcels Feed",    "Realtime raw inbound package streams"],
    "parcels":        ["Sorted Parcels Table",     "Successfully sorted payload records"],
    "sort-events":    ["Live Matrix Tracking",     "Industrial sorting machine lane telemetry"],
    "bag-management": ["Bag Manager",              "Manage Regular & Rejected bags and mappings"],
    "bag-layout":     ["Bag Layout",              "Design bag layout and chute assignments"],
    "bag-seal":       ["Bag Seal",                "Seal and finalize bags before dispatch"],
    "config":         ["Configuration Settings",   "Manage system sorting matrix spreadsheets"],
    "test-awb":       ["Test AWB Scanner",         "Send WBN to scanner listener and view PTL mapping"],
  };

  // ── LOGIN ──
  if (!isLoggedIn) {
    return (
      <div style={{ display: "flex", justifyContent: "center", alignItems: "center", minHeight: "100vh", background: "#0f172a", fontFamily: "sans-serif" }}>
        <div style={{ background: "#ffffff", padding: "40px", borderRadius: "12px", width: "100%", maxWidth: "400px", boxShadow: "0 10px 25px -5px rgba(0,0,0,0.3)" }}>
          <div style={{ textAlign: "center", marginBottom: "24px" }}>
            <h2 style={{ color: "#eb7226", margin: "0 0 8px 0", fontSize: "28px" }}>Delhivery Sorter</h2>
            <p style={{ color: "#64748b", fontSize: "14px", margin: 0 }}>
              {isSignupMode ? "Create client portal account" : "Sign in to access sorting gateway"}
            </p>
          </div>
          <form onSubmit={handleAuthSubmit}>
            <div style={{ marginBottom: "16px" }}>
              <label style={{ display: "block", fontSize: "13px", fontWeight: "600", color: "#334155", marginBottom: "6px" }}>Username</label>
              <input type="text" value={usernameInput} onChange={e => setUsernameInput(e.target.value)} placeholder="Enter client ID"
                style={{ width: "100%", padding: "10px 12px", border: "1px solid #cbd5e1", borderRadius: "6px", fontSize: "14px", boxSizing: "border-box" }} />
            </div>
            <div style={{ marginBottom: "20px" }}>
              <label style={{ display: "block", fontSize: "13px", fontWeight: "600", color: "#334155", marginBottom: "6px" }}>Password</label>
              <input type="password" value={passwordInput} onChange={e => setPasswordInput(e.target.value)} placeholder="••••••••"
                style={{ width: "100%", padding: "10px 12px", border: "1px solid #cbd5e1", borderRadius: "6px", fontSize: "14px", boxSizing: "border-box" }} />
            </div>
            {authError && (
              <div style={{ color: "#dc2626", background: "#fef2f2", padding: "10px", borderRadius: "6px", fontSize: "13px", marginBottom: "16px", textAlign: "center", fontWeight: "500" }}>
                ⚠️ {authError}
              </div>
            )}
            <button type="submit" style={{ width: "100%", background: "#eb7226", color: "#fff", padding: "12px", border: "none", borderRadius: "6px", fontSize: "15px", fontWeight: "600", cursor: "pointer" }}>
              {isSignupMode ? "Register Account" : "Sign In"}
            </button>
          </form>
          <div style={{ textAlign: "center", marginTop: "20px", fontSize: "13px" }}>
            <span style={{ color: "#64748b" }}>{isSignupMode ? "Already have an account? " : "New client? "}</span>
            <button type="button" onClick={() => { setIsSignupMode(!isSignupMode); setAuthError(""); }}
              style={{ background: "none", border: "none", color: "#eb7226", fontWeight: "600", cursor: "pointer", padding: 0 }}>
              {isSignupMode ? "Back to Login" : "Create Account"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ── DASHBOARD ──
  return (
    <div className="app-container">
      <Sidebar onLogout={handleLogout} activeTab={currentTab} setTab={setCurrentTab} />

      <main className="main-viewport">
        <header className="top-header-row">
          <div>
            <h1 style={{ fontSize: "24px", color: "#38bdf8", fontWeight: "600" }}>
              {tabTitle[currentTab]?.[0] || "Dashboard"}
            </h1>
            <p style={{ color: "var(--text-muted)", fontSize: "13px", marginTop: "2px" }}>
              {tabTitle[currentTab]?.[1] || ""}
            </p>
          </div>
          <div className="operator-badge-container">
            <div className="operator-pill" style={{ cursor: "pointer" }} onClick={handleLogout}>
              🚪 Logout ({usernameInput || "admin"})
            </div>
            <div style={{ color: "var(--text-muted)", fontSize: "12px", letterSpacing: "0.5px" }}>
              🌐 Internet &nbsp;&nbsp;&nbsp;{new Date().toLocaleDateString('en-IN')}
            </div>
          </div>
        </header>

        {currentTab === "raw-parcels" && (
          <div style={{ marginTop: "5px" }}>
            {apiError && <div className="error-conveyor-banner" style={{ marginBottom: "16px" }}>⚠️ {apiError}</div>}
            <Parcels rawParcels={parcels} onRowSelect={row => setSelectedPayload(row)} />
          </div>
        )}

        {currentTab === "parcels" && (
          <div className="panel-card-workspace">
            <div className="utility-action-bar">
              <input type="text" placeholder="Search WBN" className="search-input-field"
                value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
                onKeyDown={e => e.key === "Enter" && setActiveSearch(searchQuery)} />
              <button className="btn-ctrl primary" onClick={() => setActiveSearch(searchQuery)}>Search</button>
              <button className="btn-ctrl secondary" onClick={() => { setSearchQuery(""); setActiveSearch(""); }}>Reset</button>
            </div>
            {apiError ? <div className="error-conveyor-banner">⚠️ {apiError}</div> : (
              <table className="data-table">
                <thead>
                  <tr>
                    <th style={{ width: "80px" }}>S.No</th>
                    <th>WBN</th>
                    <th style={{ width: "180px", textAlign: "center" }}>Payload</th>
                    <th>Time</th>
                  </tr>
                </thead>
                <tbody>
                  {displayedRows.map((row, index) => {
                    const waybill = row.wbn || row.waybill_number || "N/A";
                    const formattedTime = row.created_at ? new Date(row.created_at).toLocaleString('en-IN') : "N/A";
                    return (
                      <tr key={row.id || index}>
                        <td><span className="text-sno">#{index + 1}</span></td>
                        <td><span className="text-wbn">{waybill}</span></td>
                        <td style={{ textAlign: "center" }}>
                          <button className="btn-view-payload" onClick={() => setSelectedPayload(row)}>👁️ View</button>
                        </td>
                        <td><span className="text-time">{formattedTime}</span></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        )}

        {currentTab === "sort-events" && (
          <div style={{ marginTop: "5px" }}>
            {apiError && <div className="error-conveyor-banner" style={{ marginBottom: "16px" }}>⚠️ {apiError}</div>}
            <SortEventsLog incomingParcels={parcels} onRowSelect={row => setSelectedPayload(row)} />
          </div>
        )}

        {currentTab === "bag-management" && (
          <div style={{ marginTop: "5px" }}>
            <BagManagement />
          </div>
        )}

        {currentTab === "bag-layout" && (
          <div style={{ marginTop: "5px" }}>
            <BagLayout />
          </div>
        )}

        {currentTab === "bag-seal" && (
          <div style={{ marginTop: "5px" }}>
            <BagSeal />
          </div>
        )}

        {currentTab === "config" && <ConfigurationManager />}

        {currentTab === "test-awb" && (
          <div style={{ marginTop: "5px" }}>
            <TestAWB />
          </div>
        )}
      </main>

      <InspectorModal payload={getUiPayload(selectedPayload)} onClose={() => setSelectedPayload(null)} />
    </div>
  );
}
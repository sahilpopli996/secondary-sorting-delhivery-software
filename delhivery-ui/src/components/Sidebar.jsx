import React from 'react';

export default function Sidebar({ activeTab, setTab, onLogout }) {

  const navBtn = (tab, icon, label) => (
    <button
      onClick={() => setTab(tab)}
      style={{
        display: "flex", alignItems: "center", width: "100%",
        padding: "12px 16px",
        background: activeTab === tab ? "#1e293b" : "transparent",
        color: activeTab === tab ? "#38bdf8" : "#94a3b8",
        border: "none", borderRadius: "8px", fontSize: "14px",
        fontWeight: "600", textAlign: "left", cursor: "pointer",
        transition: "all 0.2s ease"
      }}>
      <span style={{ marginRight: "12px", fontSize: "16px" }}>{icon}</span>
      {label}
    </button>
  );

  return (
    <aside style={{ minWidth: "260px", background: "#0f172a", height: "100vh", padding: "20px", display: "flex", flexDirection: "column", boxSizing: "border-box" }}>

      <div style={{ marginBottom: "35px", paddingLeft: "8px" }}>
        <h2 style={{ color: "#eb7226", margin: 0, fontSize: "22px", fontWeight: "700", letterSpacing: "0.5px" }}>DELHIVERY</h2>
        <span style={{ color: "#64748b", fontSize: "11px", letterSpacing: "1px", textTransform: "uppercase", fontWeight: "600" }}>Automated Hub Matrix</span>
      </div>

      <nav style={{ display: "flex", flexDirection: "column", gap: "6px", flexGrow: 1 }}>
        {navBtn("raw-parcels",    "🚚", "Parcels")}
        {navBtn("parcels",        "📦", "Sorted Parcels")}
        {navBtn("sort-events",    "📊", "Sort Events")}
        {navBtn("bag-management", "🎒", "Bag Management")}
        {navBtn("bag-layout", "🗺️", "Bag Layout")}
        {navBtn("bag-seal", "🔒", "Bag Seal")}
        {navBtn("config",         "⚙️", "Configuration")}
        {navBtn("test-awb",       "🔬", "Test AWB")}
      </nav>

      <div style={{ borderTop: "1px solid #1e293b", paddingTop: "15px", marginTop: "auto" }}>
        <button onClick={onLogout}
          style={{ display: "flex", alignItems: "center", width: "100%", padding: "10px 12px", background: "rgba(239,68,68,0.1)", color: "#f87171", border: "none", borderRadius: "6px", fontSize: "13px", fontWeight: "500", cursor: "pointer" }}>
          <span style={{ marginRight: "10px" }}>🚪</span>
          Sign Out
        </button>
      </div>

    </aside>
  );
}
import React, { useState, useEffect } from "react";

// ─── Reusable Upload + Profile Table Section ───────────────────────────────
function ConfigSection({
  title,
  subtitle,
  uploadLabel,
  uploadingLabel,
  emptyMessage,
  selectedFile,
  onFileChange,
  onUpload,
  uploading,
  configs,
  onViewMatrix,
  onToggleActive,
}) {
  return (
    <div className="panel-card-workspace" style={{ marginTop: "30px", position: "relative" }}>
      <h2 style={{ fontSize: "18px", color: "#0f172a", marginBottom: "4px", fontWeight: "600" }}>
        {title}
      </h2>
      <p style={{ color: "#64748b", fontSize: "13px", marginBottom: "20px" }}>
        {subtitle}
      </p>

      {/* Upload Area */}
      <form
        onSubmit={onUpload}
        style={{
          display: "flex",
          alignItems: "center",
          gap: "12px",
          background: "#f8fafc",
          padding: "16px",
          borderRadius: "8px",
          border: "1px dashed #cbd5e1",
          marginBottom: "24px",
        }}
      >
        <input
          type="file"
          accept=".csv"
          onChange={onFileChange}
          style={{ fontSize: "14px", color: "#475569" }}
        />
        <button
          type="submit"
          disabled={uploading}
          style={{
            background: "#eb7226",
            color: "#ffffff",
            border: "none",
            padding: "8px 18px",
            borderRadius: "6px",
            fontWeight: "600",
            fontSize: "13px",
            cursor: uploading ? "not-allowed" : "pointer",
            opacity: uploading ? 0.8 : 1,
          }}
        >
          {uploading ? uploadingLabel : uploadLabel}
        </button>
      </form>

      {/* Profiles Table */}
      <table className="data-table" style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead>
          <tr style={{ textAlign: "left", borderBottom: "2px solid #cbd5e1" }}>
            <th style={{ width: "60px", padding: "10px" }}>S.No</th>
            <th style={{ padding: "10px" }}>Config Filename</th>
            <th style={{ padding: "10px" }}>Rules Registry</th>
            <th style={{ padding: "10px" }}>Status</th>
            <th style={{ textAlign: "center", width: "260px", padding: "10px" }}>Actions</th>
          </tr>
        </thead>
        <tbody>
          {configs.length === 0 ? (
            <tr>
              <td
                colSpan="5"
                style={{
                  textAlign: "center",
                  padding: "30px",
                  color: "#94a3b8",
                  fontSize: "14px",
                }}
              >
                {emptyMessage}
              </td>
            </tr>
          ) : (
            configs.map((config, index) => (
              <tr
                key={config.id}
                style={{
                  background: config.isActive ? "#f8fafc" : "transparent",
                  borderBottom: "1px solid #e2e8f0",
                }}
              >
                <td style={{ padding: "12px 10px" }}>
                  <span className="text-sno">#{index + 1}</span>
                </td>
                <td style={{ fontWeight: "600", color: "#0f172a", padding: "12px 10px" }}>
                  📄 {config.name}
                </td>
                <td style={{ fontSize: "13px", color: "#475569", padding: "12px 10px" }}>
                  {config.attribute}
                </td>
                <td style={{ padding: "12px 10px" }}>
                  <span
                    style={{
                      background: config.isActive ? "#eff6ff" : "#f1f5f9",
                      color: config.isActive ? "#2563eb" : "#64748b",
                      padding: "4px 8px",
                      borderRadius: "4px",
                      fontWeight: "600",
                      fontSize: "12px",
                    }}
                  >
                    {config.isActive ? "Selected Matrix" : "Standby Profile"}
                  </span>
                </td>
                <td
                  style={{
                    textAlign: "center",
                    display: "flex",
                    gap: "8px",
                    justifyContent: "center",
                    alignItems: "center",
                    padding: "10px 0",
                  }}
                >
                  <button
                    type="button"
                    onClick={() => onViewMatrix(config)}
                    style={{
                      background: "#f1f5f9",
                      border: "1px solid #cbd5e1",
                      color: "#1e293b",
                      padding: "6px 12px",
                      borderRadius: "20px",
                      fontSize: "12px",
                      fontWeight: "600",
                      cursor: "pointer",
                    }}
                  >
                    👁️ View Matrix
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleActive(config.id)}
                    style={{
                      background: config.isActive ? "#16a34a" : "none",
                      border: config.isActive ? "1px solid #16a34a" : "1px solid #cbd5e1",
                      color: config.isActive ? "#ffffff" : "#475569",
                      padding: "6px 12px",
                      borderRadius: "20px",
                      fontSize: "12px",
                      fontWeight: "600",
                      cursor: "pointer",
                    }}
                  >
                    {config.isActive ? "🟢 Active Run" : "Set Active"}
                  </button>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

// ─── Matrix Viewer Modal ────────────────────────────────────────────────────
function MatrixModal({ viewingConfig, modalRows, loadingRows, onClose }) {
  if (!viewingConfig) return null;

  return (
    <div
      style={{
        position: "fixed",
        top: 0, left: 0, right: 0, bottom: 0,
        backgroundColor: "rgba(15, 23, 42, 0.6)",
        backdropFilter: "blur(4px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 9999,
      }}
    >
      <div
        style={{
          background: "#ffffff",
          width: "90%",
          maxWidth: "850px",
          maxHeight: "80vh",
          borderRadius: "12px",
          padding: "24px",
          boxShadow: "0 20px 25px -5px rgba(0,0,0,0.1), 0 10px 10px -5px rgba(0,0,0,0.04)",
          display: "flex",
          flexDirection: "column",
        }}
      >
        {/* Modal Header */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: "16px",
            borderBottom: "1px solid #e2e8f0",
            paddingBottom: "12px",
          }}
        >
          <div>
            <h3 style={{ fontSize: "16px", fontWeight: "600", color: "#0f172a", margin: 0 }}>
              Active Database Routing View: {viewingConfig.name}
            </h3>
            <p style={{ margin: "2px 0 0 0", fontSize: "12px", color: "#64748b" }}>
              Displaying live processing rules matching this file entity key.
            </p>
          </div>
          <button
            onClick={onClose}
            style={{
              background: "#f1f5f9",
              border: "none",
              color: "#64748b",
              width: "28px",
              height: "28px",
              borderRadius: "50%",
              fontWeight: "700",
              cursor: "pointer",
              fontSize: "14px",
            }}
          >
            ✕
          </button>
        </div>

        {/* Scrollable Table */}
        <div
          style={{
            overflowY: "auto",
            flex: 1,
            border: "1px solid #e2e8f0",
            borderRadius: "6px",
          }}
        >
          {loadingRows ? (
            <div
              style={{
                padding: "40px",
                textAlign: "center",
                color: "#475569",
                fontSize: "14px",
                fontWeight: "600",
              }}
            >
              ⏳ Fetching matrix segments from database...
            </div>
          ) : modalRows.length === 0 ? (
            <div
              style={{
                padding: "40px",
                textAlign: "center",
                color: "#94a3b8",
                fontSize: "14px",
              }}
            >
              ⚠️ No configuration records found matching this layout parameter index.
            </div>
          ) : (
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px" }}>
              <thead>
                <tr
                  style={{
                    background: "#f8fafc",
                    position: "sticky",
                    top: 0,
                    borderBottom: "1px solid #e2e8f0",
                    textAlign: "left",
                    zIndex: 10,
                  }}
                >
                  {Object.keys(modalRows[0] || {}).map((header, i) => (
                    <th key={i} style={{ padding: "10px 12px", color: "#475569", fontWeight: "600" }}>
                      {header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {modalRows.map((row, rowIndex) => (
                  <tr
                    key={rowIndex}
                    style={{
                      borderBottom: "1px solid #f1f5f9",
                      background: rowIndex % 2 === 0 ? "#ffffff" : "#fbfcfd",
                    }}
                  >
                    {Object.values(row).map((val, cellIndex) => (
                      <td key={cellIndex} style={{ padding: "10px 12px", color: "#0f172a" }}>
                        {String(val)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Modal Footer */}
        <div style={{ marginTop: "16px", display: "flex", justifyContent: "flex-end" }}>
          <button
            onClick={onClose}
            style={{
              background: "#eb7226",
              color: "#ffffff",
              border: "none",
              padding: "8px 20px",
              borderRadius: "6px",
              fontSize: "13px",
              fontWeight: "600",
              cursor: "pointer",
            }}
          >
            Done Auditing
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Main Component ─────────────────────────────────────────────────────────
export default function ConfigurationManager() {

  // ── Sorting Config State ──
  const [sortingFile, setSortingFile] = useState(null);
  const [sortingUploading, setSortingUploading] = useState(false);
  const [sortingConfigs, setSortingConfigs] = useState([]);

  // ── PTL Resolution Config State ──
  const [ptlFile, setPtlFile] = useState(null);
  const [ptlUploading, setPtlUploading] = useState(false);
  const [ptlConfigs, setPtlConfigs] = useState([]);

  // ── Shared Modal State ──
  const [viewingConfig, setViewingConfig] = useState(null);
  const [modalRows, setModalRows] = useState([]);
  const [loadingRows, setLoadingRows] = useState(false);

  useEffect(() => {
    fetchSortingProfiles();
    fetchPtlProfiles();
  }, []);

  // ── Sorting API calls ──────────────────────────────────────────────────────
  const fetchSortingProfiles = async () => {
    try {
      const res = await fetch("/api/chutes/profiles");
      if (!res.ok) throw new Error("Could not reach sorting profiles directory.");
      const result = await res.json();
      if (result.success && Array.isArray(result.profiles)) {
        const formatted = result.profiles.map((p, idx) => ({
          id: p.filename,
          name: p.filename,
          attribute: `Rules active in registry: ${p.rules_count} entries`,
          isActive: idx === 0,
        }));
        setSortingConfigs(formatted);
      }
    } catch (err) {
      console.warn("Sorting profiles load failed:", err.message);
    }
  };

  const handleSortingUpload = async (e) => {
    e.preventDefault();
    if (!sortingFile) {
      alert("Please select a valid CSV sorting configuration file first!");
      return;
    }
    try {
      setSortingUploading(true);
      const formData = new FormData();
      formData.append("config_file", sortingFile);
      const response = await fetch("/api/chutes/upload-config", {
        method: "POST",
        body: formData,
      });
      if (!response.ok) throw new Error(`Server returned status ${response.status}.`);
      const result = await response.json();
      if (!result.success) throw new Error(result.error || "Sorting CSV upload failed.");
      alert(`"${sortingFile.name}" processed! ${result.rules_applied} sorting rules pushed to database.`);
      setSortingFile(null);
      await fetchSortingProfiles();
    } catch (error) {
      alert(error.message || "Upload failed. Ensure backend is running on port 3000.");
    } finally {
      setSortingUploading(false);
    }
  };

  const toggleSortingActive = (id) => {
    setSortingConfigs(sortingConfigs.map((cfg) => ({ ...cfg, isActive: cfg.id === id })));
  };

  // ── PTL Resolution API calls ───────────────────────────────────────────────
  const fetchPtlProfiles = async () => {
    try {
      const res = await fetch("/api/ptl/profiles");
      if (!res.ok) throw new Error("Could not reach PTL profiles directory.");
      const result = await res.json();
      if (result.success && Array.isArray(result.profiles)) {
        const formatted = result.profiles.map((p, idx) => ({
          id: p.filename,
          name: p.filename,
          attribute: `PTL mappings in registry: ${p.rules_count} entries`,
          isActive: idx === 0,
        }));
        setPtlConfigs(formatted);
      }
    } catch (err) {
      console.warn("PTL profiles load failed:", err.message);
    }
  };

  const handlePtlUpload = async (e) => {
    e.preventDefault();
    if (!ptlFile) {
      alert("Please select a valid CSV PTL resolution file first!");
      return;
    }
    try {
      setPtlUploading(true);
      const formData = new FormData();
      formData.append("config_file", ptlFile);
      const response = await fetch("/api/ptl/upload-config", {
        method: "POST",
        body: formData,
      });
      if (!response.ok) throw new Error(`Server returned status ${response.status}.`);
      const result = await response.json();
      if (!result.success) throw new Error(result.error || "PTL CSV upload failed.");
      alert(`"${ptlFile.name}" processed! ${result.rules_applied} PTL resolution rules pushed to database.`);
      setPtlFile(null);
      await fetchPtlProfiles();
    } catch (error) {
      alert(error.message || "Upload failed. Ensure backend is running on port 3000.");
    } finally {
      setPtlUploading(false);
    }
  };

  const togglePtlActive = (id) => {
    setPtlConfigs(ptlConfigs.map((cfg) => ({ ...cfg, isActive: cfg.id === id })));
  };

  // ── Shared Matrix Viewer ───────────────────────────────────────────────────
  const handleOpenMatrixViewer = async (config, apiBase) => {
    setViewingConfig(config);
    setModalRows([]);
    setLoadingRows(true);
    try {
      const url = `${apiBase}/view-config?filename=${encodeURIComponent(config.name)}`;
      const response = await fetch(url);
      if (!response.ok) throw new Error("Failed to read routing database rules table.");
      const result = await response.json();
      if (result.success && Array.isArray(result.data)) {
        setModalRows(result.data);
      } else {
        throw new Error(result.error || "Invalid matrix layout returned.");
      }
    } catch (err) {
      alert("Could not load rule entries: " + err.message);
      setViewingConfig(null);
    } finally {
      setLoadingRows(false);
    }
  };

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div>

      {/* ── Section Divider Label ── */}
      <SectionLabel icon="🔀" label="Sorting Configuration" />

      <ConfigSection
        title="Sorting Matrix Setup"
        subtitle="Upload and manage chute routing rule sheets (.csv). Select one profile as active at a time."
        uploadLabel="📤 Upload Sorting Config"
        uploadingLabel="⏳ Uploading Sheet..."
        emptyMessage="📭 No sorting profiles loaded. Upload a CSV matrix above to map your sorter rules."
        selectedFile={sortingFile}
        onFileChange={(e) => e.target.files.length > 0 && setSortingFile(e.target.files[0])}
        onUpload={handleSortingUpload}
        uploading={sortingUploading}
        configs={sortingConfigs}
        onViewMatrix={(config) => handleOpenMatrixViewer(config, "/api/chutes")}
        onToggleActive={toggleSortingActive}
      />

      {/* ── Divider ── */}
      <div style={{
        margin: "36px 0 0 0",
        borderTop: "2px dashed #e2e8f0",
        position: "relative",
      }}>
        <span style={{
          position: "absolute",
          top: "-11px",
          left: "50%",
          transform: "translateX(-50%)",
          background: "#f8fafc",
          padding: "0 16px",
          fontSize: "12px",
          color: "#94a3b8",
          fontWeight: "600",
          letterSpacing: "0.05em",
          textTransform: "uppercase",
        }}>
          PTL Resolution
        </span>
      </div>

      {/* ── Section Divider Label ── */}
      <SectionLabel icon="💡" label="PTL Resolution Configuration" />

      <ConfigSection
        title="PTL Resolution Matrix Setup"
        subtitle="Upload and manage PTL resolution mapping files (.csv). Select one profile as active at a time."
        uploadLabel="📤 Upload PTL Config"
        uploadingLabel="⏳ Uploading Sheet..."
        emptyMessage="📭 No PTL resolution profiles loaded. Upload a CSV file above to map your PTL resolution rules."
        selectedFile={ptlFile}
        onFileChange={(e) => e.target.files.length > 0 && setPtlFile(e.target.files[0])}
        onUpload={handlePtlUpload}
        uploading={ptlUploading}
        configs={ptlConfigs}
        onViewMatrix={(config) => handleOpenMatrixViewer(config, "/api/ptl")}
        onToggleActive={togglePtlActive}
      />

      {/* ── Shared Matrix Viewer Modal ── */}
      <MatrixModal
        viewingConfig={viewingConfig}
        modalRows={modalRows}
        loadingRows={loadingRows}
        onClose={() => setViewingConfig(null)}
      />
    </div>
  );
}

// ── Small section eyebrow label ──────────────────────────────────────────────
function SectionLabel({ icon, label }) {
  return (
    <div style={{
      display: "flex",
      alignItems: "center",
      gap: "8px",
      marginTop: "28px",
      marginBottom: "-10px",
    }}>
      <span style={{ fontSize: "16px" }}>{icon}</span>
      <span style={{
        fontSize: "11px",
        fontWeight: "700",
        color: "#eb7226",
        textTransform: "uppercase",
        letterSpacing: "0.08em",
      }}>
        {label}
      </span>
      <div style={{ flex: 1, height: "1px", background: "#e2e8f0" }} />
    </div>
  );
}

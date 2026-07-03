import React, { useState, useEffect } from 'react';

// --- STABLE EMULATED SVG UI GLYPHS (NO EXTERNAL LIBRARIES REQUIRED) ---
const ActivityIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#38bdf8" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg>
);
const SearchIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#64748b" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ position: "absolute", left: "10px", top: "11px" }}><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
);

const isValidChuteId = (value) => /^\d{4}$/.test(String(value ?? "").trim());

export default function SortEventsLog({ incomingParcels = [], onRowSelect }) {
  const [events, setEvents] = useState([]);
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("ALL");

  useEffect(() => {
    if (incomingParcels && incomingParcels.length > 0) {
      const parsedLogs = incomingParcels.map((item, index) => {
        const core = {
          ...(item.payload?.delhivery || {}),
          ...(item.delhivery || {}),
          ...(item || {}),
        };

        const reasonCode = String(item.reason || item.payload?.reason || core.reason || core.remark || "").trim().toUpperCase();
        const wbn = String(core.wbn || core.waybill_number || core.waybillNumber || "").trim();
        const isValidWbnValue = /^S?[0-9]{11,16}$|^[A-Z]{2}\d{9}[A-Z]{2}$|^1[0-9]{27}$|^\d{20}00\d{12}$|^[A-Z]{2}\d{10}$/.test(wbn);
        const resolvedChuteId = isValidChuteId(core.chute_id) ? String(core.chute_id).trim() : null;
        const explicitStatus = String(core.st || item.st || item.status || "").trim().toUpperCase();
        const isRejected = explicitStatus === "REJECTED" || reasonCode === "HV" || reasonCode === "DNF" || String(item.payload?.source || "").toLowerCase().includes("_rejection");

        let calculatedStatus = "SUCCESS";
        if (!isValidWbnValue) {
          calculatedStatus = "MISSING";
        } else if (isRejected) {
          calculatedStatus = "REJECTED";
        } else if (!resolvedChuteId) {
          calculatedStatus = "MISSING";
        } else if (core.offload === true || core.incoming_trip === true) {
          calculatedStatus = "STALE_REFRESH";
        }

        return {
          // Pure six-digit number sequence generator
          jobId: String(100001 + index),
          wbn: core.wbn || core.waybill_number || core.waybillNumber || "N/A",
          oid: core.oid || "N/A",
          cl: core.cl || "Unknown",
          mot: core.mot || "S",
          rcn: core.rcn || core.ndc || "General Hub",
          chute_id: resolvedChuteId,
          status: calculatedStatus,
          reason: reasonCode || (isRejected ? "REJECTED" : ""),
          timestamp: item.created_at || core.timestamp || new Date().toISOString(),
          raw: item 
        };
      });
      setEvents(parsedLogs);
    } else {
      setEvents([]);
    }
  }, [incomingParcels]);

  const activeRows = events.filter(e => {
    const term = search.toLowerCase().trim();
    const matchSearch = String(e.wbn).toLowerCase().includes(term) || 
                        String(e.rcn).toLowerCase().includes(term) ||
                        String(e.jobId).toLowerCase().includes(term);
    const matchStatus = filterStatus === "ALL" || e.status === filterStatus;
    return matchSearch && matchStatus;
  });

  return (
    <div className="panel-card-workspace" style={{ padding: "0", background: "#0b1329", border: "1px solid #1e293b", borderRadius: "12px", color: "#f8fafc", overflow: "hidden" }}>
      
      {/* Subheader Matrix Controller Toolbar */}
      <div style={{ padding: "14px 20px", background: "#0f172a", borderBottom: "1px solid #1e293b", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "15px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <div style={{ background: "rgba(56, 189, 248, 0.08)", padding: "8px", borderRadius: "6px", display: "flex", alignItems: "center" }}>
            <ActivityIcon />
          </div>
          <div>
            <h3 style={{ margin: 0, fontSize: "14px", fontWeight: "600", color: "#38bdf8", letterSpacing: "0.3px" }}>Live Sort Tracking Matrix</h3>
            <p style={{ margin: "1px 0 0 0", fontSize: "11px", color: "#64748b" }}>Real-time telemetry streams and sorting destination routes</p>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <div style={{ position: "relative" }}>
            <SearchIcon />
            <input 
              type="text" 
              placeholder="Search waybill, hub or Job ID..." 
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ background: "#020617", border: "1px solid #334155", color: "#f8fafc", padding: "7px 12px 7px 32px", borderRadius: "6px", fontSize: "12px", width: "230px", outline: "none" }}
            />
          </div>

          <div style={{ background: "#020617", padding: "2px", border: "1px solid #1e293b", borderRadius: "6px", display: "flex", gap: "2px" }}>
            { ["ALL", "SUCCESS", "REJECTED", "STALE_REFRESH", "MISSING"].map((st) => (
              <button 
                key={st}
                onClick={() => setFilterStatus(st)}
                style={{ 
                  background: filterStatus === st ? "#eb7226" : "transparent", 
                  border: "none", 
                  color: filterStatus === st ? "#ffffff" : "#94a3b8", 
                  fontSize: "10px", 
                  padding: "5px 10px", 
                  borderRadius: "4px", 
                  fontWeight: "600", 
                  cursor: "pointer" 
                }}
              >
                {st}
              </button>
            )) }
          </div>
        </div>
      </div>

      {/* Industrial Realtime Sorting Datagrid Frame */}
      <div style={{ overflowX: "auto" }}>
        <table className="data-table" style={{ margin: 0, width: "100%" }}>
          <thead>
            <tr>
              <th style={{ width: "60px" }}>S.No</th>
              <th style={{ width: "100px" }}>Job ID</th>
              <th style={{ width: "160px" }}>Scan Timestamp</th>
              <th>WBN Identification</th>
              <th>Logistics Destination Profile</th>
              <th style={{ textAlign: "center", width: "120px" }}>Target Chute</th>
              <th style={{ textAlign: "center", width: "90px" }}>Payload</th>
              <th style={{ textAlign: "right", width: "130px" }}>Resolution</th>
            </tr>
          </thead>
          <tbody>
            {activeRows.length === 0 ? (
              <tr>
                <td colSpan="8" style={{ textAlign: "center", padding: "40px", color: "#64748b" }}>
                  No automated logs found matching the selected telemetry filters.
                </td>
              </tr>
            ) : (
              activeRows.map((row, index) => {
                const dateObj = new Date(row.timestamp);
                const timeStr = dateObj.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
                const dateStr = dateObj.toLocaleDateString('en-IN', { day: '2-digit', month: '2-digit', year: 'numeric' });
                
                // Color mapping rules for status evaluation states
                let badgeStyles = { background: "rgba(16, 185, 129, 0.1)", color: "#10b981", border: "1px solid rgba(16, 185, 129, 0.2)" };
                if (row.status === "MISSING") {
                  badgeStyles = { background: "rgba(239, 68, 68, 0.1)", color: "#ef4444", border: "1px solid rgba(239, 68, 68, 0.2)" };
                } else if (row.status === "STALE_REFRESH") {
                  badgeStyles = { background: "rgba(245, 158, 11, 0.1)", color: "#f59e0b", border: "1px solid rgba(245, 158, 11, 0.2)" };
                }

                return (
                  <tr key={index}>
                    {/* Unique Sequential Serial Item Index column */}
                    <td>
                      <span className="text-sno" style={{ fontWeight: "600", fontSize: "13px" }}>#{index + 1}</span>
                    </td>

                    {/* Six-Digit Job Identifier Column */}
                    <td>
                      <span style={{ color: "#eb7226", fontWeight: "700", fontFamily: "monospace", fontSize: "13px" }}>
                        {row.jobId}
                      </span>
                    </td>
                    
                    {/* Date-Time Integrated Stamp Column */}
                    <td>
                      <span className="text-time" style={{ fontFamily: "monospace", display: "block", fontSize: "13px" }}>
                        {timeStr}
                      </span>
                      <span style={{ fontSize: "11px", color: "#64748b", display: "block", marginTop: "2px" }}>
                        {dateStr}
                      </span>
                    </td>

                    {/* Core Waybill Identification Tags */}
                    <td>
                      <div className="text-wbn" style={{ fontWeight: "600", fontSize: "14px" }}>{row.wbn}</div>
                      <div style={{ fontSize: "11px", color: "#64748b", marginTop: "2px" }}>
                        <span style={{ background: "#1e293b", color: "#cbd5e1", padding: "1px 4px", borderRadius: "3px", marginRight: "6px", fontSize: "10px", fontWeight: "600" }}>{row.cl}</span>
                        {row.oid}
                      </div>
                    </td>

                    {/* Logistics Target Routing Details */}
                    <td>
                      <div style={{ color: "#e2e8f0", fontWeight: "500", fontSize: "13px" }}>{row.rcn}</div>
                      <div style={{ fontSize: "11px", color: "#64748b", marginTop: "2px" }}>Mode Code: <span style={{ fontFamily: "monospace", color: "#94a3b8" }}>{row.mot}</span></div>
                    </td>

                    {/* Assigned Industrial Sorter Gate Line Target */}
                    <td style={{ textAlign: "center" }}>
                      <span style={{ 
                        display: "inline-block", 
                        fontFamily: "monospace", 
                        fontWeight: "700", 
                        padding: "3px 10px", 
                        borderRadius: "6px", 
                        fontSize: "13px",
                        background: row.chute_id ? "rgba(56, 189, 248, 0.1)" : "rgba(239,68,68,0.15)",
                        color: row.chute_id ? "#38bdf8" : "#f87171",
                        border: row.chute_id ? "1px solid rgba(56, 189, 248, 0.3)" : "1px solid rgba(239,68,68,0.3)"
                      }}>
                        {row.chute_id}
                      </span>
                    </td>

                    {/* Integrated View Modal Button Trigger */}
                    <td style={{ textAlign: "center" }}>
                      <button 
                        className="btn-view-payload" 
                        onClick={() => onRowSelect && onRowSelect(row.raw || row)}
                      >
                        👁️ View
                      </button>
                    </td>

                    {/* Pipeline Status Evaluation Badges */}
                    <td style={{ textAlign: "right" }}>
                      <span style={{
                        display: "inline-block",
                        padding: "3px 10px",
                        borderRadius: "4px",
                        fontSize: "11px",
                        fontWeight: "600",
                        letterSpacing: "0.5px",
                        ...badgeStyles
                      }}>
                        {row.status}
                      </span>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Footnotes Panel Monitor Stats Summary */}
      <div style={{ padding: "12px 20px", background: "rgba(15,23,42,0.2)", borderTop: "1px solid #1e293b", display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "12px", color: "#64748b" }}>
        <div>Showing <strong>{activeRows.length}</strong> sorted records of <strong>{events.length}</strong> tracked live events</div>
        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
          <span style={{ width: "6px", height: "6px", borderRadius: "50%", background: "#10b981", display: "inline-block" }}></span>
          Telemetry matrix sync active
        </div>
      </div>

    </div>
  );
}
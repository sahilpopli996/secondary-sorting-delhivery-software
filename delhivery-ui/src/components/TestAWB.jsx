import React, { useState } from 'react';

const ScanIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#3b82f6" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/>
    <path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/>
    <line x1="7" y1="12" x2="17" y2="12"/>
  </svg>
);

export default function TestAWB() {
  const [wbnInput, setWbnInput]           = useState("");
  const [results, setResults]             = useState([]);
  const [loading, setLoading]             = useState(false);
  const [error, setError]                 = useState("");
  const [lastScanned, setLastScanned]     = useState("");
  const [bagCodeInput, setBagCodeInput]   = useState("");
  const [sealNumberInput, setSealNumberInput] = useState("");
  const [sealLoading, setSealLoading]     = useState(false);
  const [sealError, setSealError]         = useState("");
  const [sealSuccess, setSealSuccess]     = useState("");
  const [ptlActivating, setPtlActivating] = useState(false);
  const [ptlStatus, setPtlStatus]         = useState("");

  const handleScan = async () => {
    const val = wbnInput.trim();
    if (!val) {
      setError("Please enter a WBN to scan.");
      return;
    }
    setError("");
    setPtlStatus("");
    setLoading(true);

    // ⏱️ START: Capture the exact moment the scan button was clicked
    const scanStartTime = Date.now();

    try {
      // Use the same scanner listener flow as the hardware trigger.
      const res = await fetch("http://localhost:3000/api/shipments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ barcodes: [val], scanStartTime: scanStartTime })
      });

      if (!res.ok) throw new Error(`Server error: ${res.status}`);

      const data = await res.json();
      const delhiveryPayload = data?.payload?.delhivery || data?.delhivery || data || {};
      const resolvedWbn = delhiveryPayload?.wbn || data?.wbn || val;
      const resolvedStatus = delhiveryPayload?.st || data?.status || "RECEIVED";
      const resolvedReason = delhiveryPayload?.reason || data?.reason || (resolvedStatus === "REJECTED" ? "LMM" : (resolvedStatus === "SORTED" ? "UL" : "IBO"));
      const resolvedPtl =
        delhiveryPayload?.ptl ||
        delhiveryPayload?.ptl_number ||
        delhiveryPayload?.ptlId ||
        data?.ptl ||
        data?.ptl_number ||
        data?.ptlId ||
        "—";
      
      // Extract chute_id and light_color from response
      const chuteId = data?.chute_id || delhiveryPayload?.chute_id || null;
      const lightColor = data?.light_color || delhiveryPayload?.light_color || "green";
      const scanCount = data?.scan_count ;

      const newEntry = {
        id:        Date.now(),
        wbn:       resolvedWbn,
        ptl:       resolvedPtl,
        chuteId:   chuteId,
        lightColor: lightColor,
        scanCount: scanCount,
        awbCount:  0,  // Will be updated when PTL activates
        status:    resolvedStatus,
        reason:    resolvedReason,
        timestamp: new Date().toLocaleString("en-IN", { hour12: false })
      };

      setResults(prev => [newEntry, ...prev]);
      setLastScanned(val);
      setWbnInput("");

      // ✅ PTL is now activated by backend with correct count immediately
      // Frontend no longer needs to call /api/ptl-activate (eliminated double activation)
      if (chuteId && /^\d+$/.test(String(chuteId).trim())) {
        setPtlStatus(`✅ Chute ${chuteId} assigned. PTL activating in backend with ${scanCount} items...`);
      } else {
        setPtlStatus("⚠️ No valid chute_id received - PTL not activated");
      }

    } catch (err) {
      // If backend not available, still log the scan attempt locally
      const fallbackEntry = {
        id:        Date.now(),
        wbn:       val,
        ptl:       "—",
        chuteId:   null,
        status:    "NO RESPONSE",
        timestamp: new Date().toLocaleString("en-IN", { hour12: false })
      };
      setResults(prev => [fallbackEntry, ...prev]);
      setError(`Scanner listener not reachable: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const activatePtl = async (chuteId, lightColor = "green", entryId, forceAwbCount = undefined, scanStartTime = null) => {
    setPtlActivating(true);
    setPtlStatus("🔄 Activating PTL...");

    try {
      const payload = { 
        chuteId: String(chuteId).trim(),
        lightColor: lightColor || "green"
      };
      
      // Add explicit awbCount if provided (e.g., 0 when sealing)
      if (typeof forceAwbCount === 'number') {
        payload.awbCount = forceAwbCount;
      }

      // Pass scanStartTime to backend for total time calculation
      if (scanStartTime) {
        payload.scanStartTime = scanStartTime;
      }

      const res = await fetch("http://localhost:3000/api/ptl-activate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      const data = await res.json();

      if (!res.ok) {
        const errorMsg = data.error || "Unknown error";
        const diagnostics = data.diagnostics || {};
        let fullErrorText = `❌ PTL Error: ${errorMsg}`;
        
        // Add diagnostics if available
        if (diagnostics.suggestions && Array.isArray(diagnostics.suggestions)) {
          fullErrorText += `\n\nTroubleshooting:\n${diagnostics.suggestions.map(s => `  • ${s}`).join('\n')}`;
        }
        
        if (diagnostics.errorCode) {
          fullErrorText = `Error Code: ${diagnostics.errorCode}\n${fullErrorText}`;
        }
        
        setPtlStatus(fullErrorText);
        console.error("[TestAWB] PTL Activation Failed:", {
          status: res.status,
          errorMsg,
          fullResponse: data
        });
        return;
      }

      const nodeNumber = data?.data?.nodeNumber || "?";
      const displayChute = data?.data?.chuteId || chuteId;
      const awbCount = data?.data?.awbCount || 0;
      const ledColor = data?.data?.lightColor || lightColor || "GREEN";
      const ptlActivationTime = data?.data?.elapsedTime || 0;
      const totalEndToEndTime = data?.data?.totalEndToEndTime || 0;
      const timingBreakdown = data?.data?.timingBreakdown || {};
      
      // 🎯 HONEST MEASUREMENT: Show the TOTAL time from button click to PTL light ON
      let fullStatus = `✅ PTL Activated Successfully!\n\n`;
      fullStatus += `📍 Chute ${displayChute} → Node ${nodeNumber}\n`;
      fullStatus += `📦 Shipments: ${awbCount} | ${ledColor} LED ON\n`;
      fullStatus += `\n${'═'.repeat(60)}\n`;
      fullStatus += `⏱️  HONEST TIMING MEASUREMENT\n`;
      fullStatus += `${'═'.repeat(60)}\n\n`;
      fullStatus += `🔘 Button Click → PTL Light ON: ${totalEndToEndTime}ms (${(totalEndToEndTime / 1000).toFixed(2)}s)\n\n`;
      
      if (timingBreakdown?.hardwareCommunicationTime !== undefined) {
        fullStatus += `📊 TIME BREAKDOWN:\n\n`;
        fullStatus += `   Hardware Communication: ${timingBreakdown.hardwareCommunicationTime}ms\n`;
        fullStatus += `   └─ Controller processes command + LED turns ON\n\n`;
        fullStatus += `   Backend Processing: ${timingBreakdown.backendProcessingTime}ms\n`;
        fullStatus += `   └─ Database queries + API overhead\n\n`;
        fullStatus += `   ─────────────────────────────────────\n`;
        fullStatus += `   TOTAL: ${totalEndToEndTime}ms (${(totalEndToEndTime / 1000).toFixed(2)}s)\n`;
      }
      
      setPtlStatus(fullStatus);

      // Update the results entry with awbCount
      if (entryId) {
        setResults(prev => 
          prev.map(entry => 
            entry.id === entryId 
              ? { ...entry, awbCount: awbCount }
              : entry
          )
        );
      }

    } catch (err) {
      setPtlStatus(`❌ PTL Connection Error: ${err.message}`);
      console.error("[TestAWB] PTL Connection Error:", err);
    } finally {
      setPtlActivating(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter") handleScan();
  };

  const handleClear = async () => {
    // Clear PTL (activate with zero count) before clearing display
    if (lastScanned?.chuteId) {
      try {
        await activatePtl(lastScanned.chuteId, "green", null, 0);
      } catch (err) {
        console.error("Error clearing PTL:", err);
      }
    }
    
    setResults([]);
    setLastScanned("");
    setError("");
    setPtlStatus("");
  };

  const handleCloseBag = async () => {
    const bagCode = bagCodeInput.trim();
    const sealNumber = sealNumberInput.trim();

    if (!bagCode || !sealNumber) {
      setSealError("Please enter both bag code and seal number.");
      return;
    }

    setSealError("");
    setSealSuccess("");
    setSealLoading(true);

    try {
      // Extract PTL ID from bag code (D001 -> 0001, D025 -> 0025)
      // Accept D followed by 3 or 4 digits, then normalize to 4 digits stored in DB
      const ptlIdMatch = bagCode.toUpperCase().match(/^D(\d{3,4})$/);
      if (!ptlIdMatch) {
        setSealError("Invalid bag code format. Expected format: D001 or D0001 etc.");
        setSealLoading(false);
        return;
      }

      let digits = ptlIdMatch[1];
      // Normalize to 4-digit PTL id used in DB
      const ptlId = digits.padStart(4, '0');

      const res = await fetch(`http://localhost:3000/api/bags/close`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bagCode, sealNumber, operator: "operator" })
      });

      const data = await res.json();

      if (!res.ok) {
        setSealError(data.error || `Failed to seal bag: ${res.status}`);
        setSealLoading(false);
        return;
      }

      // Success - now activate PTL with zero count
      setSealSuccess(`✅ Bag ${bagCode} sealed successfully with seal #${sealNumber}. Sealed at: ${new Date(data.data.sealed_at).toLocaleString("en-IN", { hour12: true })}`);
      
      // Activate PTL with zero count and BLUE light (indicating bag is sealed/clear)
      try {
        await activatePtl(ptlId, "blue", null, 0);
      } catch (err) {
        console.error("Error activating PTL on seal:", err);
      }
      
      setBagCodeInput("");
      setSealNumberInput("");
    } catch (err) {
      setSealError(`Error sealing bag: ${err.message}`);
    } finally {
      setSealLoading(false);
    }
  };

  const handleSealKeyDown = (e) => {
    if (e.key === "Enter") handleCloseBag();
  };

  // ── styles ──────────────────────────────────────────────
  const TH = {
    padding: "10px 16px", color: "#64748b", fontSize: "10px",
    fontWeight: "700", textTransform: "uppercase", letterSpacing: "0.5px",
    whiteSpace: "nowrap", borderBottom: "1px solid #1e293b", background: "#0f172a",
    textAlign: "left"
  };
  const TD = {
    padding: "12px 16px", fontSize: "13px",
    borderBottom: "1px solid #111827", color: "#e2e8f0"
  };

  const statusColor = (s) => {
    if (s === "RECEIVED")    return { color: "#22c55e", bg: "rgba(34,197,94,0.08)",   border: "rgba(34,197,94,0.2)"  };
    if (s === "NO RESPONSE") return { color: "#ef4444", bg: "rgba(239,68,68,0.08)",   border: "rgba(239,68,68,0.2)"  };
    return                          { color: "#f59e0b", bg: "rgba(245,158,11,0.08)", border: "rgba(245,158,11,0.2)" };
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "20px", fontFamily: "Inter, sans-serif" }}>

      {/* ── INPUT PANEL ── */}
      <div style={{ background: "#0b1329", border: "1px solid #1e293b", borderRadius: "12px", overflow: "hidden" }}>

        {/* header */}
        <div style={{ padding: "14px 20px", background: "#0f172a", borderBottom: "1px solid #1e293b", display: "flex", alignItems: "center", gap: "10px" }}>
          <div style={{ background: "rgba(59,130,246,0.1)", padding: "7px", borderRadius: "6px", display: "flex" }}>
            <ScanIcon />
          </div>
          <div>
            <div style={{ fontSize: "14px", fontWeight: "600", color: "#f8fafc" }}>AWB Scanner Test</div>
            <div style={{ fontSize: "11px", color: "#64748b" }}>Enter WBN to send to scanner listener and fetch PTL mapping</div>
          </div>
        </div>

        {/* input section */}
        <div style={{ padding: "24px 20px", display: "flex", flexDirection: "column", gap: "16px" }}>

          <div style={{ display: "flex", gap: "12px", alignItems: "flex-end", flexWrap: "wrap" }}>

            <div style={{ flex: 1, minWidth: "240px" }}>
              <div style={{ fontSize: "11px", color: "#64748b", marginBottom: "6px", textTransform: "uppercase", letterSpacing: "0.4px" }}>
                Waybill Number (WBN)
              </div>
              <input
                type="text"
                value={wbnInput}
                onChange={e => { setWbnInput(e.target.value); setError(""); }}
                onKeyDown={handleKeyDown}
                placeholder="Enter WBN and press Enter or click Scan..."
                autoFocus
                style={{
                  width: "100%", background: "#020617", border: "1px solid #334155",
                  color: "#f8fafc", padding: "10px 14px", borderRadius: "8px",
                  fontSize: "14px", outline: "none", boxSizing: "border-box",
                  fontFamily: "monospace"
                }}
              />
            </div>

            <button
              onClick={handleScan}
              disabled={loading}
              style={{
                background: loading ? "#1e293b" : "#3b82f6", border: "none",
                color: loading ? "#64748b" : "#fff", padding: "10px 24px",
                borderRadius: "8px", fontSize: "13px", fontWeight: "600",
                cursor: loading ? "not-allowed" : "pointer", whiteSpace: "nowrap"
              }}>
              {loading ? "Scanning..." : "⟳ Scan WBN"}
            </button>

            {results.length > 0 && (
              <button
                onClick={handleClear}
                style={{
                  background: "transparent", border: "1px solid #334155",
                  color: "#94a3b8", padding: "10px 16px", borderRadius: "8px",
                  fontSize: "13px", fontWeight: "600", cursor: "pointer"
                }}>
                🗑 Clear
              </button>
            )}
          </div>

          {/* error */}
          {error && (
            <div style={{ background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.2)", color: "#ef4444", padding: "10px 14px", borderRadius: "6px", fontSize: "12px" }}>
              ⚠️ {error}
            </div>
          )}

          {/* PTL status */}
          {ptlStatus && (
            <div style={{ 
              background: ptlStatus.includes("✅") ? "rgba(34,197,94,0.08)" : "rgba(245,158,11,0.08)",
              border: ptlStatus.includes("✅") ? "1px solid rgba(34,197,94,0.2)" : "1px solid rgba(245,158,11,0.2)",
              color: ptlStatus.includes("✅") ? "#22c55e" : ptlStatus.includes("❌") ? "#ef4444" : "#f59e0b",
              padding: "10px 14px", 
              borderRadius: "6px", 
              fontSize: "12px",
              whiteSpace: "pre-wrap",
              fontFamily: ptlStatus.includes("\n") ? "monospace" : "inherit",
              lineHeight: "1.6"
            }}>
              {ptlStatus}
            </div>
          )}

          {/* last scanned pill */}
          {lastScanned && (
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <span style={{ fontSize: "11px", color: "#64748b" }}>Last scanned:</span>
              <span style={{ background: "#1e293b", border: "1px solid #334155", color: "#38bdf8", padding: "2px 10px", borderRadius: "20px", fontSize: "12px", fontFamily: "monospace", fontWeight: "600" }}>
                {lastScanned}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* ── CLOSE/SEAL OPERATION PANEL ── */}
      <div style={{ background: "#0b1329", border: "1px solid #1e293b", borderRadius: "12px", overflow: "hidden" }}>

        {/* header */}
        <div style={{ padding: "14px 20px", background: "#0f172a", borderBottom: "1px solid #1e293b", display: "flex", alignItems: "center", gap: "10px" }}>
          <div style={{ background: "rgba(34,197,94,0.1)", padding: "7px", borderRadius: "6px", display: "flex", fontSize: "16px" }}>
            🔒
          </div>
          <div>
            <div style={{ fontSize: "14px", fontWeight: "600", color: "#f8fafc" }}>Close & Seal Bag</div>
            <div style={{ fontSize: "11px", color: "#64748b" }}>Enter bag code and seal number to close and seal the bag</div>
          </div>
        </div>

        {/* input section */}
        <div style={{ padding: "24px 20px", display: "flex", flexDirection: "column", gap: "16px" }}>

          <div style={{ display: "flex", gap: "12px", alignItems: "flex-end", flexWrap: "wrap" }}>

            <div style={{ flex: 1, minWidth: "200px" }}>
              <div style={{ fontSize: "11px", color: "#64748b", marginBottom: "6px", textTransform: "uppercase", letterSpacing: "0.4px" }}>
                Bag Code
              </div>
              <input
                type="text"
                value={bagCodeInput}
                onChange={e => { setBagCodeInput(e.target.value); setSealError(""); setSealSuccess(""); }}
                onKeyDown={handleSealKeyDown}
                placeholder="e.g. D001, D025..."
                style={{
                  width: "100%", background: "#020617", border: "1px solid #334155",
                  color: "#f8fafc", padding: "10px 14px", borderRadius: "8px",
                  fontSize: "14px", outline: "none", boxSizing: "border-box",
                  fontFamily: "monospace"
                }}
              />
            </div>

            <div style={{ flex: 1, minWidth: "200px" }}>
              <div style={{ fontSize: "11px", color: "#64748b", marginBottom: "6px", textTransform: "uppercase", letterSpacing: "0.4px" }}>
                Seal Number
              </div>
              <input
                type="text"
                value={sealNumberInput}
                onChange={e => { setSealNumberInput(e.target.value); setSealError(""); setSealSuccess(""); }}
                onKeyDown={handleSealKeyDown}
                placeholder="e.g. SEAL-0001..."
                style={{
                  width: "100%", background: "#020617", border: "1px solid #334155",
                  color: "#f8fafc", padding: "10px 14px", borderRadius: "8px",
                  fontSize: "14px", outline: "none", boxSizing: "border-box",
                  fontFamily: "monospace"
                }}
              />
            </div>

            <button
              onClick={handleCloseBag}
              disabled={sealLoading}
              style={{
                background: sealLoading ? "#1e293b" : "#22c55e", border: "none",
                color: sealLoading ? "#64748b" : "#fff", padding: "10px 24px",
                borderRadius: "8px", fontSize: "13px", fontWeight: "600",
                cursor: sealLoading ? "not-allowed" : "pointer", whiteSpace: "nowrap"
              }}>
              {sealLoading ? "Sealing..." : "🔒 Close Bag"}
            </button>
          </div>

          {/* error */}
          {sealError && (
            <div style={{ background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.2)", color: "#ef4444", padding: "10px 14px", borderRadius: "6px", fontSize: "12px" }}>
              ⚠️ {sealError}
            </div>
          )}

          {/* success */}
          {sealSuccess && (
            <div style={{ background: "rgba(34,197,94,0.08)", border: "1px solid rgba(34,197,94,0.2)", color: "#22c55e", padding: "10px 14px", borderRadius: "6px", fontSize: "12px" }}>
              {sealSuccess}
            </div>
          )}
        </div>
      </div>

      {/* ── RESULTS TABLE ── */}
      <div style={{ background: "#0b1329", border: "1px solid #1e293b", borderRadius: "12px", overflow: "hidden" }}>

        {/* header */}
        <div style={{ padding: "12px 20px", background: "#0f172a", borderBottom: "1px solid #1e293b", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ fontSize: "13px", fontWeight: "600", color: "#f8fafc" }}>Scan Results</div>
          <div style={{ fontSize: "11px", color: "#64748b" }}>
            <strong style={{ color: "#f8fafc" }}>{results.length}</strong> entries
          </div>
        </div>

        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr>
                <th style={{ ...TH, width: "50px" }}>#</th>
                <th style={TH}>WBN</th>
                <th style={TH}>Chute ID</th>
                <th style={{ ...TH, textAlign: "center" }}>AWB Count</th>
                <th style={TH}>PTL Number</th>
                <th style={{ ...TH, textAlign: "center" }}>Status</th>
                <th style={{ ...TH, textAlign: "center" }}>Reason</th>
                <th style={{ ...TH, textAlign: "right" }}>Timestamp</th>
              </tr>
            </thead>
            <tbody>
              {results.length === 0 ? (
                <tr>
                  <td colSpan="8" style={{ textAlign: "center", padding: "48px", color: "#475569", fontSize: "13px" }}>
                    No scans yet — enter a WBN above to begin
                  </td>
                </tr>
              ) : results.map((row, i) => {
                const sc = statusColor(row.status);
                return (
                  <tr key={row.id}
                    style={{ background: i % 2 === 0 ? "transparent" : "rgba(15,23,42,0.4)" }}
                    onMouseEnter={e => e.currentTarget.style.background = "rgba(59,130,246,0.06)"}
                    onMouseLeave={e => e.currentTarget.style.background = i % 2 === 0 ? "transparent" : "rgba(15,23,42,0.4)"}>

                    <td style={{ ...TD, color: "#475569", fontWeight: "600" }}>#{results.length - i}</td>

                    <td style={TD}>
                      <span style={{ color: "#38bdf8", fontWeight: "700", fontFamily: "monospace", fontSize: "14px" }}>
                        {row.wbn}
                      </span>
                    </td>

                    <td style={TD}>
                      <span style={{ color: row.chuteId ? "#10b981" : "#64748b", fontWeight: "700", fontFamily: "monospace", fontSize: "14px" }}>
                        {row.chuteId ? String(row.chuteId).padStart(4, '0') : "—"}
                      </span>
                    </td>

                    <td style={{ ...TD, textAlign: "center" }}>
                      <span style={{ color: row.awbCount > 0 ? "#fbbf24" : "#64748b", fontWeight: "700", fontSize: "14px" }}>
                        {row.awbCount > 0 ? row.awbCount : "—"}
                      </span>
                    </td>

                    <td style={TD}>
                      <span style={{ color: "#a78bfa", fontWeight: "700", fontFamily: "monospace", fontSize: "14px" }}>
                        {row.ptl}
                      </span>
                    </td>

                    <td style={{ ...TD, textAlign: "center" }}>
                      <span style={{ background: sc.bg, color: sc.color, border: `1px solid ${sc.border}`, padding: "2px 10px", borderRadius: "20px", fontSize: "11px", fontWeight: "700" }}>
                        {row.status}
                      </span>
                    </td>

                    <td style={{ ...TD, textAlign: "center", color: row.reason === "IBO" ? "#fca5a5" : "#e2e8f0" }}>
                      {row.reason || "—"}
                    </td>

                    <td style={{ ...TD, textAlign: "right", fontFamily: "monospace", fontSize: "11px", color: "#64748b" }}>
                      {row.timestamp}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* footer */}
        {results.length > 0 && (
          <div style={{ padding: "10px 20px", background: "#0f172a", borderTop: "1px solid #1e293b", display: "flex", justifyContent: "space-between", fontSize: "11px", color: "#64748b" }}>
            <div>Total scans: <strong style={{ color: "#f8fafc" }}>{results.length}</strong></div>
            <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
              <span style={{ width: "6px", height: "6px", borderRadius: "50%", background: "#22c55e", display: "inline-block", boxShadow: "0 0 6px #22c55e" }}></span>
              Scanner listener active
            </div>
          </div>
        )}
      </div>

    </div>
  );
}
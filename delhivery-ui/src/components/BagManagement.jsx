import React, { useState, useEffect } from 'react';

const ALL_REJECTION_CODES = [
  "DBO","IBO","MSE","NDIM_UD","NDIM_OD",
  "UK","MR","DNF","UNX","HV","REJ","NSZ","AR","LMM","DUP"
];

export default function BagManagement() {
  const [bags, setBags]                 = useState([]);
  const [searchBag, setSearchBag]       = useState("");
  const [searchRej, setSearchRej]       = useState("");
  const [showModal, setShowModal]       = useState(false);
  const [editTarget, setEditTarget]     = useState(null);
  const [confirmClear, setConfirmClear] = useState(false);

  // form state
  const [formBagCode,   setFormBagCode]   = useState("");
  const [formType,      setFormType]      = useState("REGULAR");
  const [formPtlId,     setFormPtlId]     = useState("");
  const [formRejCodes,  setFormRejCodes]  = useState([]);
  const [loading, setLoading]             = useState(false);

  // ── load from API on mount ──
  useEffect(() => {
    // Ensure stale cached data doesn't persist after backend changes
    try { localStorage.removeItem("dws_bags"); } catch(e) { /* ignore */ }

    const fetchBags = async () => {
      setLoading(true);
      try {
        const response = await fetch("/api/ptl");
        if (response.ok) {
          const result = await response.json();
          if (result.success && result.data) {
            setBags(result.data);
            localStorage.setItem("dws_bags", JSON.stringify(result.data));
          }
        } else {
          const saved = localStorage.getItem("dws_bags");
          if (saved) setBags(JSON.parse(saved));
        }
      } catch (err) {
        console.error("Error fetching PTL data:", err);
        const saved = localStorage.getItem("dws_bags");
        if (saved) setBags(JSON.parse(saved));
      } finally {
        setLoading(false);
      }
    };
    fetchBags();
  }, []);

  const persist = (updated) => {
    setBags(updated);
    localStorage.setItem("dws_bags", JSON.stringify(updated));
  };

  // ── derived counts ──
  const totalBags    = bags.length;
  const regularCount = bags.filter(b => b.type === "REGULAR").length;
  const rejectedCount= bags.filter(b => b.type === "REJECTED").length;

  // ── filtered rows ──
  const filtered = bags.filter(b => {
    const matchBag = !searchBag || b.bagCode.toLowerCase().includes(searchBag.toLowerCase());
    const matchRej = !searchRej || (b.rejectionCodes || []).some(r => r.toLowerCase().includes(searchRej.toLowerCase()));
    return matchBag && matchRej;
  });

  // ── open modal for new bag ──
  const openNew = () => {
    setEditTarget(null);
    setFormBagCode(""); setFormType("REGULAR");
    setFormPtlId(""); setFormRejCodes([]);
    setShowModal(true);
  };

  // ── open modal for edit ──
  const openEdit = (bag) => {
    setEditTarget(bag.id);
    setFormBagCode(bag.bagCode);
    setFormType(bag.type);
    setFormPtlId(bag.ptlId || "");
    setFormRejCodes(bag.rejectionCodes || []);
    setShowModal(true);
  };

  // ── save (create or update) ──
  const handleSave = () => {
    if (!formBagCode.trim()) return;
    const now = new Date().toLocaleString("en-IN", { hour12: true });

    if (editTarget) {
      const updated = bags.map(b =>
        b.id === editTarget
          ? { ...b, bagCode: formBagCode.trim(), type: formType, ptlId: formPtlId.trim(), rejectionCodes: formRejCodes, updatedAt: now }
          : b
      );
      persist(updated);
    } else {
      const newBag = {
        id:             Date.now(),
        bagCode:        formBagCode.trim(),
        type:           formType,
        ptlId:          formPtlId.trim(),
        rejectionCodes: formRejCodes,
        updatedAt:      now
      };
      persist([newBag, ...bags]);
    }
    setShowModal(false);
  };

  // ── delete one ──
  const handleDelete = (id) => {
    persist(bags.filter(b => b.id !== id));
  };

  // ── clear all ──
  const handleClearAll = () => {
    persist([]);
    setConfirmClear(false);
  };

  // ── toggle rejection code ──
  const toggleRejCode = (code) => {
    setFormRejCodes(prev =>
      prev.includes(code) ? prev.filter(c => c !== code) : [...prev, code]
    );
  };

  // ── styles ──
  const TH = {
    padding: "12px 16px", color: "#64748b", fontSize: "11px",
    fontWeight: "700", textTransform: "uppercase", letterSpacing: "0.5px",
    borderBottom: "1px solid #1e293b", background: "#0f172a",
    textAlign: "left", whiteSpace: "nowrap"
  };
  const TD = {
    padding: "14px 16px", fontSize: "13px",
    borderBottom: "1px solid #111827", color: "#e2e8f0",
    verticalAlign: "middle"
  };

  return (
    <div style={{ fontFamily: "Inter, sans-serif", display: "flex", flexDirection: "column", gap: "20px" }}>

      {/* ── TOP HEADER ── */}
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", flexWrap: "wrap", gap: "16px" }}>

        {/* title + search */}
        <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
          
          <div style={{ display: "flex", gap: "10px", marginTop: "6px", flexWrap: "wrap" }}>
            <input
              type="text" placeholder="Search Bag Code"
              value={searchBag} onChange={e => setSearchBag(e.target.value)}
              style={{ background: "#0f172a", border: "1px solid #334155", color: "#f8fafc", padding: "7px 14px", borderRadius: "8px", fontSize: "13px", outline: "none", width: "180px" }}
            />
            <input
              type="text" placeholder="Search Rejection Code"
              value={searchRej} onChange={e => setSearchRej(e.target.value)}
              style={{ background: "#0f172a", border: "1px solid #334155", color: "#f8fafc", padding: "7px 14px", borderRadius: "8px", fontSize: "13px", outline: "none", width: "200px" }}
            />
          </div>
        </div>

        {/* action buttons */}
        <div style={{ display: "flex", gap: "10px", alignItems: "flex-start", flexWrap: "wrap" }}>
          <button
            onClick={async () => {
              setLoading(true);
              try {
                const response = await fetch("/api/ptl");
                if (response.ok) {
                  const result = await response.json();
                  if (result.success && result.data) {
                    setBags(result.data);
                    localStorage.setItem("dws_bags", JSON.stringify(result.data));
                  }
                }
              } catch (err) {
                console.error("Refresh error:", err);
              } finally {
                setLoading(false);
              }
            }}
            style={{ background: "transparent", border: "1px solid #334155", color: loading ? "#94a3b8" : "#94a3b8", padding: "8px 16px", borderRadius: "8px", fontSize: "13px", fontWeight: "600", cursor: "pointer", display: "flex", alignItems: "center", gap: "6px", opacity: loading ? 0.6 : 1 }}>
            {loading ? "⟳ Loading..." : "↻ Refresh"}
          </button>
          <button
            onClick={() => setConfirmClear(true)}
            style={{ background: "#dc2626", border: "none", color: "#fff", padding: "8px 16px", borderRadius: "8px", fontSize: "13px", fontWeight: "600", cursor: "pointer", display: "flex", alignItems: "center", gap: "6px" }}>
            🗑 Clear All Bags
          </button>
          <button
            onClick={openNew}
            style={{ background: "#22c55e", border: "none", color: "#fff", padding: "8px 18px", borderRadius: "8px", fontSize: "13px", fontWeight: "600", cursor: "pointer", display: "flex", alignItems: "center", gap: "6px" }}>
            + New Bag
          </button>
        </div>
      </div>

      {/* ── STATS PILLS ── */}
      <div style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
        {[
          { label: `Total Bags: ${totalBags}`,     color: "#38bdf8" },
          { label: `Regular: ${regularCount}`,     color: "#22c55e" },
          { label: `Rejected: ${rejectedCount}`,   color: "#ef4444" },
        ].map(({ label, color }) => (
          <div key={label} style={{ background: "#0f172a", border: `1px solid ${color}44`, color, padding: "8px 20px", borderRadius: "30px", fontSize: "13px", fontWeight: "700" }}>
            {label}
          </div>
        ))}
      </div>

      {/* ── TABLE ── */}
      <div style={{ background: "#0b1329", border: "1px solid #1e293b", borderRadius: "12px", overflow: "hidden" }}>
        {loading && bags.length === 0 ? (
          <div style={{ padding: "52px", textAlign: "center", color: "#64748b", fontSize: "13px" }}>
            ⟳ Loading PTL data from database...
          </div>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr>
                <th style={TH}>Bag Code</th>
                <th style={TH}>Type</th>
                <th style={TH}>PTL ID</th>
                <th style={TH}>Rejection Codes</th>
                <th style={TH}>Updated At</th>
                <th style={{ ...TH, textAlign: "center" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan="6" style={{ textAlign: "center", padding: "52px", color: "#475569", fontSize: "13px" }}>
                    No bags found. Click <strong style={{ color: "#22c55e" }}>+ New Bag</strong> to add one.
                  </td>
                </tr>
              ) : filtered.map((bag, i) => (
                <tr key={bag.id}
                  style={{ background: i % 2 === 0 ? "transparent" : "rgba(15,23,42,0.4)" }}
                  onMouseEnter={e => e.currentTarget.style.background = "rgba(59,130,246,0.06)"}
                  onMouseLeave={e => e.currentTarget.style.background = i % 2 === 0 ? "transparent" : "rgba(15,23,42,0.4)"}>

                  {/* BAG CODE */}
                  <td style={TD}>
                    <span style={{ color: "#38bdf8", fontWeight: "700", fontFamily: "monospace", fontSize: "14px" }}>
                      {bag.bagCode}
                    </span>
                  </td>

                  {/* TYPE */}
                  <td style={TD}>
                    <span style={{
                      background: bag.type === "REJECTED" ? "rgba(239,68,68,0.12)" : "rgba(34,197,94,0.12)",
                      color:      bag.type === "REJECTED" ? "#ef4444"               : "#22c55e",
                      border:     `1px solid ${bag.type === "REJECTED" ? "#ef444444" : "#22c55e44"}`,
                      padding: "3px 10px", borderRadius: "20px", fontSize: "11px", fontWeight: "700"
                    }}>
                      {bag.type}
                    </span>
                  </td>

                  {/* PTL ID */}
                  <td style={TD}>
                    <span style={{ color: "#a78bfa", fontFamily: "monospace", fontWeight: "600" }}>
                      {bag.ptlId || "—"}
                    </span>
                  </td>

                  {/* REJECTION CODES */}
                  <td style={{ ...TD, maxWidth: "240px" }}>
                    {bag.rejectionCodes && bag.rejectionCodes.length > 0
                      ? <div style={{ display: "flex", flexWrap: "wrap", gap: "4px" }}>
                          {bag.rejectionCodes.map(rc => (
                            <span key={rc} style={{ background: "#1e293b", color: "#fbbf24", border: "1px solid #fbbf2433", padding: "1px 6px", borderRadius: "3px", fontSize: "10px", fontWeight: "600", fontFamily: "monospace" }}>
                              {rc}
                            </span>
                          ))}
                        </div>
                      : <span style={{ color: "#475569" }}>—</span>
                    }
                  </td>

                  {/* UPDATED AT */}
                  <td style={{ ...TD, fontSize: "11px", color: "#64748b", fontFamily: "monospace" }}>
                    {bag.updatedAt || "—"}
                  </td>

                  {/* ACTIONS */}
                  <td style={{ ...TD, textAlign: "center" }}>
                    <div style={{ display: "flex", gap: "8px", justifyContent: "center" }}>
                      {/* Edit */}
                      <button onClick={() => openEdit(bag)}
                        style={{ background: "rgba(59,130,246,0.1)", border: "1px solid rgba(59,130,246,0.3)", color: "#3b82f6", padding: "5px 8px", borderRadius: "6px", cursor: "pointer", fontSize: "14px" }}
                        title="Edit">
                        ✏️
                      </button>
                      {/* Delete */}
                      <button onClick={() => handleDelete(bag.id)}
                        style={{ background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.3)", color: "#ef4444", padding: "5px 8px", borderRadius: "6px", cursor: "pointer", fontSize: "14px" }}
                        title="Delete">
                        🗑
                      </button>
                      {/* Deactivate */}
                      <button
                        onClick={() => {
                          const updated = bags.map(b => b.id === bag.id ? { ...b, type: b.type === "REJECTED" ? "REGULAR" : "REJECTED", updatedAt: new Date().toLocaleString("en-IN", { hour12: true }) } : b);
                          persist(updated);
                        }}
                        style={{ background: "rgba(100,116,139,0.1)", border: "1px solid rgba(100,116,139,0.3)", color: "#94a3b8", padding: "5px 8px", borderRadius: "6px", cursor: "pointer", fontSize: "14px" }}
                        title="Toggle Type">
                        ⊗
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
            </table>
          </div>
        )}

        {/* table footer */}
        <div style={{ padding: "10px 18px", background: "#0f172a", borderTop: "1px solid #1e293b", display: "flex", justifyContent: "space-between", fontSize: "11px", color: "#64748b" }}>
          <div>Showing <strong style={{ color: "#f8fafc" }}>{filtered.length}</strong> of <strong style={{ color: "#f8fafc" }}>{bags.length}</strong> bags</div>
          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
            <span style={{ width: "6px", height: "6px", borderRadius: "50%", background: "#22c55e", display: "inline-block", boxShadow: "0 0 6px #22c55e" }}></span>
            Bag registry active
          </div>
        </div>
      </div>

      {/* ── NEW / EDIT MODAL ── */}
      {showModal && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.7)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000 }}>
          <div style={{ background: "#0f172a", border: "1px solid #1e293b", borderRadius: "14px", padding: "28px", width: "100%", maxWidth: "520px", maxHeight: "85vh", overflowY: "auto" }}>

            <h3 style={{ margin: "0 0 20px 0", fontSize: "16px", fontWeight: "700", color: "#f8fafc" }}>
              {editTarget ? "Edit Bag" : "New Bag"}
            </h3>

            {/* Bag Code */}
            <div style={{ marginBottom: "16px" }}>
              <div style={{ fontSize: "11px", color: "#64748b", marginBottom: "6px", textTransform: "uppercase", letterSpacing: "0.4px" }}>Bag Code *</div>
              <input type="text" value={formBagCode} onChange={e => setFormBagCode(e.target.value)}
                placeholder="e.g. D099"
                style={{ width: "100%", background: "#020617", border: "1px solid #334155", color: "#f8fafc", padding: "9px 12px", borderRadius: "8px", fontSize: "13px", outline: "none", boxSizing: "border-box", fontFamily: "monospace" }} />
            </div>

            {/* Type */}
            <div style={{ marginBottom: "16px" }}>
              <div style={{ fontSize: "11px", color: "#64748b", marginBottom: "6px", textTransform: "uppercase", letterSpacing: "0.4px" }}>Type</div>
              <div style={{ display: "flex", gap: "10px" }}>
                {["REGULAR", "REJECTED"].map(t => (
                  <button key={t} onClick={() => setFormType(t)}
                    style={{
                      flex: 1, padding: "8px", borderRadius: "8px", fontSize: "12px", fontWeight: "700", cursor: "pointer", border: "1px solid",
                      background: formType === t ? (t === "REGULAR" ? "rgba(34,197,94,0.15)" : "rgba(239,68,68,0.15)") : "transparent",
                      color:      formType === t ? (t === "REGULAR" ? "#22c55e" : "#ef4444") : "#64748b",
                      borderColor:formType === t ? (t === "REGULAR" ? "#22c55e44" : "#ef444444") : "#334155"
                    }}>
                    {t}
                  </button>
                ))}
              </div>
            </div>

            {/* PTL ID */}
            <div style={{ marginBottom: "16px" }}>
              <div style={{ fontSize: "11px", color: "#64748b", marginBottom: "6px", textTransform: "uppercase", letterSpacing: "0.4px" }}>PTL ID</div>
              <input type="text" value={formPtlId} onChange={e => setFormPtlId(e.target.value)}
                placeholder="e.g. 0034"
                style={{ width: "100%", background: "#020617", border: "1px solid #334155", color: "#f8fafc", padding: "9px 12px", borderRadius: "8px", fontSize: "13px", outline: "none", boxSizing: "border-box", fontFamily: "monospace" }} />
            </div>

            {/* Rejection Codes */}
            <div style={{ marginBottom: "24px" }}>
              <div style={{ fontSize: "11px", color: "#64748b", marginBottom: "8px", textTransform: "uppercase", letterSpacing: "0.4px" }}>Rejection Codes</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                {ALL_REJECTION_CODES.map(code => (
                  <button key={code} onClick={() => toggleRejCode(code)}
                    style={{
                      padding: "4px 10px", borderRadius: "4px", fontSize: "11px", fontWeight: "600",
                      cursor: "pointer", fontFamily: "monospace", border: "1px solid",
                      background: formRejCodes.includes(code) ? "rgba(251,191,36,0.15)" : "transparent",
                      color:      formRejCodes.includes(code) ? "#fbbf24" : "#64748b",
                      borderColor:formRejCodes.includes(code) ? "#fbbf2444" : "#334155"
                    }}>
                    {code}
                  </button>
                ))}
              </div>
            </div>

            {/* Modal buttons */}
            <div style={{ display: "flex", gap: "10px", justifyContent: "flex-end" }}>
              <button onClick={() => setShowModal(false)}
                style={{ background: "transparent", border: "1px solid #334155", color: "#94a3b8", padding: "8px 20px", borderRadius: "8px", fontSize: "13px", fontWeight: "600", cursor: "pointer" }}>
                Cancel
              </button>
              <button onClick={handleSave} disabled={!formBagCode.trim()}
                style={{ background: formBagCode.trim() ? "#3b82f6" : "#1e293b", border: "none", color: formBagCode.trim() ? "#fff" : "#475569", padding: "8px 24px", borderRadius: "8px", fontSize: "13px", fontWeight: "600", cursor: formBagCode.trim() ? "pointer" : "not-allowed" }}>
                {editTarget ? "Update Bag" : "Create Bag"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── CONFIRM CLEAR ALL MODAL ── */}
      {confirmClear && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.7)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000 }}>
          <div style={{ background: "#0f172a", border: "1px solid #ef444444", borderRadius: "14px", padding: "28px", width: "100%", maxWidth: "380px", textAlign: "center" }}>
            <div style={{ fontSize: "32px", marginBottom: "12px" }}>⚠️</div>
            <h3 style={{ margin: "0 0 8px 0", color: "#f8fafc", fontSize: "16px" }}>Clear All Bags?</h3>
            <p style={{ color: "#64748b", fontSize: "13px", margin: "0 0 24px 0" }}>This will permanently delete all {bags.length} bags. This action cannot be undone.</p>
            <div style={{ display: "flex", gap: "10px", justifyContent: "center" }}>
              <button onClick={() => setConfirmClear(false)}
                style={{ background: "transparent", border: "1px solid #334155", color: "#94a3b8", padding: "8px 20px", borderRadius: "8px", fontSize: "13px", fontWeight: "600", cursor: "pointer" }}>
                Cancel
              </button>
              <button onClick={handleClearAll}
                style={{ background: "#dc2626", border: "none", color: "#fff", padding: "8px 20px", borderRadius: "8px", fontSize: "13px", fontWeight: "600", cursor: "pointer" }}>
                Yes, Clear All
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
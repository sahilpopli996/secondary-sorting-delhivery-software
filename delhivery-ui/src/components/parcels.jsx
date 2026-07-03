import React, { useState, useEffect, useRef } from 'react';

const PackageIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#3b82f6" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="m7.5 4.27 9 5.15"/><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/>
  </svg>
);

const SearchIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#64748b" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ position: "absolute", left: "10px", top: "50%", transform: "translateY(-50%)" }}>
    <circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>
  </svg>
);

const ImageIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>
  </svg>
);

const DELHIVERY_WBN_REGEX = /^S?[0-9]{11,16}$|^[A-Z]{2}\d{9}[A-Z]{2}$|^1[0-9]{27}$|^\d{20}00\d{12}$|^[A-Z]{2}\d{10}$/;

const isTruthy = (value) => value === true || value === "true" || value === 1 || value === "1";
const isFalsy = (value) => value === false || value === "false" || value === 0 || value === "0";
const isValidWbn = (value) => DELHIVERY_WBN_REGEX.test(String(value ?? "").trim());

export default function Parcels({ rawParcels = [], onRowSelect }) {
  const [parcels, setParcels]           = useState([]);
  const [sealedEvents, setSealedEvents] = useState([]);
  const [ptlMap, setPtlMap] = useState({});
  const [search, setSearch]             = useState("");
  const [filterMode, setFilterMode]     = useState("ALL");
  const [startDate, setStartDate]       = useState("");
  const [endDate, setEndDate]           = useState("");
  const [awbFilter, setAwbFilter]       = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [modeFilter, setModeFilter]     = useState("All");
  const [reasonFilter, setReasonFilter] = useState("All");
  const [appliedStart, setAppliedStart] = useState("");
  const [appliedEnd, setAppliedEnd]     = useState("");

  const tableWrapRef = useRef(null);

  // fetch sealed bag events so we can mark shipments as SEALED
  useEffect(() => {
    const API_BASE = import.meta.env.VITE_API_URL || '/api';
    const fetchSealed = async () => {
      try {
        const res = await fetch(`${API_BASE}/sealed-bags`);
        const data = await res.json();
        if (res.ok) setSealedEvents(Array.isArray(data.data) ? data.data : []);
      } catch (err) {
        // ignore errors silently, sealedEvents will remain empty
      }
    };
    fetchSealed();
    // also fetch PTL -> bag mapping
    const fetchPtl = async () => {
      try {
        const res = await fetch(`${API_BASE}/ptl`);
        const data = await res.json();
        if (res.ok && Array.isArray(data.data)) {
          const map = {};
          data.data.forEach(row => {
            if (row && row.ptlId) map[String(row.ptlId)] = row.bagCode || null;
          });
          setPtlMap(map);
        }
      } catch (e) {
        // ignore
      }
    };
    fetchPtl();
  }, []);

  // ── parse raw rows ──────────────────────────────────────
  useEffect(() => {
    if (rawParcels && rawParcels.length > 0) {
      const parsed = rawParcels.map((item, index) => {
        const core = item.payload?.delhivery || item.delhivery || item;
        const payloadSource = item.payload?.source || item.source || "";
        const warningText = String(item.payload?.warning || item.warning || "").toLowerCase();
        const reasonCode = String(item.reason || item.payload?.reason || core.reason || core.remark || "").trim().toUpperCase();
        const wbn = core.wbn || core.waybill_number || core.awb || "";
        const xrayFlag = core.xray ?? core.Xray ?? core.xray_flag ?? core.xrayFlag;
        const xrayCsFlag = core.xraycs ?? core.xrayCs ?? core.xray_cs ?? core.xrayCsFlag;
        const isHvRejected = isTruthy(xrayFlag) && isFalsy(xrayCsFlag);
        const isArRejected = reasonCode === "AR" || String(payloadSource).toLowerCase() === "ar_rejection";
        const isNszRejected = reasonCode === "NSZ" || String(payloadSource).toLowerCase() === "nsz_rejection";
        const isLmmRejected = reasonCode === "LMM" || String(payloadSource).toLowerCase() === "lmm_rejection";
        const isUnxRejected = reasonCode === "UNX" || String(payloadSource).toLowerCase() === "unx_rejection" || warningText.includes("unexpected");
        const isDnfRejected = String(payloadSource).toLowerCase() === "dnf_rejection" || reasonCode === "DNF" || warningText.includes("no parcel") || warningText.includes("not registered");
        const isSorted = Boolean(core.chute_id && /^\d{4}$/.test(String(core.chute_id).trim()));
        const isValidWbnValue = isValidWbn(wbn);
        const normalizedReason = reasonCode === "UL" ? "ND" : reasonCode;
        // determine if this parcel belongs to a sealed bag event
        const isSealed = (() => {
          try {
            if (!sealedEvents || sealedEvents.length === 0) return false;
            const w = String(wbn || '').trim();
            for (const ev of sealedEvents) {
              if (!ev) continue;
              const bag = String(ev.bag_code || ev.bag || '').trim();
              if (bag && (bag === String(core.finalBag) || bag === String(core.expectedBag))) return true;
              if (Array.isArray(ev.awb_list) && ev.awb_list.map(a => String(a).trim()).includes(w)) return true;
              if (typeof ev.awb_list === 'string' && ev.awb_list.split(',').map(a => String(a).trim()).includes(w)) return true;
            }
            return false;
          } catch (e) { return false; }
        })();

        const effectiveReason = (() => {
          if (!isValidWbnValue) return "IBO";
          if (isHvRejected) return "HV";
          if (isArRejected) return "AR";
          if (isNszRejected) return "NSZ";
          if (isLmmRejected) return "LMM";
          if (isUnxRejected) return "UNX";
          if (isDnfRejected) return "DNF";
          return normalizedReason || (isSorted ? "ND" : "MISSING");
        })();

        return {
          sNo:         index + 1,
          wbn:         wbn || "N/A",
          mode:        "semi",
          status:      isSealed ? "SEALED" : (isHvRejected || isArRejected || isNszRejected || isLmmRejected || isUnxRejected || isDnfRejected || !isSorted ? "REJECTED" : "SORTED"),
          reason:      effectiveReason,
          chute_id:    !isValidWbnValue ? null : ((isHvRejected || isArRejected || isNszRejected || isLmmRejected || isUnxRejected || isDnfRejected) ? null : (core.chute_id || null)),
          light_color: core.light_color || item.light_color || "",
          scan_count:  core.scan_count || item.scan_count || "",
          expectedBag: (isSealed ? (ptlMap[String(core.chute_id)] || core.expectedBag || core.expected_bag || "") : (isSorted ? (ptlMap[String(core.chute_id)] || core.expectedBag || core.expected_bag || "") : null)),
          finalBag:    core.finalBag    || core.final_bag      || core.cn || "",
          wt:          core.weight      || core.wt             || "",
          l:           core.length      || core.l              || "",
          w:           core.width       || core.w              || "",
          h:           core.height      || core.h              || "",
          volume:      core.vol_weight  || core.volume         || "",
          realVol:     core.real_vol    || core.realVol        || "",
          scanTime:    core.scan_time   || core.scanTime       || core.timestamp || "",
          sortTime:    core.sort_time   || core.sortTime       || "",
          createdAt:   item.created_at  || core.created_at     || core.createdAt || "",
          imageUrl:    core.image_url   || core.imageUrl       || "",
          raw:         item
        };
      });
      setParcels(parsed);
    } else {
      setParcels([]);
    }
  }, [rawParcels, sealedEvents, ptlMap]);

  // ── filter logic ────────────────────────────────────────
  const activeRows = parcels.filter(p => {
    const term = search.toLowerCase().trim();
    const matchSearch =
      String(p.wbn).toLowerCase().includes(term) ||
      String(p.finalBag || '').toLowerCase().includes(term) ||
      String(p.expectedBag || '').toLowerCase().includes(term);

    const matchAwb    = !awbFilter || String(p.wbn).toLowerCase().includes(awbFilter.toLowerCase());
    const matchStatus = statusFilter === "All" || p.status === statusFilter;
    const matchReason = reasonFilter === "All" || p.reason === reasonFilter;

    const matchMode =
      filterMode === "ALL" && modeFilter === "All"
        ? true
        : filterMode !== "ALL"
          ? p.mode?.toLowerCase() === filterMode.toLowerCase()
          : modeFilter !== "All"
            ? p.mode?.toLowerCase() === modeFilter.toLowerCase()
            : true;

    let matchDate = true;
    if (appliedStart || appliedEnd) {
      const ts = p.scanTime
        ? new Date(typeof p.scanTime === "number" ? p.scanTime * 1000 : p.scanTime).getTime()
        : null;
      if (ts) {
        if (appliedStart && ts < new Date(appliedStart).getTime()) matchDate = false;
        if (appliedEnd   && ts > new Date(appliedEnd).getTime())   matchDate = false;
      }
    }

    return matchSearch && matchAwb && matchStatus && matchMode && matchReason && matchDate;
  });

  // ── helpers ──────────────────────────────────────────────
  const fmt = (v, dec = 1) =>
    (v !== "" && v != null && !isNaN(v)) ? Number(v).toFixed(dec) : "—";

  const fmtTime = (v) => {
    if (!v) return "—";
    try {
      const d = new Date(typeof v === "number" ? v * 1000 : v);
      if (isNaN(d)) return String(v);
      return d.toLocaleString("en-IN", {
        day: "2-digit", month: "2-digit", year: "numeric",
        hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false
      });
    } catch { return String(v); }
  };

  const handleSearch = () => {
    setAppliedStart(startDate);
    setAppliedEnd(endDate);
  };

  const handleExportCSV = () => {
    const headers = [
      "S.NO","WBN","MODE","STATUS","REASON",
      "EXPECTED BAG","FINAL BAG","WT (G)",
      "L","W","H","VOLUME","REAL VOL",
      "SCAN TIME","SORT TIME","CREATED (IST)"
    ];
    const rows = activeRows.map(r => [
      r.sNo, r.wbn, r.mode, r.status, r.reason,
      r.expectedBag, r.finalBag,
      fmt(r.wt,1), fmt(r.l,1), fmt(r.w,1), fmt(r.h,1),
      fmt(r.volume,3), fmt(r.realVol,3),
      fmtTime(r.scanTime), fmtTime(r.sortTime), fmtTime(r.createdAt)
    ]);
    const csv  = [headers, ...rows].map(r => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement("a");
    a.href = url; a.download = "parcels_report.csv"; a.click();
    URL.revokeObjectURL(url);
  };

  const handleReset = () => {
    setSearch(""); setAwbFilter(""); setStatusFilter("All");
    setModeFilter("All"); setReasonFilter("All");
    setFilterMode("ALL"); setStartDate(""); setEndDate("");
    setAppliedStart(""); setAppliedEnd("");
  };

  const scrollTable = (dir) => {
    if (tableWrapRef.current) {
      tableWrapRef.current.scrollBy({
        left: dir === "left" ? -300 : 300,
        behavior: "smooth"
      });
    }
  };

  // ── sub-components ───────────────────────────────────────
  const StatusBadge = ({ val }) => {
    if (!val) return <span style={{ color: "#475569" }}>—</span>;
    const color = val === "SORTED" ? "#22c55e" : val === "REJECTED" ? "#ef4444" : val === "SEALED" ? "#3b82f6" : "#94a3b8";
    return (
      <span style={{ color, fontWeight: "700", fontSize: "11px", letterSpacing: "0.5px" }}>
        {val}
      </span>
    );
  };

  const BagBadge = ({ val }) => {
    if (!val) return <span style={{ color: "#475569" }}>—</span>;
    const colors = { D020: "#3b82f6", D004: "#8b5cf6", D033: "#06b6d4", D018: "#10b981" };
    const bg = colors[val] || "#334155";
    return (
      <span style={{ background: bg, color: "#fff", padding: "2px 8px", borderRadius: "4px", fontSize: "11px", fontWeight: "700", fontFamily: "monospace" }}>
        {val}
      </span>
    );
  };

  const ModeBadge = ({ val }) => {
    const v     = (val || "semi").toLowerCase();
    const label = v === "e" || v === "express" ? "express"
                : v === "s" || v === "surface"  ? "surface"
                : v;
    const color = label === "express" ? "#ef4444"
                : label === "hhd"     ? "#a855f7"
                : "#64748b";
    return (
      <span style={{ background: "rgba(100,116,139,0.12)", border: `1px solid ${color}33`, color, padding: "2px 8px", borderRadius: "4px", fontSize: "11px", fontWeight: "600" }}>
        {label}
      </span>
    );
  };

  // ── styles ───────────────────────────────────────────────
  const selectStyle = {
    background: "#020617", border: "1px solid #334155", color: "#f8fafc",
    padding: "5px 10px", borderRadius: "6px", fontSize: "12px", outline: "none"
  };
  const labelStyle = {
    fontSize: "10px", color: "#64748b", marginBottom: "4px",
    textTransform: "uppercase", letterSpacing: "0.4px"
  };
  const TH = {
    padding: "10px 12px", color: "#64748b", fontSize: "10px",
    fontWeight: "700", textTransform: "uppercase", letterSpacing: "0.5px",
    whiteSpace: "nowrap", borderBottom: "1px solid #1e293b", background: "#0f172a"
  };
  const TD = {
    padding: "10px 12px", fontSize: "12px",
    whiteSpace: "nowrap", borderBottom: "1px solid #111827", color: "#e2e8f0"
  };
  const scrollBtnStyle = {
    background: "#1e293b", border: "1px solid #334155", color: "#94a3b8",
    padding: "5px 12px", borderRadius: "6px", cursor: "pointer",
    fontSize: "18px", lineHeight: "1", fontWeight: "bold",
    display: "flex", alignItems: "center", justifyContent: "center"
  };

  // ── render ───────────────────────────────────────────────
  return (
    <div style={{ background: "#0b1329", border: "1px solid #1e293b", borderRadius: "12px", color: "#f8fafc", overflow: "hidden", fontFamily: "Inter, sans-serif" }}>

      {/* TOP HEADER */}
      <div style={{ padding: "12px 18px", background: "#0f172a", borderBottom: "1px solid #1e293b", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <div style={{ background: "rgba(59,130,246,0.1)", padding: "7px", borderRadius: "6px", display: "flex" }}>
            <PackageIcon />
          </div>
          <div>
            <div style={{ fontSize: "14px", fontWeight: "600", color: "#f8fafc" }}>Parcels Report</div>
            <div style={{ fontSize: "11px", color: "#64748b" }}>{parcels.length.toLocaleString()} records</div>
          </div>
        </div>
        {(appliedStart || appliedEnd) && (
          <span style={{ background: "#1e293b", border: "1px solid #334155", color: "#94a3b8", fontSize: "11px", padding: "3px 10px", borderRadius: "20px", display: "flex", alignItems: "center", gap: "6px" }}>
            Range: {appliedStart || "…"} → {appliedEnd || "…"}
            <span style={{ cursor: "pointer", color: "#ef4444" }}
              onClick={() => { setAppliedStart(""); setAppliedEnd(""); setStartDate(""); setEndDate(""); }}>
              ✕
            </span>
          </span>
        )}
      </div>

      {/* FILTER BAR */}
      <div style={{ padding: "10px 18px", background: "#0b1120", borderBottom: "1px solid #1e293b", display: "flex", flexWrap: "wrap", gap: "10px", alignItems: "flex-end" }}>

        <div>
          <div style={labelStyle}>Start Date &amp; Time</div>
          <input type="datetime-local" value={startDate} onChange={e => setStartDate(e.target.value)}
            style={{ background: "#020617", border: "1px solid #334155", color: "#f8fafc", padding: "5px 8px", borderRadius: "6px", fontSize: "12px", outline: "none", colorScheme: "dark" }} />
        </div>

        <div>
          <div style={labelStyle}>End Date &amp; Time</div>
          <input type="datetime-local" value={endDate} onChange={e => setEndDate(e.target.value)}
            style={{ background: "#020617", border: "1px solid #334155", color: "#f8fafc", padding: "5px 8px", borderRadius: "6px", fontSize: "12px", outline: "none", colorScheme: "dark" }} />
        </div>

        <div>
          <div style={labelStyle}>AWB Number</div>
          <input type="text" placeholder="Enter AWB Number here." value={awbFilter} onChange={e => setAwbFilter(e.target.value)}
            style={{ background: "#020617", border: "1px solid #334155", color: "#f8fafc", padding: "5px 10px", borderRadius: "6px", fontSize: "12px", outline: "none", width: "180px" }} />
        </div>

        <div>
          <div style={labelStyle}>Package Status</div>
          <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} style={selectStyle}>
            <option>All</option>
            <option>SORTED</option>
            <option>SEALED</option>
            <option>REJECTED</option>
          </select>
        </div>

        <div>
          <div style={labelStyle}>Scanning Mode</div>
          <select value={modeFilter} onChange={e => setModeFilter(e.target.value)} style={selectStyle}>
            <option>All</option>
            <option value="semi">Semi</option>
            <option value="auto">Auto</option>
            <option value="hhd">HHD</option>
          </select>
        </div>

        <div>
          <div style={labelStyle}>Reason Code</div>
          <select value={reasonFilter} onChange={e => setReasonFilter(e.target.value)} style={selectStyle}>
            <option>All</option>
            <option>DBO</option>
            <option>NLE</option>
            <option>DNF</option>
            <option>IBO</option>
            <option>HV</option>
            <option>ND</option>
            <option>NDIM</option>
            <option>UNX</option>
            <option>AR</option>
            <option>LMM</option>
            <option>MSE</option>
            <option>NSZ</option>
          </select>
        </div>

        <div style={{ display: "flex", gap: "8px", marginLeft: "auto", alignItems: "flex-end" }}>
          <button onClick={handleExportCSV}
            style={{ background: "transparent", border: "1px solid #22c55e", color: "#22c55e", padding: "6px 14px", borderRadius: "6px", fontSize: "12px", fontWeight: "600", cursor: "pointer" }}>
            ↓ Export CSV
          </button>
          <button style={{ background: "transparent", border: "1px solid #334155", color: "#94a3b8", padding: "6px 14px", borderRadius: "6px", fontSize: "12px", fontWeight: "600", cursor: "pointer" }}>
            📅 Date Filter
          </button>
          <button onClick={handleReset}
            style={{ background: "transparent", border: "1px solid #334155", color: "#94a3b8", padding: "6px 14px", borderRadius: "6px", fontSize: "12px", fontWeight: "600", cursor: "pointer" }}>
            ↺ Reset
          </button>
          <button onClick={handleSearch}
            style={{ background: "#3b82f6", border: "none", color: "#fff", padding: "6px 18px", borderRadius: "6px", fontSize: "12px", fontWeight: "600", cursor: "pointer" }}>
            🔍 Search
          </button>
        </div>
      </div>

      {/* SEARCH + MODE TOGGLE + SCROLL BUTTONS */}
      <div style={{ padding: "8px 18px", background: "#0b1120", borderBottom: "1px solid #1e293b", display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>

        <div style={{ position: "relative" }}>
          <SearchIcon />
          <input type="text" placeholder="Search WBN, bag..." value={search} onChange={e => setSearch(e.target.value)}
            style={{ background: "#020617", border: "1px solid #334155", color: "#f8fafc", padding: "5px 10px 5px 30px", borderRadius: "6px", fontSize: "12px", outline: "none", width: "220px" }} />
        </div>

        <div style={{ background: "#020617", padding: "2px", border: "1px solid #1e293b", borderRadius: "6px", display: "flex", gap: "2px" }}>
          {["ALL", "semi", "auto", "hhd"].map(m => (
            <button key={m} onClick={() => setFilterMode(m)}
              style={{ background: filterMode === m ? "#3b82f6" : "transparent", border: "none", color: filterMode === m ? "#fff" : "#94a3b8", fontSize: "10px", padding: "4px 12px", borderRadius: "4px", fontWeight: "600", cursor: "pointer", textTransform: "uppercase" }}>
              {m}
            </button>
          ))}
        </div>

        {/* SCROLL LEFT / RIGHT BUTTONS */}
        <div style={{ display: "flex", gap: "6px", alignItems: "center" }}>
          <button style={scrollBtnStyle} onClick={() => scrollTable("left")} title="Scroll Left">
            ‹
          </button>
          <button style={scrollBtnStyle} onClick={() => scrollTable("right")} title="Scroll Right">
            ›
          </button>
        </div>

        <div style={{ marginLeft: "auto", fontSize: "11px", color: "#64748b" }}>
          Showing <strong style={{ color: "#f8fafc" }}>{activeRows.length}</strong> of <strong style={{ color: "#f8fafc" }}>{parcels.length}</strong> records
        </div>
      </div>

      {/* TABLE */}
      <div ref={tableWrapRef} style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left" }}>
          <thead>
            <tr>
              <th style={{ ...TH, width: "50px" }}>S.NO</th>
              <th style={TH}>WBN</th>
              <th style={{ ...TH, textAlign: "center" }}>MODE</th>
              <th style={{ ...TH, textAlign: "center" }}>STATUS</th>
              <th style={{ ...TH, textAlign: "center" }}>REASON</th>
              <th style={{ ...TH, textAlign: "center" }}>LED COLOR</th>
              <th style={{ ...TH, textAlign: "center" }}>SCAN #</th>
              <th style={{ ...TH, textAlign: "center" }}>EXPECTED BAG</th>
              <th style={{ ...TH, textAlign: "center" }}>FINAL BAG</th>
              <th style={{ ...TH, textAlign: "right" }}>WT (G)</th>
              <th style={{ ...TH, textAlign: "right" }}>L</th>
              <th style={{ ...TH, textAlign: "right" }}>W</th>
              <th style={{ ...TH, textAlign: "right" }}>H</th>
              <th style={{ ...TH, textAlign: "right" }}>VOLUME</th>
              <th style={{ ...TH, textAlign: "right" }}>REAL VOL</th>
              <th style={TH}>SCAN TIME</th>
              <th style={TH}>SORT TIME</th>
              <th style={TH}>CREATED (IST)</th>
              <th style={{ ...TH, textAlign: "center" }}>IMAGE</th>
            </tr>
          </thead>
          <tbody>
            {activeRows.length === 0 ? (
              <tr>
                <td colSpan="19" style={{ textAlign: "center", padding: "48px", color: "#475569", fontSize: "13px" }}>
                  No records found.
                </td>
              </tr>
            ) : activeRows.map((row, i) => (
              <tr key={i}
                style={{ background: i % 2 === 0 ? "transparent" : "rgba(15,23,42,0.4)", cursor: "pointer" }}
                onMouseEnter={e => e.currentTarget.style.background = "rgba(59,130,246,0.06)"}
                onMouseLeave={e => e.currentTarget.style.background = i % 2 === 0 ? "transparent" : "rgba(15,23,42,0.4)"}
                onClick={() => onRowSelect && onRowSelect(row.raw || row)}>

                <td style={{ ...TD, color: "#475569", fontWeight: "600" }}>#{row.sNo}</td>

                <td style={TD}>
                  <span style={{ color: "#38bdf8", fontWeight: "700", fontFamily: "monospace", fontSize: "13px" }}>
                    {row.wbn}
                  </span>
                </td>

                <td style={{ ...TD, textAlign: "center" }}><ModeBadge val={row.mode} /></td>
                <td style={{ ...TD, textAlign: "center" }}><StatusBadge val={row.status} /></td>

                <td style={{ ...TD, textAlign: "center" }}>
                  {row.reason
                    ? <span style={
                        row.reason === "ND"
                          ? { background: "#22c55e20", color: "#22c55e", border: "1px solid #22c55e40", padding: "1px 7px", borderRadius: "3px", fontSize: "11px", fontWeight: "600" }
                          : { background: "#fbbf2420", color: "#fbbf24", border: "1px solid #fbbf2440", padding: "1px 7px", borderRadius: "3px", fontSize: "11px", fontWeight: "600" }
                      }>
                        {row.reason}
                      </span>
                    : <span style={{ color: "#475569" }}>—</span>}
                </td>

                <td style={{ ...TD, textAlign: "center" }}>
                  {row.light_color ? (
                    <span style={{
                      background: row.light_color === "green" ? "#22c55e20" : row.light_color === "orange" ? "#f97316 20" : "#94a3b820",
                      color: row.light_color === "green" ? "#22c55e" : row.light_color === "orange" ? "#f97316" : "#94a3b8",
                      border: row.light_color === "green" ? "1px solid #22c55e40" : row.light_color === "orange" ? "1px solid #f9731640" : "1px solid #94a3b840",
                      padding: "2px 8px",
                      borderRadius: "4px",
                      fontSize: "11px",
                      fontWeight: "600",
                      textTransform: "uppercase"
                    }}>
                      {row.light_color === "green" ? "🟢 GREEN" : row.light_color === "orange" ? "🟠 ORANGE" : row.light_color}
                    </span>
                  ) : <span style={{ color: "#475569" }}>—</span>}
                </td>

                <td style={{ ...TD, textAlign: "center", fontWeight: "600", fontFamily: "monospace" }}>
                  {row.scan_count ? row.scan_count : "—"}
                </td>

                <td style={{ ...TD, textAlign: "center" }}><BagBadge val={row.expectedBag} /></td>
                <td style={{ ...TD, textAlign: "center" }}><BagBadge val={row.finalBag} /></td>

                <td style={{ ...TD, textAlign: "right", fontFamily: "monospace" }}>{fmt(row.wt, 1)}</td>
                <td style={{ ...TD, textAlign: "right", fontFamily: "monospace" }}>{fmt(row.l, 1)}</td>
                <td style={{ ...TD, textAlign: "right", fontFamily: "monospace" }}>{fmt(row.w, 1)}</td>
                <td style={{ ...TD, textAlign: "right", fontFamily: "monospace" }}>{fmt(row.h, 1)}</td>
                <td style={{ ...TD, textAlign: "right", fontFamily: "monospace" }}>{fmt(row.volume, 3)}</td>
                <td style={{ ...TD, textAlign: "right", fontFamily: "monospace" }}>{fmt(row.realVol, 3)}</td>

                <td style={{ ...TD, fontFamily: "monospace", fontSize: "11px", color: "#94a3b8" }}>{fmtTime(row.scanTime)}</td>
                <td style={{ ...TD, fontFamily: "monospace", fontSize: "11px", color: "#94a3b8" }}>{fmtTime(row.sortTime)}</td>
                <td style={{ ...TD, fontFamily: "monospace", fontSize: "11px", color: "#94a3b8" }}>{fmtTime(row.createdAt)}</td>

                <td style={{ ...TD, textAlign: "center" }}>
                  {row.imageUrl
                    ? <a href={row.imageUrl} target="_blank" rel="noreferrer"
                        style={{ color: "#38bdf8", display: "inline-flex", alignItems: "center", padding: "3px 6px", background: "rgba(56,189,248,0.08)", border: "1px solid rgba(56,189,248,0.2)", borderRadius: "4px" }}>
                        <ImageIcon />
                      </a>
                    : <span style={{ color: "#334155" }}>—</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* FOOTER */}
      <div style={{ padding: "10px 18px", background: "#0f172a", borderTop: "1px solid #1e293b", display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "11px", color: "#64748b" }}>
        <div>
          Showing <strong style={{ color: "#f8fafc" }}>{activeRows.length}</strong> of <strong style={{ color: "#f8fafc" }}>{parcels.length}</strong> records
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
          <span style={{ width: "6px", height: "6px", borderRadius: "50%", background: "#22c55e", display: "inline-block", boxShadow: "0 0 6px #22c55e" }}></span>
          Live feed active
        </div>
      </div>

    </div>
  );
}
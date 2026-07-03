import React, { useEffect, useState } from 'react';

export default function BagLayout() {
  const [bags, setBags] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [selectedBag, setSelectedBag] = useState(null);
  const [waybills, setWaybills] = useState([]);
  const [loadingWBN, setLoadingWBN] = useState(false);
  const [wbnError, setWbnError] = useState(null);

  useEffect(() => {
    const fetchBags = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch('/api/ptl');
        if (!res.ok) throw new Error('Failed to fetch PTL data');
        const json = await res.json();
        if (json && Array.isArray(json.data)) setBags(json.data);
        else setBags([]);
      } catch (e) {
        setError(e.message || 'Error fetching bags');
      } finally {
        setLoading(false);
      }
    };
    fetchBags();
  }, []);

  const handleBagClick = async (bag) => {
    setSelectedBag(bag);
    setLoadingWBN(true);
    setWbnError(null);
    setWaybills([]);

    try {
      const ptlId = bag.ptlId || bag.id;
      const res = await fetch(`/api/ptl/${encodeURIComponent(ptlId)}/waybills`);
      if (!res.ok) throw new Error('Failed to fetch waybills');
      const json = await res.json();
      if (json && Array.isArray(json.waybills)) setWaybills(json.waybills);
      else setWaybills([]);
    } catch (e) {
      setWbnError(e.message || 'Error fetching waybills');
    } finally {
      setLoadingWBN(false);
    }
  };

  const selectedBagId = selectedBag ? (selectedBag.ptlId || selectedBag.id) : null;

  return (
    <div style={{ padding: '8px 8px 30px 8px' }}>
      <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', marginBottom: '12px' }}>
        <div style={{ display: 'flex', gap: '8px' }}>
          <button
            onClick={() => {
              setLoading(true);
              fetch('/api/ptl')
                .then(r => r.json())
                .then(j => setBags(j.data || []))
                .catch(() => {})
                .finally(() => setLoading(false));
            }}
            style={{ background: 'transparent', border: '1px solid #334155', color: '#94a3b8', padding: '8px 12px', borderRadius: '8px', cursor: 'pointer' }}>
            ↻ Refresh
          </button>
        </div>
      </div>

      {loading && <div style={{ color: '#64748b', padding: '20px' }}>Loading bags…</div>}
      {error && <div style={{ color: '#ef4444', padding: '12px' }}>Error: {error}</div>}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: '18px' }}>
        {bags.map(b => {
          const isActive = selectedBagId && (b.ptlId || b.id) === selectedBagId;
          return (
            <div
              key={b.id || b.ptlId}
              onClick={() => handleBagClick(b)}
              style={{
                background: 'linear-gradient(180deg,#051022,#071426)',
                border: isActive ? '1px solid rgba(56,189,248,0.75)' : '1px solid rgba(255,255,255,0.06)',
                boxShadow: isActive ? '0 0 0 2px rgba(56,189,248,0.12)' : 'none',
                borderRadius: '14px',
                padding: '16px',
                height: '120px',
                boxSizing: 'border-box',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                alignItems: 'center',
                cursor: 'pointer',
                transition: 'all 0.2s ease',
              }}
              onMouseEnter={e => e.currentTarget.style.borderColor = 'rgba(59,130,246,0.4)'}
              onMouseLeave={e => e.currentTarget.style.borderColor = isActive ? 'rgba(56,189,248,0.75)' : 'rgba(255,255,255,0.06)'}
            >
              <div style={{ color: '#38bdf8', fontWeight: 800, fontFamily: 'monospace', fontSize: '16px' }}>{b.bagCode || b.ptlId}</div>
              <div style={{ background: '#071a13', border: '1px solid rgba(34,197,94,0.18)', color: '#22c55e', padding: '10px 14px', borderRadius: '12px', fontWeight: 900, fontSize: '18px', minWidth: '60px', textAlign: 'center' }}>{b.awbCount ?? b.awb_count ?? 0}</div>
            </div>
          );
        })}
      </div>

      {selectedBag && (
        <div style={{
          position: 'absolute',
          left: '50%',
          top: '24px',
          transform: 'translateX(-50%)',
          width: 'min(100%, 520px)',
          zIndex: 20,
          padding: '22px 22px 18px',
          background: '#ffffff',
          color: '#0f172a',
          borderRadius: '24px',
          boxShadow: '0 32px 80px rgba(15, 23, 42, 0.18)',
          border: '1px solid rgba(148, 163, 184, 0.18)',
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', marginBottom: '18px' }}>
            <div style={{ fontSize: '22px', fontWeight: 700 }}>{`Bag ${selectedBag.bagCode || selectedBag.ptlId || selectedBag.id}`}</div>
            <button
              onClick={() => { setSelectedBag(null); setWaybills([]); setWbnError(null); }}
              style={{ background: 'transparent', border: 'none', color: '#334155', fontSize: '22px', lineHeight: 1, cursor: 'pointer' }}>
              ×
            </button>
          </div>

          <div style={{ display: 'grid', gap: '8px' }}>
            {loadingWBN && <div style={{ color: '#64748b' }}>Loading waybills…</div>}
            {wbnError && <div style={{ color: '#ef4444' }}>Error: {wbnError}</div>}
            {!loadingWBN && !wbnError && waybills.length === 0 && (
              <div style={{ color: '#64748b' }}>No waybills found for this chute/PTL.</div>
            )}
            {waybills.map(item => (
              <div key={item.wbn} style={{ padding: '12px 14px', borderBottom: '1px solid rgba(148, 163, 184, 0.16)', color: '#0f172a', fontFamily: 'monospace', fontSize: '15px' }}>
                {item.wbn}
              </div>
            ))}
          </div>
        </div>
      )}

      <div style={{ marginTop: '18px', color: '#64748b', fontSize: '12px' }}>Showing {bags.length} bags</div>
    </div>
  );
}

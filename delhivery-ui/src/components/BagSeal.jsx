import React, { useState, useEffect } from 'react';

export default function BagSeal() {
  const API_BASE = import.meta.env.VITE_API_URL || '/api';
  const [bagCode, setBagCode] = useState('');
  const [sealNumber, setSealNumber] = useState('');
  const [operator, setOperator] = useState('');
  const [sealedBags, setSealedBags] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [expandedRows, setExpandedRows] = useState({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    setOperator(getCurrentOperator());
    fetchSealedBags();
  }, []);

  const getCurrentOperator = () => {
    try {
      const user = JSON.parse(localStorage.getItem('sorter_user') || '{}');
      return user?.username || '';
    } catch (err) {
      return '';
    }
  };

  const fetchSealedBags = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${API_BASE}/sealed-bags`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Unable to load sealed bag events');
      setSealedBags(Array.isArray(data.data) ? data.data : []);
    } catch (err) {
      setError(err.message || 'Failed to fetch sealed bag events');
    } finally {
      setLoading(false);
    }
  };

  const handleCloseBag = async () => {
    const trimmedBagCode = bagCode.trim().toUpperCase();
    const trimmedSealNumber = sealNumber.trim();

    if (!trimmedBagCode || !trimmedSealNumber) {
      setError('Bag code and seal number are both required.');
      setSuccess('');
      return;
    }

    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const res = await fetch(`${API_BASE}/bags/close`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bagCode: trimmedBagCode, sealNumber: trimmedSealNumber, operator: operator || 'operator' })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Bag close failed');
      setSuccess(`Bag ${trimmedBagCode} sealed successfully with ${trimmedSealNumber}.`);
      setBagCode('');
      setSealNumber('');
      fetchSealedBags();
    } catch (err) {
      setError(err.message || 'Failed to close bag');
    } finally {
      setLoading(false);
    }
  };

  const toggleExpand = (id) => {
    setExpandedRows(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const filteredEvents = sealedBags.filter(event => {
    const needle = searchTerm.trim().toLowerCase();
    if (!needle) return true;
    return [
      event.bag_code,
      event.seal_number,
      event.destination,
      event.operator,
      event.ptl_id
    ].some(val => String(val || '').toLowerCase().includes(needle));
  });

  const formatDate = (value) => {
    if (!value) return '—';
    const date = new Date(value);
    return isNaN(date.getTime()) ? String(value) : date.toLocaleString('en-IN', { hour12: true });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px', fontFamily: 'Inter, sans-serif' }}>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '18px' }}>
        <div style={{ background: '#0b1329', border: '1px solid #1e293b', borderRadius: '16px', padding: '22px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', marginBottom: '18px' }}>
            <div>
              <h2 style={{ color: '#38bdf8', margin: 0, fontSize: '18px' }}>Seal Bag</h2>
              <p style={{ color: '#94a3b8', margin: '8px 0 0', fontSize: '13px' }}>Close the bag and clear all AWBs from the chute.</p>
            </div>
            <span style={{ color: '#94a3b8', background: '#111827', borderRadius: '999px', padding: '8px 12px', fontSize: '12px' }}>Operator</span>
          </div>

          <div style={{ display: 'grid', gap: '14px' }}>
            <label style={{ color: '#94a3b8', fontSize: '11px' }}>Bag Code</label>
            <input
              value={bagCode}
              onChange={(e) => { setBagCode(e.target.value); setError(''); setSuccess(''); }}
              placeholder="D001 or D0001"
              style={{ width: '100%', borderRadius: '12px', background: '#020617', border: '1px solid #334155', color: '#f8fafc', padding: '12px 14px', fontSize: '14px' }}
            />

            <label style={{ color: '#94a3b8', fontSize: '11px' }}>Seal Number</label>
            <input
              value={sealNumber}
              onChange={(e) => { setSealNumber(e.target.value); setError(''); setSuccess(''); }}
              placeholder="SEAL-0001"
              style={{ width: '100%', borderRadius: '12px', background: '#020617', border: '1px solid #334155', color: '#f8fafc', padding: '12px 14px', fontSize: '14px' }}
            />

            <label style={{ color: '#94a3b8', fontSize: '11px' }}>Operator</label>
            <input
              value={operator}
              onChange={(e) => setOperator(e.target.value)}
              placeholder="Enter operator name"
              style={{ width: '100%', borderRadius: '12px', background: '#020617', border: '1px solid #334155', color: '#f8fafc', padding: '12px 14px', fontSize: '14px' }}
            />

            {error && <div style={{ borderRadius: '12px', border: '1px solid #f87171', background: '#1f2937', color: '#f87171', padding: '12px' }}>{error}</div>}
            {success && <div style={{ borderRadius: '12px', border: '1px solid #22c55e', background: '#112f1b', color: '#22c55e', padding: '12px' }}>{success}</div>}

            <button
              onClick={handleCloseBag}
              disabled={loading}
              style={{ width: '100%', borderRadius: '12px', background: '#22c55e', color: '#fff', padding: '14px', fontWeight: '700', border: 'none', cursor: loading ? 'not-allowed' : 'pointer' }}
            >
              {loading ? 'Closing...' : 'Close Bag'}
            </button>
          </div>
        </div>

        <div style={{ background: '#0b1329', border: '1px solid #1e293b', borderRadius: '16px', padding: '22px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', marginBottom: '18px' }}>
            <div>
              <h2 style={{ color: '#38bdf8', margin: 0, fontSize: '18px' }}>Sealed Bag Events</h2>
              <p style={{ color: '#94a3b8', margin: '8px 0 0', fontSize: '13px' }}>View bag seal history for reference.</p>
            </div>
            <button
              onClick={fetchSealedBags}
              style={{ borderRadius: '999px', border: '1px solid #334155', background: 'transparent', color: '#94a3b8', padding: '10px 16px', cursor: 'pointer' }}
            >
              Refresh
            </button>
          </div>
          <input
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search bag, seal, destination, operator"
            style={{ width: '100%', borderRadius: '12px', background: '#020617', border: '1px solid #334155', color: '#f8fafc', padding: '12px 14px', fontSize: '14px' }}
          />
          <div style={{ marginTop: '14px', color: '#94a3b8', fontSize: '12px' }}>
            {loading ? 'Loading...' : `${filteredEvents.length} event(s) found`}
          </div>
        </div>
      </div>

      <div style={{ background: '#0b1329', border: '1px solid #1e293b', borderRadius: '16px', overflow: 'hidden' }}>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', minWidth: '980px', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                {['Bag Code', 'Seal Number', 'Destination', 'Operator', 'First Drop', 'Sealed At', 'AWB Count', 'Actions'].map((header) => (
                  <th key={header} style={{ padding: '14px 18px', color: '#94a3b8', fontSize: '11px', letterSpacing: '0.08em', textTransform: 'uppercase', borderBottom: '1px solid #1e293b', textAlign: 'left' }}>
                    {header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filteredEvents.length === 0 ? (
                <tr>
                  <td colSpan="8" style={{ padding: '32px', textAlign: 'center', color: '#64748b' }}>
                    No sealed bag events yet.
                  </td>
                </tr>
              ) : filteredEvents.map((event) => (
                <React.Fragment key={event.id}>
                  <tr style={{ borderBottom: '1px solid #111827' }}>
                    <td style={{ padding: '14px 18px', color: '#f8fafc', fontFamily: 'monospace' }}>{event.bag_code}</td>
                    <td style={{ padding: '14px 18px', color: '#f8fafc' }}>{event.seal_number}</td>
                    <td style={{ padding: '14px 18px', color: '#cbd5e1' }}>{event.destination || '—'}</td>
                    <td style={{ padding: '14px 18px', color: '#cbd5e1' }}>{event.operator || '—'}</td>
                    <td style={{ padding: '14px 18px', color: '#cbd5e1' }}>{formatDate(event.first_drop)}</td>
                    <td style={{ padding: '14px 18px', color: '#f8fafc' }}>{formatDate(event.sealed_at)}</td>
                    <td style={{ padding: '14px 18px', color: '#f8fafc' }}>{event.awb_count ?? 0}</td>
                    <td style={{ padding: '14px 18px' }}>
                      <button
                        onClick={() => toggleExpand(event.id)}
                        style={{ borderRadius: '999px', border: '1px solid #334155', background: 'transparent', color: '#94a3b8', padding: '8px 14px', cursor: 'pointer', fontSize: '12px' }}
                      >
                        {expandedRows[event.id] ? 'Hide AWBs' : 'View AWBs'}
                      </button>
                    </td>
                  </tr>
                  {expandedRows[event.id] && (
                    <tr>
                      <td colSpan="8" style={{ padding: '14px 18px', background: '#0a1220', color: '#cbd5e1' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
                          <div><strong>PTL ID:</strong> {event.ptl_id}</div>
                          <div><strong>Created:</strong> {formatDate(event.created_at)}</div>
                        </div>
                        <div style={{ marginTop: '12px', fontFamily: 'monospace', wordBreak: 'break-word' }}>
                          <strong>AWB List:</strong> {Array.isArray(event.awb_list) && event.awb_list.length > 0 ? event.awb_list.join(', ') : 'None'}
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

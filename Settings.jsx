import React, { useEffect, useState } from 'react';
import { toast } from 'react-toastify';

export default function Settings({ onUpdate }) {
  const [servicePercent, setServicePercent] = useState(0);

  // ✅ Load previous value from localStorage on start
  useEffect(() => {
    const stored = localStorage.getItem('servicePercent');
    if (stored) setServicePercent(parseFloat(stored));
  }, []);

  // ✅ Handle change
  function handleChange(e) {
    const value = e.target.value;
    if (!/^\d{0,2}(\.\d{0,2})?$/.test(value)) {
      toast.warning('⚠️ Only numeric values allowed for service %');
      return;
    }
    setServicePercent(value);
  }

  // ✅ Save to localStorage
  function saveSettings() {
    if (servicePercent === '' || isNaN(servicePercent)) {
      toast.warning('⚠️ Please enter a valid percentage value.');
      return;
    }

    localStorage.setItem('servicePercent', servicePercent);
    toast.success('✅ Settings saved successfully.');
    if (typeof onUpdate === 'function')
      onUpdate({ servicePercent: parseFloat(servicePercent) });
  }

  return (
    <div
      style={{
        marginTop: 20,
        padding: 20,
        background: '#f8f9fa',
        borderRadius: '10px',
        boxShadow: '0 2px 6px rgba(0,0,0,0.05)',
        maxWidth: 500,
      }}
    >
      <h3 style={{ marginBottom: 12 }}>Settings</h3>

      <div style={{ marginBottom: 16 }}>
        <label style={{ fontWeight: 600, display: 'block', marginBottom: 6 }}>
          Service Charges (%)
        </label>
        <input
          type="text"
          value={servicePercent}
          onChange={handleChange}
          className="input"
          style={{ width: '100%', maxWidth: 150 }}
        />
        <small style={{ color: '#555' }}> </small>
      </div>

      <button
        className="btn"
        style={{
          background: '#007bff',
          color: 'white',
          padding: '8px 14px',
          borderRadius: '6px',
        }}
        onClick={saveSettings}
      >
        Save Settings
      </button>
    </div>
  );
}

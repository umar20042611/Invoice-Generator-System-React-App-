import React, { useState, useRef, useEffect } from 'react';
import API from './api';
import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';
import { toast, ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';

const fmt = (n) => (n == null ? '' : Number(n).toLocaleString('en-US'));

function emptyRow() {
  return {
    date: new Date().toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }),
    tracking_id: '',
    consignee: '',
    weight: '',
    destination: '',
    price: '',
  };
}

export default function InvoiceForm({ settings, onInvoiceCreated }) {
  const [rows, setRows] = useState([emptyRow()]);
  const [shipper, setShipper] = useState({ name: '', number: '', address: '' });
  const [savedShippers, setSavedShippers] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [showManager, setShowManager] = useState(false);
  const [loading, setLoading] = useState(false);
  const [confirmModal, setConfirmModal] = useState(false);
  const lastRowRef = useRef(null);

  // ✅ Toast helper
  let toastTimeout;
  const showToast = (msg, type = 'warning') => {
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => {
      if (type === 'warning') toast.warning(msg);
      else if (type === 'error') toast.error(msg);
      else toast.info(msg);
    }, 100);
  };

  // ✅ Load saved shippers
  useEffect(() => {
    const stored = JSON.parse(localStorage.getItem('saved_shippers') || '[]');
    setSavedShippers(stored);
  }, []);

  // ✅ Row validation
  function updateRow(i, key, value) {
    const arr = [...rows];

    if (key === 'tracking_id' && !/^\d*$/.test(value)) {
      showToast('⚠️ Tracking ID must contain only numbers.');
      return;
    }
    if (key === 'price' && !/^\d*$/.test(value)) {
      showToast('⚠️ Price must contain only numbers.');
      return;
    }
    if (key === 'weight' && !/^\d*\.?\d{0,3}$/.test(value)) {
      showToast('⚠️ Weight can only contain up to 3 decimal places.');
      return;
    }
    if (key === 'destination' && /\d/.test(value)) {
      showToast('⚠️ Destination cannot contain numbers.');
      return;
    }
    if (key === 'consignee') {
      if (/\d/.test(value)) {
        showToast('⚠️ Consignee name cannot contain numbers.');
        return;
      }
      value = value.toUpperCase();
    }
    if (key === 'destination') value = value.toUpperCase();

    arr[i][key] = value;
    setRows(arr);
  }

  // ✅ Shipper input validation
  function updateShipper(key, value) {
    const ship = { ...shipper };

    if (key === 'number' && /[^0-9-]/.test(value)) {
      showToast('⚠️ Shipper phone can only contain numbers and (-).');
      return;
    }

    if (key === 'name' && /\d/.test(value)) {
      showToast('⚠️ Shipper name cannot contain numbers.');
      return;
    }

    ship[key] = value;
    setShipper(ship);

    // Show suggestions
    if (key === 'name') {
      const matches = savedShippers.filter((s) =>
        s.name.toLowerCase().includes(value.toLowerCase())
      );
      setShowSuggestions(matches.length > 0);
    }
  }

  // ✅ Add Row
  function addRow() {
    setRows((prev) => {
      const updated = [...prev, emptyRow()];
      setTimeout(() => {
        if (lastRowRef.current) lastRowRef.current.focus();
      }, 100);
      return updated;
    });
  }

  // ✅ Prevent deleting all rows
  function removeRow(i) {
    if (rows.length === 1) {
      showToast('⚠️ At least one shipment row is required.');
      return;
    }
    const arr = [...rows];
    arr.splice(i, 1);
    setRows(arr);
  }

  // ✅ Validate invoice
  function validateInvoice() {
    if (!shipper.name || !shipper.number || !shipper.address) {
      showToast('⚠️ Please fill all shipper details.');
      return false;
    }

    const seen = new Set();
    for (const r of rows) {
      if (!r.tracking_id || !r.consignee) {
        showToast('⚠️ Tracking ID and Consignee cannot be empty.');
        return false;
      }
      if (seen.has(r.tracking_id)) {
        showToast(`🚫 Tracking ID ${r.tracking_id} already exists.`, 'error');
        return false;
      }
      seen.add(r.tracking_id);
    }
    return true;
  }

  // ✅ Confirm invoice creation
  async function confirmCreateInvoice() {
    if (!validateInvoice()) {
      setConfirmModal(false);
      return;
    }

    try {
      setLoading(true);
      const items = rows.map((r) => ({
        ...r,
        price: Number(r.price) || 0,
        weight: parseFloat(r.weight) || 0,
      }));

      const payload = { shipper, items };
      const res = await API.post('/invoices', payload);
      const invoice = res.data.invoice;

      // Save new shipper if not exists
      const existing = savedShippers.find((s) => s.name === shipper.name);
      if (!existing) {
        const updated = [...savedShippers, shipper];
        setSavedShippers(updated);
        localStorage.setItem('saved_shippers', JSON.stringify(updated));
      }

      const toastId = toast.info('📥 Download started...', { autoClose: 2000 });
      await generatePDF(invoice);
      toast.dismiss(toastId);
      toast.success('✅ PDF downloaded successfully.');

      setRows([emptyRow()]);
      setShipper({ name: '', number: '', address: '' });
      setConfirmModal(false);

      if (typeof onInvoiceCreated === 'function') onInvoiceCreated();
    } catch (err) {
      toast.error(err?.response?.data?.error || 'Server error creating invoice.');
    } finally {
      setLoading(false);
    }
  }

  // ✅ Generate PDF
  async function generatePDF(invoice) {
    const el = document.createElement('div');
    el.style.width = '800px';
    el.style.padding = '24px';
    el.style.background = '#fff';
    el.style.fontFamily = 'Poppins, Arial, sans-serif';
    el.style.color = '#222';

    const dateObj = new Date(invoice.created_at);
    const formattedDate = dateObj
      .toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
      .replace(/\s/g, '-');

    el.innerHTML = `
      <div style="display:flex; align-items:center; gap:12px; margin-bottom:16px;">
        <img src="/FLS.png" style="width:80px; height:auto;" />
        <div style="flex:1;">
          <div style="font-weight:600; font-size:18px;">Famous Logistics Services</div>
          <div style="font-size:12px; color:#555;">THE ULTIMATE LOGISTICS SOLUTION</div>
          <div style="font-size:11.5px; margin-top:6px; color:#333;">Contact: +92 307 8970669</div>
        </div>
        <div style="text-align:right;">
          <div style="font-weight:600;">Invoice</div>
          <div style="font-size:13px;">INV#: ${invoice.invoice_no}</div>
          <div style="font-size:12px;">Date: ${formattedDate}</div>
        </div>
      </div>

      <div style="border:1px solid #eee; padding:10px 12px; border-radius:6px; margin-bottom:14px; font-size:13px;">
        <div style="font-weight:600; margin-bottom:6px;">Shipper Details</div>
        <div><b>Name:</b> ${invoice.shipper?.name}</div>
        <div><b>Phone:</b> ${invoice.shipper?.number}</div>
        <div><b>Address:</b> ${invoice.shipper?.address}</div>
      </div>

      <table style="width:100%; border-collapse:collapse; font-size:13px;">
        <thead>
          <tr style="background:#f3f5f8;">
            <th>#</th><th>Date</th><th>Tracking ID</th><th>Consignee</th><th>Weight (kg)</th><th>Destination</th><th>Price (PKR)</th>
          </tr>
        </thead>
        <tbody>
          ${invoice.items
            .map(
              (it, i) => `
              <tr>
                <td>${i + 1}</td>
                <td>${it.date || '-'}</td>
                <td>${it.tracking_id}</td>
                <td>${it.consignee}</td>
                <td>${it.weight}</td>
                <td>${it.destination}</td>
                <td style="text-align:right;">${fmt(it.price)}</td>
              </tr>`
            )
            .join('')}
        </tbody>
      </table>

      <div style="margin-top:18px; display:flex; justify-content:space-between;">
        <div style="font-size:12px; font-weight:600;">E-Sign: Muhammad Umar</div>
        <div style="text-align:right; font-size:13px;">
          <div>Subtotal: PKR ${fmt(invoice.subtotal)}</div>
          <div>Service (${settings?.servicePercent || 0}%): PKR ${fmt(invoice.serviceCharge)}</div>
          <div style="font-size:15px; font-weight:600;">Total: PKR ${fmt(invoice.total)}</div>
        </div>
      </div>

      <div style="margin-top:24px; font-size:11px; color:#333; text-align:center;">
        Email: famouslogistics9@gmail.com | WhatsApp: +92 307 8970669
      </div>
    `;

    document.body.appendChild(el);
    const scale = window.devicePixelRatio > 2 ? window.devicePixelRatio : 2;
    await html2canvas(el, { scale: scale * 2, useCORS: true, backgroundColor: '#fff' }).then((canvas) => {
      const img = canvas.toDataURL('image/jpeg', 1.0);
      const pdf = new jsPDF('p', 'pt', 'a4');
      const pdfW = pdf.internal.pageSize.getWidth();
      const pdfH = (canvas.height * pdfW) / canvas.width;
      pdf.addImage(img, 'JPEG', 0, 0, pdfW, pdfH);
      pdf.save(`Invoice_${invoice.invoice_no}.pdf`);
    });
    document.body.removeChild(el);
  }

  return (
    <div style={{ position: 'relative' }}>
      <ToastContainer position="top-right" autoClose={3000} />

      {/* === Loading Overlay === */}
      {loading && (
        <div
          style={{
            position: 'fixed', top: 0, left: 0, width: '100%', height: '100%',
            background: 'rgba(255,255,255,0.8)', display: 'flex',
            alignItems: 'center', justifyContent: 'center',
            fontSize: '18px', fontWeight: '600', zIndex: 9999,
          }}
        >
          Generating PDF, please wait...
        </div>
      )}

      {/* === Confirmation Modal === */}
      {confirmModal && (
        <div
          style={{
            position: 'fixed', top: 0, left: 0, width: '100%', height: '100%',
            background: 'rgba(0,0,0,0.5)', display: 'flex',
            alignItems: 'center', justifyContent: 'center', zIndex: 10000,
          }}
        >
          <div
            style={{
              background: '#fff', borderRadius: '10px', padding: '25px 35px',
              boxShadow: '0 10px 25px rgba(0,0,0,0.2)', textAlign: 'center',
              width: '360px',
            }}
          >
            <h3>Generate Invoice?</h3>
            <p>Are you sure you want to create and download this invoice?</p>
            <div style={{ display: 'flex', justifyContent: 'center', gap: '10px' }}>
              <button
                onClick={confirmCreateInvoice}
                style={{
                  background: '#27ae60', color: '#fff', border: 'none',
                  padding: '8px 14px', borderRadius: '6px', cursor: 'pointer',
                }}
              >
                Yes, Generate
              </button>
              <button
                onClick={() => setConfirmModal(false)}
                style={{
                  background: '#ecf0f1', color: '#333', border: 'none',
                  padding: '8px 14px', borderRadius: '6px', cursor: 'pointer',
                }}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* === Shipper Section === */}
      <div className="shipper-box">
        <h3>New Invoice</h3>
        <div className="shipper-fields">
          <div style={{ position: 'relative' }}>
            <label>Shipper Name *</label>
            <input
              className="input"
              value={shipper.name}
              onChange={(e) => updateShipper('name', e.target.value)}
              onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
              onFocus={() => savedShippers.length > 0 && setShowSuggestions(true)}
              placeholder="Enter or select shipper name"
            />
            {showSuggestions && (
              <div
                style={{
                  position: 'absolute',
                  background: '#fff',
                  border: '1px solid #ccc',
                  width: '100%',
                  maxHeight: '150px',
                  overflowY: 'auto',
                  zIndex: 2000,
                }}
              >
                {savedShippers
                  .filter((s) =>
                    shipper.name.trim() === ''
                      ? true
                      : s.name.toLowerCase().includes(shipper.name.toLowerCase())
                  )
                  .map((s, i) => (
                    <div
                      key={i}
                      style={{ padding: '6px 10px', cursor: 'pointer' }}
                      onClick={() => {
                        setShipper({ name: s.name, number: s.number, address: s.address });
                        setShowSuggestions(false);
                        toast.info(`✔️ Loaded saved shipper: ${s.name}`);
                      }}
                    >
                      {s.name} — {s.number}
                    </div>
                  ))}
              </div>
            )}
          </div>

          <div>
            <label>Shipper Phone *</label>
            <input
              className="input"
              value={shipper.number}
              onChange={(e) => updateShipper('number', e.target.value)}
            />
          </div>

          <div style={{ flex: '1 1 100%' }}>
            <label>Shipper Address *</label>
            <input
              className="input"
              value={shipper.address}
              onChange={(e) => updateShipper('address', e.target.value)}
            />
          </div>
        </div>
      </div>

      {/* === Manage Saved Shippers === */}
      <div style={{ marginBottom: '20px', marginTop: '10px' }}>
        <button
          className="btn"
          style={{ background: '#2980b9' }}
          onClick={() => setShowManager(true)}
        >
          Manage Saved Shippers
        </button>
      </div>

      {/* === Shipper Manager Modal === */}
      {showManager && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            width: '100%',
            height: '100%',
            background: 'rgba(0,0,0,0.4)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 9999,
          }}
        >
          <div
            style={{
              background: '#fff',
              borderRadius: '8px',
              padding: '20px 30px',
              width: '450px',
              maxHeight: '400px',
              overflowY: 'auto',
              boxShadow: '0 5px 20px rgba(0,0,0,0.3)',
            }}
          >
            <h3 style={{ marginBottom: '10px' }}>Manage Saved Shippers</h3>

            {savedShippers.length === 0 ? (
              <p style={{ color: '#555' }}>No saved shippers found.</p>
            ) : (
              savedShippers.map((s, i) => (
                <div
                  key={i}
                  style={{
                    borderBottom: '1px solid #eee',
                    padding: '8px 0',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <div>
                    <div><b>{s.name}</b></div>
                    <div style={{ fontSize: '12px', color: '#555' }}>
                      {s.number} — {s.address}
                    </div>
                  </div>
                  <button
                    style={{
                      background: '#e74c3c',
                      color: '#fff',
                      border: 'none',
                      padding: '4px 8px',
                      borderRadius: '5px',
                      cursor: 'pointer',
                    }}
                    onClick={() => {
                      const updated = savedShippers.filter((x) => x.name !== s.name);
                      setSavedShippers(updated);
                      localStorage.setItem('saved_shippers', JSON.stringify(updated));
                      toast.info(`🗑️ Deleted shipper: ${s.name}`);
                    }}
                  >
                    Delete
                  </button>
                </div>
              ))
            )}

            <div style={{ textAlign: 'right', marginTop: '15px' }}>
              <button
                style={{
                  background: '#bdc3c7',
                  border: 'none',
                  padding: '8px 14px',
                  borderRadius: '6px',
                  cursor: 'pointer',
                }}
                onClick={() => setShowManager(false)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* === Shipment Table === */}
      <table className="table">
        <thead>
          <tr>
            <th>No</th>
            <th>Date</th>
            <th>Tracking ID *</th>
            <th>Consignee *</th>
            <th>Weight</th>
            <th>Destination</th>
            <th>Price (PKR)</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              <td>{i + 1}</td>
              <td>
                <input
                  className="input"
                  value={r.date}
                  onChange={(e) => updateRow(i, 'date', e.target.value)}
                />
              </td>
              <td>
                <input
                  ref={i === rows.length - 1 ? lastRowRef : null}
                  className="input"
                  value={r.tracking_id}
                  onChange={(e) => updateRow(i, 'tracking_id', e.target.value)}
                />
              </td>
              <td>
                <input
                  className="input"
                  value={r.consignee}
                  onChange={(e) => updateRow(i, 'consignee', e.target.value)}
                />
              </td>
              <td>
                <input
                  className="input"
                  value={r.weight}
                  onChange={(e) => updateRow(i, 'weight', e.target.value)}
                />
              </td>
              <td>
                <input
                  className="input"
                  value={r.destination}
                  onChange={(e) => updateRow(i, 'destination', e.target.value)}
                />
              </td>
              <td>
                <input
                  className="input"
                  value={r.price}
                  onChange={(e) => updateRow(i, 'price', e.target.value)}
                />
              </td>
              <td>
                <button className="btn" onClick={() => removeRow(i)}>
                  Delete
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* === Buttons === */}
      <div style={{ marginTop: 10, display: 'flex', gap: 8 }}>
        <button className="btn" onClick={addRow}>Add Row</button>
        <button className="btn" onClick={() => setConfirmModal(true)} disabled={loading}>
          {loading ? 'Please wait...' : 'Generate Invoice (Save + PDF)'}
        </button>
      </div>
    </div>
  );
}

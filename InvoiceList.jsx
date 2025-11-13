import React, { useEffect, useState } from 'react';
import API from './api';
import { toast, ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';

const fmt = (n) => (n == null ? '' : Number(n).toLocaleString('en-US'));

export default function InvoiceList() {
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(false);
  const [modal, setModal] = useState({ show: false, id: null, invoice_no: '' });

  async function fetchList() {
    setLoading(true);
    try {
      const { data } = await API.get('/invoices');
      setList(data);
    } catch (err) {
      toast.error('⚠️ Failed to load invoices');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { fetchList(); }, []);

  async function confirmDelete() {
    try {
      await API.delete(`/invoices/${modal.id}`);
      toast.success(`✅ Invoice ${modal.invoice_no} deleted successfully.`);
      setList(list.filter((inv) => inv._id !== modal.id));
    } catch (err) {
      toast.error('❌ Error deleting invoice');
    } finally {
      setModal({ show: false, id: null, invoice_no: '' });
    }
  }

  return (
    <div style={{ marginTop: 12, fontFamily: 'Poppins, sans-serif' }}>
      <ToastContainer position="top-right" autoClose={2500} />

      <h3 style={{ marginBottom: 10 }}>Recent Invoices</h3>

      <div style={{ overflowX: 'auto' }}>
        <table className="table" style={{ minWidth: 900 }}>
          <thead>
            <tr>
              <th>INV#</th>
              <th>Date</th>
              <th>Shipper</th>
              <th>Items</th>
              <th>Total (PKR)</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={6} style={{ textAlign: 'center' }}>Loading...</td>
              </tr>
            ) : list.length === 0 ? (
              <tr>
                <td colSpan={6} style={{ textAlign: 'center', color: '#666' }}>No invoices</td>
              </tr>
            ) : (
              list.map((inv) => (
                <tr key={inv._id}>
                  <td>{inv.invoice_no}</td>
                  <td>{new Date(inv.created_at).toLocaleString()}</td>
                  <td>{inv.shipper?.name}</td>
                  <td>{inv.items?.length}</td>
                  <td>PKR {fmt(inv.total)}</td>
                  <td>
                    <button
                      className="btn"
                      style={{
                        marginLeft: 6,
                        background: '#e74c3c',
                        color: '#fff',
                        border: 'none',
                        padding: '6px 12px',
                        borderRadius: '6px',
                        cursor: 'pointer',
                        fontWeight: 500,
                      }}
                      onClick={() =>
                        setModal({
                          show: true,
                          id: inv._id,
                          invoice_no: inv.invoice_no,
                        })
                      }
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div style={{ marginTop: 10 }}>
        <button className="btn" onClick={fetchList}>Refresh</button>
      </div>

      {/* Beautiful Modern Delete Confirmation Modal */}
      {modal.show && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            width: '100%',
            height: '100%',
            background: 'rgba(0,0,0,0.45)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 9999,
          }}
        >
          <div
            style={{
              background: '#fff',
              borderRadius: '14px',
              padding: '28px 36px',
              width: '340px',
              boxShadow: '0 10px 25px rgba(0,0,0,0.2)',
              textAlign: 'center',
              animation: 'fadeIn 0.25s ease-out',
            }}
          >
            <h3 style={{ margin: '0 0 10px', color: '#222' }}>Delete Invoice?</h3>
            <p style={{ color: '#555', fontSize: '14px', marginBottom: '18px' }}>
              Are you sure you want to delete <b>{modal.invoice_no}</b>?
            </p>

            <div style={{ display: 'flex', justifyContent: 'center', gap: '10px' }}>
              <button
                onClick={confirmDelete}
                style={{
                  background: '#c0392b',
                  color: '#fff',
                  border: 'none',
                  padding: '8px 16px',
                  borderRadius: '8px',
                  cursor: 'pointer',
                  fontWeight: 500,
                }}
              >
                Yes, Delete
              </button>
              <button
                onClick={() => setModal({ show: false, id: null, invoice_no: '' })}
                style={{
                  background: '#ecf0f1',
                  color: '#333',
                  border: 'none',
                  padding: '8px 16px',
                  borderRadius: '8px',
                  cursor: 'pointer',
                  fontWeight: 500,
                }}
              >
                Cancel
              </button>
            </div>
          </div>
          <style>
            {`
              @keyframes fadeIn {
                from { opacity: 0; transform: scale(0.95); }
                to { opacity: 1; transform: scale(1); }
              }
            `}
          </style>
        </div>
      )}
    </div>
  );
}

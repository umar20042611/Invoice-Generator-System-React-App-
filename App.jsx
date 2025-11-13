// client/src/App.jsx
import React, { useEffect, useState } from 'react';
import API from './api';
import InvoiceForm from './InvoiceForm';
import InvoiceList from './InvoiceList';
import Settings from './Settings';

export default function App(){
  const [settings, setSettings] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(()=>{
    (async ()=>{
      try {
        const { data } = await API.get('/settings');
        setSettings(data);
      } catch(err){
        setSettings({ prefix:'FLS', servicePercent:5, contact:'0092-307-8970669' });
      }
    })()
  },[]);

  return (
    <div className="container">
      <div className="header">
        <h2>Famous Logistics Services — Invoice Manager</h2>
        <div className="topbar">
          <span className="small">Contact: 0092-307-8970669</span>
        </div>
      </div>

      <InvoiceForm settings={settings} onInvoiceCreated={() => setRefreshKey(k => k + 1)} />
      <hr/>
      <InvoiceList key={refreshKey} />
      <hr/>
      <Settings settings={settings} setSettings={setSettings} />
    </div>
  );
}

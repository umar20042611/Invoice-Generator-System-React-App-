// server/index.js
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const bodyParser = require('body-parser');
const path = require('path');

const Invoice = require('./models/invoice');
const Counter = require('./models/counter');
const Setting = require('./models/setting');

const app = express();
app.use(cors());
app.use(bodyParser.json({ limit: '10mb' }));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// MongoDB connection
const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/fls_db';
mongoose.connect(MONGO_URI, { useNewUrlParser: true, useUnifiedTopology: true })
  .then(()=> console.log('MongoDB connected'))
  .catch(err=> console.error(err));

// Generate invoice number simple format FLS-YYYY-0001
async function generateInvoiceNumber(prefix='FLS') {
  const year = new Date().getFullYear();
  const key = `invoice_seq_${year}`;
  const doc = await Counter.findOneAndUpdate(
    { _id: key },
    { $inc: { seq: 1 } },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
  const seq = doc.seq;
  const seqStr = seq.toString().padStart(4, '0');
  return `${prefix}-${year}-${seqStr}`;
}

// Create invoice
app.post('/api/invoices', async (req, res) => {
  try {
    const payload = req.body;
    if (!payload.items || !Array.isArray(payload.items) || payload.items.length === 0) {
      return res.status(400).json({ error: 'Invoice must include at least one item' });
    }
    // Validate shipper
    if (!payload.shipper || !payload.shipper.name || !payload.shipper.number || !payload.shipper.address) {
      return res.status(400).json({ error: 'Shipper name, number and address are required' });
    }
    // Validate item-level required fields
    for (const it of payload.items) {
      if (!it.tracking_id || !it.consignee) {
        return res.status(400).json({ error: 'Each item requires tracking_id and consignee' });
      }
    }

    const settings = await Setting.findOne() || new Setting({ prefix: 'FLS', servicePercent: 5 });

    let invoice_no = payload.invoice_no;
    if (!invoice_no) {
      invoice_no = await generateInvoiceNumber(settings.prefix || 'FLS');
    }

    const subtotal = payload.items.reduce((s, it) => s + Number(it.price || 0), 0);
    const serviceCharge = +(subtotal * (settings.servicePercent / 100.0));
    const total = +(subtotal + serviceCharge);

    const inv = new Invoice({
      invoice_no,
      created_at: new Date(),
      shipper: payload.shipper,
      items: payload.items,
      subtotal,
      serviceCharge,
      total
    });
    await inv.save();

    return res.json({ success: true, invoice: inv });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Server error' });
  }
});

// List invoices
app.get('/api/invoices', async (req, res) => {
  const list = await Invoice.find().sort({ created_at: -1 }).limit(500);
  res.json(list);
});

// Get single invoice
app.get('/api/invoices/:id', async (req, res) => {
  const inv = await Invoice.findById(req.params.id);
  if (!inv) return res.status(404).json({ error: 'Not found' });
  res.json(inv);
});

// Delete invoice
app.delete('/api/invoices/:id', async (req, res) => {
  try {
    const id = req.params.id;
    const doc = await Invoice.findByIdAndDelete(id);
    if (!doc) return res.status(404).json({ error: 'Invoice not found' });
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Settings endpoints
app.get('/api/settings', async (req, res) => {
  let s = await Setting.findOne();
  if (!s) {
    s = new Setting({ prefix: 'FLS', servicePercent: 5, contact: '00 92 307-8970669' });
    await s.save();
  }
  res.json(s);
});
app.put('/api/settings', async (req, res) => {
  const body = req.body;
  let s = await Setting.findOne();
  if (!s) {
    s = new Setting(body);
  } else {
    Object.assign(s, body);
  }
  await s.save();
  res.json(s);
});

// upload logo (optional)
const multer = require('multer');
const upload = multer({ dest: path.join(__dirname, 'uploads/') });
app.post('/api/upload/logo', upload.single('logo'), (req, res) => {
  const url = `/uploads/${req.file.filename}`;
  res.json({ url });
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, ()=> console.log(`Server listening ${PORT}`));

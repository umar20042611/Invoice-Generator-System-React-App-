// server/models/invoice.js
const mongoose = require('mongoose');
const Schema = mongoose.Schema;

const ShipperSchema = new Schema({
  name: String,
  number: String,
  address: String
});

const ItemSchema = new Schema({
  date: String,
  tracking_id: String,
  consignee: String,
  weight: Number,
  destination: String,
  price: Number
});

const InvoiceSchema = new Schema({
  invoice_no: { type: String, required: true, unique: true },
  created_at: { type: Date, default: Date.now },
  shipper: ShipperSchema,
  items: [ItemSchema],
  subtotal: Number,
  serviceCharge: Number,
  total: Number
});

module.exports = mongoose.model('Invoice', InvoiceSchema);

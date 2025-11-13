const mongoose = require('mongoose');
const Schema = mongoose.Schema;

const SettingSchema = new Schema({
  prefix: { type: String, default: 'FLS' },
  country: { type: String, default: 'PK' },
  servicePercent: { type: Number, default: 5 },
  contact: { type: String, default: '0307-8970669 / 0092-321-9449132' }
});
module.exports = mongoose.model('Setting', SettingSchema);

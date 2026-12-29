const mongoose = require('mongoose');

const channelSchema = new mongoose.Schema({
  id: { type: String, required: true },      // e.g. "r1_bulb1", "r2_fan"
  name: { type: String, required: true },    // e.g. "Hall Bulb 1"
  room: { type: String, default: "Room 1" }, // e.g. "Hall", "Bedroom 1"
  pin: { type: Number, required: true },     // ESP32 GPIO pin
  active_low: { type: Boolean, default: true },
  type: { type: String, default: "relay" },  // "relay" or "dimmer"
  state: { type: Number, default: 0 }        // 0 = OFF, 1 = ON
}, { _id: false });

const deviceSchema = new mongoose.Schema({
  device_id: { type: String, required: true, unique: true }, // e.g. "SH_A4CF12889911"
  owner_id: { type: String, default: "demo_user" },          // Customer ID
  name: { type: String, default: "My Smart Home" },
  rssi: { type: Number, default: 0 },
  last_seen: { type: Date, default: Date.now },
  channels: [channelSchema],
  pending_commands: { type: Object, default: {} } // ESP32 yahan se command uthayega
});

module.exports = mongoose.model('Device', deviceSchema);
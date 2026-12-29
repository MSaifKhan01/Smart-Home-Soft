const express = require('express');
const http = require('http');
const mongoose = require('mongoose');
const cors = require('cors');
const { Server } = require('socket.io');
const Device = require('./models/Device');
require("dotenv").config()
const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

app.use(cors());
app.use(express.json());


// MongoDB Connection
mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/smarthome')
  .then(() => console.log('MongoDB Connected'))
  .catch(err => console.error('MongoDB Error:', err));

// Default 1-Room 7-Channel Config (Aapke abhi ke hardware ke mutabik)
const DEFAULT_CHANNELS = [
  { id: 'r1_bulb1',      name: 'Bulb 1',         room: 'Room 1', pin: 4,  active_low: true, type: 'relay', state: 0 },
  { id: 'r1_bulb2',      name: 'Bulb 2',         room: 'Room 1', pin: 5,  active_low: true, type: 'relay', state: 0 },
  { id: 'r1_bulb3',      name: 'Bulb 3',         room: 'Room 1', pin: 6,  active_low: true, type: 'relay', state: 0 },
  { id: 'r1_tv',         name: 'TV Socket',      room: 'Room 1', pin: 7,  active_low: true, type: 'relay', state: 0 },
  { id: 'r1_extra1',     name: 'Extra Light 1',  room: 'Room 1', pin: 15, active_low: true, type: 'relay', state: 0 },
  { id: 'r1_extra2',     name: 'Extra Light 2',  room: 'Room 1', pin: 16, active_low: true, type: 'relay', state: 0 },
  { id: 'r1_heavy_plug', name: 'Heavy 16A Plug', room: 'Room 1', pin: 17, active_low: true, type: 'relay', state: 0 }
];

// ==========================================
// 1. ESP32-S3 -> Fetch Dynamic Config (GET)
// ==========================================
app.get('/api/device/config', async (req, res) => {
  try {
    const { device_id } = req.query;
    if (!device_id) return res.status(400).json({ error: 'device_id required' });

    let device = await Device.findOne({ device_id });
    if (!device) {
      // Naya device pehli baar connect hua -> Auto-register with 1-Room config
      device = await Device.create({ device_id, channels: DEFAULT_CHANNELS });
    }

    res.json({ device_id: device.device_id, channels: device.channels });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ==========================================
// 2. ESP32-S3 -> Check Pending Commands (GET)
// ==========================================
app.get('/api/device/commands', async (req, res) => {
  try {
    const { device_id } = req.query;
    const device = await Device.findOne({ device_id });
    if (!device) return res.status(404).json({});

    device.last_seen = new Date();
    const cmds = { ...device.pending_commands };

    // Command bhejne ke baad queue clear kar do
    device.pending_commands = {};
    device.markModified('pending_commands');
    await device.save();

    res.json(cmds);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ==========================================
// 3. ESP32-S3 -> Send Live Status (POST)
// ==========================================
app.post('/api/device/status', async (req, res) => {
  try {
    const { device_id, rssi, states } = req.body;
    const device = await Device.findOne({ device_id });
    if (!device) return res.status(404).json({ error: 'Device not found' });

    device.last_seen = new Date();
    if (rssi !== undefined) device.rssi = rssi;

    if (states && typeof states === 'object') {
      device.channels.forEach(ch => {
        if (states[ch.id] !== undefined) ch.state = states[ch.id];
      });
    }

    await device.save();

    // Real-time update seedha React Web Dashboard par push karo
    io.emit('device_update', device);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ==========================================
// 4. React Web -> Get Customer Devices (GET)
// ==========================================
app.get('/api/devices', async (req, res) => {
  try {
    const { owner_id } = req.query;
    const filter = owner_id ? { owner_id } : {};
    const devices = await Device.find(filter);
    res.json(devices);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ==========================================
// 5. React Web -> Control Switch ON/OFF (POST)
// ==========================================
app.post('/api/device/control', async (req, res) => {
  try {
    const { device_id, channel_id, state } = req.body;
    const device = await Device.findOne({ device_id });
    if (!device) return res.status(404).json({ error: 'Device not found' });

    // Queue mein command daalo taaki ESP32 agle 1.5s poll mein utha le
    device.pending_commands = {
      ...device.pending_commands,
      [channel_id]: state
    };
    device.markModified('pending_commands');
    await device.save();

    res.json({ ok: true, queued: device.pending_commands });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => console.log(`Server running on port ${PORT}`));
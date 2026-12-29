// import { useState } from 'react'
// import heroImg from './assets/hero.png'
// import reactLogo from './assets/react.svg'
// import viteLogo from './assets/vite.svg'
// import './App.css'

// function App() {
//   const [count, setCount] = useState(0)

//   return (
//     <>
//       <section id="center">
//         <div className="hero">
//           <img src={heroImg} className="base" width="170" height="179" alt="" />
//           <img src={reactLogo} className="framework" alt="React logo" />
//           <img src={viteLogo} className="vite" alt="Vite logo" />
//         </div>
//         <div>
//           <h1>Get started</h1>
//           <p>
//             Edit <code>src/App.jsx</code> and save to test <code>HMR</code>
//           </p>
//         </div>
//         <button
//           type="button"
//           className="counter"
//           onClick={() => setCount((count) => count + 1)}
//         >
//           Count is {count}
//         </button>
//       </section>

//       <div className="ticks"></div>

//       <section id="next-steps">
//         <div id="docs">
//           <svg className="icon" role="presentation" aria-hidden="true">
//             <use href="/icons.svg#documentation-icon"></use>
//           </svg>
//           <h2>Documentation</h2>
//           <p>Your questions, answered</p>
//           <ul>
//             <li>
//               <a href="https://vite.dev/" target="_blank">
//                 <img className="logo" src={viteLogo} alt="" />
//                 Explore Vite
//               </a>
//             </li>
//             <li>
//               <a href="https://react.dev/" target="_blank">
//                 <img className="button-icon" src={reactLogo} alt="" />
//                 Learn more
//               </a>
//             </li>
//           </ul>
//         </div>
//         <div id="social">
//           <svg className="icon" role="presentation" aria-hidden="true">
//             <use href="/icons.svg#social-icon"></use>
//           </svg>
//           <h2>Connect with us</h2>
//           <p>Join the Vite community</p>
//           <ul>
//             <li>
//               <a href="https://github.com/vitejs/vite" target="_blank">
//                 <svg
//                   className="button-icon"
//                   role="presentation"
//                   aria-hidden="true"
//                 >
//                   <use href="/icons.svg#github-icon"></use>
//                 </svg>
//                 GitHub
//               </a>
//             </li>
//             <li>
//               <a href="https://chat.vite.dev/" target="_blank">
//                 <svg
//                   className="button-icon"
//                   role="presentation"
//                   aria-hidden="true"
//                 >
//                   <use href="/icons.svg#discord-icon"></use>
//                 </svg>
//                 Discord
//               </a>
//             </li>
//             <li>
//               <a href="https://x.com/vite_js" target="_blank">
//                 <svg
//                   className="button-icon"
//                   role="presentation"
//                   aria-hidden="true"
//                 >
//                   <use href="/icons.svg#x-icon"></use>
//                 </svg>
//                 X.com
//               </a>
//             </li>
//             <li>
//               <a href="https://bsky.app/profile/vite.dev" target="_blank">
//                 <svg
//                   className="button-icon"
//                   role="presentation"
//                   aria-hidden="true"
//                 >
//                   <use href="/icons.svg#bluesky-icon"></use>
//                 </svg>
//                 Bluesky
//               </a>
//             </li>
//           </ul>
//         </div>
//       </section>

//       <div className="ticks"></div>
//       <section id="spacer"></section>
//     </>
//   )
// }

// export default App

import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { io } from 'socket.io-client';

const API_BASE = 'http://localhost:5000'; // VPS deploy ke baad apna domain daalein
const socket = io(API_BASE);

export default function App() {
  const [devices, setDevices] = useState([]);

  const fetchDevices = async () => {
    try {
      const res = await axios.get(`${API_BASE}/api/devices`);
      setDevices(res.data);
    } catch (err) {
      console.error('Error fetching devices:', err);
    }
  };

  useEffect(() => {
    fetchDevices();

    // Backend se live status update suno (bina page refresh ke)
    socket.on('device_update', (updatedDevice) => {
      setDevices(prev =>
        prev.map(d => (d.device_id === updatedDevice.device_id ? updatedDevice : d))
      );
    });

    return () => socket.off('device_update');
  }, []);

  const toggleSwitch = async (device_id, channel) => {
    const newState = channel.state === 1 ? 0 : 1;

    // Optimistic UI update
    setDevices(prev =>
      prev.map(d =>
        d.device_id === device_id
          ? {
              ...d,
              channels: d.channels.map(c =>
                c.id === channel.id ? { ...c, state: newState } : c
              )
            }
          : d
      )
    );

    try {
      await axios.post(`${API_BASE}/api/device/control`, {
        device_id,
        channel_id: channel.id,
        state: newState
      });
    } catch (err) {
      console.error('Control error:', err);
      fetchDevices(); // Revert on failure
    }
  };

  const isOnline = (lastSeen) => {
    return Date.now() - new Date(lastSeen).getTime() < 15000; // 15 sec timeout
  };

  return (
    <div style={{ fontFamily: 'sans-serif', maxWidth: 900, margin: '20px auto', padding: 20 }}>
      <h2>Smart Home Control Panel</h2>

      {devices.length === 0 && (
        <p>Koi device connected nahi hai. ESP32-S3 ko Wi-Fi se connect karein.</p>
      )}

      {devices.map(device => (
        <div
          key={device.device_id}
          style={{
            border: '1px solid #ddd',
            borderRadius: 12,
            padding: 16,
            marginBottom: 20,
            background: '#fafafa'
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
            <div>
              <strong>{device.name}</strong>{' '}
              <span style={{ color: '#666', fontSize: 13 }}>({device.device_id})</span>
            </div>
            <div>
              <span
                style={{
                  padding: '4px 10px',
                  borderRadius: 20,
                  fontSize: 12,
                  color: '#fff',
                  background: isOnline(device.last_seen) ? '#16a34a' : '#dc2626'
                }}
              >
                {isOnline(device.last_seen) ? 'Online' : 'Offline'}
              </span>
              <span style={{ marginLeft: 10, fontSize: 12, color: '#555' }}>
                Wi-Fi: {device.rssi} dBm
              </span>
            </div>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))',
              gap: 12
            }}
          >
            {device.channels.map(ch => (
              <button
                key={ch.id}
                onClick={() => toggleSwitch(device.device_id, ch)}
                style={{
                  padding: 16,
                  borderRadius: 10,
                  border: 'none',
                  cursor: 'pointer',
                  textAlign: 'left',
                  background: ch.state === 1 ? '#16a34a' : '#e5e7eb',
                  color: ch.state === 1 ? '#fff' : '#111',
                  transition: '0.2s'
                }}
              >
                <div style={{ fontSize: 12, opacity: 0.8 }}>{ch.room} • GPIO {ch.pin}</div>
                <div style={{ fontSize: 16, fontWeight: 'bold', margin: '6px 0' }}>{ch.name}</div>
                <div style={{ fontSize: 13 }}>{ch.state === 1 ? 'ON' : 'OFF'}</div>
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
// Per-unit values. On real hardware these come from the ESP32 (chip ID suffix,
// printed sticker password, IP leased by the router).
export const DEVICE = {
  // Device WiFi stays on permanently (hybrid): backup when the router is down,
  // or the main way in when the site has no router.
  hotspot: 'Bioflok-A3F',
  hotspotPass: 'kolam-a3f7',
  setupIp: '192.168.4.1',
  host: 'bioflok.local',
  lanIp: '192.168.1.47',
  setupMinutes: 10,
}

export const hotspotQr = `WIFI:T:WPA;S:${DEVICE.hotspot};P:${DEVICE.hotspotPass};;`
export const addressQr = `http://${DEVICE.host}`
export const apAddressQr = `http://${DEVICE.setupIp}`

export const fmt = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`

export type Screen =
  | { name: 'onboarding' }
  | { name: 'dashboard' }
  | { name: 'feature'; id: FeatureId; tab?: TabId }
  | { name: 'notifications' }
  | { name: 'settings' }

export type FeatureId = 'bioflok' | 'air' | 'hidroponik' | 'surya'
export type TabId = 'monitoring' | 'manual' | 'otomatisasi' | 'riwayat'
export type Level = 'normal' | 'warning' | 'alert' | 'offline'

export interface Feature {
  id: FeatureId
  index: string
  name: string
  subtitle: string
  online: boolean
  level: Level
  keyStat: { value: string; unit: string; label: string }
}

export const FEATURES: Feature[] = [
  {
    id: 'bioflok',
    index: '01',
    name: 'Bioflok',
    subtitle: 'Fermentasi & dosis pakan',
    online: true,
    level: 'normal',
    keyStat: { value: '2', unit: '/ 3', label: 'Hari siklus' },
  },
  {
    id: 'air',
    index: '02',
    name: 'Air & pH',
    subtitle: 'Kualitas air kolam',
    online: true,
    level: 'warning',
    keyStat: { value: '6.4', unit: 'pH', label: 'Kolam 1' },
  },
  {
    id: 'hidroponik',
    index: '03',
    name: 'Hidroponik',
    subtitle: 'Sirkulasi nutrisi',
    online: true,
    level: 'normal',
    keyStat: { value: 'ON', unit: '', label: 'Pompa' },
  },
  {
    id: 'surya',
    index: '04',
    name: 'Panel Surya',
    subtitle: 'Sumber daya sistem',
    online: false,
    level: 'offline',
    keyStat: { value: '—', unit: '', label: 'Tidak terjangkau' },
  },
]

export const FEATURE_MAP: Record<FeatureId, Feature> = Object.fromEntries(
  FEATURES.map((f) => [f.id, f]),
) as Record<FeatureId, Feature>

export interface Alert {
  id: string
  feature: FeatureId
  level: Exclude<Level, 'normal'>
  title: string
  detail: string
  /** Display text from older firmware, e.g. "10:24 · Hari ini". */
  time: string
  /** When it happened, ISO 8601 with offset. Used to sort and label; optional for older firmware. */
  at?: string
}

export const ALERTS: Alert[] = [
  {
    id: 'a1',
    feature: 'air',
    level: 'warning',
    title: 'pH Kolam 1 mendekati batas bawah',
    detail: 'Terbaca 6.4 pH — ambang aman 6.5–8.0. Pertimbangkan ganti air sebagian.',
    time: '10:24 · Hari ini',
  },
  {
    id: 'a2',
    feature: 'surya',
    level: 'alert',
    title: 'Panel Surya tidak terjangkau',
    detail: 'Perangkat tidak merespons di jaringan lokal sejak 09:58.',
    time: '09:58 · Hari ini',
  },
  {
    id: 'a3',
    feature: 'air',
    level: 'warning',
    title: 'TDS Kolam 2 naik cepat',
    detail: 'Kenaikan 180 ppm dalam 2 jam terakhir.',
    time: '08:12 · Hari ini',
  },
  {
    id: 'a4',
    feature: 'bioflok',
    level: 'warning',
    title: 'Solenoid 2 lambat merespons',
    detail: 'Waktu buka valve di atas rata-rata pada siklus terakhir.',
    time: '18:40 · Kemarin',
  },
]

// Small sparkline datasets (kept light — no chart library, ESP-friendly)
export const SPARK = {
  ph: [7.1, 7.0, 6.9, 6.8, 6.7, 6.6, 6.5, 6.4, 6.4],
  tds: [420, 430, 445, 460, 480, 520, 560, 590, 600],
  suhu: [27.8, 27.9, 28.0, 28.2, 28.1, 28.3, 28.2, 28.4, 28.3],
  do: [6.2, 6.1, 6.0, 6.1, 5.9, 5.8, 5.9, 6.0, 6.1],
}

// Actuator names per feature. The order is the index used by the device API
// (POST /api/features/:id/actuators/:index).
export const ACTUATORS: Record<FeatureId, string[]> = {
  bioflok: ['Motor stepper (keran dosis)', 'Solenoid valve 1', 'Solenoid valve 2', 'Solenoid valve 3'],
  air: ['Valve ganti air Kolam 1', 'Valve ganti air Kolam 2', 'Pompa sirkulasi'],
  hidroponik: ['Pompa nutrisi'],
  surya: ['Sakelar sumber (Aki / Adaptor)'],
}

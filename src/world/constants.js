// Exact metric layout for Vice Coast (Y-up, 1 unit = 1 meter)
export const WORLD = {
  minX: -235,
  maxX: 90,   // beach shoreline edge (player/cars clamped before deep water)
  minZ: -200,
  maxZ: 200,
  roadWidth: 18,
  halfRoad: 9,
  sidewalkWidth: 4.5,
  curbY: 0.20,
  boardwalkStartX: 28.5,
  boardwalkEndX: 41.5,
  beachStartX: 41.5,
  beachEndX: 92,
  waterY: -0.18,
  laneOffset: 4.3,
};

// North-South avenues (X centers) and East-West streets (Z centers)
export const NS_ROADS = [-195, -125, -55, 15];
export const EW_ROADS = [-140, -70, 0, 70, 140];

// Precomputed 3D block columns & rows (clear of roads + sidewalks)
export const BLOCK_COLS = [-160, -90, -20];
export const BLOCK_ROWS = [-175, -105, -35, 35, 105, 175];

// Player starting spawn on Ocean Drive sidewalk (clear of bus stop & palm trunks)
export const PLAYER_SPAWN = { x: 23.8, y: 0.2, z: -15.5, yaw: 0.35 };
export const HERO_CAR_SPAWN = { x: 19.3, y: 0, z: -22.5, yaw: Math.PI }; // facing -Z north along Ocean Drive

// Gas station repair bay (located in Midtown block B, row 2)
export const GAS_STATION_BAY = { x: -79, z: -26, radius: 11 };

// Street Sprint Race checkpoints (loops Ocean Drive -> Marina -> Neon Ave -> Coral St -> back!)
export const RACE_CHECKPOINTS = [
  { x: 15, z: -38 },
  { x: 15, z: -120 },
  { x: -38, z: -140 },
  { x: -125, z: -115 },
  { x: -125, z: 18 },
  { x: -125, z: 120 },
  { x: -32, z: 140 },
  { x: 15, z: 60 },
];

// Cash briefcase drop points
export const CASH_DROPS = [
  { x: 35, z: -48, amount: 2500 },
  { x: 54, z: 22, amount: 3000 },
  { x: -12, z: -102, amount: 4000 },
  { x: -90, z: 36, amount: 3500 },
  { x: -158, z: 105, amount: 5000 },
  { x: 35, z: 95, amount: 2500 },
  { x: -158, z: -105, amount: 6000 },
  { x: 52, z: -118, amount: 3500 },
];

// Model forward yaw adjustments (verified visually via contact sheet)
export const MODEL_YAW = {
  ferrari: 0,
  car_supercar: 0,
  car_convertible: 0,
  car_coupe: 0,
  car_suv: 0,
  car_pink_suv: 0,
  car_taxi: 0,
  car_sports_yellow: 0,
  car_police: 0,
};

// Role colors (used for minimap blips, inspector badges, and subtle accents)
export const ROLE_COLORS = {
  CIVILIAN: '#e2e8f0',
  BEACHGOER: '#ffd166',
  DRIVER: '#18d1c8',
  RACER: '#ff6b6b',
  POLICE: '#3b82f6',
  VIP: '#f472b6',
};

// The 20 Autonomous AI Agents Roster (all upright rigged walking/jogging/greeting humans!)
export const AGENT_ROSTER = [
  // 6 Civilians (Ocean Blvd & Midtown sidewalks)
  { id: 1, name: 'Elena Morales', role: 'CIVILIAN', model: 'char_guard', tint: 0xf43f5e, x: 25.5, z: -30, patrol: 'sidewalk_ocean' },
  { id: 2, name: 'Marcus Vega', role: 'CIVILIAN', model: 'char_guard', tint: 0xd97706, x: 25.5, z: 32, patrol: 'sidewalk_ocean' },
  { id: 3, name: 'Sofia Cruz', role: 'CIVILIAN', model: 'char_guard', tint: 0x38bdf8, x: -45, z: -18, patrol: 'sidewalk_midtown' },
  { id: 4, name: 'Devon Brooks', role: 'CIVILIAN', model: 'char_guard', tint: 0x10b981, x: -45, z: 24, patrol: 'sidewalk_midtown' },
  { id: 5, name: 'Nadia Patel', role: 'CIVILIAN', model: 'char_guard', tint: 0xfb7185, x: 4.5, z: -56, patrol: 'sidewalk_ocean_w' },
  { id: 6, name: 'Carlos Reyes', role: 'CIVILIAN', model: 'char_guard', tint: 0x6366f1, x: 4.5, z: 54, patrol: 'sidewalk_ocean_w' },

  // 4 Beachgoers / Joggers (Golden Beach & Boardwalk)
  { id: 7, name: 'Camila Soto', role: 'BEACHGOER', model: 'char_guard', tint: 0xfacc15, x: 35.0, z: -30, patrol: 'boardwalk' },
  { id: 8, name: 'Tyler Hayes', role: 'BEACHGOER', model: 'char_guard', tint: 0x06b6d4, x: 35.0, z: 48, patrol: 'boardwalk' },
  { id: 9, name: 'Maya Lin', role: 'BEACHGOER', model: 'char_guard', tint: 0xf97316, x: 52.0, z: -8, patrol: 'beach' },
  { id: 10, name: 'Jordan Ross', role: 'BEACHGOER', model: 'char_guard', tint: 0xec4899, x: 50.0, z: 68, patrol: 'beach' },

  // 4 Traffic Drivers (Real GLB Vehicles on multi-lane road graph)
  { id: 11, name: 'Lucia Navarro', role: 'DRIVER', vehicleKey: 'car_convertible', vehicleName: 'Sunset Convertible', x: 19.3, z: -52, dir: [0, -1], speed: 12.5 },
  { id: 12, name: 'Andre Bell', role: 'DRIVER', vehicleKey: 'car_suv', vehicleName: 'Silver Luxury SUV', x: -50.7, z: 40, dir: [0, -1], speed: 11.2 },
  { id: 13, name: 'Chloe Mercer', role: 'DRIVER', vehicleKey: 'car_pink_suv', vehicleName: 'Coral Coast SUV', x: -20, z: 4.3, dir: [1, 0], speed: 11.8 },
  { id: 14, name: 'Hector Diaz', role: 'DRIVER', vehicleKey: 'car_taxi', vehicleName: 'Vice Yellow Cab', x: -85, z: -74.3, dir: [-1, 0], speed: 12.0 },

  // 2 Street Racers (Fast GLB Supercars)
  { id: 15, name: 'Rico "Apex" Silva', role: 'RACER', vehicleKey: 'car_supercar', vehicleName: 'Widebody Supercar', x: 10.7, z: 95, dir: [0, 1], speed: 22.0 },
  { id: 16, name: 'Kira Vance', role: 'RACER', vehicleKey: 'car_sports_yellow', vehicleName: 'Solaris GT', x: -120.7, z: -30, dir: [0, -1], speed: 21.0 },

  // 3 VCPD Police Units (2 Cruisers + 1 Foot Officer)
  { id: 17, name: 'Unit 41 · Sgt. Ortiz', role: 'POLICE', vehicleKey: 'car_police', vehicleName: 'VCPD Interceptor', x: -59.3, z: -85, dir: [0, 1], speed: 13.5 },
  { id: 18, name: 'Unit 19 · Ofc. Grant', role: 'POLICE', vehicleKey: 'car_police', vehicleName: 'VCPD Interceptor', x: -18, z: 74.3, dir: [1, 0], speed: 13.5 },
  { id: 19, name: 'Ofc. Riley Chen', role: 'POLICE', model: 'soldier', tint: null, x: -72, z: 16, patrol: 'police_hq' },

  // 1 VIP Courier (Drives matte black coupe between Resort, Mansion & Marina)
  { id: 20, name: 'Julian Mercer (VIP)', role: 'VIP', vehicleKey: 'car_coupe', vehicleName: 'Matte Black Coupe', x: 19.3, z: -115, dir: [0, -1], speed: 14.5 },
];

export function getDistrictName(x, z) {
  if (x > 41) return 'VICE BEACH SHORELINE';
  if (x > 26) return 'OCEAN BOARDWALK';
  if (x > -2) return 'OCEAN DRIVE · ART DECO STRIP';
  if (x > -72) return z < -50 ? 'NORTH CORAL MIDTOWN' : z > 55 ? 'SOUTH MARINA DISTRICT' : 'VICE CENTRAL PLAZA';
  if (x > -142) return z < -60 ? 'DOWNTOWN SKYLINE' : z > 60 ? 'PALM HEIGHTS' : 'BISCAYNE CORRIDOR';
  return 'WEST PALM ESTATES';
}

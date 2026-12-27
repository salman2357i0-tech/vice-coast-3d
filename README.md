# Vice Coast — 3D Open-World Sandbox (20 AI Agents)

A GTA 6–inspired 3D coastal driving and exploration sandbox built with **Three.js** and **Vite**, featuring real CC0/open-source GLB 3D models, Poly Haven photoscanned PBR textures, HDRI sunset reflections, a custom GLSL ocean shader, and **20 autonomous AI agents**.

## Controls
- **`WASD` / Arrow Keys** — Walk / Drive
- **`LMB` / `RMB`** — Fire weapon / Hold for over-the-shoulder ADS aim (on foot)
- **`1–5` / `Q` / Scroll** — Switch weapons or open the Weapon Wheel (Fists, 9mm Tactical, MP9 Micro SMG, MK-18 Carbine, M870 Shotgun)
- **`R`** — Reload weapon (on foot) / Recover vehicle (driving)
- **`F` / `E`** — Enter, exit, or hijack any nearby vehicle
- **`Space`** — Jump / Handbrake drift (with tire smoke)
- **`Shift`** — Sprint / Nitro boost
- **`Tab`** — Open/close the **20 AI Agents Inspector**
- **`V`** — Cycle camera views (Chase / Close / Hood / Aerial Drone)
- **`T`** — Cycle time of day (`SUNSET` / `MIDDAY` / `NIGHT`)
- **`H`** — Car horn · **`M`** — Mute audio · **`Esc`** — Close overlays

## Features
- **Tactical Arsenal**: 5 loadout slots with sculpted multi-part PBR weapon models, dynamic recoil crosshair, hitmarkers, reload progress, muzzle flash lighting, bullet tracers, spinning brass shell casings, and procedural gunshot/pump-rack audio.
- **Hero Ferrari 458 (`ferrari.glb`)** with Draco decoding, clearcoat paint, tinted reflective glass, brake lights, headlight beams, steering front wheels, spinning wheels, suspension lean, and drift physics.
- **Real 3D City**: Art Deco apartments, multi-story beachfront hotel, glass/Art Deco skyscrapers, VCPD Police Station, Gas Station repair bay, corner cafe, shops, luxury mansion, lifeguard towers, beach shack, umbrellas/loungers, palm promenade, yachts/speedboats/jet skis, street lamps, bus stops, animated flamingos, and custom billboards.
- **20 Autonomous AI Agents**: 6 civilian strangers (strolling, pausing to look around, greeting/chatting face-to-face, sidestepping, fleeing real danger), 4 beachgoers/joggers, 4 traffic drivers obeying red lights & right-hand lanes, 2 street racers, 3 VCPD units (obeying laws when unprovoked; pursuing & returning fire only when you commit a witnessed crime), and 1 VIP courier.
- **Activities**: Street Sprint 8-checkpoint race, golden cash briefcase pickups, Gas Station repair/nitro bay, Wanted 1–5★ heat cooldown, and `WASTED` hospital respawn screen.

## Local Development
```bash
npm install
npm run dev
```

## Asset Credits
- `ferrari.glb`, `Soldier.glb`, `Michelle.glb`, `Flamingo.glb`, Draco decoders: `mrdoob/three.js` examples (MIT / original authors).
- Vehicles, buildings, palms, boats, street props, and `char_guard.glb`: CC0 1.0 public-domain models via `mintdotgg/free-3d-models` and `mintdotgg/free-animated-3d-characters`.
- Ground PBR textures (`asphalt_02`, `pavement_02`, `coast_sand_01`) and `small_harbour_sunset_1k.hdr`: CC0 via Poly Haven.

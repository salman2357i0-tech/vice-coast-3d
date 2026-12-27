import { NS_ROADS, EW_ROADS, WORLD, getDistrictName } from '../world/constants.js';

export class HUD {
  constructor() {
    this.elHud = document.getElementById('hud');
    this.elCash = document.getElementById('hud-cash');
    this.elStars = document.getElementById('wanted-stars');
    this.starNodes = Array.from(this.elStars.querySelectorAll('.star'));
    this.elDistrict = document.getElementById('hud-district');
    this.elHealth = document.getElementById('bar-health');
    this.elNitro = document.getElementById('bar-nitro');
    this.elSpeedo = document.getElementById('speedo');
    this.elSpeed = document.getElementById('speed-value');
    this.elGear = document.getElementById('gear-value');
    this.elVehName = document.getElementById('vehicle-name');
    this.elCarHp = document.getElementById('bar-car-hp');
    this.elPrompt = document.getElementById('context-prompt');
    this.elPromptKey = document.getElementById('prompt-key');
    this.elPromptText = document.getElementById('prompt-text');
    this.elMission = document.getElementById('mission-chip');
    this.elMissionLabel = document.getElementById('mission-label');
    this.elMissionValue = document.getElementById('mission-value');
    this.elToast = document.getElementById('event-toast');
    this.elWantedVig = document.getElementById('wanted-vignette');
    this.elDamageVig = document.getElementById('damage-vignette');
    this.elSpeedVig = document.getElementById('speed-vignette');
    this.elAgentPanel = document.getElementById('agent-panel');
    this.elAgentList = document.getElementById('agent-list');
    this.btnAgents = document.getElementById('btn-agents');
    this.btnCloseAgents = document.getElementById('btn-close-agents');
    this.btnTime = document.getElementById('btn-time');
    this.btnCam = document.getElementById('btn-cam');
    this.btnMute = document.getElementById('btn-mute');

    // Weapon HUD elements
    this.elCrosshair = document.getElementById('crosshair');
    this.elHitmarker = document.getElementById('hitmarker');
    this.elReloadRing = document.getElementById('reload-ring');
    this.elReloadText = document.getElementById('reload-text');
    this.elWeaponHud = document.getElementById('weapon-hud');
    this.elWeaponSlot = document.getElementById('weapon-slot');
    this.elWeaponName = document.getElementById('weapon-name');
    this.elWeaponMag = document.getElementById('weapon-mag');
    this.elWeaponRes = document.getElementById('weapon-res');
    this.elWeaponWheel = document.getElementById('weapon-wheel');
    this.elWheelGrid = document.getElementById('wheel-grid');

    // WASTED overlay
    this.elWasted = document.getElementById('wasted-screen');
    this.btnRespawn = document.getElementById('btn-respawn');

    this.mapCanvas = document.getElementById('minimap-canvas');
    this.mapCtx = this.mapCanvas.getContext('2d');
    this.toastTimer = 0;
    this.panelTimer = 0;
    this.damageFlash = 0;
    this.onAgentSelect = null;
    this.onWeaponSelect = null;
    this.onRespawn = null;

    this.btnAgents.addEventListener('click', () => this.toggleAgentPanel());
    this.btnCloseAgents.addEventListener('click', () => this.elAgentPanel.classList.add('hidden'));
    this.btnRespawn.addEventListener('click', () => {
      if (this.onRespawn) this.onRespawn();
    });
  }

  show() {
    this.elHud.classList.remove('hidden');
  }

  toggleAgentPanel() {
    this.elAgentPanel.classList.toggle('hidden');
  }

  isOverlayOpen() {
    return (
      !this.elWeaponWheel.classList.contains('hidden') ||
      !this.elWasted.classList.contains('hidden')
    );
  }

  toggleWeaponWheel(forceState = null, weaponState = null) {
    const show = forceState !== null ? forceState : this.elWeaponWheel.classList.contains('hidden');
    this.elWeaponWheel.classList.toggle('hidden', !show);
    if (show && weaponState) {
      this._renderWeaponWheel(weaponState);
    }
  }

  setWasted(show) {
    this.elWasted.classList.toggle('hidden', !show);
    if (show) this.elWeaponWheel.classList.add('hidden');
  }

  flashDamage() {
    this.damageFlash = 0.85;
  }

  toast(msg) {
    this.elToast.textContent = msg;
    this.elToast.classList.remove('hidden');
    this.toastTimer = 3.4;
  }

  update(dt, { player, cash, wanted, agents, missions, raceActive, raceCheckpointIdx, raceTimer, promptText, weaponState }) {
    // Cash & Wanted
    this.elCash.textContent = `$${cash.toLocaleString()}`;
    this.starNodes.forEach((s, i) => s.classList.toggle('active', i < wanted));
    this.elStars.classList.toggle('pursuit', wanted > 0);
    this.elWantedVig.classList.toggle('hidden', wanted === 0);

    // Damage flash decay
    if (this.damageFlash > 0) {
      this.damageFlash = Math.max(0, this.damageFlash - dt * 2.8);
      this.elDamageVig.style.opacity = String(this.damageFlash);
    } else {
      this.elDamageVig.style.opacity = '0';
    }

    // District & Vitals
    this.elDistrict.textContent = getDistrictName(player.x, player.z);
    this.elHealth.style.width = `${Math.max(0, player.health)}%`;
    this.elNitro.style.width = `${player.nitro.value}%`;

    // Speedometer (Driving) vs Weapon Card + Crosshair (On Foot)
    if (player.currentVehicle) {
      this.elSpeedo.classList.remove('hidden');
      this.elWeaponHud.classList.add('hidden');
      this.elCrosshair.classList.add('hidden');
      const mph = Math.round(Math.abs(player.currentVehicle.speed) * 2.237);
      this.elSpeed.textContent = mph;
      this.elGear.textContent = player.currentVehicle.getGearLabel();
      this.elVehName.textContent = player.currentVehicle.name.toUpperCase();
      this.elCarHp.style.width = `${player.currentVehicle.health}%`;
      this.elSpeedVig.style.opacity = String(Math.max(0, Math.min(0.65, (mph - 52) / 60)));
    } else {
      this.elSpeedo.classList.add('hidden');
      this.elSpeedVig.style.opacity = '0';
      this.elWeaponHud.classList.remove('hidden');
      if (weaponState) {
        this.elWeaponSlot.textContent = weaponState.slotIdx + 1;
        this.elWeaponName.textContent = weaponState.name;
        this.elWeaponMag.textContent = weaponState.magSize > 0 ? weaponState.mag : '∞';
        this.elWeaponRes.textContent = weaponState.magSize > 0 ? weaponState.reserve : 'MELEE';
        const showCross = weaponState.id !== 'unarmed' && !player.dead && this.elWeaponWheel.classList.contains('hidden');
        this.elCrosshair.classList.toggle('hidden', !showCross);
        this.elCrosshair.classList.toggle('aiming', player.aiming);
        const gap = Math.round(5 + weaponState.spread * 220 + (player.aiming ? -2 : 2));
        this.elCrosshair.style.setProperty('--gap', `${Math.max(3, gap)}px`);
        this.elHitmarker.classList.toggle('hidden', !weaponState.hitmarker);
        this.elHitmarker.classList.toggle('crit', weaponState.hitmarkerCrit);
        this.elReloadRing.classList.toggle('hidden', !weaponState.reloading);
        if (weaponState.reloading) {
          this.elReloadText.textContent = `RELOAD ${Math.round(weaponState.reloadProgress * 100)}%`;
        }
      }
    }

    // Contextual Prompt
    if (promptText && !player.dead) {
      this.elPrompt.classList.remove('hidden');
      this.elPromptKey.textContent = 'F';
      this.elPromptText.textContent = promptText;
    } else {
      this.elPrompt.classList.add('hidden');
    }

    // Mission chip
    if (raceActive) {
      this.elMission.classList.remove('hidden');
      this.elMissionLabel.textContent = `STREET SPRINT · ${raceTimer.toFixed(1)}s`;
      this.elMissionValue.textContent = `CHECKPOINT ${raceCheckpointIdx + 1} / 8`;
    } else {
      this.elMission.classList.add('hidden');
    }

    // Toast fade
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.elToast.classList.add('hidden');
    }

    this._drawMinimap(player, agents, missions, wanted);

    this.panelTimer += dt;
    if (!this.elAgentPanel.classList.contains('hidden') && this.panelTimer > 0.25) {
      this.panelTimer = 0;
      this._renderAgentList(agents);
    }
  }

  _renderWeaponWheel(weaponState) {
    this.elWheelGrid.innerHTML = weaponState.weapons
      .map((w, i) => `
        <button class="wheel-slot ${i === weaponState.slotIdx ? 'active' : ''}" data-slot="${i}">
          <div class="wheel-key">[${w.slot}]</div>
          <div class="wheel-name">${w.short}</div>
          <div class="wheel-ammo">${w.magSize > 0 ? `${w.mag}/${w.reserve}` : 'MELEE'}</div>
        </button>
      `)
      .join('');
    this.elWheelGrid.querySelectorAll('.wheel-slot').forEach((btn) => {
      btn.addEventListener('click', () => {
        const slot = Number(btn.dataset.slot);
        if (this.onWeaponSelect) this.onWeaponSelect(slot);
        this.toggleWeaponWheel(false);
      });
    });
  }

  _drawMinimap(player, agents, missions, wanted) {
    const ctx = this.mapCtx;
    const W = this.mapCanvas.width;
    const H = this.mapCanvas.height;
    const scale = 0.72;
    const cx = W * 0.5;
    const cy = H * 0.5;
    const toMap = (wx, wz) => [cx + (wx - player.x) * scale, cy + (wz - player.z) * scale];

    ctx.fillStyle = '#0e1d2e';
    ctx.fillRect(0, 0, W, H);

    const [bx0] = toMap(WORLD.boardwalkEndX, 0);
    const [bx1] = toMap(WORLD.beachEndX, 0);
    ctx.fillStyle = '#6c6045';
    ctx.fillRect(bx0, 0, Math.max(0, bx1 - bx0), H);

    ctx.fillStyle = '#0f4c68';
    ctx.fillRect(bx1, 0, W, H);

    ctx.fillStyle = '#1b2433';
    ctx.fillRect(0, 0, Math.max(0, bx0), H);

    ctx.fillStyle = '#334155';
    const rw = WORLD.roadWidth * scale;
    for (const rx of NS_ROADS) {
      const [mx] = toMap(rx, 0);
      ctx.fillRect(mx - rw * 0.5, 0, rw, H);
    }
    for (const rz of EW_ROADS) {
      const [, mz] = toMap(0, rz);
      const [endX] = toMap(25, 0);
      ctx.fillRect(0, mz - rw * 0.5, endX, rw);
    }

    const [gx, gz] = toMap(missions.gas.x, missions.gas.z);
    ctx.fillStyle = '#39ffb0';
    ctx.beginPath();
    ctx.arc(gx, gz, 4.5, 0, Math.PI * 2);
    ctx.fill();

    for (const d of missions.drops) {
      const [dx, dz] = toMap(d.x, d.z);
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(dx - 3, dz - 3, 6, 6);
    }

    const [rx, rz] = toMap(missions.checkpoint.x, missions.checkpoint.z);
    ctx.strokeStyle = '#ff6b6b';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(rx, rz, 6.5, 0, Math.PI * 2);
    ctx.stroke();

    for (const a of agents) {
      if (a.state === 'DOWN') continue;
      const [ax, az] = toMap(a.x, a.z);
      if (ax < -8 || ax > W + 8 || az < -8 || az > H + 8) continue;
      ctx.fillStyle = a.role === 'POLICE' && wanted > 0 && Math.floor(performance.now() / 220) % 2 === 0
        ? '#ff3b4e'
        : a.color;
      ctx.beginPath();
      ctx.arc(ax, az, a.isVehicle ? 4.2 : 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.65)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    ctx.save();
    ctx.translate(cx, cy);
    const heading = player.currentVehicle ? player.yaw : player.yaw + Math.PI;
    ctx.rotate(-heading + Math.PI);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(5, 6);
    ctx.lineTo(0, 3);
    ctx.lineTo(-5, 6);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#0a0e17';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();
  }

  _renderAgentList(agents) {
    this.elAgentList.innerHTML = agents
      .map((a) => {
        const cls = a.state === 'PURSUIT' || a.state === 'DOWN' ? 'alert'
          : a.state === 'FLEEING' || a.state === 'PANICKING' || a.state === 'HIJACKED' ? 'flee' : '';
        const detail = a.vehicleName ? `${a.vehicleName} · ${a.speedMph} mph` : `${a.role} · ${a.dist}m`;
        return `
          <div class="agent-row" data-id="${a.id}">
            <span class="lg-dot" style="background:${a.color}"></span>
            <div>
              <div class="agent-name">${a.name}</div>
              <div class="agent-meta">${detail}</div>
            </div>
            <span class="agent-state ${cls}">${a.state}</span>
          </div>
        `;
      })
      .join('');

    this.elAgentList.querySelectorAll('.agent-row').forEach((row) => {
      row.addEventListener('click', () => {
        const id = Number(row.dataset.id);
        if (this.onAgentSelect) this.onAgentSelect(id);
      });
    });
  }
}

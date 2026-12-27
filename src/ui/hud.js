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
    this.elSpeedVig = document.getElementById('speed-vignette');
    this.elAgentPanel = document.getElementById('agent-panel');
    this.elAgentList = document.getElementById('agent-list');
    this.btnAgents = document.getElementById('btn-agents');
    this.btnCloseAgents = document.getElementById('btn-close-agents');
    this.btnTime = document.getElementById('btn-time');
    this.btnCam = document.getElementById('btn-cam');
    this.btnMute = document.getElementById('btn-mute');

    this.mapCanvas = document.getElementById('minimap-canvas');
    this.mapCtx = this.mapCanvas.getContext('2d');
    this.toastTimer = 0;
    this.panelTimer = 0;
    this.onAgentSelect = null;

    this.btnAgents.addEventListener('click', () => this.toggleAgentPanel());
    this.btnCloseAgents.addEventListener('click', () => this.elAgentPanel.classList.add('hidden'));
  }

  show() {
    this.elHud.classList.remove('hidden');
  }

  toggleAgentPanel() {
    this.elAgentPanel.classList.toggle('hidden');
  }

  toast(msg) {
    this.elToast.textContent = msg;
    this.elToast.classList.remove('hidden');
    this.toastTimer = 3.6;
  }

  update(dt, { player, cash, wanted, agents, missions, raceActive, raceCheckpointIdx, raceTimer, promptText, cameraYaw }) {
    // Cash & Wanted
    this.elCash.textContent = `$${cash.toLocaleString()}`;
    this.starNodes.forEach((s, i) => s.classList.toggle('active', i < wanted));
    this.elStars.classList.toggle('pursuit', wanted > 0);
    this.elWantedVig.classList.toggle('hidden', wanted === 0);

    // District & Vitals
    this.elDistrict.textContent = getDistrictName(player.x, player.z);
    this.elHealth.style.width = `${player.health}%`;
    this.elNitro.style.width = `${player.nitro.value}%`;

    // Speedometer & high-speed vignette
    if (player.currentVehicle) {
      this.elSpeedo.classList.remove('hidden');
      const mph = Math.round(Math.abs(player.currentVehicle.speed) * 2.237);
      this.elSpeed.textContent = mph;
      this.elGear.textContent = player.currentVehicle.getGearLabel();
      this.elVehName.textContent = player.currentVehicle.name.toUpperCase();
      this.elCarHp.style.width = `${player.currentVehicle.health}%`;
      this.elSpeedVig.style.opacity = String(Math.max(0, Math.min(0.65, (mph - 52) / 60)));
    } else {
      this.elSpeedo.classList.add('hidden');
      this.elSpeedVig.style.opacity = '0';
    }

    // Contextual Prompt
    if (promptText) {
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

    // Update Minimap Radar
    this._drawMinimap(player, agents, missions, wanted);

    // Update Agent Inspector list periodically when visible
    this.panelTimer += dt;
    if (!this.elAgentPanel.classList.contains('hidden') && this.panelTimer > 0.25) {
      this.panelTimer = 0;
      this._renderAgentList(agents);
    }
  }

  _drawMinimap(player, agents, missions, wanted) {
    const ctx = this.mapCtx;
    const W = this.mapCanvas.width;
    const H = this.mapCanvas.height;
    const scale = 0.72; // px per meter
    const cx = W * 0.5;
    const cy = H * 0.5;
    const toMap = (wx, wz) => [cx + (wx - player.x) * scale, cy + (wz - player.z) * scale];

    // Water / city background
    ctx.fillStyle = '#0e1d2e';
    ctx.fillRect(0, 0, W, H);

    // Beach sand band
    const [bx0] = toMap(WORLD.boardwalkEndX, 0);
    const [bx1] = toMap(WORLD.beachEndX, 0);
    ctx.fillStyle = '#6c6045';
    ctx.fillRect(bx0, 0, Math.max(0, bx1 - bx0), H);

    // Ocean band
    ctx.fillStyle = '#0f4c68';
    ctx.fillRect(bx1, 0, W, H);

    // City landmass
    ctx.fillStyle = '#1b2433';
    ctx.fillRect(0, 0, Math.max(0, bx0), H);

    // Roads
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

    // Gas Station wrench marker
    const [gx, gz] = toMap(missions.gas.x, missions.gas.z);
    ctx.fillStyle = '#39ffb0';
    ctx.beginPath();
    ctx.arc(gx, gz, 4.5, 0, Math.PI * 2);
    ctx.fill();

    // Cash drops
    for (const d of missions.drops) {
      const [dx, dz] = toMap(d.x, d.z);
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(dx - 3, dz - 3, 6, 6);
    }

    // Active race checkpoint beacon
    const [rx, rz] = toMap(missions.checkpoint.x, missions.checkpoint.z);
    ctx.strokeStyle = '#ff6b6b';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(rx, rz, 6.5, 0, Math.PI * 2);
    ctx.stroke();

    // All 20 AI Agent Blips!
    for (const a of agents) {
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

    // Player chevron
    ctx.save();
    ctx.translate(cx, cy);
    // Player forward vector is (sin(yaw), cos(yaw)) in world; subtract PI if on-foot soldier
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
        const cls = a.state === 'PURSUIT' || a.state === 'FOOT_CHASE' ? 'alert'
          : a.state === 'FLEEING' || a.state === 'HIJACKED' ? 'flee' : '';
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

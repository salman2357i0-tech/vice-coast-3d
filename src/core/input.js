export class InputController {
  constructor(domElement) {
    this.dom = domElement;
    this.keys = new Set();
    this.justPressed = new Set();
    this.dragging = false;
    this.leftDown = false;
    this.rightDown = false;
    this.leftJustPressed = false;
    this.rightJustPressed = false;
    this.lastX = 0;
    this.lastY = 0;
    this.camDeltaX = 0;
    this.camDeltaY = 0;
    this.wheelDelta = 0;

    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);
    domElement.addEventListener('pointerdown', this._onPointerDown);
    window.addEventListener('pointermove', this._onPointerMove);
    window.addEventListener('pointerup', this._onPointerUp);
    domElement.addEventListener('wheel', this._onWheel, { passive: true });
    domElement.addEventListener('contextmenu', this._onContextMenu);
  }

  _onContextMenu = (e) => {
    e.preventDefault();
  };

  _onKeyDown = (e) => {
    const code = e.code;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(code)) {
      e.preventDefault();
    }
    if (!this.keys.has(code)) this.justPressed.add(code);
    this.keys.add(code);
  };

  _onKeyUp = (e) => {
    this.keys.delete(e.code);
  };

  _onBlur = () => {
    this.keys.clear();
    this.dragging = false;
    this.leftDown = false;
    this.rightDown = false;
  };

  _onPointerDown = (e) => {
    if (e.button === 0) {
      this.leftDown = true;
      this.leftJustPressed = true;
    } else if (e.button === 2) {
      this.rightDown = true;
      this.rightJustPressed = true;
    }
    if (e.button === 0 || e.button === 1 || e.button === 2) {
      this.dragging = true;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
    }
  };

  _onPointerMove = (e) => {
    if (document.pointerLockElement === this.dom) {
      this.camDeltaX += e.movementX || 0;
      this.camDeltaY += e.movementY || 0;
      return;
    }
    if (!this.dragging) return;
    this.camDeltaX += e.clientX - this.lastX;
    this.camDeltaY += e.clientY - this.lastY;
    this.lastX = e.clientX;
    this.lastY = e.clientY;
  };

  _onPointerUp = (e) => {
    if (e.button === 0) this.leftDown = false;
    if (e.button === 2) this.rightDown = false;
    if (!this.leftDown && !this.rightDown) this.dragging = false;
  };

  _onWheel = (e) => {
    this.wheelDelta += Math.sign(e.deltaY);
  };

  down(code) {
    return this.keys.has(code);
  }

  consume(code) {
    if (this.justPressed.has(code)) {
      this.justPressed.delete(code);
      return true;
    }
    return false;
  }

  consumeLeftClick() {
    if (this.leftJustPressed) {
      this.leftJustPressed = false;
      return true;
    }
    return false;
  }

  consumeMouse() {
    const dx = this.camDeltaX;
    const dy = this.camDeltaY;
    const w = this.wheelDelta;
    this.camDeltaX = 0;
    this.camDeltaY = 0;
    this.wheelDelta = 0;
    return { dx, dy, wheel: w };
  }

  endFrame() {
    this.justPressed.clear();
    this.leftJustPressed = false;
    this.rightJustPressed = false;
  }

  get moveAxis() {
    const fwd = (this.down('KeyW') || this.down('ArrowUp') ? 1 : 0) - (this.down('KeyS') || this.down('ArrowDown') ? 1 : 0);
    const right = (this.down('KeyD') || this.down('ArrowRight') ? 1 : 0) - (this.down('KeyA') || this.down('ArrowLeft') ? 1 : 0);
    return { fwd, right };
  }

  dispose() {
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('blur', this._onBlur);
    window.removeEventListener('pointermove', this._onPointerMove);
    window.removeEventListener('pointerup', this._onPointerUp);
    this.dom.removeEventListener('contextmenu', this._onContextMenu);
  }
}

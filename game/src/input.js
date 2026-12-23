// Keyboard + mouse input. Arrows/WASD drive, Shift drifts, Space/E (or right
// click) uses the held item, holding the left mouse button steers the cart
// toward the pointer with the throttle open — so the game plays either way.

export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.pressed = new Set(); // edge-triggered, cleared each frame by the loop
    this.mouse = { x: 0, y: 0, down: false, clicked: false, rightClicked: false };
    this.canvas = canvas;

    window.addEventListener('keydown', (event) => {
      const key = event.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
      if (!event.repeat) this.pressed.add(key);
      this.keys.add(key);
    });
    window.addEventListener('keyup', (event) => this.keys.delete(event.key.toLowerCase()));
    window.addEventListener('blur', () => { this.keys.clear(); this.mouse.down = false; });

    canvas.addEventListener('pointermove', (event) => this.setMouse(event));
    canvas.addEventListener('pointerdown', (event) => {
      this.setMouse(event);
      if (event.button === 0) { this.mouse.down = true; this.mouse.clicked = true; }
      if (event.button === 2) this.mouse.rightClicked = true;
    });
    window.addEventListener('pointerup', (event) => {
      if (event.button === 0) this.mouse.down = false;
    });
    canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  }

  setMouse(event) {
    const rect = this.canvas.getBoundingClientRect();
    this.mouse.x = (event.clientX - rect.left) / rect.width * this.canvas.width;
    this.mouse.y = (event.clientY - rect.top) / rect.height * this.canvas.height;
  }

  get throttle() {
    return (this.keys.has('arrowup') || this.keys.has('w')) ? 1 : 0;
  }

  get brake() {
    return (this.keys.has('arrowdown') || this.keys.has('s')) ? 1 : 0;
  }

  get steer() {
    const left = this.keys.has('arrowleft') || this.keys.has('a');
    const right = this.keys.has('arrowright') || this.keys.has('d');
    return (right ? 1 : 0) - (left ? 1 : 0);
  }

  get drifting() {
    return this.keys.has('shift') || this.keys.has('x');
  }

  get useItem() {
    return this.pressed.has(' ') || this.pressed.has('e') || this.mouse.rightClicked;
  }

  wasPressed(key) { return this.pressed.has(key); }

  /** Called once per rendered frame after the game has read edge-triggered input. */
  endFrame() {
    this.pressed.clear();
    this.mouse.clicked = false;
    this.mouse.rightClicked = false;
  }
}

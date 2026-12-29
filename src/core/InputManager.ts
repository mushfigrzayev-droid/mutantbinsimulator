import type { KeyBindings } from './SettingsManager';

export type InputContext = 'gameplay' | 'menu' | 'minigame' | 'intro';

export interface InputState {
  moveX: number; // -1 left, +1 right
  moveY: number; // -1 back, +1 forward
  jumpPressed: boolean;
  jumpHeld: boolean;
  boostHeld: boolean;
  brakeHeld: boolean;
  interactPressed: boolean;
  ejectPressed: boolean;
  lidPressed: boolean;
  selfRightPressed: boolean;
  disguisePressed: boolean;
  smellPressed: boolean;
  abilityPressed: boolean;
  tauntPressed: boolean;
  cycleTimePressed: boolean;
  cycleWeatherPressed: boolean;
  inventoryPressed: boolean;
  mapPressed: boolean;
  pausePressed: boolean;
  slotSelect: number | null;
  lookDeltaX: number;
  lookDeltaY: number;
  wheelDelta: number;
}

export class InputManager {
  private keys = new Set<string>();
  private justPressed = new Set<string>();
  private bindings: KeyBindings;
  private context: InputContext = 'menu';
  private pointerLocked = false;
  private isDraggingMouse = false;
  private lookDX = 0;
  private lookDY = 0;
  private wheelDY = 0;
  private touchMoveX = 0;
  private touchMoveY = 0;
  private touchButtons = new Set<string>();
  private touchJustPressed = new Set<string>();
  private canvas: HTMLCanvasElement;

  constructor(canvas: HTMLCanvasElement, bindings: KeyBindings) {
    this.canvas = canvas;
    this.bindings = bindings;
    this.attach();
  }

  setBindings(bindings: KeyBindings): void {
    this.bindings = bindings;
  }

  setContext(ctx: InputContext): void {
    this.context = ctx;
    if (ctx !== 'gameplay' && document.pointerLockElement === this.canvas) {
      document.exitPointerLock?.();
    }
    if (ctx === 'menu') {
      this.keys.clear();
      this.touchMoveX = 0;
      this.touchMoveY = 0;
    }
  }

  getContext(): InputContext {
    return this.context;
  }

  setTouchStick(x: number, y: number): void {
    this.touchMoveX = Math.max(-1, Math.min(1, x));
    this.touchMoveY = Math.max(-1, Math.min(1, y));
  }

  addTouchLook(dx: number, dy: number): void {
    this.lookDX += dx;
    this.lookDY += dy;
  }

  triggerTouchAction(action: string, pressed: boolean): void {
    if (pressed) {
      if (!this.touchButtons.has(action)) {
        this.touchJustPressed.add(action);
      }
      this.touchButtons.add(action);
    } else {
      this.touchButtons.delete(action);
    }
  }

  requestPointerLock(): void {
    if (this.context === 'gameplay' && document.pointerLockElement !== this.canvas) {
      this.canvas.requestPointerLock?.();
    }
  }

  isPointerLocked(): boolean {
    return this.pointerLocked;
  }

  sample(): InputState {
    const b = this.bindings;
    const isGame = this.context === 'gameplay';

    let moveX = this.touchMoveX;
    let moveY = this.touchMoveY;
    if (isGame) {
      if (this.keys.has(b.right) || this.keys.has('ArrowRight')) moveX += 1;
      if (this.keys.has(b.left) || this.keys.has('ArrowLeft')) moveX -= 1;
      if (this.keys.has(b.forward) || this.keys.has('ArrowUp')) moveY += 1;
      if (this.keys.has(b.backward) || this.keys.has('ArrowDown')) moveY -= 1;
    }
    const len = Math.hypot(moveX, moveY);
    if (len > 1) {
      moveX /= len;
      moveY /= len;
    }

    let slotSelect: number | null = null;
    if (isGame) {
      for (let i = 1; i <= 5; i++) {
        if (this.justPressed.has(`Digit${i}`)) slotSelect = i - 1;
      }
    }

    const state: InputState = {
      moveX,
      moveY,
      jumpPressed: this.justPressed.has(b.jump) || this.touchJustPressed.has('jump'),
      jumpHeld: this.keys.has(b.jump) || this.touchButtons.has('jump'),
      boostHeld:
        isGame &&
        (this.keys.has(b.boost) || this.keys.has('ShiftRight') || this.touchButtons.has('boost')),
      brakeHeld:
        isGame &&
        (this.keys.has(b.brake) || this.keys.has('ControlRight') || this.touchButtons.has('brake')),
      interactPressed: isGame && (this.justPressed.has(b.interact) || this.touchJustPressed.has('interact')),
      ejectPressed: isGame && (this.justPressed.has(b.eject) || this.touchJustPressed.has('eject')),
      lidPressed: isGame && (this.justPressed.has(b.lid) || this.touchJustPressed.has('lid')),
      selfRightPressed: isGame && (this.justPressed.has(b.selfRight) || this.touchJustPressed.has('selfRight')),
      disguisePressed: isGame && (this.justPressed.has(b.disguise) || this.touchJustPressed.has('disguise')),
      smellPressed: isGame && (this.justPressed.has(b.smell) || this.touchJustPressed.has('smell')),
      abilityPressed: isGame && (this.justPressed.has(b.ability) || this.touchJustPressed.has('ability')),
      tauntPressed: isGame && this.justPressed.has('KeyH'),
      cycleTimePressed: isGame && this.justPressed.has('KeyT'),
      cycleWeatherPressed: isGame && this.justPressed.has('KeyV'),
      inventoryPressed: this.justPressed.has(b.inventory),
      mapPressed: this.justPressed.has(b.map),
      pausePressed: this.justPressed.has('Escape'),
      slotSelect,
      lookDeltaX: isGame ? this.lookDX : 0,
      lookDeltaY: isGame ? this.lookDY : 0,
      wheelDelta: isGame ? this.wheelDY : 0,
    };

    this.justPressed.clear();
    this.touchJustPressed.clear();
    this.lookDX = 0;
    this.lookDY = 0;
    this.wheelDY = 0;
    return state;
  }

  private attach(): void {
    window.addEventListener('keydown', (e) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === 'Tab' || e.code === 'Space') {
        if (this.context !== 'menu') e.preventDefault();
      }
      if (!this.keys.has(e.code)) {
        this.justPressed.add(e.code);
      }
      this.keys.add(e.code);
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    window.addEventListener('blur', () => {
      this.keys.clear();
      this.isDraggingMouse = false;
    });

    document.addEventListener('pointerlockchange', () => {
      this.pointerLocked = document.pointerLockElement === this.canvas;
    });

    this.canvas.addEventListener('mousedown', (e) => {
      if (this.context !== 'gameplay') return;
      if (e.button === 0 || e.button === 2) {
        this.isDraggingMouse = true;
      }
    });

    window.addEventListener('mouseup', () => {
      this.isDraggingMouse = false;
    });

    window.addEventListener('mousemove', (e) => {
      if (this.context !== 'gameplay') return;
      if (this.pointerLocked || this.isDraggingMouse) {
        this.lookDX += e.movementX;
        this.lookDY += e.movementY;
      }
    });

    this.canvas.addEventListener(
      'wheel',
      (e) => {
        if (this.context !== 'gameplay') return;
        e.preventDefault();
        this.wheelDY += e.deltaY;
      },
      { passive: false }
    );
  }
}

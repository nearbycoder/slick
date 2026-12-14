import { button } from "./runtime.js";

const keyPad = {
  ArrowLeft: button.left, KeyA: button.left, ArrowRight: button.right, KeyD: button.right,
  ArrowUp: button.up, KeyW: button.up, ArrowDown: button.down, KeyS: button.down,
  Space: button.jump, KeyZ: button.jump, ShiftLeft: button.run, ShiftRight: button.run,
  KeyQ: button.orbitL, KeyE: button.orbitR, KeyC: button.center
};
const node = selector => document.querySelector(selector);
const axis = n => 1001 + Math.round(Math.max(-1, Math.min(1,n || 0))*1000);
const neutral = [1001,1001];
export const padAction = { confirm:16, back:256, restart:32, swap:2048, help:4096, pause:8192 };

// Decode all standard-layout controllers, even when the first slot is empty.
// Keep the last active controller until another one sends input.
export function readPad(pad, oil) {
  if (!pad || pad.connected === false ||
      !(pad.mapping === "standard" || /xinput/i.test(pad.id))) return null;
  let mask = 0;
  for (let i=0;i<16;i++) if (pad.buttons[i]?.pressed || pad.buttons[i]?.value > .5) mask |= 1 << i;
  const axes = [0,1,2,3].map(i => axis(pad.axes[i]));
  const bits = Number(oil.gamepad_buttons(BigInt(mask), BigInt(axes[2]), BigInt(axes[3])));
  const stick = Number(oil.stick_buttons(BigInt(axes[0]),BigInt(axes[1])));
  return {index:pad.index, bits, axes: bits & 15 ? neutral : axes.slice(0,2), actions:bits | stick};
}

// Each pointer/key owns a mask. Releasing one device cannot cancel another.
export class Controls {
  active = new Map();
  drag = null;
  stick = null;
  axes = neutral;
  tap = 0;
  dx = 0;
  dy = 0;
  pad = -1;
  padAxes = neutral;
  previous = new Map();
  connected = false;
  layout = "auto";
  constructor({onAction, onPad, running, spatial, onChange, oil}) {
    Object.assign(this, {onAction, onPad, running, spatial, onChange, oil});
    this.device = matchMedia("(pointer:coarse)").matches || navigator.maxTouchPoints > 0 ? "touch" : "keyboard";
    try {
      const prev = localStorage.getItem("slick-layout");
      if (["auto","keyboard","touch","gamepad"].includes(prev)) this.layout = prev;
    } catch {}
    window.addEventListener("keydown", e => {
      if (e.metaKey || e.altKey || e.ctrlKey || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
      if (e.code === "Space" && e.target.matches("button:focus-visible")) return;
      this.use("keyboard");
      const bit = keyPad[e.code];
      if (bit && running()) {
        e.preventDefault();
        const action = !spatial() && bit === button.up ? button.jump : bit;
        if (!e.repeat) this.press(e.code, action);
      } else if (!e.repeat && onAction(e.code)) e.preventDefault();
    });
    window.addEventListener("keyup", e => this.active.delete(e.code));
    window.addEventListener("pointerdown", e => {
      if (!e.target.closest("#pad-guide")) this.use(e.pointerType === "touch" ? "touch" : "keyboard");
    },{capture:true});
    this.touchControls();
    for (const id of ["#scene","#world"]) this.pointerControls(node(id));
  }
  get prompts() { return this.layout === "auto" ? this.device : this.layout; }
  get touch() { return this.prompts === "touch"; }
  use(device) {
    if (this.device !== device) {
      this.device = device;
      this.onChange();
    }
  }
  setLayout(value) {
    this.layout = value;
    try { localStorage.setItem("slick-layout", value); } catch {}
    this.onChange();
  }
  touchControls() {
    for (const key of document.querySelectorAll("[data-action]")) {
      key.addEventListener("pointerdown", e => {
        if (!this.running()) return;
        e.preventDefault();
        key.setPointerCapture(e.pointerId);
        key.dataset.down = true;
        this.press(e.pointerId, button[key.dataset.action]);
      });
      key.addEventListener("lostpointercapture", e => {
        this.active.delete(e.pointerId);
        key.dataset.down = false;
      });
    }
    const stick = node("#stick");
    const stickMove = e => {
      if (this.stick !== e.pointerId) return;
      const r = stick.getBoundingClientRect();
      const x = e.clientX - r.left - r.width/2, y = e.clientY - r.top - r.height/2;
      const factor = 1 / Math.max(r.width*.32, Math.hypot(x,y));
      node("#knob").style.transform = `translate(${x*factor*r.width*.32}px,${y*factor*r.width*.32}px)`;
      this.axes = [axis(x*factor), axis(y*factor)];
    };
    stick.addEventListener("pointerdown", e => {
      if (this.stick !== null || !this.running()) return;
      this.stick = e.pointerId;
      stick.setPointerCapture(e.pointerId);
      stickMove(e);
    });
    stick.addEventListener("pointermove", stickMove);
    stick.addEventListener("lostpointercapture", () => {
      this.stick = null;
      this.axes = neutral;
      node("#knob").style.transform = "";
    });
  }
  pointerControls(canvas) {
    canvas.addEventListener("contextmenu", e => e.preventDefault());
    canvas.addEventListener("pointerdown", e => {
      if (!this.running()) return;
      e.preventDefault();
      const mouse = e.pointerType !== "touch";
      canvas.setPointerCapture(e.pointerId);
      if (mouse && e.button === 0) this.press(e.pointerId,button.jump);
      else if (mouse && e.button === 1) this.press(e.pointerId,button.run);
      else if (this.spatial() && !this.drag) {
        this.drag = {id: e.pointerId, x: e.clientX, y: e.clientY};
      }
    });
    canvas.addEventListener("pointermove", e => {
      if (this.drag?.id !== e.pointerId) return;
      this.dx += (this.drag.x - e.clientX)*.29;
      this.dy += (e.clientY - this.drag.y)*.18;
      this.drag.x = e.clientX;
      this.drag.y = e.clientY;
    });
    canvas.addEventListener("lostpointercapture", e => {
      if (this.drag?.id === e.pointerId) this.drag = null;
      this.active.delete(e.pointerId);
    });
    canvas.addEventListener("wheel", e => {
      if (!this.running() || !this.spatial()) return;
      e.preventDefault();
      this.use("keyboard");
      this.dy += Math.max(-6,Math.min(6,e.deltaY * .09));
    }, {passive:false});
  }
  press(id, bits) {
    this.tap |= bits & ~(this.active.get(id) || 0);
    this.active.set(id, bits);
  }
  poll() {
    let pads;
    try { pads = navigator.getGamepads?.() || []; } catch { pads = []; }
    let current, fresh, connected = false;
    const old = this.previous;
    const next = new Map();
    for (const gamepad of pads) {
      const p = readPad(gamepad,this.oil);
      if (!p) continue;
      connected = true;
      if (p.index === this.pad) current = p;
      if (p.actions & ~(old.get(p.index) || 0)) fresh = p;
      next.set(p.index, p.actions);
    }
    this.previous = next;
    if (connected !== this.connected) {
      this.connected = connected;
      this.onChange();
    }
    if (!current && this.pad !== -1) {
      this.pad = -1;
      this.padAxes = neutral;
      this.active.delete("gamepad");
      if (this.device === "gamepad" && !fresh) {
        this.use(matchMedia("(pointer:coarse)").matches ? "touch" : "keyboard");
        this.onAction("ControllerDisconnected");
      }
    }
    if (fresh) {
      this.pad = fresh.index;
      this.use("gamepad");
      current = fresh;
    }
    if (!current) return;
    const edges = current.actions & ~(old.get(current.index) || 0);
    if (edges && this.onPad(edges)) return;
    if (!this.running()) return;
    this.padAxes = current.axes;
    this.press("gamepad", current.bits & 2047);
  }
  sample() {
    let mask = 0;
    this.active.forEach(bits => mask |= bits);
    const pressed = this.tap;
    this.tap = 0;
    const dx = Math.trunc(this.dx), dy = Math.trunc(this.dy);
    this.dx -= dx;
    this.dy -= dy;
    const axes = mask & 15 ? neutral : this.stick === null ? this.padAxes : this.axes;
    return [mask, pressed, ((dx%360)+360)%360, dy, ...axes];
  }
  clear() {
    this.active.clear();
    this.tap = this.dx = this.dy = 0;
    this.stick = this.drag = null;
    this.axes = this.padAxes = neutral;
    node("#knob").style.transform = "";
    document.querySelectorAll("[data-down]").forEach(el => el.dataset.down = false);
  }
}

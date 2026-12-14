import { field } from "./runtime.js";
const rad = Math.PI / 180;

export class CanvasRenderer {
  constructor(canvas, art) {
    this.canvas = canvas;
    this.art = art;
    this.ctx = canvas.getContext("2d");
    this.bounds = new Map();
  }
  render(oil, view) {
    const ctx = this.ctx;
    const {width, height} = this.canvas;
    const x = view?.x ?? oil.read(field.eye);
    const y = view?.y ?? oil.read(field.eye + 1);
    const size = view?.height ?? oil.read(field.height);
    const scale = height / size;
    ctx.resetTransform();
    ctx.clearRect(0, 0, width, height);
    ctx.setTransform(scale, 0, 0, scale, width/2 - x*scale, height/2 + y*scale);
    ctx.imageSmoothingEnabled = true;
    const bounds = this.bounds;
    bounds.clear();
    const parents = [];
    let object = 0;
    oil.commands((kind, px, py, z, w, h, d, pitch, yaw, angle, paint, alpha) => {
      if (kind === 1) {
        ctx.restore();
        object = parents.pop();
        return;
      }
      ctx.save();
      ctx.translate(px, -py);
      if (angle) ctx.rotate(-angle * rad);
      if (alpha !== 1000) ctx.globalAlpha *= alpha / 1000;
      if (kind === 0 || kind === 2) {
        parents.push(object);
        if (kind === 0) {
          ctx.scale(w/1000, h/1000);
          if (paint > 0) object = paint;
        } else {
          ctx.beginPath();
          ctx.roundRect(-w/2, -h/2, w, h, d);
          ctx.clip();
          ctx.translate(-px, py);
        }
        return;
      }
      if (kind >= 100 || kind===32) {
        const img = kind===32 ? this.files?.get(paint)?.image : this.art.get(kind);
        if (!img) throw new Error("Missing sprite " + kind);
        ctx.drawImage(img, -w/2, -h/2, w, h);
      } else {
        ctx.fillStyle = "#" + paint.toString(16).padStart(6, "0");
        if (kind === 4) {
          ctx.beginPath();
          ctx.ellipse(0, 0, w/2, h/2, 0, 0, Math.PI*2);
          ctx.fill();
        } else ctx.fillRect(-w/2, -h/2, w, h);
      }
      if (object) {
        const {a,b,c,d,e,f} = ctx.getTransform();
        const dx = (Math.abs(a*w) + Math.abs(c*h)) / 2;
        const dy = (Math.abs(b*w) + Math.abs(d*h)) / 2;
        const r = bounds.get(object) || [Infinity, Infinity, -Infinity, -Infinity];
        r[0] = Math.min(r[0], e-dx); r[1] = Math.min(r[1], f-dy);
        r[2] = Math.max(r[2], e+dx); r[3] = Math.max(r[3], f+dy);
        bounds.set(object, r);
      }
      ctx.restore();
    });
    if (parents.length !== 0) throw new Error("Unbalanced Oil draw list");
  }
}

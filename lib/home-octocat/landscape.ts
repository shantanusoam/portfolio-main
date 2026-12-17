import { Aurora } from "./aurora";
import { clamp, type HomeOctocatMotion } from "./motion";
import type { Pal } from "./pals";
import { Discoveries } from "./discoveries";

type Paint = CanvasRenderingContext2D;
const tau = Math.PI * 2;
const ink = { Mochi: "#ffb4cf", Pip: "#ff985c", Volt: "#ffe17c", Luma: "#c2a3ff" };
function seed(n: number) {
  const x = Math.sin(48.13 * n + 26.47) * 18635;
  return x - Math.floor(x);
}

function oval(c: Paint, x: number, y: number, rx: number, ry: number, color: string, angle = 0) {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, rx, ry, angle, 0, tau);
  c.fill();
}

function light(c: Paint, x: number, y: number, radius: number, color: string) {
  const g = c.createRadialGradient(x, y, 0, x, y, radius);
  g.addColorStop(0, color);
  g.addColorStop(1, color.slice(0,7) + "00");
  c.fillStyle = g;
  c.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

const points = [[.22,-.22],[1,0],[.22,.22],[0,1.35],[-.22,.22],[-1,0],[-.22,-.22]];
function sparkle(c: Paint, x: number, y: number, r: number, color: string) {
  c.beginPath();
  c.moveTo(x, y - r * 1.35);
  for (const [dx, dy] of points)
    c.lineTo(x + r * dx, y + r * dy);
  c.fillStyle = color;
  c.fill();
}

// Bake the ridges once per resize. The near forest and distant peaks travel
// different distances as the camera lifts, without moving the collision field.
function ridge(w: number, h: number, near: boolean) {
  const tile = document.createElement("canvas");
  tile.width = Math.ceil(w);
  tile.height = Math.ceil(h * .52);
  const c = tile.getContext("2d")!;
  const rand = (i: number) => seed(i + (near ? 103 : 71));
  const edge = (u: number) => 1 - Math.abs(u - .5) * 2;
  const height = (u: number) => h * ((near ? .215 : .06) + .16 * edge(u) +
    .054 * Math.sin(16 * u + (near ? 2 : 0)) + .026 * Math.sin(29 * u));
  const n = Math.max(24, Math.floor(w / 42));
  const y = (i: number) => height(i / n) + h * .056 * rand(i);
  const gradient = c.createLinearGradient(0, 0, 0, tile.height);
  gradient.addColorStop(0, near ? "#143055" : "#365d8b");
  gradient.addColorStop(1, near ? "#060e20" : "#101a3b");
  c.fillStyle = gradient;
  c.beginPath();
  c.moveTo(0, tile.height);
  for (let i = 0; i <= n; i++) c.lineTo(i*w/n, y(i));
  c.lineTo(w, tile.height);
  c.fill();
  for (let i = 0; i < n; i++) {
    const x = i*w/n, dx = w/n;
    const a = y(i), b = y(i+1);
    if (!near) {
      c.beginPath();
      c.moveTo(x,a);
      c.lineTo(x+dx,b);
      c.lineTo(x+dx*.62, b+22);
      c.lineTo(x-dx*.3, a+95*rand(i+25));
      c.fillStyle = a < b ? "#97e5ff23" : "#09172b3a";
      c.fill();
      continue;
    }
    for (let j = 0; j < 9; j++) {
      const px = x+dx*j/9, py = a+(b-a)*j/9+3;
      const size = (6+rand(i*9+j)**3*52) * (1-.65*edge(px/w));
      c.fillStyle = "#0b1b33";
      c.beginPath();
      c.moveTo(px, py-size);
      for (const d of [1,-1]) {
        if (d === -1) c.moveTo(px, py-size);
        for (let k = 1; k <= 3; k++) {
          c.lineTo(px+d*(.04*k+.036)*size,py-size*(1-k/3));
          c.lineTo(px+d*.03*k*size,py-size*(1-k/3));
        }
        c.lineTo(px,py+1);
      }
      c.fill();
    }
  }
  return tile;
}

function planet(c: Paint, x: number, y: number, r: number, t: number, eclipse: boolean, knock: number) {
  c.save();
  c.translate(x,y);
  c.rotate(-.34);
  c.scale(r, r);
  const glow = eclipse ? "#ff763e" : "#ffe5a4";
  light(c,0,0,3.5,glow + "39");
  light(c,0,0,1.6,glow + (eclipse ? "dd" : "65"));
  const ring = (front: boolean) => {
    for (const k of [1.87, 2.03, 2.17]) {
      c.beginPath();
      c.ellipse(0, 0, k, k * .185, 0, front ? 0 : Math.PI, front ? Math.PI : tau);
      c.strokeStyle = glow + (k === 1.87 ? "b8" : "68");
      c.lineWidth = k === 1.87 ? .043 : .014;
      c.stroke();
    }
  };
  ring(false);
  oval(c, 0, 0, 1.016, 1.016, eclipse ? "#ffbe62" : "#fff1bf");
  if (eclipse) {
    oval(c,-.018,-.012,.955,.955,"#221e3d");
    sparkle(c,.71,.68,.35,"#fff0a3");
  } else {
    oval(c,.32,-.18,.91,.91,"#2b3a6c");
    oval(c,.24,-.18,.89,.89,"#32447b");
    for (const [u,v,s] of [[-.78,.07,.073],[-.5,.66,.105],[-.79,.28,.041]])
      oval(c,u,v,s,s,"#f5b77a83");
    sparkle(c,.2,-.21,.23 + .025*Math.sin(t*2),"#fff7d4");
  }
  ring(true);
  const phase = t*.49+2.6;
  oval(c,2.17*Math.cos(phase),.4*Math.sin(phase),.08,.08,"#fff8db");
  if (knock < 1) {
    c.globalAlpha = 1-knock;
    c.beginPath();
    c.arc(0,0,1+knock*1.7,0,tau);
    c.lineWidth = .06;
    c.strokeStyle = "#fff4d3";
    c.stroke();
  }
  c.restore();
}

function streak(c: Paint, x: number, y: number, size: number, color: string) {
  const grad = c.createLinearGradient(x,y,x+size,y-size*.46);
  grad.addColorStop(0,color);
  grad.addColorStop(1,"#b6eaff00");
  c.strokeStyle = grad;
  c.lineWidth = 1.6;
  c.beginPath();
  c.moveTo(x,y);
  c.lineTo(x+size,y-size*.46);
  c.stroke();
  sparkle(c,x,y,3.5,"#fffdde");
}

// A damped head follows the climber. Each spine joint can turn independently,
// but cannot stretch farther than its segment when the player double-jumps.
class Nori {
  private spine = Array.from({length: 13}, () => ({ x: 0, y: 0 }));
  private last = -1;
  private direction = 1;

  draw(c: Paint, m: HomeOctocatMotion, t: number) {
    const head = this.spine[0];
    const dt = Math.max(0, t-this.last);
    const snap = this.last < 0 || dt > .18 || m.reducedMotion;
    this.last = t;
    if (Math.abs(m.vx) > 25) this.direction = Math.sign(m.vx);
    const d = this.direction;
    const targetX = clamp(m.screenX - d*64, 26, m.width-26);
    const targetY = m.screenY-61+7*Math.sin(t*3.2);
    const gain = snap ? 1 : 1-Math.exp(-8*dt);
    head.x += (targetX-head.x)*gain;
    head.y += (targetY-head.y)*gain;
    const scale = m.width < 480 ? .78 : 1;
    const main = m.lanterns > 0 ? "#ffcb73" : "#77f1d1";
    const fin = m.lanterns > 0 ? "#fe7951" : "#348baf";
    c.save();
    for (let i=1; i<this.spine.length; i++) {
      const a = this.spine[i-1], b = this.spine[i];
      const angle = Math.sin(t*5-i*.68)*.63;
      const k = snap ? 1 : 1-Math.exp(-14*dt);
      b.x += (a.x - d*scale*5*Math.cos(angle) - b.x)*k;
      b.y += (a.y + scale*5*Math.sin(angle) - b.y)*k;
      const f = Math.min(1, 5.1*scale / Math.max(.01,Math.hypot(a.x-b.x,a.y-b.y)));
      b.x = a.x+(b.x-a.x)*f;
      b.y = a.y+(b.y-a.y)*f;
    }
    const tail = this.spine[this.spine.length-1];
    light(c, tail.x,tail.y,15,"#ff9b5577");
    sparkle(c,tail.x,tail.y,4,"#ffe295");
    for (let i=this.spine.length-2; i>0; i--) {
      const v = this.spine[i], r = scale*(7-i*.49);
      if (i%2) oval(c,v.x,v.y-r,2,4,fin,-d*.6);
      oval(c,v.x,v.y,r,r,fin);
      oval(c,v.x,v.y+1,r*.84,r*.75,main);
    }
    c.translate(head.x,head.y);
    c.scale(scale*d,scale);
    c.rotate(clamp((targetY-head.y)*.011,-.53,.53));
    c.save();
    c.translate(-11,-2);
    c.rotate(.30+Math.sin(t*10)*.65);
    c.fillStyle = "#d2fff3";
    c.beginPath();
    c.moveTo(0,2);
    c.quadraticCurveTo(-17,-1,-19,-19);
    c.quadraticCurveTo(-4,-17,0,2);
    c.fill();
    c.restore();
    oval(c,-6,-9,2.3,8,"#ffe8ad",-.62);
    oval(c,1,-9,2,6,"#ffe8ad",-.42);
    oval(c,-8,-4,6,4,fin,.37);
    oval(c,0,0,11,10,main);
    oval(c,6,4,8,5,"#ffefd1");
    const blink = t > 0 && t%3.6 > 3.48;
    oval(c,3,-2,2.35,blink ? .5 : 3.2,"#121b38");
    if (!blink) oval(c,3.7,-3,.85,.85,"white");
    oval(c,-2,2,2.5,1.25,"#ff9581");
    oval(c,11,3,.9,.9,"#483153");
    c.restore();
    if (!m.reducedMotion) {
      for (let i=0; i<5; i++) {
        const a = (t*1.6+i*.2)%1;
        c.globalAlpha = 1-a;
        sparkle(c,head.x+d*(12+34*a),head.y-3+Math.sin(i*4)*a*13,2,"#ffda90");
      }
      c.globalAlpha = 1;
    }
  }
}

export class Landscape {
  private aurora = new Aurora();
  private nori = new Nori();
  private ridges: HTMLCanvasElement[] = [];
  private flare = { x: 0, y: 0, at: -5 };
  private knocked = -5;
  private shower = -5;
  private eclipse = 0;
  private last = 0;
  pal: Pal = "Mochi";
  readonly book: Discoveries;
  constructor(notify: (message: string) => void) {
    this.book = new Discoveries(notify);
  }

  reset() {
    this.shower = this.flare.at = this.knocked = -5;
    this.book.reset(this.pal);
    this.nori = new Nori();
  }

  resize() {
    this.ridges = [];
  }

  knock(m: HomeOctocatMotion) {
    this.knocked = m.time;
    this.book.knock(performance.now());
  }

  draw(c: Paint, m: HomeOctocatMotion, camera: number) {
    const {width:w, height:h} = m;
    if (!w || !h) return;
    const still = m.reducedMotion;
    const t = still ? 0 : m.time;
    if (still) this.flare.at = this.shower = this.knocked = -5;
    const change = still ? 1 : 1-Math.exp(-4*Math.max(0,t-this.last));
    this.last = t;
    this.eclipse += (Number(this.book.eclipse)-this.eclipse)*change;
    for (const event of m.events) {
      if (event === "chain" || event === "lantern") {
        if (!still) this.shower = t;
        if (event === "chain") this.book.meteor();
      }
      if (!still && ["boost","extra","star","chain","lantern","stomp"].includes(event))
        this.flare = {x: m.x, y: m.y-8, at: t};
    }
    const age = t-this.flare.at;
    const px = m.fieldLeft+this.flare.x, py = this.flare.y+camera;
    if (still || !this.aurora.draw(c,w,h,t,this.eclipse,camera/1000,px,py,age)) {
      const sky = c.createLinearGradient(0,0,0,h);
      sky.addColorStop(0, "#0b1336");
      sky.addColorStop(.46, this.book.eclipse ? "#603369" : "#263b73");
      sky.addColorStop(.8, this.book.eclipse ? "#ea8763" : "#458bae");
      sky.addColorStop(1, "#172348");
      c.fillStyle = sky;
      c.fillRect(0,0,w,h);
      light(c,w*.18,h*.36,h*.46,this.book.eclipse ? "#fd867751" : "#46e9ce55");
    }
    c.save();
    for (let i=0, n=Math.min(350, w*h/3100); i<n; i++) {
      const x = seed(i+935)*w, y = (seed(i)*h + (still ? 0 : camera*(.038+.024*(i%3))))%h;
      if (y > h*.78) continue;
      c.globalAlpha = (.48+.28*Math.sin(t*(.8+seed(i))+i))*(1-y/h);
      if (i%13) oval(c,x,y,.6+i%3*.29,.6+i%3*.29,"#e4f8ff");
      else sparkle(c,x,y,2+1.7*seed(i+21),"#fff4c9");
    }
    c.globalAlpha = 1;
    if (!still) {
      const rain = t-this.shower;
      const u = (t%8)/1.65;
      if (u < 1) streak(c,w*(.78-u*.68),h*(.06+u*.31),110,"#bcfff9");
      if (rain < 3.3) for (let i=0; i<16; i++) {
        const f = (rain-i*.118)/1.4;
        if (f<0 || f>1) continue;
        c.globalAlpha = Math.sin(f*Math.PI)*.9;
        streak(c, (seed(i+42)+.32-f*.52)*w, (seed(i+51)*.49+f*.34)*h, 45+seed(i)*110, ink[this.pal]);
      }
      c.globalAlpha = 1;
    }
    planet(c,.81*w,Math.max(113,.24*h),clamp(Math.min(w,h)*.067,23,64),t,
      this.book.eclipse,still ? 1 : (t-this.knocked)*1.8);
    if (!this.ridges.length) this.ridges = [ridge(w,h,false),ridge(w,h,true)];
    for (let i=0; i<2; i++) {
      const scroll = still ? 0 : (1-Math.exp(-camera/2300))*(.12+i*.092);
      c.drawImage(this.ridges[i],0,Math.floor(h*(.48+scroll)));
    }
    c.restore();
  }

  accents(c: Paint, m: HomeOctocatMotion, camera: number) {
    if (m.phase === "over" || m.recovering) return;
    const t = m.reducedMotion ? 0 : m.time;
    if (this.book.dragon) this.nori.draw(c,m,t);
    if (m.reducedMotion) return;
    c.save();
    c.translate(m.fieldLeft,camera);
    const age = t-this.flare.at;
    if (age >= 0 && age < .64) {
      const k = age/.64;
      c.globalAlpha = (1-k)**2;
      c.strokeStyle = ink[this.pal];
      c.lineWidth = 3-k*2;
      c.beginPath();
      c.ellipse(this.flare.x,this.flare.y,16+68*k,4+21*k,0,0,tau);
      c.stroke();
      for (let i=0; i<10; i++) {
        const a = i*tau/10;
        sparkle(c,this.flare.x+Math.cos(a)*k*74,this.flare.y+Math.sin(a)*k*46,4,"#ffefb0");
      }
    }
    c.globalAlpha = 1;
    c.lineCap = "round";
    const path = m.flowTrail;
    for (let i=1; i<path.length; i++) {
      const a=path[i-1], b=path[i], k=a.life/.32;
      const r = 3.4*k;
      c.globalAlpha = k*.78;
      const dx = Math.sin(t*8+i*1.35)*(1-k)*14;
      if (this.pal === "Volt") {
        c.strokeStyle = "#ffdb73";
        c.lineWidth = 2.4*k;
        c.beginPath();
        c.moveTo(a.x,a.y);
        c.lineTo((a.x+b.x)/2+(i%2 ? 1:-1)*6, (a.y+b.y)/2);
        c.lineTo(b.x,b.y);
        c.stroke();
      } else if (this.pal === "Pip") {
        oval(c,a.x+dx,a.y,r,2*r,ink.Pip,t*4-i);
        oval(c,a.x+dx,a.y,r*.56,r,"#ffe08d",t*4-i);
      } else if (this.pal === "Luma") {
        for (const d of [-1,1]) sparkle(c,a.x+d*(8+dx),a.y,r+1,d===1 ? ink.Luma : "#83fff0");
      } else {
        oval(c,a.x+dx,a.y,r*1.3,r*1.3,ink.Mochi);
        oval(c,a.x+dx-1,a.y-1,r*.65,r*.65,"#ffe7d5");
      }
      if (m.chain>=3 || m.boostTime>0) {
        c.strokeStyle = "#fff0c7";
        c.lineWidth = 5*k;
        c.beginPath();
        c.moveTo(a.x,a.y);
        c.lineTo(b.x,b.y);
        c.stroke();
      }
    }
    c.restore();
  }

  destroy() {
    this.ridges = [];
    this.aurora.destroy();
  }
}

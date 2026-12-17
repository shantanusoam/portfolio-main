import type { HomeOctocatMotion } from "./motion";
import { mochiPose } from "./pose";

export type Pal = "Mochi" | "Pip" | "Volt" | "Luma";

// Draw in local foot space. The shared pose keeps contact points identical
// across rigs, including while the camera is catching up after a boost.
export function drawPal(c: CanvasRenderingContext2D, m: HomeOctocatMotion, name: Pal) {
  const p = mochiPose(m);
  const t = m.reducedMotion ? 0 : m.time;
  const wind = m.reducedMotion ? 0 : Math.tanh(m.vx / 180);
  const fall = m.reducedMotion ? 0 : Math.tanh(m.vy / 430);
  const ink = "#192338", milk = "#fff4d7", mint = "#83ffdf";
  const fox = name === "Pip", bot = name === "Volt";
  const coat = fox ? "#ff8642" : bot ? "#ffc851" : "#a192ff";
  function oval(x:number,y:number,w:number,h:number,color:string,a=0) {
    c.fillStyle=color;
    c.beginPath();
    c.ellipse(x,y,w,h,a,0,Math.PI*2);
    c.fill();
  }
  function shape(color:string,...points:number[]) {
    c.fillStyle=color;
    c.beginPath();
    for(let i=0;i<points.length;i+=2) c.lineTo(points[i],points[i+1]);
    c.fill();
  }
  function line(color:string,width:number,...points:number[]) {
    c.strokeStyle=color;
    c.lineWidth=width;
    c.beginPath();
    for(let i=0;i<points.length;i+=2) c.lineTo(points[i],points[i+1]);
    c.stroke();
  }
  c.save();
  c.globalAlpha=p.opacity;
  c.lineCap=c.lineJoin="round";
  if(fox) {
    c.save();
    c.translate(0,-16);
    c.scale(p.facing<0?-1:1,1);
    c.rotate(.22*Math.sin(t*4)+fall*.52-Math.abs(wind)*.32);
    shape("#ef562c",0,1,-20,-15,-46,-24,-39,-4,-24,5,-8,6);
    shape(milk,-46,-24,-28,-18,-33,-13,-26,-10,-39,-4);
    c.restore();
  }
  p.feet.forEach((f,i)=>{
    const {hip,knee}=p.legs[i];
    line(bot?ink:coat,7,hip.x,hip.y,knee.x,knee.y,f.x,f.y);
    oval(f.x,f.y,7,4,bot?mint:fox?ink:milk,f.angle);
  });
  c.translate(0,-30-p.bob);
  c.rotate(p.tilt);
  c.scale(p.sx,p.sy);
  for(const side of [-1,1]){
    const i=side===1?1:0;
    c.save();
    c.translate(side*14,7);
    c.rotate(-p.arms[i]-side*(.5+Math.abs(fall)));
    line(bot?ink:coat,6,0,0,0,11);
    oval(0,12,4,5,bot?coat:milk);
    c.restore();
  }
  oval(0,9,15,13,coat);
  oval(0,11,9,9,bot?ink:milk);
  if(bot){
    const ax=-wind*10+Math.sin(t*5)*2;
    line(ink,3,0,-22,ax,-37);
    oval(ax,-37,5,5,mint);
    oval(ax,-37,9,9,"#83ffdf33");
    for(const s of [-1,1]) oval(s*22,-8,5,9,"#ff7957");
    c.fillStyle=coat;
    c.beginPath();
    c.roundRect(-22,-26,44,34,10);
    c.fill();
    c.fillStyle=ink;
    c.beginPath();
    c.roundRect(-18,-21,36,24,8);
    c.fill();
    line(mint,3,-4,12,0,15,5,10);
  } else if(fox){
    for(const s of [-1,1]){
      c.save();
      c.translate(s*13,-18);
      c.rotate(p.ears[s===1?1:0]);
      shape(coat,-10,4,0,-22,10,4);
      shape("#913744",-5,1,0,-15,5,1);
      c.restore();
    }
    oval(0,-9,22,17,coat);
    shape(milk,-25,-6,-10,-4,0,1,10,-4,25,-6,14,5,0,9,-14,5);
    oval(p.look,0,3,2,ink);
    line("#167c78",5,-12,6,0,9,12,6);
  } else {
    // Wing opening follows descent. Flight beats stop in reduced motion.
    for(const s of [-1,1]){
      c.save();
      c.translate(s*12,0);
      c.scale(s,1);
      c.rotate(-.45+Math.sin(t*(m.grounded?3:17))*.36-fall*.35);
      oval(12,8,15,9,"#7467db",.42);
      oval(14,-6,21,11,"#f2cfff",-.42);
      oval(21,-9,6,6,"#b474ce");
      oval(21,-9,3,3,milk);
      c.restore();
      line(milk,2,s*6,-22,s*14-wind*5,-34);
      oval(s*14-wind*5,-34,3,3,mint);
    }
    oval(0,-8,19,18,coat);
    oval(0,-7,16,13,ink);
    oval(0,14,6,6,mint);
    oval(0,14,11+Math.sin(t*4),11,"#83ffdf44");
  }
  for(const s of [-1,1]){
    const x=s*8+p.look, y=-9+p.lookY;
    oval(x,y,3,Math.max(.6,5*p.eyes[s===1?1:0]),fox?ink:mint);
    if(fox && p.blink>.6) oval(x+.8,y-2,1,1,milk);
    if(!bot) oval(s*13,-4,3,1.6,"#ff908e");
  }
  if(p.mouthOpen) oval(0,fox?4:-3,2,2,fox?ink:milk);
  if(p.heart>0){
    c.translate(14,-43-p.heartRise);
    c.scale(p.heart,p.heart);
    shape("#ff5172",0,7,-8,-1,-6,-6,-3,-6,0,-3,3,-6,6,-6,8,-1);
  }
  c.restore();
}

import type { Pal } from "./pals";

export type Discovery = "dragon" | "eclipse" | "meteor";
const bits = { dragon: 1, eclipse: 2, meteor: 4 };
const saveKey = "portfolio:sky-climbers:discoveries-v1";

export class Discoveries {
  private found = 0;
  private picked = new Set<Pal>();
  private taps = 0;
  private last = -Infinity;
  dragon = false;
  eclipse = false;

  constructor(private notify: (message: string) => void) {
    try {
      this.found = Number(localStorage.getItem(saveKey)) & 7;
    } catch { /* Private browsing can disable storage. */ }
    this.dragon = this.has("dragon");
  }

  has(key: Discovery) {
    return !!(this.found & bits[key]);
  }

  get count() {
    return Number(this.has("dragon")) + Number(this.has("eclipse")) + Number(this.has("meteor"));
  }

  private mark(key: Discovery) {
    this.found |= bits[key];
    try {
      localStorage.setItem(saveKey, String(this.found));
    } catch { /* Discoveries still work in memory. */ }
  }

  get hint() {
    if (!this.has("dragon")) return "The moon answers three knocks.";
    if (!this.has("eclipse")) return "Try all four climbers before you fly.";
    if (!this.has("meteor")) return "Link three new landings to call a meteor shower.";
    return "All secrets found. Knock three times to call or dismiss your dragon.";
  }

  reset(pal: Pal) {
    this.picked.clear();
    this.picked.add(pal);
    this.taps = 0;
  }

  choose(pal: Pal) {
    this.picked.add(pal);
    if (this.picked.size !== 4) return;
    this.picked.clear();
    this.picked.add(pal);
    this.eclipse = !this.eclipse;
    this.mark("eclipse");
    this.notify(this.eclipse ? "All four aboard · Solar eclipse" : "Moonlight restored");
  }

  knock(now: number) {
    if (now - this.last > 1800) this.taps = 0;
    this.last = now;
    if (++this.taps < 3) {
      this.notify(this.taps === 1 ? "The moon stirs… two more knocks." : "One more knock…");
      return;
    }
    this.taps = 0;
    this.dragon = !this.dragon;
    this.mark("dragon");
    this.notify(this.dragon ? "Nori, the sky dragon, is following you!" : "Nori is sleeping on the moon.");
  }

  meteor() {
    if (this.has("meteor")) return;
    this.mark("meteor");
    this.notify("Three linked landings · Meteor shower");
  }
}

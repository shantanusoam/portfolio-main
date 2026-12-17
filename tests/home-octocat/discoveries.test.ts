import { test } from "node:test";
import assert from "node:assert/strict";
import { Discoveries } from "../../lib/home-octocat/discoveries";
import { HomeOctocatMotion } from "../../lib/home-octocat/motion";
import { Aurora } from "../../lib/home-octocat/aurora";

test("a slow first knock expires and three fresh knocks toggle the dragon", () => {
  const book = new Discoveries(() => undefined);
  book.dragon = false;
  book.knock(0);
  book.knock(2000);
  book.knock(2300);
  assert.equal(book.dragon, false);
  book.knock(2600);
  assert.equal(book.dragon, true);
  book.knock(2800);
  book.knock(3000);
  book.knock(3300);
  assert.equal(book.dragon, false);
  assert.ok(book.has("dragon"));
});

test("duplicate picks cannot unlock an eclipse and partial codes reset", () => {
  const book = new Discoveries(() => undefined);
  book.reset("Mochi");
  book.choose("Pip");
  book.reset("Mochi");
  book.choose("Volt");
  book.choose("Volt");
  book.choose("Luma");
  assert.equal(book.eclipse, false);
  book.choose("Pip");
  assert.equal(book.eclipse, true);
  book.meteor();
  book.meteor();
  assert.ok(book.has("meteor"));
  assert.ok(book.has("eclipse"));
});

test("ordinary jumps leave a bounded trail without changing jump physics", () => {
  const run = (still: boolean) => {
    const m = new HomeOctocatMotion();
    m.setLayout([], 400, 800, 0);
    m.reducedMotion = still;
    m.play();
    m.begin();
    m.jump();
    let peak = 0;
    for (let frame = 0; frame < 240; frame++) {
      m.update(1/120);
      peak = Math.max(peak, m.flowTrail.length);
    }
    assert.equal(m.flowTrail.length, 0);
    return { peak, y: m.y, height: m.heightMetres };
  };
  const a = run(false), b = run(true);
  assert.ok(a.peak > 0 && a.peak <= 20);
  assert.equal(b.peak, 0);
  assert.equal(a.height, b.height);
  assert.equal(a.y, b.y);
});

test("sky can run without browser GPU services and clean up twice", () => {
  const sky = new Aurora();
  assert.equal(sky.draw({} as CanvasRenderingContext2D, 360, 720, 0, 0, 0, 0, 0, 1), false);
  sky.destroy();
  sky.destroy();
});

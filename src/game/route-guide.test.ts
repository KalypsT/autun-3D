import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { NavGraph } from "../core/nav-graph";
import { loadRealNav } from "../core/testing";
import { RouteGuide, type GuideState } from "./route-guide";

// Le guidage charge le graphe complet par le réseau : ici, depuis les fichiers publiés.
vi.mock("../data/nav", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../data/nav")>();
  const { PUBLIC_DATA } = await import("../data/data-version");
  const read = (f: string): unknown => JSON.parse(readFileSync(`${PUBLIC_DATA}/nav/${f}`, "utf8"));
  return {
    ...actual,
    loadNavIndex: () => Promise.resolve(read("index.json")),
    loadNavCell: (id: string) => Promise.resolve(actual.decodeNavCell(read(`${id}.json`) as Parameters<typeof actual.decodeNavCell>[0])),
  };
});

/** Un guidage prêt (graphe complet chargé). */
async function readyGuide(): Promise<RouteGuide> {
  const g = new RouteGuide();
  const ready = new Promise<void>((resolve) => (g.onReady = resolve));
  g.update(0, { x: 0, y: 0 }, { x: 0, y: 0, vehicleHeading: null });
  await ready;
  return g;
}

const nav = new NavGraph();
for (const c of loadRealNav().cells) nav.add(c);

const car = (x: number, y: number, heading = 0): GuideState => ({ x, y, vehicleHeading: heading });

describe("guidage en véhicule (trait absent sur la minimap)", () => {
  it("trace un itinéraire vers un repère près du Champ de Mars, rattaché à une rue où l'on peut entrer", async () => {
    const g = await readyGuide();
    const wp = { x: -96, y: -62 };
    g.poke();
    g.update(0, wp, car(0, 0));
    expect(g.points).not.toBeNull();
    expect(g.points!.length).toBeGreaterThanOrEqual(6);
    expect(g.remaining!).toBeGreaterThan(Math.hypot(wp.x, wp.y));
    // Le trait finit au repère.
    expect(g.points!.at(-2)).toBe(wp.x);
    expect(g.points!.at(-1)).toBe(wp.y);
  });

  it("trace un itinéraire quand le véhicule est à plus de 80 m de toute rue", async () => {
    // Point éloigné des rues mais à moins de 300 m (cherché dans la ville, pour ne pas dépendre d'un lieu précis).
    let far: [number, number] | null = null;
    for (let x = -1400; x <= 1400 && !far; x += 20) {
      for (let y = -1400; y <= 1400 && !far; y += 20) {
        const near = nav.road.nearest(x, y, 80), wider = nav.road.nearest(x, y, 300);
        if (!near && wider && wider.dist < 150) far = [x, y];
      }
    }
    expect(far).not.toBeNull();
    const g = await readyGuide();
    g.poke();
    g.update(0, { x: 0, y: 0 }, car(far![0], far![1]));
    expect(g.points).not.toBeNull();
    expect(g.points![0]).toBe(far![0]);
    expect(g.points![1]).toBe(far![1]);
  });

  it("garde le dernier trait, rattaché au joueur, quand le recalcul échoue", async () => {
    const g = await readyGuide();
    const wp = { x: 600, y: -900 };
    g.poke();
    g.update(0, wp, car(0, 0));
    const before = g.points!.slice();
    expect(before.length).toBeGreaterThan(4);
    // Le joueur s'écarte loin de toute rue (au-delà de la portée de recherche) : pas de nouvel itinéraire possible.
    const lost = car(4000, 4000);
    for (let i = 0; i < 20; i++) g.update(0.25, wp, lost);
    expect(g.points).not.toBeNull();
    expect(g.points![0]).toBe(4000);
    expect(g.points![1]).toBe(4000);
    expect(g.points!.slice(-2)).toEqual([wp.x, wp.y]);
  });

  it("efface le trait quand le repère est neuf et inatteignable", async () => {
    const g = await readyGuide();
    g.poke();
    g.update(0, { x: 600, y: -900 }, car(0, 0));
    expect(g.points).not.toBeNull();
    g.update(0.25, { x: 9000, y: 9000 }, car(0, 0));
    expect(g.points).toBeNull();
  });
});

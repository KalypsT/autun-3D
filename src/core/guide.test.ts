import { describe, expect, it } from "vitest";
import { NavGraph } from "./nav-graph";
import { findGuide, pedGuide, polylineLength, roadGuide, roadReach, routeProgress, type GuideEnd } from "./guide";
import { loadRealNav } from "./testing";

const { cells } = loadRealNav();
const nav = new NavGraph();
for (const c of cells) nav.add(c);

const roadEnd = (x: number, y: number): GuideEnd => {
  const h = nav.road.nearest(x, y, 120)!;
  return { edge: h.edge, s: h.s, x: h.x, y: h.y };
};
const pedEnd = (x: number, y: number): GuideEnd => {
  const h = nav.nearest(x, y, 120)!;
  return { edge: h.edge, s: h.s, x: h.x, y: h.y };
};

/** Trajets à travers la ville : de la mairie vers la gare, la cathédrale, Bellevue, et un long trajet d'un bout à l'autre. */
const TRIPS: [number, number, number, number][] = [
  [0, 0, 600, -900],
  [0, 0, -700, -300],
  [-900, 700, 1500, 500],
  [300, 300, -1500, -500],
];

describe("guidage vers le repère (D310)", () => {
  it("trouve un itinéraire routier qui part du départ, arrive au but, sans détour absurde, en peu de temps", () => {
    for (const [x0, y0, x1, y1] of TRIPS) {
      const from = roadEnd(x0, y0), to = roadEnd(x1, y1);
      const t0 = performance.now();
      const r = findGuide(roadGuide(nav.road), from, to)!;
      const ms = performance.now() - t0;
      expect(r).not.toBeNull();
      const straight = Math.hypot(to.x - from.x, to.y - from.y);
      expect(r.length).toBeGreaterThanOrEqual(straight - 1);
      expect(r.length).toBeLessThan(straight * 2.2 + 200);
      // La ligne dessinée suit le trajet compté.
      expect(Math.abs(polylineLength(r.points) - r.length)).toBeLessThan(r.length * 0.05 + 5);
      expect(Math.hypot(r.points[0]! - from.x, r.points[1]! - from.y)).toBeLessThan(1);
      expect(Math.hypot(r.points.at(-2)! - to.x, r.points.at(-1)! - to.y)).toBeLessThan(1);
      // Pas de saut entre deux points consécutifs (les arêtes s'enchaînent).
      for (let i = 2; i < r.points.length; i += 2) expect(Math.hypot(r.points[i]! - r.points[i - 2]!, r.points[i + 1]! - r.points[i - 1]!)).toBeLessThan(400);
      expect(ms).toBeLessThan(400);
    }
  });

  it("trouve un itinéraire à pied, plus direct qu'en voiture (pas de sens uniques)", () => {
    for (const [x0, y0, x1, y1] of TRIPS.slice(0, 2)) {
      const r = findGuide(pedGuide(nav), pedEnd(x0, y0), pedEnd(x1, y1))!;
      expect(r).not.toBeNull();
      const straight = Math.hypot(x1 - x0, y1 - y0);
      expect(r.length).toBeLessThan(straight * 1.8 + 150);
    }
  });

  it("un demi-tour coûte : le cap du véhicule oriente le départ", () => {
    const from = roadEnd(0, 0), to = roadEnd(600, -900);
    const free = findGuide(roadGuide(nav.road), from, to)!;
    const h = roadGuide(nav.road).headingAt(from.edge, from.s);
    // Cap opposé à la meilleure direction de départ : jamais plus court que sans contrainte.
    const firstDx = free.points[2]! - free.points[0]!, firstDy = free.points[3]! - free.points[1]!;
    const goingAB = Math.cos(Math.atan2(firstDx, firstDy) - h) > 0;
    const constrained = findGuide(roadGuide(nav.road), from, to, { heading: goingAB ? h + Math.PI : h })!;
    expect(constrained.length).toBeGreaterThanOrEqual(free.length - 1);
  });

  it("suit la progression du joueur le long de la ligne", () => {
    const pts = [0, 0, 100, 0, 100, 100];
    const p = routeProgress(pts, 50, 5);
    expect(p.seg).toBe(0);
    expect(p.off).toBeCloseTo(5);
    expect(p.along).toBeCloseTo(50);
    const q = routeProgress(pts, 103, 60);
    expect(q.seg).toBe(1);
    expect(q.along).toBeCloseTo(160);
    expect(polylineLength(pts)).toBe(200);
  });

  describe("rattachement au réseau principal (repère inatteignable en véhicule)", () => {
    const reach = roadReach(nav.road, Array.from(nav.cells.values(), (l) => l.slot));
    const centre = roadEnd(0, 0);

    it("écarte le sens unique qui sort d'une impasse, près du Champ de Mars : le repère s'y rattachait et rien n'était tracé", () => {
      // Repères posés autour de (-64, -100) : l'arête la plus proche est un sens unique de 19 m qui part d'une impasse.
      for (const [x, y] of [[-64, -100], [-96, -62], [-44, -84]] as const) {
        const raw = nav.road.nearest(x, y, 300)!;
        expect(nav.road.oneway(raw.edge)).not.toBe(0);
        expect(reach.goal(raw.edge)).toBe(false);
        expect(findGuide(roadGuide(nav.road), centre, raw)).toBeNull();
        const ok = nav.road.nearest(x, y, 300, reach.goal)!;
        expect(ok).not.toBeNull();
        expect(ok.dist).toBeLessThan(80);
        expect(findGuide(roadGuide(nav.road), centre, ok)).not.toBeNull();
      }
    });

    it("garde presque tout le réseau et trouve un itinéraire entre n'importe quels points accessibles", () => {
      let edges = 0, goals = 0, starts = 0;
      for (const l of nav.cells.values()) {
        for (const e of nav.road.edgesOfSlot(l.slot)) {
          if (!nav.road.drivable(e)) continue;
          edges++;
          if (reach.goal(e)) goals++;
          if (reach.start(e)) starts++;
        }
      }
      expect(goals / edges).toBeGreaterThan(0.98);
      expect(starts / edges).toBeGreaterThan(0.98);
      // Points au hasard sur le graphe piéton (là où l'on pose un repère, là où l'on gare une moto) : quasiment tous reliés.
      const ped: number[] = [];
      for (const l of nav.cells.values()) for (let i = 0; i < l.cell.ped.edges; i++) ped.push(l.slot * 65536 + i);
      let seed = 99;
      const rnd = (): number => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
      const p = { x: 0, y: 0 };
      let ok = 0;
      const N = 200;
      for (let i = 0; i < N; i++) {
        const a = ped[Math.floor(rnd() * ped.length)]!, b = ped[Math.floor(rnd() * ped.length)]!;
        nav.pointAt(a, nav.edgeLength(a) / 2, p);
        const from = nav.road.nearest(p.x, p.y, 80, reach.start) ?? nav.road.nearest(p.x, p.y, 300, reach.start);
        nav.pointAt(b, nav.edgeLength(b) / 2, p);
        const to = nav.road.nearest(p.x, p.y, 300, reach.goal);
        if (from && to && findGuide(roadGuide(nav.road), from, to)) ok++;
      }
      expect(ok / N).toBeGreaterThan(0.97);
    });
  });
});

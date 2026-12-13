import { describe, expect, it } from "vitest";
import { recipeFromSeed } from "./character";
import { Melee } from "./melee";
import { NavGraph } from "./nav-graph";
import { ALARM_HURT, ALARM_KILL, CORPSE_HIDDEN_LIFE, CORPSE_MAX_LIFE, MAX_CORPSES, PED_HP, PED_STATE, PedSim, SINK_TIME, VEHICLE_DAMAGE, WOUNDED_HP, type Observer, type PedEvent, type TrafficBody } from "./pedestrians";
import { loadRealNav, loadRealWorld } from "./testing";
import { WEAPONS } from "./weapons";
import { buildColliders } from "./world";

const { terrain, tile } = loadRealWorld();
const { cells } = loadRealNav();
const colliders = buildColliders(tile);
const STEP = 1 / 60;

const graph = (): NavGraph => {
  const g = new NavGraph();
  for (const c of cells) g.add(c);
  return g;
};
const obsAt = (x: number, y: number): Observer => ({ x, y, vx: 0, vy: 0, yaw: 0, onFoot: true, vehicle: null, hour: 13 });

/** Une foule remplie, puis le passant le plus proche de (0, −20) et sa position. */
function setup(): { sim: PedSim; slot: number; pos: { x: number; y: number }; obs: Observer } {
  const sim = new PedSim(graph(), terrain, colliders, { capacity: 100, seed: 7 });
  const obs = obsAt(0, -20);
  sim.prefill(obs);
  for (let i = 0; i < 60; i++) sim.step(STEP, obs);
  let slot = -1, best = 1e9;
  const p = { x: 0, y: 0 };
  for (let i = 0; i < sim.capacity; i++) {
    if (!sim.state.alive![i]) continue;
    sim.position(i, p);
    const d = Math.hypot(p.x - obs.x, p.y - obs.y);
    if (d < best) { best = d; slot = i; }
  }
  const pos = { x: 0, y: 0 };
  sim.position(slot, pos);
  return { sim, slot, pos, obs };
}

describe("passants : coups, blessure, fuite (J5-1)", () => {
  it("`pick` trie du plus proche au plus loin, respecte le cône et la portée, ignore les passants à terre", () => {
    const { sim, slot, pos } = setup();
    const out: number[] = [];
    // De 1 m au sud du passant, cap plein nord : il est devant, tout près.
    expect(sim.pick(pos.x, pos.y - 1, 0, 1.2, 0.8, 5, out)).toBeGreaterThanOrEqual(1);
    expect(out[0]).toBe(slot);
    // Cap opposé : il est derrière.
    sim.pick(pos.x, pos.y - 1, Math.PI, 1.2, 0.5, 5, out);
    expect(out.includes(slot)).toBe(false);
    // Hors de portée.
    sim.pick(pos.x, pos.y - 6, 0, 1.2, 0.8, 5, out);
    expect(out.includes(slot)).toBe(false);
    // Tri : les distances croissent.
    const many = sim.pick(pos.x, pos.y, 0, 60, Math.PI, 8, out);
    const p = { x: 0, y: 0 };
    let last = -1;
    for (let k = 0; k < many; k++) {
      sim.position(out[k]!, p);
      const d = Math.hypot(p.x - pos.x, p.y - pos.y);
      expect(d).toBeGreaterThanOrEqual(last);
      last = d;
    }
    expect(many).toBeLessThanOrEqual(8);
    // Un passant à terre reste une cible (coup de grâce) ; celui qui trébuche, non.
    sim.applyImpulse(slot, 6, 0);
    sim.pick(pos.x, pos.y, 0, 5, Math.PI, 5, out);
    expect(out.includes(slot)).toBe(true);
  });

  it("un coup retire des points de vie, fait trébucher ou tomber, déclenche l'événement et la fuite loin du coup", () => {
    const { sim, slot, pos, obs } = setup();
    expect(sim.health(slot)).toBe(PED_HP);
    sim.clearEvents();
    // Coup de poing venu du sud (vers le nord) : le passant est poussé vers le nord et doit fuir vers le nord.
    expect(sim.damage(slot, 12, 0, 1, 1.4)).toBe(1);
    expect(sim.health(slot)).toBe(88);
    const ev = sim.events.find((e: PedEvent) => e.kind === "hurt" && e.slot === slot);
    expect(ev).toBeDefined();
    // Pendant qu'il trébuche, un second coup ne compte pas.
    expect(sim.damage(slot, 12, 0, 1, 1.4)).toBe(0);
    expect(sim.health(slot)).toBe(88);
    for (let i = 0; i < 60 * 3; i++) sim.step(STEP, obs);
    expect(sim.fleeing(slot)).toBe(true);
    const after = { x: 0, y: 0 };
    sim.position(slot, after);
    // Il s'éloigne du point d'où est venu le coup (le sud), quelle que soit sa file d'origine.
    for (let i = 0; i < 60 * 4; i++) sim.step(STEP, obs);
    const later = { x: 0, y: 0 };
    sim.position(slot, later);
    expect(Math.hypot(later.x - after.x, later.y - after.y)).toBeGreaterThan(5);
    expect(later.y - pos.y).toBeGreaterThan(-2);
  });

  it("blessé sous 40 points il fuit plus longtemps ; à 0 il meurt : il reste à terre pour de bon et son événement part", () => {
    const { sim, slot, obs } = setup();
    expect(sim.damage(slot, 100 - WOUNDED_HP + 1, 1, 0, 1.4)).toBe(1);
    expect(sim.health(slot)).toBe(WOUNDED_HP - 1);
    for (let i = 0; i < 60 * 10; i++) sim.step(STEP, obs);
    // 8 s pour un passant touché, 20 s pour un blessé : il court encore après 10 s.
    expect(sim.fleeing(slot)).toBe(true);
    sim.clearEvents();
    expect(sim.damage(slot, 500, 1, 0, 1.4)).toBe(2);
    expect(sim.health(slot)).toBe(0);
    expect(sim.events.some((e: PedEvent) => e.kind === "killed" && e.slot === slot)).toBe(true);
    expect(sim.stats.deaths).toBe(1);
    // Il ne se relève jamais, tant qu'il est là : 20 s plus tard, toujours à terre, dans la pose de chute tenue.
    for (let i = 0; i < 60 * 20; i++) sim.step(STEP, obs);
    expect(sim.state.alive![slot]).toBe(1);
    expect(sim.state.pose![slot]).toBe(2);
    expect(sim.state.poseT![slot]!).toBeLessThan(2.7);
    expect(sim.stats.corpses).toBe(1);
    // Un mort ne reçoit plus de coups, n'est plus une cible, ne témoigne de rien.
    expect(sim.damage(slot, 10, 1, 0, 1)).toBe(0);
    const p = { x: 0, y: 0 };
    sim.position(slot, p);
    const out: number[] = [];
    sim.pick(p.x, p.y, 0, 5, Math.PI, 5, out);
    expect(out.includes(slot)).toBe(false);
    out.length = 0;
    sim.queryCircle(p.x, p.y, 3, out);
    expect(out.includes(slot)).toBe(false);
  });

  it("les cadavres ne comptent pas parmi les passants et la foule se remplit autour d'eux", () => {
    const sim = new PedSim(graph(), terrain, colliders, { capacity: 100, seed: 7 });
    const obs = obsAt(0, -20);
    sim.prefill(obs);
    for (let i = 0; i < 120; i++) sim.step(STEP, obs);
    const before = sim.stats.alive;
    let killed = 0;
    for (let i = 0; i < sim.capacity && killed < 5; i++) {
      if (sim.state.alive![i] && sim.damage(i, 500, 1, 0, 1.4) === 2) killed++;
    }
    expect(killed).toBe(5);
    for (let i = 0; i < 60 * 30; i++) sim.step(STEP, obs);
    expect(sim.stats.corpses).toBe(5);
    expect(sim.stats.alive).toBeGreaterThanOrEqual(before - 8);
    expect(sim.stats.alive + sim.stats.corpses).toBeLessThanOrEqual(100);
  });

  it("au plus 8 cadavres : le plus ancien s'enfonce dans le sol puis disparaît", () => {
    const sim = new PedSim(graph(), terrain, colliders, { capacity: 100, seed: 7 });
    const obs = obsAt(0, -20);
    sim.prefill(obs);
    for (let i = 0; i < 60; i++) sim.step(STEP, obs);
    const dead: number[] = [];
    for (let i = 0; i < sim.capacity && dead.length < MAX_CORPSES + 3; i++) {
      if (sim.state.alive![i] && sim.damage(i, 500, 1, 0, 1.4) === 2) {
        dead.push(i);
        for (let k = 0; k < 60; k++) sim.step(STEP, obs);
      }
    }
    expect(dead.length).toBe(MAX_CORPSES + 3);
    // Les trois premiers (les plus anciens) ont fini de s'enfoncer, ou sont en train de le faire.
    for (let k = 0; k < Math.ceil(SINK_TIME * 60) + 60; k++) sim.step(STEP, obs);
    expect(sim.stats.corpses).toBeLessThanOrEqual(MAX_CORPSES);
    expect(sim.stats.corpses).toBeGreaterThanOrEqual(MAX_CORPSES - 1);
  });

  it("hors de vue, un cadavre s'enfonce sous le terrain au bout d'une minute, puis disparaît", () => {
    const sim = new PedSim(graph(), terrain, colliders, { capacity: 20, seed: 3 });
    sim.prefill(obsAt(0, -20));
    for (let i = 0; i < 60; i++) sim.step(STEP, obsAt(0, -20));
    const i = [...Array(20).keys()].find((k) => sim.state.alive![k])!;
    const p = { x: 0, y: 0 };
    sim.position(i, p);
    // Le joueur est à 40 m, le dos tourné au cadavre : il est hors de vue.
    const away: Observer = { ...obsAt(p.x, p.y - 40), yaw: Math.PI };
    sim.damage(i, 500, 0, 1, 1.4);
    let sunkAt = -1, goneAt = -1;
    for (let k = 0; k < 60 * (CORPSE_HIDDEN_LIFE + SINK_TIME + 5) && goneAt < 0; k++) {
      sim.step(STEP, away);
      const t = k / 60;
      // Le cadavre parti, l'emplacement est vite repris par un nouveau passant : on suit le compte de cadavres.
      if (sim.stats.corpses === 0 && t > 1) goneAt = t;
      else if (sunkAt < 0 && sim.state.y[i]! < terrain.heightAt(sim.state.x[i]!, -sim.state.z[i]!) - 0.05) sunkAt = t;
    }
    expect(sunkAt).toBeGreaterThan(CORPSE_HIDDEN_LIFE);
    expect(goneAt).toBeGreaterThan(CORPSE_HIDDEN_LIFE + SINK_TIME - 0.5);
    expect(sim.stats.corpses).toBe(0);
  });

  it("un cadavre en vue reste 150 s avant de s'enfoncer", () => {
    const sim = new PedSim(graph(), terrain, colliders, { capacity: 20, seed: 3 });
    sim.prefill(obsAt(0, -20));
    for (let i = 0; i < 60; i++) sim.step(STEP, obsAt(0, -20));
    const i = [...Array(20).keys()].find((k) => sim.state.alive![k])!;
    const p = { x: 0, y: 0 };
    sim.position(i, p);
    // Le joueur reste à 3 m, tourné vers lui.
    const here: Observer = { ...obsAt(p.x, p.y - 3), yaw: 0 };
    sim.damage(i, 500, 0, 1, 1.4);
    let sunkAt = -1;
    for (let k = 0; k < 60 * (CORPSE_MAX_LIFE + 2); k++) {
      sim.step(STEP, here);
      if (sunkAt < 0 && sim.state.y[i]! < terrain.heightAt(sim.state.x[i]!, -sim.state.z[i]!) - 0.05) sunkAt = k / 60;
    }
    expect(sunkAt).toBeGreaterThan(CORPSE_MAX_LIFE);
  });

  it("un véhicule tue au-delà de 50 km/h environ, blesse en dessous, et un trébuchement ne fait aucun dégât", () => {
    const hitAt = (speed: number): { hp: number; dead: boolean } => {
      const sim = new PedSim(graph(), terrain, colliders, { capacity: 100, seed: 7 });
      const obs = obsAt(0, -20);
      sim.prefill(obs);
      for (let i = 0; i < 60; i++) sim.step(STEP, obs);
      let slot = -1, best = 1e9;
      const p = { x: 0, y: 0 };
      for (let i = 0; i < sim.capacity; i++) {
        if (!sim.state.alive![i]) continue;
        sim.position(i, p);
        const d = Math.hypot(p.x - obs.x, p.y - obs.y);
        if (d < best) { best = d; slot = i; }
      }
      sim.position(slot, p);
      // Une voiture lancée vers le nord à `speed`, qui passe sur le passant au pas suivant.
      const car: TrafficBody = { x: p.x, y: p.y - 1.2, vx: 0, vy: speed, heading: 0, hull: [[0, 1.0]], slow: 0, speed: 0, hits: 0 };
      sim.step(STEP, { ...obs, vehicles: [car] });
      return { hp: sim.health(slot), dead: sim.stats.deaths > 0 };
    };
    expect(hitAt(2.5).hp).toBe(PED_HP);
    const slow = hitAt(8.3);
    expect(slow.hp).toBeCloseTo(PED_HP - (8.3 - 3.5) * VEHICLE_DAMAGE, 0);
    expect(slow.dead).toBe(false);
    expect(hitAt(12).dead).toBe(false);
    expect(hitAt(15).dead).toBe(true);
    expect(PED_STATE.dead).toBeGreaterThan(PED_STATE.down);
  });

  it("passants mis à terre par le joueur (D317) : son véhicule et ses coups qui font tomber comptent, une fois par passant ; la circulation et un trébuchement non", () => {
    const felled = (sim: PedSim): number => {
      const out: { x: number; y: number }[] = [];
      sim.takeFelled(out);
      return out.length;
    };
    // Coup léger (trébuche) : rien ; coup qui fait tomber : une fois ; une nouvelle chute du même passant : plus rien.
    {
      const { sim, slot, obs } = setup();
      expect(sim.damage(slot, 5, 0, 1, 1.2)).toBe(1);
      expect(felled(sim)).toBe(0);
      for (let i = 0; i < 60 * 3; i++) sim.step(STEP, obs);
      const at = { x: 0, y: 0 };
      sim.position(slot, at);
      expect(sim.damage(slot, 5, 0, 1, 6)).toBe(1);
      const out: { x: number; y: number }[] = [];
      sim.takeFelled(out);
      expect(out.length).toBe(1);
      expect(Math.hypot(out[0]!.x - at.x, out[0]!.y - at.y)).toBeLessThan(0.01);
      for (let i = 0; i < 60 * 12; i++) sim.step(STEP, obs);
      sim.damage(slot, 90, 0, 1, 6);
      expect(felled(sim)).toBe(0);
    }
    // Renversé par le véhicule du joueur à 30 km/h : compte ; par une voiture de la circulation : ne compte pas.
    for (const mine of [true, false]) {
      const { sim, pos, obs } = setup();
      const body = { x: pos.x, y: pos.y - 1.2, vx: 0, vy: 8.3, heading: 0, hull: [[0, 1.0]] as [number, number][] };
      if (mine) sim.step(STEP, { ...obs, onFoot: false, vehicle: body });
      else sim.step(STEP, { ...obs, vehicles: [{ ...body, slow: 0, speed: 0, hits: 0 }] });
      expect(sim.stats.hits).toBeGreaterThan(0);
      expect(felled(sim)).toBe(mine ? 1 : 0);
    }
  });

  it("ne frappe pas les emplacements réservés, les absents ni les montants négatifs", () => {
    const sim = new PedSim(graph(), terrain, colliders, { capacity: 20, seed: 7, reserved: 4 });
    expect(sim.damage(19, 10, 1, 0, 1)).toBe(0);
    expect(sim.damage(0, 10, 1, 0, 1)).toBe(0);
    const { sim: s2, slot } = setup();
    expect(s2.damage(slot, -5, 1, 0, 1)).toBe(0);
    expect(s2.health(slot)).toBe(PED_HP);
  });

  it("le joueur au corps à corps : des poings à bout portant finissent par assommer un passant, qui s'éloigne ensuite", () => {
    const { sim, slot, pos } = setup();
    const melee = new Melee();
    // Le joueur arrive de 1 m au sud du passant, tourné vers lui ; le passant ne bouge presque pas pendant ce temps (il est sur sa file).
    const me = { x: pos.x, y: pos.y - 1, heading: 0 };
    let ko = false, hits = 0;
    const arena = {
      pick: (...a: Parameters<PedSim["pick"]>) => sim.pick(...a),
      position: (s: number, o: { x: number; y: number }) => sim.position(s, o),
      hurt: (s: number, d: number, ux: number, uy: number, i: number) => {
        const r = sim.damage(s, d, ux, uy, i);
        hits++;
        if (r === 2) ko = true;
        return r;
      },
    };
    for (let i = 0; i < 60 * 40 && !ko; i++) {
      const o = obsAt(me.x, me.y);
      sim.step(STEP, o);
      // Il faut rester collé au passant : on le suit (il s'est enfui d'un coup, on le rattrape).
      sim.position(slot, pos);
      const d = Math.hypot(pos.x - me.x, pos.y - me.y);
      if (d > 1) {
        me.x = pos.x - (pos.x - me.x) / d * 0.9;
        me.y = pos.y - (pos.y - me.y) / d * 0.9;
      }
      me.heading = Math.atan2(pos.x - me.x, pos.y - me.y);
      melee.step(STEP, true, WEAPONS.fists, me.x, me.y, me.heading, arena);
    }
    expect(hits).toBeGreaterThanOrEqual(3);
    expect(ko).toBe(true);
  });

  it("l'alarme (J5-4) : un coup effraie les passants à moins de 12 m, un meurtre à moins de 25 m ; ils fuient loin de la scène et les plus éloignés ne bougent pas", () => {
    const sim = new PedSim(graph(), terrain, colliders, { capacity: 150, seed: 7 });
    const obs = obsAt(0, -20);
    sim.prefill(obs);
    for (let i = 0; i < 90; i++) sim.step(STEP, obs);
    // Un passant au hasard (le plus proche du joueur) est la victime.
    let victim = -1, best = 1e9;
    const p = { x: 0, y: 0 };
    for (let i = 0; i < sim.capacity; i++) {
      if (!sim.state.alive![i]) continue;
      sim.position(i, p);
      const d = Math.hypot(p.x - obs.x, p.y - obs.y);
      if (d < best) { best = d; victim = i; }
    }
    const v = { x: 0, y: 0 };
    sim.position(victim, v);
    const near: number[] = [], mid: number[] = [], far: number[] = [];
    for (let i = 0; i < sim.capacity; i++) {
      if (i === victim || !sim.state.alive![i]) continue;
      sim.position(i, p);
      const d = Math.hypot(p.x - v.x, p.y - v.y);
      if (d < ALARM_HURT - 1) near.push(i);
      else if (d > ALARM_HURT + 2 && d < ALARM_KILL - 2) mid.push(i);
      else if (d > ALARM_KILL + 3) far.push(i);
    }
    expect(near.length + mid.length).toBeGreaterThan(0);
    expect(far.length).toBeGreaterThan(0);
    sim.clearEvents();
    sim.damage(victim, 12, 0, 1, 1.4);
    for (const i of near) expect(sim.fleeing(i)).toBe(true);
    for (const i of mid) expect(sim.fleeing(i)).toBe(false);
    for (const i of far) expect(sim.fleeing(i)).toBe(false);
    expect(sim.events.some((e: PedEvent) => e.kind === "startled")).toBe(near.length > 0);
    // Le meurtre porte plus loin.
    const victim2 = [...near, ...mid][0]!;
    if (victim2 !== undefined && sim.state.alive![victim2]) {
      sim.position(victim2, v);
      sim.damage(victim2, 500, 0, 1, 1.4);
      for (let i = 0; i < sim.capacity; i++) {
        if (i === victim2 || !sim.state.alive![i] || sim.state.pose![i]) continue;
        sim.position(i, p);
        if (Math.hypot(p.x - v.x, p.y - v.y) < ALARM_KILL - 1) expect(sim.fleeing(i)).toBe(true);
      }
    }
  });

  it("un passant effrayé s'éloigne de la scène (sa file se retourne s'il se dirigeait vers elle)", () => {
    const sim = new PedSim(graph(), terrain, colliders, { capacity: 100, seed: 7 });
    const obs = obsAt(0, -20);
    sim.prefill(obs);
    for (let i = 0; i < 60; i++) sim.step(STEP, obs);
    let closer = 0, total = 0;
    for (let trial = 0; trial < 12; trial++) {
      const s2 = new PedSim(graph(), terrain, colliders, { capacity: 100, seed: 100 + trial });
      s2.prefill(obs);
      for (let i = 0; i < 60; i++) s2.step(STEP, obs);
      const p = { x: 0, y: 0 };
      let slot = -1, best = 1e9;
      for (let i = 0; i < s2.capacity; i++) {
        if (!s2.state.alive![i]) continue;
        s2.position(i, p);
        const d = Math.hypot(p.x - obs.x, p.y - obs.y);
        if (d < best) { best = d; slot = i; }
      }
      s2.position(slot, p);
      const before = { ...p };
      // Une scène à 5 m (côté sud du passant) : il doit s'en éloigner.
      const sx = before.x, sy = before.y - 5;
      s2.alarm(sx, sy, 20, 6);
      for (let i = 0; i < 60 * 3; i++) s2.step(STEP, obs);
      if (!s2.state.alive![slot]) continue;
      s2.position(slot, p);
      total++;
      if (Math.hypot(p.x - sx, p.y - sy) < Math.hypot(before.x - sx, before.y - sy)) closer++;
    }
    expect(total).toBeGreaterThan(6);
    // Une file en impasse ou un virage peut rapprocher un cas isolé, jamais la majorité.
    expect(closer).toBeLessThanOrEqual(Math.floor(total / 4));
  });

  it("coup de grâce : un passant à terre prend les coups sans retomber, et meurt s'il n'a plus de points de vie", () => {
    const { sim, slot, obs } = setup();
    sim.applyImpulse(slot, 6, 0);
    expect(sim.state.pose![slot]).toBe(2);
    const t0 = sim.state.poseT![slot]!;
    expect(sim.damage(slot, 30, 1, 0, 2.6)).toBe(1);
    expect(sim.health(slot)).toBe(70);
    // Pas de nouvelle chute : la pose continue où elle en était.
    sim.step(STEP, obs);
    expect(sim.state.poseT![slot]!).toBeGreaterThan(t0);
    expect(sim.state.poseT![slot]!).toBeLessThan(t0 + 0.5);
    expect(sim.damage(slot, 80, 1, 0, 2.6)).toBe(2);
    expect(sim.stats.deaths).toBe(1);
    expect(sim.damage(slot, 10, 1, 0, 1)).toBe(0);
  });

  it("`rayPed` : le rayon touche le premier passant sur son chemin, pas ceux derrière, ni les cadavres, ni ce qui est hors de portée", () => {
    const { sim, slot, pos } = setup();
    const out = { slot: -1, dist: 0 };
    // De 10 m au sud, plein nord, droit sur lui : touché à environ 10 m moins son rayon.
    expect(sim.rayPed(pos.x, pos.y - 10, 0, 1, 50, out)).toBe(true);
    expect(out.slot).toBeGreaterThanOrEqual(0);
    expect(out.dist).toBeLessThan(10.2);
    // Trop court : rien.
    expect(sim.rayPed(pos.x, pos.y - 10, 0, 1, 5, out)).toBe(false);
    expect(out.slot).toBe(-1);
    // Dans l'autre sens : rien dans l'axe de ce passant (il est derrière).
    const behind = sim.rayPed(pos.x, pos.y - 10, 0, -1, 50, out);
    if (behind) expect(out.slot).not.toBe(slot);
    // Un cadavre ne protège pas.
    sim.damage(slot, 500, 0, 1, 1.4);
    sim.rayPed(pos.x, pos.y - 10, 0, 1, 50, out);
    expect(out.slot).not.toBe(slot);
    // Un passant à terre, lui, est touché.
    const s2 = setup();
    s2.sim.applyImpulse(s2.slot, 6, 0);
    const p2 = { x: 0, y: 0 };
    s2.sim.position(s2.slot, p2);
    expect(s2.sim.rayPed(p2.x, p2.y - 6, 0, 1, 50, out)).toBe(true);
  });

  it("les gendarmes à pied (emplacements réservés) sont des cibles : `pick` et `rayPed` les trouvent, un mort n'en est plus une, l'alarme les ignore", () => {
    const sim = new PedSim(graph(), terrain, colliders, { capacity: 106, seed: 7, reserved: 6 });
    const base = sim.reservedStart;
    const recipe = recipeFromSeed(3);
    sim.setExternal(base + 2, true, recipe, 5, 5, 0, 0, 0, 0, 0.016, true, false);
    expect(sim.state.held![base + 2]).toBe(1);
    const out: number[] = [];
    expect(sim.pick(5, 3, 0, 5, 0.8, 3, out)).toBe(1);
    expect(out[0]).toBe(base + 2);
    const hit = { slot: -1, dist: 0 };
    expect(sim.rayPed(5, -5, 0, 1, 30, hit)).toBe(true);
    expect(hit.slot).toBe(base + 2);
    // L'alarme n'agit pas sur lui ; la simulation des passants ne le blesse pas (c'est `Officers`).
    expect(sim.alarm(5, 5, 50, 5)).toBe(0);
    expect(sim.damage(base + 2, 50, 0, 1, 1)).toBe(0);
    // Mort : plus une cible ; l'arme n'est plus tenue.
    sim.setExternal(base + 2, true, null, 5, 5, 0, 0, 2, 1, 0.016, false, true);
    expect(sim.pick(5, 3, 0, 5, 0.8, 3, out)).toBe(0);
    expect(sim.rayPed(5, -5, 0, 1, 30, hit)).toBe(false);
    expect(sim.state.held![base + 2]).toBe(0);
  });
});


describe("passants témoins (D341)", () => {
  it("un témoin voit la scène sans mur entre eux ; à portée d'oreille il n'a pas besoin de la voir ; les gendarmes ne témoignent pas", () => {
    const sim = new PedSim(graph(), terrain, colliders, { capacity: 160, seed: 11, reserved: 2 });
    const obs = obsAt(0, -20);
    sim.prefill(obs);
    for (let i = 0; i < 60; i++) sim.step(STEP, obs);
    sim.setExternal(sim.reservedStart, true, recipeFromSeed(3), 2, -20, 0, 0, 0, 0, STEP);
    const out: number[] = [];
    const p = { x: 0, y: 0 };
    let hidden = 0;
    // Des points de crime autour du centre : chaque témoin rendu est debout, à portée et voit la scène ; des passants à portée derrière un mur
    // sont écartés.
    for (let gx = -60; gx <= 60; gx += 20) for (let gy = -80; gy <= 40; gy += 20) {
      out.length = 0;
      const n = sim.witnesses(gx, gy, undefined, 25, 0, out);
      expect(n).toBe(out.length);
      const tz = terrain.heightAt(gx, gy) + 1.1;
      for (const i of out) {
        expect(i).toBeLessThan(sim.reservedStart);
        expect(sim.modeOf(i)).toBeLessThan(PED_STATE.stumble);
        sim.position(i, p);
        expect(Math.hypot(p.x - gx, p.y - gy)).toBeLessThanOrEqual(25);
        expect(colliders.sight(p.x, p.y, sim.state.y[i]! + 1.6, gx, gy, tz)).toBe(true);
      }
      const near: number[] = [];
      sim.queryCircle(gx, gy, 25, near);
      hidden += near.filter((i) => i < sim.reservedStart && sim.modeOf(i) < PED_STATE.stumble && !out.includes(i)).length;
      // Tout le monde à portée d'oreille : les passants debout dans 25 m, sans condition de vue.
      const heard: number[] = [];
      sim.witnesses(gx, gy, undefined, 25, 25, heard);
      expect(heard.length).toBe(near.filter((i) => i < sim.reservedStart && sim.modeOf(i) < PED_STATE.stumble).length);
      expect(heard.includes(sim.reservedStart)).toBe(false);
    }
    expect(hidden).toBeGreaterThan(0);
  });

  it("la victime frappée (qui trébuche ou tombe) ne témoigne pas ; un témoin tué n'est plus présent", () => {
    const { sim, slot, pos } = setup();
    const out: number[] = [];
    sim.witnesses(pos.x, pos.y + 1, undefined, 25, 5, out);
    expect(out.includes(slot)).toBe(true);
    const id = sim.idOf(slot);
    expect(sim.present(slot, id)).toBe(true);
    expect(sim.present(slot, id + 1)).toBe(false);
    expect(sim.damage(slot, 10, 0, 1, 5)).toBe(1);
    out.length = 0;
    sim.witnesses(pos.x, pos.y + 1, undefined, 25, 5, out);
    expect(out.includes(slot)).toBe(false);
    // Achevé : plus présent, il n'appellera pas.
    sim.damage(slot, PED_HP * 2, 0, 1, 5);
    expect(sim.modeOf(slot) === PED_STATE.dead || !sim.state.alive![slot]).toBe(true);
    expect(sim.present(slot, id)).toBe(false);
  });
});

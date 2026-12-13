import { describe, expect, it } from "vitest";
import { CALL_DELAY, COP_KILLS_5, CRIMES, ESCAPE_TIME, INSIDE_RATE, MAX_STARS, SEARCH_RADIUS, SPREE, Wanted, type Crime } from "./wanted";

/** Fait tourner le niveau `seconds` secondes au pas de 1/60 s, joueur en (x, y). */
function run(w: Wanted, seconds: number, x: number, y: number, seen: boolean): void {
  const n = Math.round(seconds * 60);
  for (let i = 0; i < n; i++) w.update(1 / 60, x, y, seen);
}

describe("niveau de recherche", () => {
  it("vu par la police : l'infraction compte tout de suite", () => {
    const w = new Wanted();
    w.report("theft", 10, 20, "police");
    expect(w.stars).toBe(1);
    expect([w.lastX, w.lastY]).toEqual([10, 20]);
    expect(w.radius).toBe(SEARCH_RADIUS[1]);
    expect(w.takeRise()).toBe(1);
    expect(w.takeRise()).toBe(0);
  });

  it("un passant téléphone : l'infraction compte après le délai, et deux appels pour la même ne font pas plus", () => {
    const w = new Wanted();
    w.report("carjack", 0, 0, "civilian");
    w.report("carjack", 1, 0, "civilian");
    run(w, CALL_DELAY - 0.5, 0, 0, false);
    expect(w.stars).toBe(0);
    run(w, 1, 0, 0, false);
    expect(w.stars).toBe(1);
    expect(w.pendingCalls).toBe(0);
  });

  it("les passants ne signalent ni la vitesse, ni le feu rouge, ni le vol d'un véhicule garé", () => {
    const w = new Wanted();
    for (const c of ["speeding", "red_light", "theft", "ram_police", "evade"] as const) w.report(c, 0, 0, "civilian");
    expect(w.pendingCalls).toBe(0);
    run(w, CALL_DELAY + 1, 0, 0, false);
    expect(w.stars).toBe(0);
  });

  it("D341 : un témoin tué ou disparu avant la fin du délai n'appelle pas", () => {
    const w = new Wanted();
    const alive = new Set([7]);
    w.present = (slot, id) => alive.has(slot) && id === slot * 10;
    w.report("assault", 0, 0, "civilian", 1, { slot: 7, id: 70 });
    alive.delete(7);
    run(w, CALL_DELAY + 1, 0, 0, false);
    expect(w.stars).toBe(0);
    expect(w.dropped).toBe(1);
    // Un autre emplacement encore occupé, mais par quelqu'un d'autre (identité différente) : perdu aussi.
    alive.add(3);
    w.report("assault", 0, 0, "civilian", 1, { slot: 3, id: 99 });
    run(w, CALL_DELAY + 1, 0, 0, false);
    expect(w.stars).toBe(0);
    // Le bon témoin, toujours là : l'appel arrive.
    w.report("assault", 0, 0, "civilian", 1, { slot: 3, id: 30 });
    run(w, CALL_DELAY + 1, 0, 0, false);
    expect(w.stars).toBe(1);
  });

  it("D341 : répéter des délits ne fait pas monter : passants renversés, voitures de police percutées, gendarmes bousculés restent une étoile", () => {
    const w = new Wanted();
    const minor: Crime[] = ["hit_ped", "ram_police", "hit_cop", "speeding", "red_light", "assault", "carjack", "theft", "robbery"];
    for (let k = 0; k < 10; k++) {
      for (const c of minor) w.report(c, 0, 0, "police");
      run(w, 5, 0, 0, true);
    }
    expect(w.stars).toBe(1);
  });

  it("D341 : chaque infraction a sa gravité ; le niveau est la plus grave atteinte, sans jamais baisser", () => {
    const expected: Record<Crime, number> = {
      carjack: 1, theft: 1, hit_ped: 1, hit_cop: 1, ram_police: 1, speeding: 1, red_light: 1, assault: 1, robbery: 1,
      evade: 2, gunfire: 2, explosion: 2, assault_cop: 2, murder: 2,
      shoot_cop: 3,
      kill_cop: 4,
    };
    for (const [c, level] of Object.entries(expected) as [Crime, number][]) {
      expect(CRIMES[c].level).toBe(level);
      const w = new Wanted();
      w.report(c, 0, 0, "police");
      expect(w.stars).toBe(level);
      // Un délit après un crime ne fait pas baisser.
      w.report("speeding", 0, 0, "police");
      expect(w.stars).toBe(level);
    }
    // Gravité croissante : une, deux, trois, quatre.
    const w = new Wanted();
    w.report("hit_ped", 0, 0, "police");
    expect(w.stars).toBe(1);
    w.report("gunfire", 0, 0, "police");
    expect(w.stars).toBe(2);
    w.report("shoot_cop", 0, 0, "police");
    expect(w.stars).toBe(3);
    w.report("kill_cop", 0, 0, "police");
    expect(w.stars).toBe(4);
  });

  it("D341 : la tuerie monte : un meurtre deux étoiles, trois meurtres en deux minutes trois, six cinq ; espacés, non", () => {
    const w = new Wanted();
    w.report("murder", 0, 0, "police");
    expect(w.stars).toBe(2);
    run(w, 10, 0, 0, true);
    w.report("murder", 0, 0, "police");
    expect(w.stars).toBe(2);
    run(w, 10, 0, 0, true);
    w.report("murder", 0, 0, "police");
    expect(w.spree).toBe(SPREE.three);
    expect(w.stars).toBe(3);
    // Une explosion qui tue trois personnes d'un coup : six meurtres, cinq étoiles.
    run(w, 10, 0, 0, true);
    w.report("murder", 0, 0, "police", 3);
    expect(w.spree).toBe(SPREE.five);
    expect(w.stars).toBe(MAX_STARS);
    // Espacés de plus de deux minutes, les meurtres ne s'additionnent pas.
    const s = new Wanted();
    for (let k = 0; k < 5; k++) {
      s.report("murder", 0, 0, "police");
      run(s, SPREE.window + 1, 0, 0, true);
    }
    expect(s.stars).toBe(2);
    // La piste perdue (plus d'étoile), la tuerie est oubliée.
    const f = new Wanted();
    f.report("murder", 0, 0, "police");
    f.report("murder", 0, 0, "police");
    run(f, 200, 1000, 1000, false);
    expect(f.stars).toBe(0);
    f.report("murder", 0, 0, "police");
    expect(f.stars).toBe(2);
  });

  it("D341 : deux signalements du même meurtre (témoin du tireur, témoin de la victime) ne comptent qu'une fois", () => {
    const w = new Wanted();
    w.report("murder", 0, 0, "civilian", 1);
    w.report("murder", 30, 0, "civilian", 1);
    w.report("murder", 60, 0, "civilian", 1);
    run(w, CALL_DELAY + 0.5, 0, 0, false);
    expect(w.spree).toBe(1);
    expect(w.stars).toBe(2);
  });

  it("un gendarme tué fait quatre étoiles, le second (même tout de suite) cinq", () => {
    const k = new Wanted();
    k.report("kill_cop", 0, 0, "police");
    expect(k.stars).toBe(4);
    k.report("kill_cop", 0, 0, "police");
    expect(COP_KILLS_5).toBe(2);
    expect(k.stars).toBe(5);
    const two = new Wanted();
    two.report("kill_cop", 0, 0, "police", 2);
    expect(two.stars).toBe(5);
  });

  it("une infraction moins grave ne fait jamais baisser le niveau", () => {
    const w = new Wanted();
    w.set(5, 0, 0);
    w.report("hit_ped", 1, 1, "police");
    w.report("ram_police", 1, 1, "police");
    expect(w.stars).toBe(5);
  });

  it("un témoin qui téléphone signale un meurtre après le délai, la police seule voit une voiture percutée", () => {
    const w = new Wanted();
    w.report("murder", 3, 4, "civilian");
    run(w, CALL_DELAY - 0.5, 0, 0, false);
    expect(w.stars).toBe(0);
    run(w, 1, 0, 0, false);
    expect(w.stars).toBe(2);
    w.report("ram_police", 0, 0, "civilian");
    expect(w.pendingCalls).toBe(0);
  });

  it("les quatrième et cinquième étoiles refroidissent plus lentement et fouillent plus large", () => {
    expect(ESCAPE_TIME[5]).toBeGreaterThan(ESCAPE_TIME[3]);
    expect(SEARCH_RADIUS[5]).toBeGreaterThan(SEARCH_RADIUS[3]);
    const w = new Wanted();
    w.set(5, 0, 0);
    run(w, ESCAPE_TIME[5] - 1, SEARCH_RADIUS[5] + 100, 0, false);
    expect(w.stars).toBe(5);
    run(w, 2, SEARCH_RADIUS[5] + 100, 0, false);
    expect(w.stars).toBe(4);
    expect(w.radius).toBe(SEARCH_RADIUS[4]);
  });

  it("la fuite fait passer d'une à deux étoiles, sans toucher à trois", () => {
    const w = new Wanted();
    w.report("evade", 0, 0, "police");
    expect(w.stars).toBe(2);
    w.set(3, 0, 0);
    w.report("evade", 0, 0, "police");
    expect(w.stars).toBe(3);
  });

  it("vu par la police, on ne perd rien ; hors de vue et hors de la zone, une étoile tombe au bout du délai", () => {
    const w = new Wanted();
    w.set(2, 0, 0);
    run(w, 60, 5, 5, true);
    expect(w.stars).toBe(2);
    expect([w.lastX, w.lastY]).toEqual([5, 5]);
    const far = SEARCH_RADIUS[2] + 50;
    run(w, ESCAPE_TIME[2] - 1, far, 0, false);
    expect(w.stars).toBe(2);
    expect(w.escape).toBeGreaterThan(0.9);
    run(w, 1.5, far, 0, false);
    expect(w.stars).toBe(1);
    // La fouille continue autour du même point, plus petite.
    expect([w.lastX, w.lastY]).toEqual([5, 5]);
    expect(w.radius).toBe(SEARCH_RADIUS[1]);
    run(w, ESCAPE_TIME[1] + 0.5, far, 0, false);
    expect(w.stars).toBe(0);
    expect(w.radius).toBe(0);
  });

  it("dans la zone de recherche, la piste refroidit plus lentement", () => {
    const w = new Wanted();
    w.set(1, 0, 0);
    run(w, ESCAPE_TIME[1] + 1, 10, 0, false);
    expect(w.stars).toBe(1);
    run(w, ESCAPE_TIME[1] / INSIDE_RATE - ESCAPE_TIME[1], 10, 0, false);
    expect(w.stars).toBe(0);
  });

  it("être revu remet la fuite à zéro", () => {
    const w = new Wanted();
    w.set(1, 0, 0);
    run(w, ESCAPE_TIME[1] - 2, 500, 0, false);
    run(w, 0.1, 500, 0, true);
    expect(w.escape).toBe(0);
    run(w, ESCAPE_TIME[1] - 2, 500 + SEARCH_RADIUS[1] + 10, 0, false);
    expect(w.stars).toBe(1);
  });

  it("l'arrestation efface le niveau et les appels en attente", () => {
    const w = new Wanted();
    w.set(3, 0, 0);
    w.report("carjack", 0, 0, "civilian");
    w.clear();
    run(w, CALL_DELAY + 1, 0, 0, false);
    expect(w.stars).toBe(0);
    expect(w.seen).toBe(false);
  });

  it("`set` borne le niveau", () => {
    const w = new Wanted();
    w.set(9, 0, 0);
    expect(w.stars).toBe(MAX_STARS);
    w.set(-2, 0, 0);
    expect(w.stars).toBe(0);
  });
});

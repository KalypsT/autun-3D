import type { ChaseTarget } from "../core/chase";
import type { Colliders } from "../core/collision";
import { RoadWatch } from "../core/offenses";
import { OFFICER, Officers, shotHitChance, type OfficerShot, type Suspect } from "../core/officers";
import type { VehicleSpec, VehicleState } from "../core/vehicle";
import { ALPINES, BODY_MID, EvadeWatch, POLICE_EYE, policeSees, PURSUERS, Search, type PoliceUnit } from "../core/police";
import type { RoadGraph } from "../core/road-graph";
import type { Signals } from "../core/signals";
import { CRIMES, RAM_IMPACT, WITNESS, type Crime, type Wanted } from "../core/wanted";
import type { Traffic } from "./traffic";

/** Ce que la police doit savoir du joueur à chaque image. */
export interface PolicePlayer {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Cap du véhicule conduit ou du joueur (rad, 0 = nord). */
  heading: number;
  speed: number;
  driving: boolean;
  /** Le véhicule conduit (les gendarmes à pied l'évitent, il les renverse) ; null à pied. */
  vehicle: { state: VehicleState; spec: VehicleSpec } | null;
  /** Passants renversés par le véhicule du joueur à cette image (`PedSim.impact`) : nombre et vitesse du choc. */
  pedHits: number;
  pedHitSpeed: number;
  /** Passants tués par le véhicule du joueur à cette image (J5-4). */
  pedKills?: number;
  /** Altitude des pieds du joueur (sur un toit, D216) : la vue et les tirs des gendarmes en tiennent compte ; absente : murs infinis. */
  z?: number;
  /** À la nage (D241) : les gendarmes l'attendent au bord, sans tirer. */
  swimming?: boolean;
}

/**
 * Les passants vus comme témoins (D341) : le jeu y branche la foule (`PedsController`). Sans eux, seuls la police et les témoins désignés
 * (`WitnessScope.victim`) signalent.
 */
export interface Bystanders {
  /** Passants qui voient (x, y) à moins de `sight` m (sans mur) ou l'entendent à moins de `hear` m : emplacements dans `out`, du plus proche au plus loin. */
  witnesses(x: number, y: number, z: number | undefined, sight: number, hear: number, out: number[]): number;
  /** Identité du passant d'un emplacement. */
  idOf(slot: number): number;
  /** Le passant `id` est-il encore là, vivant, à l'emplacement `slot` ? */
  present(slot: number, id: number): boolean;
}

/**
 * Qui peut signaler une infraction que la police n'a pas vue (D341) : les passants qui la voient à moins de `sight` m, ou l'entendent à moins
 * de `hear` m ; `victim` : un témoin désigné qui la voit forcément (le conducteur qu'on sort de sa voiture : son emplacement de passant, ou −1
 * s'il n'est pas simulé).
 */
export interface WitnessScope {
  sight?: number;
  hear?: number;
  victim?: number;
}

/** Les témoins ordinaires : à vue, à `WITNESS.sight` m. */
export const SEEN: WitnessScope = { sight: WITNESS.sight };

/**
 * Reprise après une arrestation (D75, D105, D238) : à pied, à la sortie de la gendarmerie, sur le trottoir de l'avenue André Frenaud devant son
 * portail (à 5 m de lui et de la borne d'appel de la photo), dos à la cour et tourné vers l'avenue (cap −1,09 : le long de −s, repère du
 * bâtiment). Vérifié par des tests : sur la carte de navigation, à terre, sans obstacle, hors de la clôture et à moins de 30 m de la cour.
 */
export const ARREST_SPAWN = { x: 1761.4, y: 616.6, heading: -1.089 } as const;
/** Heures passées en cellule. */
export const ARREST_HOURS = 6;

/** La vue de la police est recalculée … fois par seconde. */
const SIGHT_HZ = 10;
/** Un passant tombe au-dessus de cette vitesse de choc (D44) : c'est « renverser ». */
const KNOCK_SPEED = 3.5;
/** L'équipage descend d'une voiture en poursuite arrêtée (moins de 0,6 m/s) à moins de … m d'un joueur à pied ou au pas (moins de 3 m/s) qu'elle voit. */
const DEPLOY_REACH = 28;
/** Les gendarmes remontent quand le joueur roule à plus de … m/s et qu'ils sont à plus de … m de lui. */
const RECALL_SPEED = 6;
const RECALL_GAP = 12;
/** Voitures de poursuite qui tirent en même temps à cinq étoiles (D85). */
const CAR_SHOOTERS = 2;

/**
 * La police dans le jeu (J4, D74) : elle regarde (ses voitures voient le joueur ou non), constate les infractions (vol, passant renversé,
 * voiture de police percutée, excès de vitesse et feu rouge sous ses yeux, refus de s'arrêter), règle le niveau de recherche, envoie des voitures
 * selon les étoiles et les dirige sur le joueur ou, quand elle l'a perdu, sur la zone de recherche.
 */
export class PoliceController {
  private readonly watch: RoadWatch;
  private readonly search = new Search(17);
  private readonly evade = new EvadeWatch();
  readonly units: PoliceUnit[] = [];
  private sightTimer = 0;
  private seen = false;
  private readonly target: ChaseTarget = { x: 0, y: 0, vx: 0, vy: 0 };
  /** Poursuivants imposés en plus des étoiles (`?chase=N`, essais). */
  minPursuers = 0;
  /** Gendarmes à pied (J4-5). */
  readonly officers: Officers;
  /** Le joueur vient d'être arrêté : le jeu le constate (`takeArrest`) et applique la peine. */
  private arrested = false;
  private readonly parked = new Set<number>();
  private readonly cars: { id: number; x: number; y: number; heading: number; speed: number; chasing: boolean }[] = [];
  private seq = 0;
  /** Tirage des appels des témoins (reproductible). */
  private callSeed = 0x2545f491;
  private readonly found: number[] = [];
  private bys: Bystanders | null = null;
  /** Tirs de la police à cette image (le jeu les dessine puis appelle `clearShots`), points de vie retirés au joueur depuis `takeDamage`, armes lâchées depuis `takeDrops`. */
  readonly shots: OfficerShot[] = [];
  private damage = 0;
  private readonly drops: { x: number; y: number }[] = [];
  private readonly carCool = new Map<number, number>();
  /** Ce que la minimap montre : voitures de police et zone de recherche quand la piste est perdue. */
  readonly minimap: { units: { x: number; y: number }[]; search: { x: number; y: number; r: number } | null } = { units: [], search: null };

  constructor(
    readonly wanted: Wanted,
    private readonly colliders: Colliders,
    private readonly road: () => RoadGraph | null,
    signals: () => Signals | null,
    /** La circulation, créée au besoin (la police en a besoin même avec « Circulation : Aucune »). */
    private readonly traffic: (create: boolean) => Traffic | null,
    /** Altitude du sol sous les gendarmes (vue et tirs en 3D, D216) ; absent : murs infinis. */
    private readonly ground: ((x: number, y: number) => number) | null = null,
    /** Profondeur d'eau en (x, y) (D241) : les gendarmes à pied n'y entrent pas au-delà de la taille ; absent : pas d'eau. */
    water: ((x: number, y: number) => number) | null = null,
  ) {
    this.watch = new RoadWatch(road, signals);
    this.officers = new Officers(colliders, ground, water);
  }

  /** Les passants témoins (D341) ; le niveau de recherche vérifie par eux qu'un témoin est encore là quand il appelle. */
  get bystanders(): Bystanders | null {
    return this.bys;
  }

  set bystanders(b: Bystanders | null) {
    this.bys = b;
    this.wanted.present = b ? (slot, id) => b.present(slot, id) : null;
  }

  private random(): number {
    this.callSeed = (Math.imul(this.callSeed, 1664525) + 1013904223) >>> 0;
    return this.callSeed / 4294967296;
  }

  /**
   * Un passant téléphone-t-il ? Le témoin désigné d'abord, puis les autres du plus proche au plus loin, chacun avec la probabilité propre à
   * l'infraction (`CRIMES[kind].call`) ; le premier qui se décide appelle. Personne ne la voit, ou personne ne se décide : rien.
   */
  private civilianCall(kind: Crime, x: number, y: number, scope: WitnessScope, z: number | undefined, count: number): void {
    const chance = CRIMES[kind].call;
    if (!(chance > 0)) return;
    const b = this.bys;
    const v = scope.victim;
    if (v !== undefined && (v < 0 || !b || b.present(v, b.idOf(v)))) {
      if (this.random() < chance) {
        this.wanted.report(kind, x, y, "civilian", count, v >= 0 && b ? { slot: v, id: b.idOf(v) } : undefined);
        return;
      }
    }
    if (!b) return;
    const found = this.found;
    found.length = 0;
    b.witnesses(x, y, z, scope.sight ?? 0, scope.hear ?? 0, found);
    for (const i of found) {
      if (i === v || this.random() >= chance) continue;
      this.wanted.report(kind, x, y, "civilian", count, { slot: i, id: b.idOf(i) });
      return;
    }
  }

  /** Ligne de vue d'un gendarme en (x, y) vers le joueur `p` : en 3D quand on connaît les altitudes (D216), sinon murs infinis. */
  private sight(x: number, y: number, p: PolicePlayer, circles = false): boolean {
    // Dans la fumée d'un fumigène (D327), personne ne vise le joueur.
    if (this.concealed?.(p.x, p.y)) return false;
    if (p.z !== undefined && this.ground) return this.colliders.sight(x, y, this.ground(x, y) + POLICE_EYE, p.x, p.y, p.z + BODY_MID, circles);
    return this.colliders.raycast(x, y, p.x, p.y, circles) === null;
  }

  /** Police armée (J5-5) : points de vie retirés au joueur par les tirs depuis le dernier appel (le jeu applique la moitié au volant). */
  takeDamage(): number {
    const d = this.damage;
    this.damage = 0;
    return d;
  }

  clearShots(): void {
    this.shots.length = 0;
  }

  /** Positions des gendarmes tués depuis le dernier appel : leur pistolet tombe là. */
  takeDrops(out: { x: number; y: number }[]): void {
    for (const d of this.drops) out.push(d);
    this.drops.length = 0;
  }

  /** Vrai une fois après une arrestation. */
  takeArrest(): boolean {
    const a = this.arrested;
    this.arrested = false;
    return a;
  }

  /** Après l'arrestation : plus de gendarmes à pied, voitures libérées, plus d'étoile. */
  reset(): void {
    this.officers.clear();
    this.shots.length = 0;
    this.damage = 0;
    this.drops.length = 0;
    this.carCool.clear();
    const t = this.traffic(false);
    for (const id of this.parked) t?.park(id, false);
    this.parked.clear();
    this.wanted.clear();
  }

  /** Équipages : descente près du joueur, rappel quand il s'en va en roulant, voitures libérées quand tous sont remontés. */
  private crews(dt: number, p: PolicePlayer, traffic: Traffic): void {
    const w = this.wanted, off = this.officers;
    const cars = this.cars;
    cars.length = 0;
    traffic.forEachPolice((id, x, y, heading, speed, chasing) => cars.push({ id, x, y, heading, speed, chasing }));
    if (w.stars > 0 && (!p.driving || p.speed < 3)) {
      for (const c of cars) {
        if (!c.chasing || c.speed > 0.6 || off.countOf(c.id) > 0 || Math.hypot(c.x - p.x, c.y - p.y) > DEPLOY_REACH) continue;
        if (!this.sight(c.x, c.y, p)) continue;
        // Portière gauche, et la droite pour le second à deux étoiles et plus.
        for (let k = 0; k < (w.stars >= 2 ? 2 : 1); k++) {
          const side = k === 0 ? -1 : 1;
          const x = c.x + Math.cos(c.heading) * 1.3 * side, y = c.y - Math.sin(c.heading) * 1.3 * side;
          off.spawn(x, y, c.heading, c.id, (c.id * 7919 + ++this.seq * 104729) >>> 0);
        }
        if (off.countOf(c.id) > 0) {
          traffic.park(c.id, true);
          this.parked.add(c.id);
        }
      }
    }
    if (w.stars === 0) off.recall(-1);
    else if (p.driving && p.speed > RECALL_SPEED) {
      for (const o of off.list) if (Math.hypot(o.x - p.x, o.y - p.y) > RECALL_GAP) off.recall(o.car);
    }
    // Armés à quatre étoiles et plus (D85) ; au volant, seulement à cinq (à quatre ils cherchent encore à arrêter la voiture).
    const armed = w.stars >= 4 && (!p.driving || w.stars >= 5);
    const suspect: Suspect = p.z === undefined ? { x: p.x, y: p.y, vx: p.vx, vy: p.vy, vehicle: p.vehicle } : { x: p.x, y: p.y, vx: p.vx, vy: p.vy, vehicle: p.vehicle, z: p.z };
    if (p.swimming) suspect.swimming = true;
    off.step(dt, suspect, (id) => traffic.policeCar(id), armed);
    this.damage += off.takeDamage();
    for (const sh of off.shots) if (this.shots.length < 48) this.shots.push(sh);
    off.clearShots();
    const killed = off.takeDeaths(this.drops);
    if (killed > 0) w.report("kill_cop", p.x, p.y, "police", killed);
    // Un gendarme blessé le voit : par balle ou par explosion, c'est tirer sur la police ; d'un coup, l'agresser (D341).
    const wounds = off.takeWounds();
    if (wounds & 2) w.report("shoot_cop", p.x, p.y, "police");
    else if (wounds & 1) w.report("assault_cop", p.x, p.y, "police");
    if (w.stars >= 5) this.carFire(dt, p);
    for (const id of this.parked) {
      if (off.countOf(id) > 0) continue;
      traffic.park(id, false);
      this.parked.delete(id);
    }
    if (off.takeHits() > 0) w.report("hit_cop", p.x, p.y, "police");
    if (off.arrested) {
      this.arrested = true;
      off.arrested = false;
      off.progress = 0;
    }
  }

  /**
   * Cinq étoiles : le passager d'une voiture de poursuite à moins de 35 m, avec le joueur dans sa vue (sans mur), tire par la vitre toutes les 1,5 s environ ;
   * moins précis qu'à pied (la voiture bouge), même dégât par balle.
   */
  private carFire(dt: number, p: PolicePlayer): void {
    const live = new Set<number>();
    // Au plus deux voitures tirent en même temps : les plus proches du joueur.
    let fired = 0;
    this.cars.sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y));
    for (const c of this.cars) {
      if (!c.chasing) continue;
      live.add(c.id);
      // Un équipage descendu ne tire plus de la voiture.
      if (this.officers.countOf(c.id) > 0) continue;
      const cd = (this.carCool.get(c.id) ?? 1.2) - dt;
      const d = Math.hypot(p.x - c.x, p.y - c.y);
      if (cd > 0 || d > 35 || fired >= CAR_SHOOTERS || !this.sight(c.x, c.y, p, true)) {
        this.carCool.set(c.id, Math.max(cd, 0));
        continue;
      }
      fired++;
      this.carCool.set(c.id, 1.5 + 0.5 * ((c.id * 2654435761) % 1000) / 1000);
      // Tirage reproductible par voiture et par instant : pas de hasard global.
      const roll = (((c.id * 7919 + this.seq++ * 104729) * 2654435761) >>> 0) / 4294967296;
      const hit = roll < shotHitChance(d, p.speed, true);
      if (hit) this.damage += OFFICER.damage;
      if (this.shots.length < 48) {
        const ux = (p.x - c.x) / (d || 1), uy = (p.y - c.y) / (d || 1), off = hit ? 0 : 1.2;
        this.shots.push({ x0: c.x + ux, y0: c.y + uy, x1: p.x - uy * off + (hit ? 0 : ux * 3), y1: p.y + ux * off + (hit ? 0 : uy * 3), hit });
      }
    }
    for (const id of this.carCool.keys()) if (!live.has(id)) this.carCool.delete(id);
  }

  /** Point caché par un nuage de fumigène (D327) : ni vu, ni visé. Branché par le jeu. */
  concealed: ((x: number, y: number) => boolean) | null = null;

  /** La police voit-elle ce point en ce moment ? */
  sees(x: number, y: number, z?: number): boolean {
    if (this.concealed?.(x, y)) return false;
    const t = this.traffic(false);
    if (!t) return false;
    return policeSees(t.policeUnits(this.units), x, y, this.colliders, z ?? this.ground?.(x, y), this.ground ?? undefined);
  }

  /**
   * Une infraction ponctuelle en (x, y) : comptée tout de suite si la police la voit, sinon peut-être signalée par un témoin (voir `WitnessScope` ;
   * `false` : la police seule). `z` : altitude des pieds de l'auteur (sur un toit, D216) ; absente : au sol. `count` : victimes (meurtres).
   */
  crime(kind: Crime, x: number, y: number, scope: WitnessScope | false, z?: number, count = 1): void {
    if (this.sees(x, y, z)) this.wanted.report(kind, x, y, "police", count);
    else if (scope) this.civilianCall(kind, x, y, scope, z, count);
  }

  update(dt: number, p: PolicePlayer): void {
    const w = this.wanted;
    const traffic = this.traffic(w.stars > 0 || this.minPursuers > 0);
    this.sightTimer -= dt;
    if (this.sightTimer <= 0) {
      this.sightTimer = 1 / SIGHT_HZ;
      if (traffic) traffic.policeUnits(this.units);
      else this.units.length = 0;
      // Les gendarmes à pied voient aussi (tout autour d'eux, comme en poursuite).
      for (const o of this.officers.list) if (o.mode === "run" || o.mode === "back") this.units.push({ x: o.x, y: o.y, heading: o.heading, chasing: true });
      this.seen = !this.concealed?.(p.x, p.y) && policeSees(this.units, p.x, p.y, this.colliders, p.z, this.ground ?? undefined);
      this.officers.concealed = this.concealed;
    }
    // Infractions de conduite : seulement sous les yeux de la police.
    if (p.driving) {
      const red = this.watch.update(p.x, p.y, p.heading, p.speed, dt);
      if (this.seen && red) w.report("red_light", p.x, p.y, "police");
      if (this.seen && this.watch.speeding) w.report("speeding", p.x, p.y, "police");
    }
    // Passant renversé : la police s'il la voit, sinon peut-être un autre passant qui a vu (la victime, à terre, ne compte pas).
    if (p.pedHits > 0 && p.pedHitSpeed >= KNOCK_SPEED) {
      if (this.seen) w.report("hit_ped", p.x, p.y, "police");
      else this.civilianCall("hit_ped", p.x, p.y, SEEN, p.z, 1);
    }
    // Passant tué par le véhicule : un meurtre (en plus de l'infraction de l'avoir renversé).
    if (p.pedKills) {
      if (this.seen) w.report("murder", p.x, p.y, "police", p.pedKills);
      else this.civilianCall("murder", p.x, p.y, SEEN, p.z, p.pedKills);
    }
    if (traffic && traffic.takeRam() > RAM_IMPACT) w.report("ram_police", p.x, p.y, "police");
    if (this.evade.update(dt, w.stars, this.seen, p.x, p.y, p.speed, this.units)) w.report("evade", p.x, p.y, "police");
    w.update(dt, p.x, p.y, this.seen);
    if (traffic) this.crews(dt, p, traffic);
    else this.officers.clear();
    // Renforts selon les étoiles ; la fouille quand la piste est perdue.
    if (traffic) {
      traffic.pursuers = Math.max(PURSUERS[w.stars] ?? 0, this.minPursuers);
      traffic.alpines = ALPINES[w.stars] ?? 0;
      this.search.update(dt, w, p.x, p.y, this.units, this.road());
      if (w.stars === 0 || w.seen) traffic.setChaseTarget(null);
      else {
        this.target.x = this.search.x;
        this.target.y = this.search.y;
        traffic.setChaseTarget(this.target);
      }
    }
    const m = this.minimap;
    m.units.length = 0;
    for (const u of this.units) m.units.push(u);
    m.search = w.stars > 0 && !w.seen ? { x: w.lastX, y: w.lastY, r: w.radius } : null;
  }
}

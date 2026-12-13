import { PED, ZONE } from "../data/nav";
import { crowdTarget } from "./crowd-density";
import type { HeightField } from "../data/types";
import { recipeFromSeed, type Recipe } from "./character";
import { coldAt, dressForCold, umbrellaShare } from "./dress";
import { crowdFeast, crowdVallon, crowdWeek, VALLON_BOX } from "./week";
import { LAKE } from "./fireworks";
import { downTime, fallShift, fallTurn, HIT_POSE, lyingTime, lyingVariant, phaseRate, STRONG_FALL, STUMBLE_TIME } from "./character-rig";
import type { Colliders, Resolution } from "./collision";
import { NavGraph, type Move } from "./nav-graph";
import type { Signals } from "./signals";
import { createCrowdState, type CrowdState } from "../render/crowd/crowd-types";
import type { Seat, Seats } from "./seats";
import { applyAppearance } from "./character";
import { LIFE_POSE } from "./character-rig";

/**
 * Simulation des passants (J2) : des promeneurs qui suivent le graphe piéton, évitent les autres et le joueur, attendent aux passages quand un
 * véhicule arrive, naissent et disparaissent autour du joueur. Logique pure : le rendu lit `state` (D37) ; rien ici ne dessine.
 *
 * Analogie : un théâtre dont les figurants n'existent que dans la salle. Chacun a un rôle (une file à suivre, une humeur) ; ceux qu'on voit de près
 * jouent à fond (évitement, collisions) ; ceux du fond de la salle se contentent de marcher sur leur rail.
 * Repère : celui du jeu (x vers l'est, y vers le nord, cap en rad, 0 = nord, sens horaire). `state` est en repère three (z = −y).
 *
 * Structures prévues pour la suite (J3 à J5) : tout est en tableaux (ajouter un champ ne casse rien) ; `state` (marche, attente, traversée, arrêt),
 * `fear` (0 à 1), `flags` réservés ; les autres systèmes liront ou pousseront les passants par `bodies` / `events` en J2-6.
 */

/** Un passant assis (`sit`, D198) est debout au sens des chocs et des alarmes : tout ce qui vaut `stumble` ou plus est à terre ou mort. */
export const PED_STATE = { walk: 0, wait: 1, cross: 2, idle: 3, sit: 4, stumble: 5, down: 6, dead: 7 } as const;

/** Vie de quartier (D198) : traits tirés à la naissance. */
const TRAIT = { phone: 1, jogger: 2, dog: 4 } as const;
/** Durée (s réelles) sur un banc, à une terrasse ; allure (m/s) pour aller s'asseoir et revenir à la file. */
const SIT_TIME = { bench: [20, 90], terrace: [35, 120], market: [90, 300], stage: [300, 600] } as const;
const SIT_WALK = 1.1;
/** Distance (m) au-delà de laquelle on ne va pas s'asseoir, et chance de s'arrêter s'asseoir à une fin de file quand une place est libre tout près. */
const SIT_REACH = 9;
const SIT_CHANCE = 0.3;

/** Distances (m) des paliers : près (évitement, collisions, tous les pas), milieu (un pas sur 3), loin (un pas sur 12). */
export const TIER_RANGE = [28, 80] as const;
const TIER_PERIOD = [1, 3, 12] as const;
const AVOID_RADIUS = 3;
const BODY = 0.28;
/** Rayon du joueur à pied (le même que `PLAYER_RADIUS` de `player.ts`). */
const PLAYER_BODY = 0.35;
/** Coque d'un véhicule inconnu : un cercle de 0,8 m. */
/** Vitesse de fuite (m/s) d'un passant paniqué. */
export const FLEE_SPEED = 3.8;
/** Durée de la fuite (s) du conducteur dont on prend la voiture. */
export const FLEE_TIME = 14;
/** Points de vie d'un passant (J5, D80). */
export const PED_HP = 100;
/** Sous ce niveau le passant est blessé : il s'enfuit plus lentement (il boite). */
export const WOUNDED_HP = 40;
/** Fuite (s) d'un passant touché ; blessé, il fuit plus longtemps. */
export const HURT_FLEE = 8;
export const WOUNDED_FLEE = 20;
/** Cadavres (J5-2, D80) : au plus `MAX_CORPSES` ; au-delà, le plus ancien s'enfonce dans le sol. Hors de vue ils s'enfoncent après `CORPSE_HIDDEN_LIFE` s, vus après `CORPSE_MAX_LIFE` s. */
export const MAX_CORPSES = 8;
export const CORPSE_HIDDEN_LIFE = 60;
export const CORPSE_MAX_LIFE = 150;
/** Durée (s) de l'enfoncement, et profondeur atteinte (m) : le corps gît à 24 cm du sol, il disparaît sous le terrain. */
export const SINK_TIME = 3;
const SINK_DEPTH = 0.6;
/** Un cadavre de moins de … s est un obstacle pour les voitures (elles s'arrêtent) ; plus ancien, elles passent (pas d'embouteillage permanent). */
const CORPSE_BLOCKS = 20;
/** Dégâts d'un véhicule au-delà de 3,5 m/s : `(vitesse − 3,5) × VEHICLE_DAMAGE` points de vie, soit la mort vers 50 km/h (13,9 m/s). */
export const VEHICLE_DAMAGE = 9.6;
const KNOCK_SPEED = 3.5;
/** Rayon d'alarme (m) d'un coup qui blesse et d'un meurtre : les passants à portée prennent peur et fuient loin de la scène (J5-4, D80). Le tir viendra avec J5-3 (40 m). */
export const ALARM_HURT = 12;
export const ALARM_KILL = 25;
/** Durée de la fuite (s) des témoins d'un coup, d'un meurtre. */
export const ALARM_FLEE = 6;
export const ALARM_KILL_FLEE = 10;
/** Un coup de feu effraie tout dans 40 m (J5-3). */
export const ALARM_SHOT = 40;
export const ALARM_SHOT_FLEE = 8;
/** Hauteur des yeux d'un passant et du milieu du corps de qui il regarde, au-dessus des pieds (m) : vue des témoins (D341). */
const WITNESS_EYE = 1.6;
const WITNESS_BODY = 1.1;
const DEFAULT_HULL: readonly (readonly [number, number])[] = [[0, 0.8]];

/**
 * Ordres donnés à un passant réquisitionné (phase 4, événements) : `none` il vit sa vie (sans disparaître), `flee` il fuit une menace en courant
 * sur le graphe piéton (il choisit aux carrefours les rues qui l'éloignent d'elle), `seek` il va droit vers un point (hors du graphe, en évitant
 * les murs), `hold` il reste sur place tourné vers un point, dans une pose (`LIFE_POSE`).
 */
export const ORDER = { none: 0, flee: 1, seek: 2, hold: 3 } as const;
/** Au-delà de cette distance (m) du joueur, un passant réquisitionné disparaît quand même (le directeur le voit à `alive`). */
const BORROW_RANGE = 450;
/** Profondeur de regard (arêtes) de la fuite volontaire, et longueur sous laquelle une arête ne compte pas pour un niveau. */
const FLEE_DEPTH = 2;
const FLEE_SHORT = 10;

export interface PedSimOptions {
  /** Nombre d'emplacements (passants possibles à la fois). */
  capacity: number;
  /** Graine du monde : la scène est reproductible pour une graine et une suite de pas données. */
  seed: number;
  /** false : tous les passants jouent à fond à chaque pas (comparaison de coût). */
  tiers?: boolean;
  /** false : ni évitement ni collisions (comparaison de coût). */
  avoid?: boolean;
  /** Naissances au plus par pas. */
  spawnPerStep?: number;
  /** true : les passants peuvent naître dans le champ de vision (captures du viewer) ; défaut false (jeu). */
  spawnInView?: boolean;
  /** Vie de quartier (D198) : bancs et terrasses, groupes, téléphone, joggeurs, têtes tournées. Défaut : non (les essais d'endurance restent ceux d'avant). */
  life?: boolean;
  /**
   * Emplacements réservés en fin de tableau (J4 : les gendarmes à pied) : la simulation ne les fait ni naître ni marcher, un autre système les place
   * (`setExternal`) ; ils sont dessinés par la même foule, vus par les voitures (`forEachNear`) et évités par les passants.
   */
  reserved?: number;
}

/**
 * Un véhicule de la circulation vu par les passants (J3-3b) : position, vitesse, coque. La simulation y écrit ce que le choc a coûté au véhicule
 * (`slow`, part de vitesse perdue 0 à 0,5, comme pour le véhicule du joueur dans `PedSim.impact`), à remettre à zéro par l'appelant à chaque pas.
 */
export interface TrafficBody {
  x: number;
  y: number;
  vx: number;
  vy: number;
  heading?: number;
  hull?: readonly (readonly [number, number])[];
  slow: number;
  speed: number;
  hits: number;
}

/** Ce que la simulation sait du joueur à chaque pas : position, vitesse, direction du regard, et le véhicule qu'il conduit. */
export interface Observer {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Direction du regard de la caméra (rad, 0 = nord, sens horaire). */
  yaw: number;
  /** Le joueur est à pied : les passants l'évitent comme un des leurs. */
  onFoot: boolean;
  /** Véhicule mobile du joueur (J2 : le seul danger aux passages) ; null sinon. `heading` et `hull` (cercles : décalage le long du cap, rayon) donnent sa coque. */
  vehicle: { x: number; y: number; vx: number; vy: number; heading?: number; hull?: readonly (readonly [number, number])[]; hornRange?: number } | null;
  /** Les véhicules de la circulation (J3) : les passants les évitent, attendent à l'entrée d'un passage devant eux et peuvent être heurtés. */
  vehicles?: readonly TrafficBody[];
  /** Coups de klaxon des voitures de la circulation à cet instant (J3-6) : les passants devant elles sursautent comme devant celui du joueur. */
  honks?: readonly NonNullable<Observer["vehicle"]>[];
  /** Klaxon (ou sonnette) enfoncé à ce pas : les passants devant lui sursautent, jusqu'à la portée `vehicle.hornRange` (35 m par défaut). */
  horn?: boolean;
  /** Heure de jeu (0 à 24) : règle le nombre de passants (D39). Défaut : midi. */
  hour?: number;
  /** Météo (D195) : part des passants dehors (`crowd`, 1 par beau temps) et allure (`walk`, plus vive sous la pluie) ; saison (0 à 3) et
   * pluie (0 à 1) pour leurs tenues et leurs parapluies (D197). Défaut : beau temps, l'été. */
  weather?: { crowd: number; walk: number; season?: number; rain?: number };
  /** Jour de la semaine (0 = lundi), pour le rythme de la semaine (D201 : marché, messe, promeneurs du dimanche) ; absent : sans effet. */
  weekday?: number;
  /** Fêtes en cours (D202 : foule autour des musiciens, au bord du lac, au marché de Noël). */
  feasts?: readonly string[];
}

/** Ce qui s'est passé à un passant à ce pas : pour les autres systèmes (J4 : témoins ; J5 : dégâts). `speed` : vitesse relative du choc (m/s). */
export interface PedEvent {
  kind: "hit" | "stumble" | "bump" | "near_miss" | "startled" | "hurt" | "killed";
  slot: number;
  x: number;
  y: number;
  speed: number;
}

/** Effet des passants sur le joueur à ce pas : le véhicule perd `slow` (0 à 0,5) de sa vitesse après un choc ; à pied, `bump` > 0 si on bouscule quelqu'un. */
export interface PedImpact {
  slow: number;
  speed: number;
  hits: number;
  bump: number;
  /** Passants tués par le véhicule du joueur à ce pas (J5-4 : le meurtre est une infraction). */
  kills: number;
}

export interface PedStats {
  spawns: number;
  despawns: number;
  /** Passants vivants et par palier au dernier pas. */
  alive: number;
  tiers: [number, number, number];
  /** Passants qui attendent à un passage, qui traversent, à l'arrêt. */
  waiting: number;
  crossing: number;
  idle: number;
  /** Naissances refusées faute d'endroit hors de vue. */
  spawnFailures: number;
  /** Passants heurtés (cumul) et ceux qui trébuchent ou sont à terre en ce moment. */
  hits: number;
  knocked: number;
  /** Cadavres présents (J5-2), et morts depuis le début (cumul). */
  corpses: number;
  /** Parmi eux, ceux qui s'enfoncent (ils ne comptent plus pour le plafond `MAX_CORPSES`). */
  sinking: number;
  deaths: number;
  /** Nombre de passants visé à cette heure, dans ce quartier, à cette vitesse ; zone du graphe piéton autour du joueur. */
  target: number;
  zone: number;
  /** Passants assis (bancs, terrasses) et en groupe (suiveurs) au dernier pas (D198). */
  sitting?: number;
  grouped?: number;
}

export const MASK_ZONE = (1 << PED.lane) | (1 << PED.path) | (1 << PED.pedestrianStreet) | (1 << PED.plaza) | (1 << PED.corner) | (1 << PED.crossing);
/** Points d'intérêt qu'un passant regarde en passant (D198) : fontaine, monument, lieu de culte. */
const POI_LOOK = (1 << 3) | (1 << 8) | (1 << 9);
const MASK_WALK = (1 << PED.lane) | (1 << PED.path) | (1 << PED.pedestrianStreet) | (1 << PED.plaza) | (1 << PED.corner);

const TAU = Math.PI * 2;
const angleDiff = (a: number, b: number): number => ((((a - b) % TAU) + 3 * Math.PI) % TAU) - Math.PI;

function hash32(a: number, b: number): number {
  let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x7f4a7c15, 0xc2b2ae35);
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  h ^= h >>> 12;
  return h >>> 0;
}

function nextRandom(rng: Uint32Array, i: number): number {
  const a = (rng[i]! + 0x6d2b79f5) >>> 0;
  rng[i] = a;
  let t = a;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/**
 * Un véhicule arrive-t-il sur ce point (un passage) ? Vrai si, dans les 3,5 prochaines secondes, il passe à moins de 5 m de lui. Un véhicule à l'arrêt
 * (moins de 1 m/s) ne menace personne : on le contourne. J3 y ajoutera la circulation et les feux.
 */
export function vehicleThreat(x: number, y: number, veh: { x: number; y: number; vx: number; vy: number } | null): boolean {
  if (!veh) return false;
  const speed = Math.hypot(veh.vx, veh.vy);
  if (speed < 1) return false;
  const rx = x - veh.x, ry = y - veh.y;
  const ahead = (rx * veh.vx + ry * veh.vy) / speed;
  const miss = Math.abs(rx * veh.vy - ry * veh.vx) / speed;
  return ahead > -2 && ahead < 8 + speed * 3.5 && miss < 5;
}

/**
 * Direction d'une poussée (ux, uy) par rapport au regard d'un personnage de cap `heading` (D211) : 0 poussé vers l'avant, π vers l'arrière,
 * positif vers sa droite (le cap compte de 0 au nord, dans le sens des aiguilles d'une montre).
 */
export function pushDir(ux: number, uy: number, heading: number): number {
  const fx = Math.sin(heading), fy = Math.cos(heading);
  return Math.atan2(ux * fy - uy * fx, ux * fx + uy * fy);
}

export class PedSim {
  readonly state: CrowdState;
  readonly stats: PedStats = { spawns: 0, despawns: 0, alive: 0, tiers: [0, 0, 0], waiting: 0, crossing: 0, idle: 0, spawnFailures: 0, hits: 0, knocked: 0, corpses: 0, sinking: 0, deaths: 0, target: 0, zone: ZONE.outskirts };
  /** Événements depuis le dernier `clearEvents` et effet sur le joueur au dernier pas. */
  readonly events: PedEvent[] = [];
  readonly impact: PedImpact = { slow: 0, speed: 0, hits: 0, bump: 0, kills: 0 };
  /**
   * Passants mis à terre par le joueur (D317) : renversés par son véhicule, ou frappés, touchés, soufflés au point de tomber ou de mourir.
   * Un passant n'y figure qu'une fois dans sa vie (il ne lâche qu'un portefeuille) ; le jeu les lit et vide la liste (`takeFelled`).
   */
  readonly felled: { x: number; y: number }[] = [];
  /** Feux de circulation (J3-3) : aux passages à feux, les passants attendent le rouge des voitures. Null : ils ne regardent que les véhicules. */
  signals: Signals | null = null;
  /** Appelé quand un emplacement reçoit un nouveau passant (le rendu l'habille). */
  onSpawn: ((slot: number, recipe: Recipe) => void) | null = null;

  private readonly n: number;
  /** Emplacements gérés par la simulation (les suivants sont réservés). */
  private readonly free: number;
  // Un tableau par champ (accès rapide, rien à allouer).
  private readonly x: Float32Array;
  private readonly y: Float32Array;
  private readonly heading: Float32Array;
  private readonly speed: Float32Array;
  private readonly want: Float32Array;
  private readonly edge: Int32Array;
  private readonly gen: Int32Array;
  private readonly dir: Int8Array;
  private readonly s: Float32Array;
  private readonly lat: Float32Array;
  private readonly latTarget: Float32Array;
  private readonly jx: Float32Array;
  private readonly jy: Float32Array;
  private readonly kx: Float32Array;
  private readonly ky: Float32Array;
  private readonly ox: Float32Array;
  private readonly oy: Float32Array;
  private readonly mode: Uint8Array;
  private readonly timer: Float32Array;
  private readonly fear: Float32Array;
  /** Fuite (s restantes) : le passant court, effrayé, jusqu'à la fin du compte (conducteur dont on a pris la voiture, J4). */
  private readonly panic: Float32Array;
  private readonly acc: Float32Array;
  /** Points de vie (J5). */
  private readonly hp: Float32Array;
  /** Déjà mis à terre par le joueur une fois (D317). */
  private readonly looted: Uint8Array;
  /** Cadavre : secondes depuis la mort, et temps d'enfoncement (0 : pas encore). */
  private readonly age: Float32Array;
  private readonly sink: Float32Array;
  /** Cap de fuite d'un passant touché (rad), pris quand il se relève ; NaN : aucun. */
  private readonly fleeDir: Float32Array;
  /**
   * Après un relevé (D213) : écart (rad) entre le corps dessiné et le sens de la file, qui s'efface en quelques dixièmes de seconde (il se tourne
   * vers sa file au lieu d'y sauter) ; et cap du corps au relevé, d'où part cet écart (NaN : rien à reprendre).
   */
  private readonly yawOff: Float32Array;
  private readonly yawFrom: Float32Array;
  /** Biais du corps (rad) quand il rejoint sa file en biais (D213), lissé. */
  private readonly slant: Float32Array;
  private readonly rng: Uint32Array;
  private readonly id: Uint32Array;
  private readonly tier: Uint8Array;
  /** Vie de quartier (D198) : place réservée, étape (0 y va, 1 assis, 2 revient), meneur du groupe (−1 : seul), écart latéral dans le groupe, traits, regard (s restantes). */
  private readonly seat: (Seat | null)[];
  private readonly sitPhase: Uint8Array;
  private readonly buddy: Int32Array;
  private readonly buddyLat: Float32Array;
  private readonly trait: Uint8Array;
  private readonly lookT: Float32Array;
  /** Phase 4 : réquisitionné par un événement, ordre en cours (`ORDER`), point visé ou menace, allure (m/s), pose tenue ; menace d'une fuite (NaN : aucune). */
  private readonly borrowed: Uint8Array;
  private readonly order: Uint8Array;
  private readonly ordX: Float32Array;
  private readonly ordY: Float32Array;
  private readonly ordSpeed: Float32Array;
  private readonly ordPose: Uint8Array;
  private readonly threatX: Float32Array;
  private readonly threatY: Float32Array;
  /** Places assises (bancs, terrasses) des tuiles chargées ; null : personne ne s'assoit. */
  seats: Seats | null = null;
  // Grille de voisinage : tête de liste par case (table de hachage) et chaînage.
  private readonly head = new Int32Array(4096).fill(-1);
  private readonly link: Int32Array;

  private frame = 0;
  private hour = 12;
  /** Allure selon la météo (D195), 1 par beau temps. */
  private walk = 1;
  /** Dernière météo reçue, pour habiller les passants qui naissent (D197). */
  private weather: Observer["weather"] | null = null;
  private excessCursor = 0;
  private spawned = 0;
  private spawnRng = 0;
  private readonly moves: Move[] = [];
  private readonly weights: number[] = [];
  private readonly res: Resolution = { x: 0, y: 0, nx: 0, ny: 0, hit: false };
  private readonly pt = { x: 0, y: 0 };
  private readonly tiers: boolean;
  private readonly avoid: boolean;
  private readonly spawnPerStep: number;
  private readonly life: boolean;

  constructor(
    private readonly graph: NavGraph,
    private readonly terrain: HeightField,
    private readonly colliders: Colliders | null,
    private readonly opt: PedSimOptions,
  ) {
    const n = (this.n = opt.capacity);
    this.free = Math.max(0, n - (opt.reserved ?? 0));
    this.tiers = opt.tiers ?? true;
    this.avoid = opt.avoid ?? true;
    this.spawnPerStep = opt.spawnPerStep ?? 2;
    this.life = opt.life ?? false;
    this.spawnRng = hash32(opt.seed, 0x51ed);
    this.state = createCrowdState(Array.from({ length: n }, () => recipeFromSeed(0)));
    this.state.alive = new Uint8Array(n);
    this.state.pose = new Uint8Array(n);
    this.state.poseT = new Float32Array(n);
    this.state.poseSide = new Int8Array(n);
    this.state.poseV = new Float32Array(n);
    this.state.poseVar = new Uint8Array(n);
    this.state.poseDir = new Float32Array(n);
    this.state.poseAmp = new Float32Array(n);
    this.state.held = new Uint8Array(n);
    this.state.look = new Float32Array(n);
    this.yawOff = new Float32Array(n);
    this.yawFrom = new Float32Array(n).fill(NaN);
    this.slant = new Float32Array(n);
    this.seat = new Array<Seat | null>(n).fill(null);
    this.sitPhase = new Uint8Array(n);
    this.buddy = new Int32Array(n).fill(-1);
    this.buddyLat = new Float32Array(n);
    this.trait = new Uint8Array(n);
    this.lookT = new Float32Array(n);
    this.borrowed = new Uint8Array(n);
    this.order = new Uint8Array(n);
    this.ordX = new Float32Array(n);
    this.ordY = new Float32Array(n);
    this.ordSpeed = new Float32Array(n);
    this.ordPose = new Uint8Array(n);
    this.threatX = new Float32Array(n).fill(NaN);
    this.threatY = new Float32Array(n).fill(NaN);
    this.jx = new Float32Array(n); this.jy = new Float32Array(n); this.kx = new Float32Array(n); this.ky = new Float32Array(n);
    this.x = new Float32Array(n); this.y = new Float32Array(n); this.heading = new Float32Array(n);
    this.speed = new Float32Array(n); this.want = new Float32Array(n); this.edge = new Int32Array(n).fill(-1); this.gen = new Int32Array(n);
    this.dir = new Int8Array(n); this.s = new Float32Array(n); this.lat = new Float32Array(n); this.latTarget = new Float32Array(n);
    this.ox = new Float32Array(n); this.oy = new Float32Array(n); this.mode = new Uint8Array(n); this.timer = new Float32Array(n);
    this.fear = new Float32Array(n); this.panic = new Float32Array(n); this.acc = new Float32Array(n); this.hp = new Float32Array(n).fill(PED_HP); this.looted = new Uint8Array(n); this.age = new Float32Array(n); this.sink = new Float32Array(n); this.fleeDir = new Float32Array(n).fill(NaN); this.rng = new Uint32Array(n); this.id = new Uint32Array(n);
    this.tier = new Uint8Array(n); this.link = new Int32Array(n).fill(-1);
  }

  get capacity(): number { return this.n; }

  /** Remplit tous les emplacements d'un coup (départ du jeu, du banc, des tests). */
  prefill(obs: Observer): void {
    this.hour = obs.hour ?? 12;
    this.weather = obs.weather ?? null;
    const hit = this.graph.nearest(obs.x, obs.y, 80, MASK_ZONE);
    this.stats.zone = hit ? this.graph.edgeZone(hit.edge) : ZONE.outskirts;
    this.stats.target = crowdTarget(this.free, this.hour, this.stats.zone, Math.hypot(obs.vx, obs.vy), this.crowdFactor(obs));
    let alive = 0;
    for (let pass = 0; pass < 12 && alive < this.stats.target; pass++) {
      for (let i = 0; i < this.free && alive < this.stats.target; i++) {
        if (this.state.alive![i]) continue;
        // Au départ personne n'a encore regardé : la première image n'est pas vide, les passants naissent n'importe où dans la couronne.
        if (this.spawn(i, obs, 8, 35, 125, true)) alive++;
      }
    }
    if (this.life) this.fillSeats(obs);
  }

  /**
   * Au chargement (D198) : une partie des places proches du joueur sont déjà prises (4 chaises de terrasse sur 10, un banc sur 4), par des
   * passants qui marchaient plus loin ; sinon les terrasses vues au départ seraient vides, le temps que les passants arrivent.
   */
  private fillSeats(obs: Observer): void {
    if (!this.seats) return;
    const h = this.hour, rain = this.weather?.rain ?? 0;
    const alive = this.state.alive!;
    let cursor = this.free - 1, k = 0;
    // Les plus proches d'abord : ce sont celles qu'on voit en arrivant.
    const near = [...this.seats.all()].filter((t) => t.occupant === -1 && Math.hypot(t.x - obs.x, t.y - obs.y) < 90);
    near.sort((a, b) => Math.hypot(a.x - obs.x, a.y - obs.y) - Math.hypot(b.x - obs.x, b.y - obs.y));
    for (const seat of near) {
      const open = seat.kind === "market" || seat.kind === "stage" || (seat.kind === "bench" ? h >= 7 && h < 21.5 && rain < 0.2 : h >= 8 && h < 23.5 && rain < 0.1);
      if (!open || hash32(hash32(Math.round(seat.x * 10), Math.round(seat.y * 10)), this.opt.seed) / 4294967296 > (seat.kind === "market" || seat.kind === "stage" ? 0.9 : seat.kind === "terrace" ? 0.4 : 0.25)) continue;
      // Le passant le plus loin du joueur, seul, debout : il « était déjà là ».
      while (cursor >= 0 && (!alive[cursor] || this.mode[cursor] !== PED_STATE.walk || this.buddy[cursor]! >= 0 || this.leads(cursor) || this.trait[cursor]! & TRAIT.jogger)) cursor--;
      if (cursor < 0) return;
      const hit = this.graph.nearest(seat.x, seat.y, 25, MASK_WALK);
      if (hit && this.seatNow(cursor, seat, hit)) k++;
      cursor--;
    }
    this.stats.sitting = k;
  }

  /**
   * Assied tout de suite le passant i à sa place, relié à la file `hit` (pour qu'il la rejoigne en se levant). Sans contrôle des murs :
   * une terrasse fermée de bacs (L'Augusto) se remplit aussi ; en se levant, on en sort en glissant à travers les bacs.
   */
  private seatNow(i: number, seat: Seat, hit: { edge: number; s: number; x: number; y: number }): boolean {
    this.edge[i] = hit.edge;
    this.gen[i] = this.graph.generation(hit.edge);
    this.s[i] = hit.s;
    this.startSit(i, seat);
    const st = this.state;
    st.x[i] = this.x[i] = seat.x;
    this.y[i] = seat.y;
    st.z[i] = -seat.y;
    this.sitPhase[i] = 1;
    this.heading[i] = seat.heading;
    st.yaw[i] = -seat.heading;
    st.y[i] = seat.z - 0.45;
    st.pose![i] = seat.kind === "market" ? 0 : seat.kind === "stage" ? LIFE_POSE.talk : LIFE_POSE.sit;
    st.poseT![i] = 1;
    st.speed[i] = 0;
    this.jx[i] = seat.x - hit.x;
    this.jy[i] = seat.y - hit.y;
    return true;
  }

  /** Fait avancer la simulation de `dt` secondes autour de l'observateur. */
  step(dt: number, obs: Observer): void {
    this.frame++;
    const st = this.state, alive = st.alive!, stats = this.stats;
    const v = Math.hypot(obs.vx, obs.vy);
    const rin = Math.min(35 + 3 * v, 110), rout = Math.min(rin + 90, 200);
    this.hour = obs.hour ?? 12;
    const imp = this.impact;
    imp.slow = imp.speed = imp.hits = imp.bump = imp.kills = 0;
    if (obs.horn && obs.vehicle) this.honk(obs.vehicle);
    if (obs.honks) for (const h of obs.honks) this.honk(h);
    // Quartier du joueur (zone de la file la plus proche) : deux fois par seconde suffisent.
    if (this.frame % 30 === 1) {
      const hit = this.graph.nearest(obs.x, obs.y, 80, MASK_ZONE);
      stats.zone = hit ? this.graph.edgeZone(hit.edge) : ZONE.outskirts;
    }
    stats.target = crowdTarget(this.free, this.hour, stats.zone, v, this.crowdFactor(obs));
    this.walk = obs.weather?.walk ?? 1;
    this.weather = obs.weather ?? null;
    if (this.avoid) this.buildGrid();
    if (this.life) this.lifeCleanup();
    let sitting = 0, grouped = 0;
    const t0 = TIER_RANGE[0] * TIER_RANGE[0], t1 = TIER_RANGE[1] * TIER_RANGE[1];
    let near = 0, mid = 0, far = 0, waiting = 0, crossing = 0, idle = 0, nAlive = 0, knocked = 0, corpses = 0, sinking = 0;
    for (let i = 0; i < this.free; i++) {
      if (!alive[i]) continue;
      const g = this.graph, e = this.edge[i]!;
      const dx = this.x[i]! - obs.x, dy = this.y[i]! - obs.y, d2 = dx * dx + dy * dy;
      // Hors de la couronne, ou sur une arête déchargée : le passant disparaît (réquisitionné par un événement, seulement très loin).
      const ring = this.borrowed[i] ? BORROW_RANGE : rout + 30;
      if (d2 > ring * ring || g.generation(e) !== this.gen[i]) {
        alive[i] = 0;
        stats.despawns++;
        continue;
      }
      const tier = !this.tiers || d2 < t0 ? 0 : d2 < t1 ? 1 : 2;
      this.tier[i] = tier;
      if (tier === 0) near++; else if (tier === 1) mid++; else far++;
      nAlive++;
      if (this.panic[i]! > 0) {
        this.panic[i] = Math.max(0, this.panic[i]! - dt);
        this.fear[i] = 1;
        if (this.panic[i] === 0 && this.order[i] !== ORDER.flee) this.threatX[i] = this.threatY[i] = NaN;
      } else if (this.fear[i]! > 0) this.fear[i] = Math.max(0, this.fear[i]! - dt * 0.35);
      if (this.mode[i]! >= PED_STATE.stumble) {
        this.knockedStep(i, dt, obs);
        if (!alive[i]) nAlive--;
        else if (this.mode[i] === PED_STATE.dead) {
          corpses++;
          if (this.sink[i]! > 0) sinking++;
        }
        else knocked++;
        continue;
      }
      if (obs.vehicle) this.vehicleContact(i, obs.vehicle, this.impact);
      if (obs.vehicles) for (const tv of obs.vehicles) this.vehicleContact(i, tv, tv);
      if (obs.onFoot && d2 < 4) this.footContact(i, obs, d2);
      if (this.mode[i]! >= PED_STATE.stumble) {
        knocked++;
        continue;
      }
      // Réquisitionné hors du graphe (aller vers un point, tenir une pose) : la simulation le place elle-même, sans file.
      const ord = this.order[i]!;
      if (ord === ORDER.seek || ord === ORDER.hold) {
        if (this.life) this.lookStep(i, dt);
        this.freeStep(i, dt);
        continue;
      }
      if (ord === ORDER.flee && tier === 0) this.shove(i);
      if (this.life && !this.borrowed[i]) {
        this.lookStep(i, dt);
        if (this.mode[i] === PED_STATE.sit) {
          if (this.panic[i]! > 0 || this.fear[i]! > 0.6) this.standUp(i);
          else {
            this.sitStep(i, dt);
            sitting++;
            continue;
          }
        }
        const b = this.buddy[i]!;
        if (b >= 0 && this.panic[i]! <= 0 && this.follow(i, b, tier, dt)) {
          grouped++;
          const m2 = this.mode[i]!;
          if (m2 === PED_STATE.wait) waiting++; else if (m2 === PED_STATE.cross) crossing++; else if (m2 === PED_STATE.idle) idle++;
          continue;
        }
      }
      this.acc[i]! += dt;
      const period = TIER_PERIOD[tier]!;
      if (period === 1 || (this.frame + this.id[i]!) % period === 0) {
        this.think(i, this.acc[i]!, tier, obs);
        this.acc[i] = 0;
      }
      // Avance le long de l'arête, à chaque image pour tous (une addition) ; les changements d'arête sont immédiats.
      const mode = this.mode[i]!;
      if (mode === PED_STATE.walk || mode === PED_STATE.cross) {
        this.s[i]! += this.dir[i]! * this.speed[i]! * (mode === PED_STATE.cross ? 1.25 : 1) * dt;
        const len = g.edgeLength(this.edge[i]!);
        if (this.s[i]! < 0 || this.s[i]! > len) this.arrive(i, len, obs);
      } else if (mode === PED_STATE.idle) {
        this.timer[i]! -= dt;
        if (this.timer[i]! <= 0) this.mode[i] = PED_STATE.walk;
      }
      this.place(i, tier, dt);
      const m2 = this.mode[i]!;
      if (m2 === PED_STATE.wait) waiting++; else if (m2 === PED_STATE.cross) crossing++; else if (m2 === PED_STATE.idle) idle++;
    }
    if (this.life) {
      if (this.frame % 60 === 7) this.summonStaff();
      this.groupTalk();
      stats.sitting = sitting;
      stats.grouped = grouped;
    }
    // Trop de monde pour l'heure ou le quartier : les passants à l'écart (hors de vue, ou à plus de 60 m) s'en vont, deux au plus par pas.
    // Les écarts à la cible se comptent en entiers : sans cela, un déficit de 1 faisait naître 2 passants, l'excès de 1 en retirait 2 (souvent les nouveaux-nés,
    // à plus de 60 m), et la foule se renouvelait en boucle à chaque pas (mesure sur téléphone : 20 naissances par seconde à l'arrêt).
    // Les cadavres (J5-2) ne comptent pas comme des passants : ils ne font ni naître ni partir les autres.
    nAlive -= corpses;
    const goal = Math.round(stats.target);
    if (nAlive > goal) {
      let leaving = Math.min(2, nAlive - goal);
      for (let k = 0; k < this.free && leaving > 0; k++) {
        const i = (this.excessCursor + k) % this.free;
        if (!alive[i] || this.mode[i] === PED_STATE.dead || this.borrowed[i]) continue;
        const dx = this.x[i]! - obs.x, dy = this.y[i]! - obs.y, d = Math.hypot(dx, dy);
        const hidden = d > 30 && Math.abs(angleDiff(Math.atan2(dx, dy), obs.yaw)) > 1.0;
        if (hidden || d > 60) {
          alive[i] = 0;
          stats.despawns++;
          nAlive--;
          this.excessCursor = i + 1;
          leaving--;
        }
      }
    }
    stats.alive = nAlive;
    stats.knocked = knocked;
    stats.corpses = corpses;
    stats.sinking = sinking;
    stats.tiers = [near, mid, far];
    stats.waiting = waiting;
    stats.crossing = crossing;
    stats.idle = idle;
    // Naissances : les emplacements libres se remplissent, au plus `spawnPerStep` par pas.
    let attempts = nAlive < goal ? Math.min(this.spawnPerStep, goal - nAlive) : 0;
    for (let i = 0; i < this.free && attempts > 0; i++) {
      if (alive[i]) continue;
      attempts--;
      this.spawn(i, obs, 6, rin, rout);
    }
  }

  // --- Naissance --------------------------------------------------------------------------------------------------

  private random(): number {
    this.spawnRng = (this.spawnRng + 0x6d2b79f5) >>> 0;
    let t = this.spawnRng;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** Cherche un endroit de la couronne, hors du champ de vision, sur une file piétonne ; renvoie vrai si le passant est né. */
  private spawn(i: number, obs: Observer, tries: number, rin = 35, rout = 125, anywhere = false): boolean {
    for (let k = 0; k < tries; k++) {
      const a = this.random() * TAU, r = rin * 0.6 + this.random() * (rout - rin * 0.6);
      const px = obs.x + Math.sin(a) * r, py = obs.y + Math.cos(a) * r;
      const hit = this.graph.nearest(px, py, 25, MASK_WALK);
      if (!hit) continue;
      // Les files fréquentées attirent plus de monde.
      if (this.random() > 0.15 + 0.85 * (this.graph.edgeFoot(hit.edge) / 255)) continue;
      // Hors du champ de vision de la caméra (±55°), sauf au loin : sinon on le dit (spawnFailures) et on réessaie.
      const bearing = Math.atan2(hit.x - obs.x, hit.y - obs.y);
      const dist = Math.hypot(hit.x - obs.x, hit.y - obs.y);
      // Derrière la caméra (plus de 86° du regard) on peut naître plus près : le joueur ne le voit pas ; devant, au-delà de `rin`.
      const behind = Math.abs(angleDiff(bearing, obs.yaw)) > 1.5;
      if (dist < (anywhere ? 8 : behind ? rin * 0.6 : rin - 5) || dist > rout + 20) continue;
      if (!anywhere && !this.opt.spawnInView && dist < 140 && Math.abs(angleDiff(bearing, obs.yaw)) < 0.95) {
        this.stats.spawnFailures++;
        if (k < tries - 1) continue;
        if (dist < rin + 40) return false;
      }
      this.place0(i, hit.edge, hit.s, hit.x, hit.y);
      if (this.life) this.lifeAtBirth(i, anywhere, obs);
      return true;
    }
    return false;
  }

  private place0(i: number, edge: number, s: number, x: number, y: number, forced: number | null = null): void {
    this.spawned++;
    // Graine : monde, voie, heure de jeu et case de 6 m : la même personne se trouve au même endroit à la même heure (D39). Deux passants vivants
    // n'ont jamais la même graine (deux jumeaux côte à côte se verraient).
    const way = this.graph.edgeWay(edge) % 4294967296;
    let seed = hash32(hash32(this.opt.seed ^ way, Math.floor(this.hour)), hash32(Math.round(x / 6) + 4096, Math.round(y / 6) + 4096));
    if (forced !== null) seed = forced >>> 0;
    for (let guard = 0; guard < 8 && this.taken(i, seed); guard++) seed = hash32(seed, guard + 1);
    this.rng[i] = seed ^ 0xa511e9b3;
    this.id[i] = seed;
    const season = this.weather?.season ?? 1, rain = this.weather?.rain ?? 0;
    let recipe = dressForCold(recipeFromSeed(seed), seed, coldAt(this.hour, season, rain));
    // Sous la pluie, une partie des passants (pas ceux en tenue de sport) ouvre un parapluie (D197).
    if (recipe.outfit !== "sport" && ((seed >>> 7) % 1000) / 1000 < umbrellaShare(rain)) recipe = { ...recipe, umbrella: true };
    this.state.recipes[i] = recipe;
    this.edge[i] = edge;
    this.gen[i] = this.graph.generation(edge);
    this.s[i] = s;
    this.dir[i] = nextRandom(this.rng, i) < 0.5 ? 1 : -1;
    const r = nextRandom(this.rng, i);
    // 6 % courent, les autres marchent entre 0,9 et 1,7 m/s (les seniors plus lentement).
    this.want[i] = r < 0.06 ? 3.4 + nextRandom(this.rng, i) * 1.4 : (recipe.age === "senior" ? 0.85 : 1.05) + nextRandom(this.rng, i) * 0.55;
    this.speed[i] = this.want[i]!;
    this.lat[i] = this.latTarget[i] = (nextRandom(this.rng, i) - 0.5) * 0.5;
    this.ox[i] = this.oy[i] = 0;
    this.jx[i] = this.jy[i] = this.kx[i] = this.ky[i] = 0;
    this.yawOff[i] = 0;
    this.yawFrom[i] = NaN;
    this.slant[i] = 0;
    this.state.pose![i] = 0;
    this.mode[i] = PED_STATE.walk;
    this.timer[i] = 0;
    this.fear[i] = 0;
    this.panic[i] = 0;
    this.acc[i] = 0;
    this.hp[i] = PED_HP;
    this.looted[i] = 0;
    this.age[i] = this.sink[i] = 0;
    this.fleeDir[i] = NaN;
    this.trait[i] = 0;
    this.buddy[i] = -1;
    this.lookT[i] = 0;
    this.state.look![i] = 0;
    this.borrowed[i] = 0;
    this.order[i] = ORDER.none;
    this.threatX[i] = this.threatY[i] = NaN;
    this.x[i] = x;
    this.y[i] = y;
    this.heading[i] = this.dir[i]! > 0 ? this.graph.pointAt(edge, s, this.pt) : this.graph.pointAt(edge, s, this.pt) + Math.PI;
    this.state.alive![i] = 1;
    this.state.phase[i] = nextRandom(this.rng, i) * TAU;
    this.stats.spawns++;
    this.onSpawn?.(i, recipe);
  }

  /** Un autre passant vivant a-t-il déjà cette graine ? */
  private taken(self: number, seed: number): boolean {
    for (let j = 0; j < this.n; j++) if (j !== self && this.state.alive![j] && this.id[j] === seed) return true;
    return false;
  }

  // --- Décisions --------------------------------------------------------------------------------------------------

  /** Décisions d'un passant (à son rythme selon le palier) : évitement, vitesse, côté de la file, attente aux passages. */
  private think(i: number, dt: number, tier: number, obs: Observer): void {
    const mode = this.mode[i]!;
    if (mode === PED_STATE.wait) {
      // Attente à l'entrée d'un passage : on traverse quand plus rien n'arrive.
      if (!this.threat(this.x[i]!, this.y[i]!, obs) && !this.redForWalkers(i)) this.mode[i] = PED_STATE.cross;
      return;
    }
    // Un passant effrayé (klaxon, véhicule trop près) presse le pas.
    let target = this.want[i]! * this.walk * (1 + 0.6 * this.fear[i]!);
    if (this.panic[i]! > 0) target = Math.max(target, FLEE_SPEED);
    const fleeing = this.order[i] === ORDER.flee;
    if (fleeing) target = this.ordSpeed[i]!;
    if (this.hp[i]! < WOUNDED_HP) target *= 0.7;
    // Fuite volontaire : la menace est devant lui, sur son chemin : il fait demi-tour.
    if ((fleeing || this.panic[i]! > 0) && !Number.isNaN(this.threatX[i]!) && mode !== PED_STATE.cross) this.turnFromThreat(i);
    if (this.tiers && tier > 0) {
      // Pas d'évitement au loin, mais une allure qui monte (3 m/s²) : après un relevé ou une attente, il ne passe pas de l'arrêt à la marche
      // d'une image à l'autre (D213). Il ralentit d'un coup, comme avant.
      this.speed[i] = Math.min(target, this.speed[i]! + 3 * dt);
      return;
    }
    if (this.avoid && tier === 0 && mode !== PED_STATE.idle) {
      // Celui qui fuit (un voleur) ne ralentit pas derrière les autres : il s'écarte et bouscule (`shove`).
      const t2 = this.avoidNeighbors(i, target, obs);
      if (!fleeing) target = t2;
    }
    const k = Math.min(1, dt * 3);
    this.speed[i]! += (target - this.speed[i]!) * k;
    this.lat[i]! += (this.latTarget[i]! - this.lat[i]!) * Math.min(1, dt * 2);
  }

  /** Vitesse retenue compte tenu des voisins devant, et côté de la file (on tient sa droite, on s'écarte d'un obstacle). */
  private avoidNeighbors(i: number, target: number, obs: Observer): number {
    const h = this.heading[i]!, fx = Math.sin(h), fy = Math.cos(h), rx = fy, ry = -fx;
    const px = this.x[i]!, py = this.y[i]!;
    let best = target, push = 0;
    const cx = Math.floor(px / 4), cy = Math.floor(py / 4);
    const visit = (jx: number, jy: number, jh: number, jv: number): void => {
      const rxp = jx - px, ryp = jy - py;
      const along = rxp * fx + ryp * fy, side = rxp * rx + ryp * ry;
      if (along < -0.2 || along > AVOID_RADIUS || Math.abs(side) > 1.1) return;
      const same = Math.cos(jh - h) > 0;
      // Devant, dans le même sens : on ralentit derrière ; en sens inverse : on se serre à droite ; dans l'axe : on s'écarte.
      if (same) best = Math.min(best, Math.max(0, (along - 0.7) * 0.9) + Math.min(jv, 0.6));
      push += side > 0 ? -1 : 1;
      if (along < 0.7 && Math.abs(side) < 0.6) best = Math.min(best, 0.3);
    };
    for (let ix = cx - 1; ix <= cx + 1; ix++) {
      for (let iy = cy - 1; iy <= cy + 1; iy++) {
        for (let j = this.head[this.hash(ix, iy)]!; j >= 0; j = this.link[j]!) {
          if (j !== i) visit(this.x[j]!, this.y[j]!, this.heading[j]!, this.speed[j]!);
        }
      }
    }
    if (obs.onFoot) visit(obs.x, obs.y, Math.atan2(obs.vx, obs.vy), Math.hypot(obs.vx, obs.vy));
    // Côté de la file : milieu de la droite par défaut ; un obstacle pousse vers la droite (push > 0) ou la gauche.
    const half = Math.max(0.2, Math.min(1.2, this.graph.edgeWidth(this.edge[i]!) / 2) - 0.3);
    this.latTarget[i] = Math.max(-half, Math.min(half, 0.3 * half + push * 0.35));
    return best;
  }

  /** Le passant est à l'entrée d'un passage à feux et le feu des piétons n'est pas au vert (les voitures roulent encore). */
  private redForWalkers(i: number): boolean {
    if (!this.signals || this.graph.edgeType(this.edge[i]!) !== PED.crossingSignal) return false;
    return this.signals.pedWalk(this.x[i]!, this.y[i]!, this.graph.edgeWay(this.edge[i]!)) === false;
  }

  private threat(x: number, y: number, obs: Observer): boolean {
    if (vehicleThreat(x, y, obs.vehicle)) return true;
    if (obs.vehicles) for (const v of obs.vehicles) if (vehicleThreat(x, y, v)) return true;
    return false;
  }

  /** Fin de l'arête : choisit la suite (tout droit de préférence, jamais demi-tour s'il y a mieux), attend si un passage est dangereux. */
  private arrive(i: number, len: number, obs: Observer): void {
    const g = this.graph;
    const e = this.edge[i]!, forward = this.dir[i]! > 0;
    const moves = this.moves;
    moves.length = 0;
    const n = g.next(e, forward ? 1 : 0, moves);
    const h = this.heading[i]!;
    let total = 0;
    const w = this.weights;
    w.length = 0;
    for (let k = 0; k < n; k++) {
      const m = moves[k]!, ne = Math.floor(m / 2), rev = m & 1;
      if (ne === e && rev === (forward ? 1 : 0)) {
        w.push(0.02);
        total += 0.02;
        continue;
      }
      const typ = g.edgeType(ne);
      const cap = g.pointAt(ne, rev ? g.edgeLength(ne) : 0, this.pt) + (rev ? Math.PI : 0);
      const dh = Math.abs(angleDiff(cap, h));
      let wt = (0.25 + g.edgeFoot(ne) / 255) * (dh < 0.5 ? 1 : dh < 1.3 ? 0.5 : 0.15);
      if (typ === PED.crossing || typ === PED.crossingSignal) wt *= 0.6;
      else if (typ === PED.crossingImplicit) wt *= 0.2;
      else if (typ === PED.path) wt *= 0.7;
      // On ne repart pas en sens inverse sur l'arête d'où l'on vient.
      w.push(wt);
      total += wt;
    }
    if (n === 0 || total <= 0) {
      // Impasse, bord du monde ou voisine pas encore chargée : demi-tour.
      this.dir[i] = -this.dir[i]!;
      this.s[i] = Math.min(Math.max(this.s[i]!, 0), len);
      return;
    }
    const fleeing = this.order[i] === ORDER.flee;
    let pick = 0;
    if ((fleeing || this.panic[i]! > 0) && !Number.isNaN(this.threatX[i]!)) pick = this.escapeMove(i, e, forward, n);
    else {
      let r = nextRandom(this.rng, i) * total;
      for (let k = 0; k < n; k++) {
        r -= w[k]!;
        if (r < 0) {
          pick = k;
          break;
        }
      }
    }
    const m = moves[pick]!, ne = Math.floor(m / 2), rev = m & 1;
    const over = forward ? this.s[i]! - len : -this.s[i]!;
    this.edge[i] = ne;
    this.gen[i] = g.generation(ne);
    this.dir[i] = rev ? -1 : 1;
    this.s[i] = rev ? g.edgeLength(ne) - over : over;
    this.s[i] = Math.min(Math.max(this.s[i]!, 0), g.edgeLength(ne));
    // Le décalage latéral (à droite du sens de marche) tourne avec la file : dans un virage serré (un fuyard en prend), le corps sauterait
    // d'une image à l'autre. L'écart est reporté dans le décalage d'esquive, qui s'efface en marchant (D213).
    const hOld = this.heading[i]!, hNew = g.pointAt(ne, this.s[i]!, this.pt) + (rev ? Math.PI : 0), lt = this.lat[i]!;
    this.jx[i]! += lt * (Math.cos(hOld) - Math.cos(hNew));
    this.jy[i]! += lt * (Math.sin(hNew) - Math.sin(hOld));
    const typ = g.edgeType(ne);
    if (typ === PED.crossing || typ === PED.crossingSignal || typ === PED.crossingImplicit) {
      // Un fuyard (voleur) traverse sans attendre ; les autres attendent que la voie soit libre.
      this.mode[i] = !fleeing && (this.threat(this.x[i]!, this.y[i]!, obs) || this.redForWalkers(i)) ? PED_STATE.wait : PED_STATE.cross;
    } else if (this.mode[i] === PED_STATE.cross) {
      this.mode[i] = PED_STATE.walk;
    }
    if (this.borrowed[i] || this.panic[i]! > 0) return;
    if (this.life && this.mode[i] === PED_STATE.walk && this.lifeArrive(i)) return;
    // Un arrêt de temps en temps (vitrine, banc, conversation) : un peu plus sur les places et dans les rues fréquentées.
    if (this.mode[i] === PED_STATE.walk && nextRandom(this.rng, i) < (typ === PED.plaza ? 0.1 : 0.03)) {
      this.mode[i] = PED_STATE.idle;
      this.timer[i] = 3 + nextRandom(this.rng, i) * 8;
      this.speed[i] = 0;
    }
  }

  // --- Position et sortie ----------------------------------------------------------------------------------------

  /** Position dans le monde : point de l'arête, décalage latéral, repoussement des obstacles (palier proche), hauteur ; écrit dans `state`. */
  private place(i: number, tier: number, dt: number): void {
    const g = this.graph, e = this.edge[i]!, dir = this.dir[i]!;
    const hd = g.pointAt(e, this.s[i]!, this.pt) + (dir > 0 ? 0 : Math.PI);
    this.heading[i] = hd;
    // D213 : au premier pas après un relevé, le corps part du cap qu'il avait au sol, puis se tourne vers sa file.
    if (!Number.isNaN(this.yawFrom[i]!)) {
      this.yawOff[i] = angleDiff(this.yawFrom[i]!, hd);
      this.yawFrom[i] = NaN;
    }
    if (this.yawOff[i] !== 0) {
      // Il se tourne en douceur, à 6 rad/s au plus : un demi-tour (chute violente qui l'a fait tourner) prend un peu plus d'une demi-seconde.
      const off = this.yawOff[i]!, turn = Math.min(Math.abs(off) * (1 - Math.exp(-dt * 6)), 6 * dt);
      this.yawOff[i] = Math.abs(off) - turn < 1e-3 ? 0 : off - Math.sign(off) * turn;
    }
    let retX = 0, retY = 0;
    // Latéral : positif à droite du sens de marche.
    const lat = this.lat[i]!;
    // Écart d'esquive (klaxon, véhicule) : une vitesse qui s'amortit, puis un retour lent vers la file.
    if (this.kx[i] !== 0 || this.ky[i] !== 0) {
      this.jx[i]! += this.kx[i]! * dt;
      this.jy[i]! += this.ky[i]! * dt;
      const damp = Math.exp(-dt * 4);
      this.kx[i]! *= damp;
      this.ky[i]! *= damp;
      if (Math.abs(this.kx[i]!) + Math.abs(this.ky[i]!) < 0.05) this.kx[i] = this.ky[i] = 0;
    } else if (this.jx[i] !== 0 || this.jy[i] !== 0) {
      // Retour vers la file, en marchant (D213) : pas plus vite qu'un pas de côté à l'allure du passant (il ne glisse pas sur le pavé).
      const back = Math.max(0, 1 - dt * 1.5);
      let rx = this.jx[i]! * (back - 1), ry = this.jy[i]! * (back - 1);
      const cap = (0.5 * this.speed[i]! + 0.1) * dt, len = Math.hypot(rx, ry);
      if (len > cap) {
        rx *= cap / len;
        ry *= cap / len;
      }
      this.jx[i]! += rx;
      this.jy[i]! += ry;
      if (dt > 0) {
        retX = rx / dt;
        retY = ry / dt;
      }
      if (Math.abs(this.jx[i]!) + Math.abs(this.jy[i]!) < 0.02) this.jx[i] = this.jy[i] = 0;
    }
    let px = this.pt.x + Math.cos(hd) * lat + this.jx[i]!, py = this.pt.y - Math.sin(hd) * lat + this.jy[i]!;
    if (this.colliders && this.avoid && tier === 0) {
      const r = this.colliders.resolveInto(this.res, px, py, BODY);
      const tx = r.hit ? r.x - px : 0, ty = r.hit ? r.y - py : 0;
      const k = Math.min(1, dt * 12);
      this.ox[i]! += (tx - this.ox[i]!) * k;
      this.oy[i]! += (ty - this.oy[i]!) * k;
    } else {
      const decay = Math.max(0, 1 - dt * 4);
      this.ox[i]! *= decay;
      this.oy[i]! *= decay;
    }
    px += this.ox[i]!;
    py += this.oy[i]!;
    this.x[i] = px;
    this.y[i] = py;
    const st = this.state, walking = this.mode[i] === PED_STATE.walk || this.mode[i] === PED_STATE.cross, fwd = walking ? this.speed[i]! : 0;
    // Le retour vers la file s'ajoute à la marche : le corps fait face à son vrai chemin (en biais) et ses pas suivent sa vraie vitesse (D213).
    const vAlong = retX * Math.sin(hd) + retY * Math.cos(hd), vSide = retX * Math.cos(hd) - retY * Math.sin(hd);
    const v = walking ? Math.hypot(fwd + vAlong, vSide) : fwd;
    const slantTo = walking ? Math.max(-0.6, Math.min(0.6, Math.atan2(vSide, fwd + vAlong))) * Math.min(1, Math.max(0, (v - 0.1) / 0.5)) : 0;
    const slant = (this.slant[i]! += (slantTo - this.slant[i]!) * Math.min(1, dt * 5));
    st.x[i] = px;
    st.z[i] = -py;
    st.y[i] = this.terrain.heightAt(px, py, st.y[i]);
    st.yaw[i] = -(hd + this.yawOff[i]! + slant);
    st.speed[i] = v;
    st.phase[i] = (st.phase[i]! + phaseRate(v, st.recipes[i]!.height) * dt) % TAU;
    if (this.life && this.mode[i]! <= PED_STATE.idle) st.pose![i] = this.trait[i]! & TRAIT.phone ? LIFE_POSE.phone : 0;
  }

  // --- Chocs, esquives, klaxon -----------------------------------------------------------------------------------

  private event(kind: PedEvent["kind"], i: number, speed: number): void {
    if (this.events.length < 256) this.events.push({ kind, slot: i, x: this.x[i]!, y: this.y[i]!, speed });
  }

  /** Le passant `i` vient d'être mis à terre par le joueur : noté une fois dans sa vie (64 non lus au plus). */
  private fell(i: number): void {
    if (this.looted[i] || this.felled.length >= 64) return;
    this.looted[i] = 1;
    this.felled.push({ x: this.x[i]!, y: this.y[i]! });
  }

  /** Les passants mis à terre depuis le dernier appel (D317), ajoutés à `out` ; la liste est vidée. */
  takeFelled(out: { x: number; y: number }[]): void {
    for (const f of this.felled) out.push(f);
    this.felled.length = 0;
  }

  /** Vide la liste d'événements (celui qui les lit s'en charge ; au-delà de 256 non lus, les nouveaux sont perdus). */
  clearEvents(): void {
    this.events.length = 0;
  }

  /** Esquive : une vitesse d'écart (m/s) dans la direction (dx, dy) unitaire ; le passant presse le pas. */
  private startle(i: number, dx: number, dy: number, speed: number, silent = false): void {
    this.kx[i]! += dx * speed;
    this.ky[i]! += dy * speed;
    if (this.fear[i]! < 0.5 && !silent) this.event("startled", i, speed);
    this.fear[i] = 1;
    if (this.mode[i] === PED_STATE.wait || this.mode[i] === PED_STATE.idle) this.mode[i] = PED_STATE.walk;
  }

  /** Le passant est heurté : il trébuche (choc léger) ou tombe (`kind`), avec une vitesse (m/s) dans la direction (ux, uy). */
  private knock(i: number, kind: number, ux: number, uy: number, impulse: number): void {
    this.mode[i] = kind === HIT_POSE.down ? PED_STATE.down : PED_STATE.stumble;
    // D212 : une chute dure selon la violence du choc (légère, forte, violente).
    this.timer[i] = kind === HIT_POSE.down ? downTime(impulse) : STUMBLE_TIME;
    this.kx[i] = ux * impulse;
    this.ky[i] = uy * impulse;
    this.fear[i] = 1;
    this.speed[i] = 0;
    const st = this.state;
    // D209 : la pose de choc part de la marche (ou de la course) en cours, par un fondu ; chaque chute a sa pose au sol.
    if (st.pose![i]! !== HIT_POSE.stumble && st.pose![i]! !== HIT_POSE.down) st.poseV![i] = st.speed[i]!;
    st.poseVar![i] = lyingVariant(this.id[i]! + this.stats.hits);
    st.poseDir![i] = pushDir(ux, uy, this.heading[i]!);
    st.poseAmp![i] = impulse;
    st.pose![i] = kind;
    st.poseT![i] = 0;
    // Choc de face : sur le dos ; par derrière : vers l'avant.
    st.poseSide![i] = ux * Math.sin(this.heading[i]!) + uy * Math.cos(this.heading[i]!) > 0 ? -1 : 1;
    // D212 : il pivote pour tomber dans le sens de la poussée (le rendu part de l'ancien cap, `poseDir` lui est relatif).
    if (kind === HIT_POSE.down) this.heading[i]! += fallTurn(st.poseDir![i]!, st.poseSide![i]!, impulse);
    this.stats.hits++;
  }

  /** Contact d'un passant avec la coque du véhicule du joueur, ou esquive à son approche. */
  private vehicleContact(i: number, v: NonNullable<Observer["vehicle"]>, imp: { slow: number; speed: number; hits: number; kills?: number }): void {
    const px = this.x[i]!, py = this.y[i]!;
    const dx = px - v.x, dy = py - v.y;
    const speed = Math.hypot(v.vx, v.vy);
    const reach = Math.max(8, 4 + speed * 1.2);
    if (dx * dx + dy * dy > reach * reach) return;
    const h = v.heading ?? Math.atan2(v.vx, v.vy);
    const fx = Math.sin(h), fy = Math.cos(h);
    let pen = 0, nx = 0, ny = 0;
    for (const [off, r] of v.hull ?? DEFAULT_HULL) {
      const ddx = px - (v.x + fx * off), ddy = py - (v.y + fy * off), d = Math.hypot(ddx, ddy);
      if (d < r + BODY && r + BODY - d > pen) {
        pen = r + BODY - d;
        nx = d > 1e-6 ? ddx / d : 1;
        ny = d > 1e-6 ? ddy / d : 0;
      }
    }
    const ux = speed > 0.1 ? v.vx / speed : fx, uy = speed > 0.1 ? v.vy / speed : fy;
    // Côté du passant par rapport à la trajectoire (vecteur unitaire d'écart).
    const lat = -dx * uy + dy * ux;
    const away = lat >= 0 ? 1 : -1;
    const ax = -uy * away, ay = ux * away;
    if (pen > 0) {
      if (speed < 1.2) {
        // Un véhicule qui avance au pas pousse le passant sans le faire tomber.
        this.jx[i]! += nx * pen;
        this.jy[i]! += ny * pen;
        this.fear[i] = Math.max(this.fear[i]!, 0.5);
        return;
      }
      const hard = speed >= 3.5;
      this.knock(i, hard ? HIT_POSE.down : HIT_POSE.stumble, ux * 0.8 + ax * 0.6, uy * 0.8 + ay * 0.6, hard ? Math.min(9, 0.7 * speed + 1.5) : 1.2 + 0.4 * speed);
      // Un véhicule qui renverse blesse (J5-2, D80) : (vitesse − 3,5) × 9,6 points de vie, la mort vers 50 km/h ; en dessous, un simple trébuchement.
      if (hard) {
        // Seul le véhicule du joueur compte pour les portefeuilles (D317) : la circulation passe par ici avec son propre `imp`.
        if (imp === this.impact) this.fell(i);
        this.hp[i]! -= (speed - KNOCK_SPEED) * VEHICLE_DAMAGE;
        if (this.hp[i]! <= 0) {
          this.kill(i);
          if (imp.kills !== undefined) imp.kills++;
        } else if (this.hp[i]! < PED_HP) this.wound(i, ux, uy);
      }
      const slow = hard ? Math.min(0.3, Math.max(0.1, 0.1 + 0.02 * speed)) : 0.04;
      imp.slow = Math.min(0.5, 1 - (1 - imp.slow) * (1 - slow));
      imp.speed = Math.max(imp.speed, speed);
      imp.hits++;
      this.event(hard ? "hit" : "stumble", i, speed);
      return;
    }
    // À l'approche : on saute de côté si le véhicule arrive vite sur soi.
    if (speed > 2.5) {
      // `ahead` : position du passant devant le véhicule, le long de sa trajectoire.
      const ahead = dx * ux + dy * uy;
      if (ahead > 0 && ahead < 3 + speed * 1.2 && Math.abs(lat) < 2.2 && this.fear[i]! < 0.5) {
        this.startle(i, ax, ay, 5);
        if (Math.abs(lat) < 1.4) this.event("near_miss", i, speed);
      }
    }
  }

  /** Contact avec le joueur à pied : le passant cède la place, un joueur qui court le fait trébucher. */
  private footContact(i: number, obs: Observer, d2: number): void {
    const min = PLAYER_BODY + BODY;
    if (d2 >= min * min) return;
    const d = Math.sqrt(d2) || 1e-6;
    const nx = (this.x[i]! - obs.x) / d, ny = (this.y[i]! - obs.y) / d, pen = min - d;
    this.jx[i]! += nx * pen;
    this.jy[i]! += ny * pen;
    this.impact.bump = Math.max(this.impact.bump, 0.3);
    const vr = Math.hypot(obs.vx, obs.vy);
    if (vr > 3.5 && this.mode[i]! < PED_STATE.stumble) {
      this.knock(i, HIT_POSE.stumble, obs.vx / vr, obs.vy / vr, 1.0 + 0.3 * vr);
      this.event("stumble", i, vr);
    } else if (this.fear[i]! < 0.3) {
      this.fear[i] = 0.5;
      this.event("bump", i, vr);
    }
  }

  /** Klaxon : les passants devant le véhicule (à moins de sa portée, 35 m par défaut, ±45°) sursautent ; à moins du tiers de la portée (12 m au plus) ils sautent de côté. */
  private honk(v: NonNullable<Observer["vehicle"]>): void {
    const h = v.heading ?? Math.atan2(v.vx, v.vy);
    const fx = Math.sin(h), fy = Math.cos(h);
    const alive = this.state.alive!;
    const range = v.hornRange ?? 35, jump = Math.min(12, range / 3);
    for (let i = 0; i < this.free; i++) {
      if (!alive[i] || this.mode[i]! >= PED_STATE.stumble) continue;
      const dx = this.x[i]! - v.x, dy = this.y[i]! - v.y, d = Math.hypot(dx, dy);
      if (d > range || d < 1 || Math.abs(angleDiff(Math.atan2(dx, dy), h)) > 0.8) continue;
      const side = dx * fy - dy * fx >= 0 ? 1 : -1;
      // Vie de quartier (D198) : au-delà de la distance d'esquive, on se retourne vers le klaxon plutôt que de sursauter.
      if (this.life && d >= jump) {
        this.lookAt(i, v.x, v.y, 1.6);
        this.fear[i] = Math.max(this.fear[i]!, 0.3);
        continue;
      }
      this.startle(i, fy * side, -fx * side, d < jump ? 4 : 0, false);
      this.fear[i] = 1;
    }
  }

  /** Passant à terre ou qui trébuche : il glisse, se heurte aux murs, puis se relève et reprend sa file. */
  private knockedStep(i: number, dt: number, obs: Observer): void {
    const g = this.graph, st = this.state;
    st.poseT![i]! += dt;
    this.timer[i]! -= dt;
    const dead = this.mode[i] === PED_STATE.dead;
    const decay = Math.exp(-dt * (this.mode[i] === PED_STATE.down || dead ? 2.5 : 4));
    this.jx[i]! += this.kx[i]! * dt;
    this.jy[i]! += this.ky[i]! * dt;
    if (this.mode[i] === PED_STATE.down || dead) {
      // D212 : en basculant, le corps s'éloigne de l'endroit où étaient ses pieds (en arrière sur le dos, en avant à plat ventre) : ils ne glissent pas.
      const side = st.poseSide![i]!, amp = st.poseAmp![i]!, t = st.poseT![i]!, h = st.recipes[i]!.height;
      const step = fallShift(t, side, amp, h) - fallShift(t - dt, side, amp, h);
      const s = side > 0 ? -step : step;
      this.jx[i]! += Math.sin(this.heading[i]!) * s;
      this.jy[i]! += Math.cos(this.heading[i]!) * s;
    }
    this.kx[i]! *= decay;
    this.ky[i]! *= decay;
    g.pointAt(this.edge[i]!, this.s[i]!, this.pt);
    let px = this.pt.x + this.jx[i]!, py = this.pt.y + this.jy[i]!;
    if (this.colliders) {
      const r = this.colliders.resolveInto(this.res, px, py, BODY);
      if (r.hit) {
        this.jx[i]! += r.x - px;
        this.jy[i]! += r.y - py;
        this.kx[i]! *= 0.2;
        this.ky[i]! *= 0.2;
        px = r.x;
        py = r.y;
      }
    }
    this.x[i] = px;
    this.y[i] = py;
    st.x[i] = px;
    st.z[i] = -py;
    st.y[i] = this.terrain.heightAt(px, py, st.y[i]);
    st.yaw[i] = -this.heading[i]!;
    st.speed[i] = 0;
    if (dead) {
      this.corpseStep(i, dt, obs);
      return;
    }
    if (this.timer[i]! > 0) return;
    // Il se relève : il reprend la file piétonne la plus proche (le choc l'a peut-être emporté loin de la sienne).
    const hit = g.nearest(px, py, 25, MASK_WALK);
    if (!hit) {
      st.alive![i] = 0;
      this.stats.despawns++;
      return;
    }
    this.edge[i] = hit.edge;
    this.gen[i] = g.generation(hit.edge);
    this.s[i] = hit.s;
    // D213 : le corps garde, au relevé, son cap (tourné par la chute) et sa place ; il rejoint ensuite sa file en marchant.
    this.yawFrom[i] = this.heading[i]!;
    const flee = this.fleeDir[i]!;
    if (this.panic[i]! > 0 && !Number.isNaN(flee)) this.heading[i] = flee;
    this.fleeDir[i] = NaN;
    const along = g.pointAt(hit.edge, hit.s, this.pt);
    this.dir[i] = Math.cos(this.heading[i]! - along) >= 0 ? 1 : -1;
    this.kx[i] = this.ky[i] = 0;
    this.jx[i] = px - this.pt.x;
    this.jy[i] = py - this.pt.y;
    this.ox[i] = this.oy[i] = 0;
    this.lat[i] = this.latTarget[i] = 0;
    // Il repart de l'arrêt (D209) : la pose de marche grandit avec la vitesse, sans saut depuis la pose debout où finit le relevé.
    this.speed[i] = 0;
    this.mode[i] = PED_STATE.walk;
    st.pose![i] = 0;
  }

  /** Cadavre : il reste au sol dans la pose de chute, puis s'enfonce doucement dans le terrain (hors de vue au bout d'une minute, au plus tard après 150 s). */
  private corpseStep(i: number, dt: number, obs: Observer): void {
    const st = this.state;
    this.age[i]! += dt;
    // La pose reste tenue au sol (ni relèvement ni retour à la marche).
    st.poseT![i] = Math.min(st.poseT![i]!, lyingTime(st.poseAmp![i]!));
    if (this.sink[i]! === 0) {
      const dx = this.x[i]! - obs.x, dy = this.y[i]! - obs.y, d = Math.hypot(dx, dy);
      const hidden = d > 30 && Math.abs(angleDiff(Math.atan2(dx, dy), obs.yaw)) > 1.0;
      if (this.age[i]! > CORPSE_MAX_LIFE || (this.age[i]! > CORPSE_HIDDEN_LIFE && (hidden || d > 60))) this.sink[i] = 1e-4;
      return;
    }
    this.sink[i]! += dt;
    if (this.sink[i]! >= SINK_TIME) {
      st.alive![i] = 0;
      this.stats.despawns++;
      return;
    }
    st.y[i]! -= SINK_DEPTH * (this.sink[i]! / SINK_TIME);
  }

  /** Le passant meurt (J5-2) : il reste à terre pour de bon ; le plus ancien cadavre s'enfonce si l'on dépasse `MAX_CORPSES`. */
  private kill(i: number): void {
    // Un mort tombe au moins comme une chute forte (D212) : il finit couché.
    this.state.poseAmp![i] = Math.max(this.state.poseAmp![i]!, STRONG_FALL);
    this.mode[i] = PED_STATE.dead;
    this.hp[i] = 0;
    this.age[i] = 0;
    this.sink[i] = 0;
    this.panic[i] = 0;
    this.fear[i] = 0;
    this.stats.deaths++;
    this.event("killed", i, 0);
    this.alarm(this.x[i]!, this.y[i]!, ALARM_KILL, ALARM_KILL_FLEE, i);
    let count = 0, oldest = -1;
    for (let j = 0; j < this.free; j++) {
      if (!this.state.alive![j] || this.mode[j] !== PED_STATE.dead || this.sink[j]! > 0) continue;
      count++;
      if (oldest < 0 || this.age[j]! > this.age[oldest]!) oldest = j;
    }
    if (count > MAX_CORPSES && oldest >= 0) this.sink[oldest] = 1e-4;
  }

  /** Après un coup qui laisse en vie : le passant fuit (plus longtemps et en boitant s'il est blessé), loin de la direction (ux, uy) du coup. */
  private wound(i: number, ux: number, uy: number): void {
    this.panic[i] = Math.max(this.panic[i]!, this.hp[i]! < WOUNDED_HP ? WOUNDED_FLEE : HURT_FLEE);
    this.fleeDir[i] = Math.atan2(ux, uy);
    if (this.order[i] !== ORDER.flee) {
      this.threatX[i] = this.x[i]! - ux * 4;
      this.threatY[i] = this.y[i]! - uy * 4;
    }
    this.alarm(this.x[i]!, this.y[i]!, ALARM_HURT, ALARM_FLEE, i);
  }

  /**
   * Alarme (J5-4, D80) : les passants debout (ni à terre ni morts) à moins de `radius` de (x, y), sauf `except`, prennent peur : ils s'arrêtent de flâner, leur
   * file se retourne pour les éloigner de (x, y), et ils fuient en courant `flee` s. Renvoie le nombre de passants effrayés.
   */
  alarm(x: number, y: number, radius: number, flee: number, except = -1): number {
    const alive = this.state.alive!, r2 = radius * radius;
    let n = 0;
    for (let j = 0; j < this.free; j++) {
      if (j === except || !alive[j] || this.mode[j]! >= PED_STATE.stumble || this.order[j] !== ORDER.none) continue;
      const dx = this.x[j]! - x, dy = this.y[j]! - y;
      if (dx * dx + dy * dy > r2) continue;
      n++;
      // Fuite volontaire (phase 4) : il fuit ce point aux carrefours suivants.
      this.threatX[j] = x;
      this.threatY[j] = y;
      if (this.panic[j]! <= 0 && this.fear[j]! < 0.5) this.event("startled", j, 0);
      this.panic[j] = Math.max(this.panic[j]!, flee);
      this.fear[j] = 1;
      if (this.mode[j] === PED_STATE.wait || this.mode[j] === PED_STATE.idle) this.mode[j] = PED_STATE.walk;
      // Il part dans le sens de sa file qui l'éloigne de la scène.
      if ((dx * Math.sin(this.heading[j]!) + dy * Math.cos(this.heading[j]!)) < 0) this.reverse(j);
    }
    return n;
  }

  /** Part de la foule de l'heure : la météo (D195), le jour et l'endroit (D201). */
  private crowdFactor(obs: Observer): number {
    const w = obs.weather?.crowd ?? 1;
    const week = obs.weekday === undefined ? 1
      : crowdWeek(obs.weekday, this.hour, obs.x, obs.y, this.stats.zone) * crowdVallon(obs.weekday, this.hour, obs.weather?.season ?? 1, obs.x, obs.y);
    return w * week * (obs.feasts?.length ? crowdFeast(obs.feasts, obs.x, obs.y, LAKE) : 1);
  }

  // --- Vie de quartier (D198) ----------------------------------------------------------------------------------

  /** Tirage propre à la vie de quartier (le hasard des essais d'endurance reste celui d'avant) : 0 à 1, selon le passant, la clé et le pas. */
  private lifeRand(i: number, key: number): number {
    return hash32(hash32(this.id[i]!, key), this.frame) / 4294967296;
  }

  /** Places libérées par ceux qui ne sont plus assis (relevés, renversés, partis), groupes défaits quand le meneur n'est plus là. */
  private lifeCleanup(): void {
    const alive = this.state.alive!;
    for (let i = 0; i < this.free; i++) {
      const seat = this.seat[i];
      if (seat && (!alive[i] || this.mode[i] !== PED_STATE.sit)) {
        if (seat.occupant === i) seat.occupant = -1;
        this.seat[i] = null;
      }
      const b = this.buddy[i]!;
      if (b >= 0 && (!alive[i] || !alive[b] || this.mode[b]! >= PED_STATE.stumble || this.buddy[b]! >= 0)) this.buddy[i] = -1;
    }
  }

  /** À la naissance : téléphone (7 %), joggeur le matin et le soir (surtout sur les chemins), parfois un groupe de deux ou trois. */
  private lifeAtBirth(i: number, start: boolean, obs: Observer): void {
    const h = this.hour, edgeType = this.graph.edgeType(this.edge[i]!);
    const recipe = this.state.recipes[i]!;
    const r1 = this.lifeRand(i, 11), r2 = this.lifeRand(i, 12), r3 = this.lifeRand(i, 13);
    const jogHours = (h >= 7 && h < 9) || (h >= 18 && h < 20.5);
    const rain = this.weather?.rain ?? 0;
    // Sur le tour du lac du Vallon (D249), une promenade de footing : 45 % des naissances sur ses sentiers aux heures de footing.
    const [vx0, vy0, vx1, vy1] = VALLON_BOX;
    const lake = obs.x >= vx0 && obs.x <= vx1 && obs.y >= vy0 && obs.y <= vy1;
    if (jogHours && rain < 0.3 && recipe.age === "adult" && r2 < (edgeType === PED.path ? (lake ? 0.45 : 0.3) : 0.06)) {
      this.trait[i] = TRAIT.jogger;
      this.want[i] = this.speed[i] = 2.7 + r3 * 0.6;
      const sport = applyAppearance({ ...recipe, umbrella: false }, { top: "sport", bottom: r3 < 0.5 ? "shorts" : "jogging", shoes: "sneakers", bag: "none", hat: "none", scarf: false });
      this.state.recipes[i] = sport;
      this.onSpawn?.(i, sport);
      return;
    }
    if (r1 < 0.07) this.trait[i] = TRAIT.phone;
    // Chien en laisse (D199) : 5 % des passants, pas les sportifs ; un maître marche un peu moins vite.
    else if (r1 < 0.12 && recipe.outfit !== "sport" && this.want[i]! < 2) {
      this.trait[i] = TRAIT.dog;
      this.want[i] = this.speed[i] = Math.min(this.want[i]!, 1.15);
      return;
    }
    if (r3 < 0.12 && this.want[i]! < 2) {
      this.spawnGroup(i, r2 < 0.65 ? 1 : 2);
      return;
    }
    // Certains naissent déjà assis (hors de vue, ou au chargement) : les terrasses et les bancs ne sont pas vides au départ.
    if (this.lifeRand(i, 14) < (start ? 0.1 : 0.2)) {
      // Une place libre jusqu'à 40 m, hors du champ de vision (sauf au chargement), reliée à une file piétonne toute proche.
      const seat = this.freeSeatNear(i, 40, start ? null : obs);
      const hit = seat ? this.graph.nearest(seat.x, seat.y, 25, MASK_WALK) : null;
      if (seat && hit) this.seatNow(i, seat, hit);
    }
  }

  /**
   * Une place libre à portée, ouverte à cette heure et par ce temps, sans mur entre elle et le passant (à moins de `SIT_REACH`) ;
   * avec `hidden`, une place hors du champ de vision de cet observateur (naissance d'un passant déjà assis).
   */
  private freeSeatNear(i: number, reach = SIT_REACH, hidden: Observer | null = null): Seat | null {
    if (!this.seats || (this.stats.sitting ?? 0) >= 0.3 * Math.max(this.stats.alive, this.stats.target, 10)) return null;
    const x = this.x[i]!, y = this.y[i]!, h = this.hour, rain = this.weather?.rain ?? 0;
    return this.seats.nearestFree(x, y, reach, (s) =>
      (s.kind === "market" || s.kind === "stage" || (s.kind === "bench" ? h >= 7 && h < 21.5 && rain < 0.2 : h >= 8 && h < 23.5 && rain < 0.1)) &&
      (hidden ? Math.abs(angleDiff(Math.atan2(s.x - hidden.x, s.y - hidden.y), hidden.yaw)) > 1.0 || Math.hypot(s.x - hidden.x, s.y - hidden.y) > 140
        : reach > SIT_REACH || !this.colliders || this.colliders.raycast(x, y, s.x, s.y) === null));
  }

  /** Un groupe : un ou deux compagnons naissent à côté du meneur, marchent à sa hauteur, s'arrêtent avec lui (D198). */
  private spawnGroup(lead: number, n: number): void {
    const alive = this.state.alive!;
    let placed = 0;
    for (let j = 0; j < this.free && placed < n; j++) {
      if (alive[j] || j === lead) continue;
      this.place0(j, this.edge[lead]!, this.s[lead]!, this.x[lead]!, this.y[lead]!, hash32(this.id[lead]!, 0x6a09 + placed));
      this.buddy[j] = lead;
      this.buddyLat[j] = placed === 0 ? 0.55 : -0.55;
      this.dir[j] = this.dir[lead]!;
      this.heading[j] = this.heading[lead]!;
      this.want[j] = this.want[lead]!;
      placed++;
    }
  }

  /** Un compagnon suit son meneur : même file, même avancée, côte à côte. Faux si le meneur n'est plus là (le compagnon redevient seul). */
  private follow(i: number, b: number, tier: number, dt: number): boolean {
    const alive = this.state.alive!;
    const m = this.mode[b]!;
    if (!alive[b] || m >= PED_STATE.stumble || m === PED_STATE.sit || this.buddy[b]! >= 0 || this.graph.generation(this.edge[b]!) !== this.gen[b]) {
      this.buddy[i] = -1;
      return false;
    }
    this.edge[i] = this.edge[b]!;
    this.gen[i] = this.gen[b]!;
    this.s[i] = this.s[b]!;
    this.dir[i] = this.dir[b]!;
    this.mode[i] = m;
    this.speed[i] = this.speed[b]!;
    this.timer[i] = this.timer[b]!;
    const half = Math.max(0.3, this.graph.edgeWidth(this.edge[i]!) / 2);
    this.lat[i] = this.latTarget[i] = Math.max(-half, Math.min(half, this.lat[b]! + this.buddyLat[i]!));
    this.place(i, tier, dt);
    return true;
  }

  /** Groupes arrêtés : on se tourne les uns vers les autres et on parle avec les mains. */
  private groupTalk(): void {
    const st = this.state, alive = st.alive!;
    for (let i = 0; i < this.free; i++) {
      const b = this.buddy[i]!;
      if (b < 0 || !alive[i] || this.mode[i] !== PED_STATE.idle || this.mode[b] !== PED_STATE.idle) continue;
      const dx = this.x[b]! - this.x[i]!, dy = this.y[b]! - this.y[i]!;
      st.yaw[i] = -Math.atan2(dx, dy);
      st.yaw[b] = -Math.atan2(-dx, -dy);
      st.pose![i] = LIFE_POSE.talk;
      st.pose![b] = LIFE_POSE.talk;
      st.poseT![i]! += 1 / 60;
      st.poseT![b] = st.poseT![i]!;
    }
  }

  /** Fin de file : aller s'asseoir sur une place libre toute proche, ou tourner la tête vers une fontaine, un monument. Vrai s'il va s'asseoir. */
  private lifeArrive(i: number): boolean {
    if (this.buddy[i]! >= 0 || this.panic[i]! > 0 || this.trait[i]! & TRAIT.jogger || this.want[i]! > 2) return false;
    const x = this.x[i]!, y = this.y[i]!;
    // Au plus 30 % des passants assis : la rue reste animée (près d'une terrasse pleine, tout le monde s'y serait arrêté).
    if (this.seats && this.lifeRand(i, 21) < SIT_CHANCE && !this.leads(i)) {
      const seat = this.freeSeatNear(i);
      if (seat) {
        this.startSit(i, seat);
        return true;
      }
    }
    if (this.lifeRand(i, 22) < 0.3) {
      this.graph.forEachPoi(POI_LOOK, x, y, 18, (_k, px, py) => {
        if (this.lookT[i]! <= 0) this.lookAt(i, px, py, 2.5);
      });
    }
    return false;
  }

  /**
   * Places à tenir (marchands, musiciens, D201 et D202) : chaque seconde, une place libre reçoit le passant seul le plus proche (à moins
   * de 30 m, sans mur entre eux), qui y va en marchant.
   */
  private summonStaff(): void {
    if (!this.seats) return;
    const alive = this.state.alive!;
    for (const seat of this.seats.all()) {
      if (seat.occupant !== -1 || (seat.kind !== "market" && seat.kind !== "stage")) continue;
      let best = -1, bd = 30 * 30;
      for (let i = 0; i < this.free; i++) {
        if (!alive[i] || this.mode[i] !== PED_STATE.walk || this.buddy[i]! >= 0 || this.panic[i]! > 0 || this.trait[i]! & (TRAIT.jogger | TRAIT.dog)) continue;
        const dx = this.x[i]! - seat.x, dy = this.y[i]! - seat.y, d = dx * dx + dy * dy;
        if (d < bd && (!this.colliders || this.colliders.raycast(this.x[i]!, this.y[i]!, seat.x, seat.y) === null) && !this.leads(i)) [best, bd] = [i, d];
      }
      if (best >= 0) {
        this.startSit(best, seat);
        return;
      }
    }
  }

  /** Le passant mène-t-il un groupe ? (un meneur ne va pas s'asseoir : son groupe resterait debout à côté) */
  private leads(i: number): boolean {
    for (let j = 0; j < this.free; j++) if (this.buddy[j] === i && this.state.alive![j]) return true;
    return false;
  }

  private startSit(i: number, seat: Seat): void {
    seat.occupant = i;
    this.seat[i] = seat;
    this.mode[i] = PED_STATE.sit;
    this.sitPhase[i] = 0;
    const [a, b] = SIT_TIME[seat.kind];
    this.timer[i] = a + this.lifeRand(i, 23) * (b - a);
    this.kx[i] = this.ky[i] = 0;
  }

  /** Aller à sa place (en marchant), puis rester assis ; le décalage (jx, jy) garde l'écart à la file, pour que le retour se fasse en douceur. */
  private sitStep(i: number, dt: number): void {
    const seat = this.seat[i], st = this.state;
    if (!seat || seat.occupant !== i) {
      this.standUp(i);
      return;
    }
    let px = this.x[i]!, py = this.y[i]!, v = 0;
    if (this.sitPhase[i] === 0) {
      const dx = seat.x - px, dy = seat.y - py, d = Math.hypot(dx, dy), step = SIT_WALK * dt;
      if (d <= step + 0.02) {
        px = seat.x;
        py = seat.y;
        this.sitPhase[i] = 1;
        this.heading[i] = seat.heading;
        // Un marchand (D201) reste debout derrière son étal.
        st.pose![i] = seat.kind === "market" ? 0 : seat.kind === "stage" ? LIFE_POSE.talk : LIFE_POSE.sit;
        st.poseT![i] = 0;
      } else {
        px += (dx / d) * step;
        py += (dy / d) * step;
        this.heading[i] = Math.atan2(dx, dy);
        v = SIT_WALK;
      }
    } else {
      st.poseT![i]! += dt;
      this.timer[i]! -= dt;
      if (this.timer[i]! <= 0) {
        this.standUp(i);
        return;
      }
    }
    this.graph.pointAt(this.edge[i]!, this.s[i]!, this.pt);
    this.jx[i] = px - this.pt.x;
    this.jy[i] = py - this.pt.y;
    this.lat[i] = 0;
    this.x[i] = st.x[i] = px;
    this.y[i] = py;
    st.z[i] = -py;
    st.y[i] = this.sitPhase[i] === 1 ? seat.z - 0.45 : this.terrain.heightAt(px, py, st.y[i]);
    st.yaw[i] = -this.heading[i]!;
    st.speed[i] = v;
    if (v === 0 && this.sitPhase[i] === 0) st.pose![i] = 0;
    st.phase[i] = (st.phase[i]! + phaseRate(v, st.recipes[i]!.height) * dt) % TAU;
  }

  /** Se lever : la place est libérée, on rejoint sa file en marchant (le décalage s'efface). */
  private standUp(i: number): void {
    const seat = this.seat[i];
    if (seat && seat.occupant === i) seat.occupant = -1;
    this.seat[i] = null;
    this.mode[i] = PED_STATE.walk;
    this.sitPhase[i] = 0;
    this.state.pose![i] = 0;
    this.speed[i] = this.want[i]! * 0.6;
    this.ox[i] = this.oy[i] = 0;
  }

  /** Tourner la tête vers (x, y) pendant `t` s (au plus 70° de chaque côté). */
  private lookAt(i: number, x: number, y: number, t: number): void {
    const a = angleDiff(Math.atan2(x - this.x[i]!, y - this.y[i]!), this.heading[i]!);
    if (Math.abs(a) > 2.2) return;
    this.state.look![i] = -Math.max(-1.2, Math.min(1.2, a));
    this.lookT[i] = t;
  }

  private lookStep(i: number, dt: number): void {
    if (this.lookT[i]! > 0) this.lookT[i]! -= dt;
    else if (this.state.look![i] !== 0) {
      this.state.look![i]! *= Math.exp(-dt * 3);
      if (Math.abs(this.state.look![i]!) < 0.01) this.state.look![i] = 0;
    }
  }

  /**
   * Maîtres de chiens vivants et debout ou assis (D199) : emplacement, identifiant (la graine du passant : un emplacement réutilisé change
   * d'identifiant), position, cap, vitesse, assis, en fuite. Les morts et ceux à terre lâchent la laisse (le chien n'est plus suivi).
   */
  forEachDogOwner(visit: (slot: number, id: number, x: number, y: number, heading: number, speed: number, sitting: boolean, fleeing: boolean) => void): void {
    const alive = this.state.alive!;
    for (let i = 0; i < this.free; i++) {
      if (!alive[i] || !(this.trait[i]! & TRAIT.dog) || this.mode[i]! >= PED_STATE.stumble) continue;
      const m = this.mode[i]!, moving = m === PED_STATE.walk || m === PED_STATE.cross || (m === PED_STATE.sit && this.sitPhase[i] === 0);
      visit(i, this.id[i]!, this.x[i]!, this.y[i]!, this.heading[i]!, moving ? this.speed[i]! : 0, m === PED_STATE.sit && this.sitPhase[i] === 1, this.panic[i]! > 0);
    }
  }

  // --- Réquisition et fuite volontaire (phase 4, événements) -----------------------------------------------------

  /**
   * Réquisitionne le passant `i` pour un événement : il ne disparaît plus avec la couronne ni le surnombre (seulement au-delà de 450 m ou si son
   * arête est déchargée), ne s'assoit plus, ne flâne plus, quitte son groupe. Il garde l'évitement, les chocs, la santé et la police. Faux si
   * l'emplacement n'est pas un passant vivant debout de la simulation.
   */
  borrow(i: number): boolean {
    const alive = this.state.alive!;
    if (i < 0 || i >= this.free || !alive[i] || this.mode[i]! >= PED_STATE.stumble || this.borrowed[i]) return false;
    if (this.mode[i] === PED_STATE.sit) this.standUp(i);
    if (this.mode[i] === PED_STATE.idle || this.mode[i] === PED_STATE.wait) this.mode[i] = PED_STATE.walk;
    this.buddy[i] = -1;
    for (let j = 0; j < this.free; j++) if (this.buddy[j] === i) this.buddy[j] = -1;
    this.borrowed[i] = 1;
    this.order[i] = ORDER.none;
    return true;
  }

  /** Rend le passant à la foule : il rejoint sa file en marchant, depuis là où il est (D213), et reprend sa vie. */
  release(i: number): void {
    if (i < 0 || i >= this.free) return;
    const alive = this.state.alive!;
    if (alive[i] && this.mode[i]! < PED_STATE.stumble && (this.order[i] === ORDER.seek || this.order[i] === ORDER.hold)) this.attach(i, this.heading[i]!);
    this.borrowed[i] = 0;
    this.order[i] = ORDER.none;
    this.threatX[i] = this.threatY[i] = NaN;
    this.state.held![i] = 0;
    if (alive[i] && this.mode[i]! < PED_STATE.stumble) this.state.pose![i] = 0;
  }

  /** Un passant réquisitionné tient un pistolet (phase 4 : le braqueur), ou plus (il l'a lâché). Rendu à la foule, il ne tient plus rien. */
  setHeld(i: number, on: boolean): void {
    if (i < 0 || i >= this.free || !this.borrowed[i]) return;
    this.state.held![i] = on ? 1 : 0;
  }

  /** Le passant `i` est-il réquisitionné ? */
  isBorrowed(i: number): boolean {
    return !!this.borrowed[i];
  }

  /**
   * Donne un ordre à un passant réquisitionné (sans effet sinon) ; à appeler à chaque image pour suivre une cible qui bouge (même ordre :
   * seuls le point et l'allure changent). `flee` : (x, y) est la menace ; `seek` : le point visé ; `hold` : le point regardé, `pose` la pose
   * tenue (`LIFE_POSE`, 0 debout). `speed` en m/s (`flee`, `seek`).
   */
  command(i: number, kind: number, x: number, y: number, speed = 1.4, pose = 0): void {
    if (i < 0 || i >= this.free || !this.borrowed[i] || !this.state.alive![i]) return;
    const prev = this.order[i]!;
    this.ordX[i] = x;
    this.ordY[i] = y;
    this.ordSpeed[i] = speed;
    this.ordPose[i] = pose;
    if (kind === ORDER.flee) {
      this.threatX[i] = x;
      this.threatY[i] = y;
    }
    if (prev === kind) return;
    this.order[i] = kind;
    if (this.mode[i]! >= PED_STATE.stumble) return;
    const free = (k: number): boolean => k === ORDER.seek || k === ORDER.hold;
    if (free(kind)) {
      if (this.mode[i] === PED_STATE.sit) this.standUp(i);
      this.mode[i] = PED_STATE.walk;
      this.kx[i] = this.ky[i] = 0;
    } else if (free(prev)) {
      // Il revient sur le graphe : dans le sens qui l'éloigne de la menace (fuite), sinon dans celui où il regarde.
      const away = kind === ORDER.flee ? Math.atan2(this.x[i]! - x, this.y[i]! - y) : this.heading[i]!;
      this.attach(i, away);
      this.state.pose![i] = 0;
    }
    if (kind === ORDER.flee) {
      this.fear[i] = 1;
      if (this.mode[i] === PED_STATE.wait || this.mode[i] === PED_STATE.idle) this.mode[i] = PED_STATE.walk;
    }
  }

  /** Raccroche le passant à la file la plus proche, du côté du cap `heading`, depuis sa place (l'écart s'efface en marchant, D213). */
  private attach(i: number, heading: number): void {
    const hit = this.graph.nearest(this.x[i]!, this.y[i]!, 25, MASK_WALK);
    if (!hit) return;
    this.edge[i] = hit.edge;
    this.gen[i] = this.graph.generation(hit.edge);
    this.s[i] = hit.s;
    const along = this.graph.pointAt(hit.edge, hit.s, this.pt);
    this.yawFrom[i] = this.heading[i]!;
    this.dir[i] = Math.cos(heading - along) >= 0 ? 1 : -1;
    this.jx[i] = this.x[i]! - this.pt.x;
    this.jy[i] = this.y[i]! - this.pt.y;
    this.kx[i] = this.ky[i] = this.ox[i] = this.oy[i] = 0;
    this.lat[i] = this.latTarget[i] = 0;
    this.mode[i] = PED_STATE.walk;
  }

  /** Change la recette dessinée d'un passant vivant (le sac arraché change de main) ; le rendu le rhabille (`onSpawn`). */
  setRecipe(i: number, recipe: Recipe): void {
    if (i < 0 || i >= this.n || !this.state.alive![i]) return;
    this.state.recipes[i] = recipe;
    this.onSpawn?.(i, recipe);
  }

  /** Recette du passant `i` (lecture seule). */
  recipe(i: number): Recipe {
    return this.state.recipes[i]!;
  }

  /** État du passant `i` (`PED_STATE`), −1 si l'emplacement est vide. */
  modeOf(i: number): number {
    return this.state.alive![i] ? this.mode[i]! : -1;
  }

  /** Cap (rad) et allure (m/s) du passant `i`. */
  headingOf(i: number): number {
    return this.heading[i]!;
  }

  speedOf(i: number): number {
    const m = this.mode[i]!;
    return m === PED_STATE.walk || m === PED_STATE.cross ? this.speed[i]! : 0;
  }

  /** Identifiant (graine) du passant de l'emplacement `i` : un emplacement réutilisé change d'identifiant. */
  idOf(i: number): number {
    return this.id[i]!;
  }

  /** Le passant `i` mène-t-il un groupe, en suit-il un, promène-t-il un chien ? (on ne prend pas n'importe qui pour un rôle) */
  attached(i: number): boolean {
    return this.buddy[i]! >= 0 || !!(this.trait[i]! & TRAIT.dog) || this.leads(i);
  }

  /** Le promeneur `i` lâche son chien (phase 4 : chien échappé) : il n'en a plus (aucun nouveau chien ne lui est donné). */
  dropDog(i: number): void {
    if (i >= 0 && i < this.free) this.trait[i] = this.trait[i]! & ~TRAIT.dog;
  }

  /** Le promeneur `i` retrouve son chien. */
  giveDog(i: number): void {
    if (i >= 0 && i < this.free && this.state.alive![i]) this.trait[i] = this.trait[i]! | TRAIT.dog;
  }

  /** Assis sur un banc ou en terrasse ? */
  sitting(i: number): boolean {
    return !!this.state.alive![i] && this.mode[i] === PED_STATE.sit;
  }

  /** Fuite volontaire : la menace est devant lui sur son chemin, à moins de 15 m et pas trop de côté : il fait demi-tour. */
  private turnFromThreat(i: number): void {
    const tx = this.threatX[i]! - this.x[i]!, ty = this.threatY[i]! - this.y[i]!;
    const h = this.heading[i]!, ahead = tx * Math.sin(h) + ty * Math.cos(h), side = Math.abs(tx * Math.cos(h) - ty * Math.sin(h));
    if (ahead > 1.5 && ahead < 15 && side < ahead * 0.8) this.reverse(i);
  }

  /** Demi-tour sur sa file, sans saut : le décalage latéral (compté à droite du sens de marche) change de signe avec le sens. */
  private reverse(i: number): void {
    this.dir[i] = -this.dir[i]!;
    this.heading[i] = this.heading[i]! + Math.PI;
    this.lat[i] = -this.lat[i]!;
    this.latTarget[i] = -this.latTarget[i]!;
  }

  private readonly fleeMoves: number[][] = Array.from({ length: FLEE_DEPTH + 3 }, () => []);

  /**
   * Fuite volontaire : parmi les `n` suites de `this.moves`, celle qui éloigne le plus de la menace. Chaque suite est notée par la distance à la
   * menace au bout de son arête, et par la meilleure distance qu'on atteint en regardant plus loin (deux arêtes, davantage quand elles sont courtes,
   * comme les coins) ; une impasse est notée bas ; une suite qui part vers la menace est pénalisée.
   */
  private escapeMove(i: number, e: number, forward: boolean, n: number): number {
    const tx = this.threatX[i]!, ty = this.threatY[i]!;
    let best = 0, bestScore = -Infinity;
    for (let k = 0; k < n; k++) {
      const m = this.moves[k]!, ne = Math.floor(m / 2), rev = m & 1;
      const back = ne === e && rev === (forward ? 1 : 0);
      let score = this.escapeScore(ne, rev, tx, ty, 0);
      // La première direction compte aussi : ne pas passer à côté de la menace pour aller plus loin derrière elle.
      const cap = this.graph.pointAt(ne, rev ? this.graph.edgeLength(ne) : 0, this.pt) + (rev ? Math.PI : 0);
      const toward = Math.sin(cap) * (tx - this.x[i]!) + Math.cos(cap) * (ty - this.y[i]!);
      const dThreat = Math.hypot(tx - this.x[i]!, ty - this.y[i]!) || 1;
      if (toward > 0) score -= 25 * (toward / dThreat);
      if (back) score -= 6;
      // Un peu de hasard propre au passant : deux fuyards ne prennent pas toujours la même rue.
      score += (hash32(this.id[i]!, ne) / 4294967296) * 3;
      if (score > bestScore) {
        bestScore = score;
        best = k;
      }
    }
    return best;
  }

  /** Note d'une arête parcourue dans le sens `rev` pour fuir (tx, ty) : distance au bout, puis meilleure suite (récursif, borné). */
  private escapeScore(edge: number, rev: number, tx: number, ty: number, depth: number): number {
    const g = this.graph, len = g.edgeLength(edge);
    g.pointAt(edge, rev ? 0 : len, this.pt);
    const d = Math.hypot(this.pt.x - tx, this.pt.y - ty);
    const limit = FLEE_DEPTH + (len < FLEE_SHORT ? 1 : 0);
    if (depth >= limit || depth >= this.fleeMoves.length - 1) return d;
    const list = this.fleeMoves[depth]!;
    list.length = 0;
    const n = g.next(edge, rev ? 0 : 1, list);
    let best = -Infinity;
    for (let k = 0; k < n; k++) {
      const m = list[k]!, ne = Math.floor(m / 2), r2 = m & 1;
      if (ne === edge) continue;
      best = Math.max(best, this.escapeScore(ne, r2, tx, ty, depth + 1));
    }
    // Impasse : on y serait coincé.
    if (best === -Infinity) return d - 30;
    return 0.35 * d + 0.65 * best;
  }

  /** Celui qui fuit en courant bouscule ceux qu'il frôle (ils trébuchent), sans ralentir. */
  private shove(i: number): void {
    if (this.speed[i]! < 2.5) return;
    const px = this.x[i]!, py = this.y[i]!, h = this.heading[i]!, fx = Math.sin(h), fy = Math.cos(h);
    const cx = Math.floor(px / 4), cy = Math.floor(py / 4);
    for (let ix = cx - 1; ix <= cx + 1; ix++) {
      for (let iy = cy - 1; iy <= cy + 1; iy++) {
        for (let j = this.head[this.hash(ix, iy)]!; j >= 0; j = this.link[j]!) {
          if (j === i || j >= this.free || this.borrowed[j] || this.mode[j]! >= PED_STATE.sit) continue;
          const dx = this.x[j]! - px, dy = this.y[j]! - py, d2 = dx * dx + dy * dy;
          if (d2 > 0.36 || dx * fx + dy * fy < -0.1) continue;
          const side = dx * fy - dy * fx >= 0 ? 1 : -1;
          this.knock(j, HIT_POSE.stumble, fx * 0.6 + fy * side * 0.8, fy * 0.6 - fx * side * 0.8, 2.2);
          this.event("stumble", j, 2.2);
        }
      }
    }
  }

  /**
   * Passant réquisitionné hors du graphe (`seek`, `hold`) : il va droit vers son point (ou reste sur place tourné vers lui), repoussé par les murs ;
   * il garde une file proche comme ancre (relevé après un choc, retour à la foule).
   */
  private freeStep(i: number, dt: number): void {
    const st = this.state, ord = this.order[i]!;
    let px = this.x[i]!, py = this.y[i]!, v = 0;
    const dx = this.ordX[i]! - px, dy = this.ordY[i]! - py, d = Math.hypot(dx, dy);
    if (d > 0.05) {
      const want = Math.atan2(dx, dy), turn = angleDiff(want, this.heading[i]!);
      this.heading[i] = this.heading[i]! + Math.sign(turn) * Math.min(Math.abs(turn), dt * 8);
    }
    if (ord === ORDER.seek && d > 0.35) {
      v = Math.min(this.ordSpeed[i]!, d * 2.5);
      // Il accélère comme les autres (3 m/s²), pas de l'arrêt à la course d'une image à l'autre.
      v = Math.min(v, this.speed[i]! + 3 * dt);
      const step = Math.min(v * dt, d);
      px += (dx / d) * step;
      py += (dy / d) * step;
    }
    this.speed[i] = v;
    if (this.colliders) {
      const r = this.colliders.resolveInto(this.res, px, py, BODY);
      if (r.hit) {
        px = r.x;
        py = r.y;
      }
    }
    // Ancre : la file la plus proche, revue deux fois par seconde (l'écart jx, jy y ramène au relevé ou au retour à la foule).
    if ((this.frame + i) % 30 === 0) {
      const hit = this.graph.nearest(px, py, 25, MASK_WALK);
      if (hit) {
        this.edge[i] = hit.edge;
        this.gen[i] = this.graph.generation(hit.edge);
        this.s[i] = hit.s;
      }
    }
    this.graph.pointAt(this.edge[i]!, this.s[i]!, this.pt);
    this.jx[i] = px - this.pt.x;
    this.jy[i] = py - this.pt.y;
    this.kx[i] = this.ky[i] = this.ox[i] = this.oy[i] = 0;
    this.lat[i] = 0;
    this.yawOff[i] = 0;
    this.yawFrom[i] = NaN;
    this.x[i] = px;
    this.y[i] = py;
    st.x[i] = px;
    st.z[i] = -py;
    st.y[i] = this.terrain.heightAt(px, py, st.y[i]);
    st.yaw[i] = -this.heading[i]!;
    st.speed[i] = v;
    st.phase[i] = (st.phase[i]! + phaseRate(v, st.recipes[i]!.height) * dt) % TAU;
    const pose = ord === ORDER.hold ? this.ordPose[i]! : 0;
    if (st.pose![i] !== pose) {
      st.pose![i] = pose;
      st.poseT![i] = 0;
    } else st.poseT![i]! += dt;
  }

  // --- Voisinage -------------------------------------------------------------------------------------------------

  private hash(ix: number, iy: number): number {
    return (Math.imul(ix, 73856093) ^ Math.imul(iy, 19349663)) & 4095;
  }

  private buildGrid(): void {
    this.head.fill(-1);
    const alive = this.state.alive!;
    for (let i = 0; i < this.n; i++) {
      if (!alive[i]) continue;
      const h = this.hash(Math.floor(this.x[i]! / 4), Math.floor(this.y[i]! / 4));
      this.link[i] = this.head[h]!;
      this.head[h] = i;
    }
  }

  /**
   * Passants vivants à moins de `r` de (x, y), pour la circulation (J3-3b) : `visit(x, y, vx, vy, engaged)`, où `engaged` dit qu'ils traversent
   * (sur un passage) ou sont à terre, donc que les voitures doivent leur laisser la place. Sans allocation.
   */
  forEachNear(x: number, y: number, r: number, visit: (x: number, y: number, vx: number, vy: number, engaged: boolean) => void): void {
    const alive = this.state.alive!, r2 = r * r;
    for (let i = 0; i < this.n; i++) {
      if (!alive[i]) continue;
      const dx = this.x[i]! - x, dy = this.y[i]! - y;
      if (dx * dx + dy * dy > r2) continue;
      const m = this.mode[i]!;
      // Un cadavre récent est un obstacle ; plus ancien, la circulation passe (sinon un corps sur la chaussée la bloquerait une minute).
      if (m === PED_STATE.dead && this.age[i]! > CORPSE_BLOCKS) continue;
      const sp = m === PED_STATE.walk || m === PED_STATE.cross ? this.speed[i]! * (m === PED_STATE.cross ? 1.25 : 1) : 0;
      visit(this.x[i]!, this.y[i]!, Math.sin(this.heading[i]!) * sp, Math.cos(this.heading[i]!) * sp, m === PED_STATE.cross || m >= PED_STATE.stumble);
    }
  }

  /** Les passants vivants (pas les morts : un cadavre ne témoigne de rien) dont le centre est dans le cercle (x, y, r) : leurs emplacements sont ajoutés à `out`. Renvoie leur nombre. */
  queryCircle(x: number, y: number, r: number, out: number[]): number {
    let n = 0;
    for (let i = 0; i < this.n; i++) {
      if (!this.state.alive![i] || this.mode[i] === PED_STATE.dead) continue;
      if (Math.hypot(this.x[i]! - x, this.y[i]! - y) <= r) {
        out.push(i);
        n++;
      }
    }
    return n;
  }

  /**
   * Témoins d'une infraction en (x, y) (D341) : passants debout (ni trébuchants, ni à terre, ni morts : la victime qu'on vient de frapper ne
   * compte pas ; pas les gendarmes, emplacements réservés) qui la voient à moins de `sight` m sans mur entre leurs yeux et le milieu du corps de
   * l'auteur, ou l'entendent à moins de `hear` m même sans la voir. `z` : altitude des pieds de l'auteur (absente : le sol). Emplacements dans `out`
   * (ajoutés, du plus proche au plus loin) ; renvoie leur nombre.
   */
  witnesses(x: number, y: number, z: number | undefined, sight: number, hear: number, out: number[]): number {
    const st = this.state, alive = st.alive!;
    const r = Math.max(sight, hear);
    const from = out.length;
    const tz = (z ?? this.terrain.heightAt(x, y)) + WITNESS_BODY;
    for (let i = 0; i < this.free; i++) {
      if (!alive[i] || this.mode[i]! >= PED_STATE.stumble) continue;
      const px = this.x[i]!, py = this.y[i]!, d = Math.hypot(px - x, py - y);
      if (d > r) continue;
      if (d > hear && this.colliders && !this.colliders.sight(px, py, st.y[i]! + WITNESS_EYE, x, y, tz)) continue;
      out.push(i);
    }
    // Du plus proche au plus loin : c'est le plus proche qui a le plus de chances d'appeler le premier.
    if (out.length - from > 1) {
      const part = out.splice(from).sort((a, b) => Math.hypot(this.x[a]! - x, this.y[a]! - y) - Math.hypot(this.x[b]! - x, this.y[b]! - y));
      for (const i of part) out.push(i);
    }
    return out.length - from;
  }

  /** Le passant d'identité `id` est-il encore vivant à l'emplacement `slot` (un témoin qui n'a pas été tué ni n'a disparu) ? */
  present(slot: number, id: number): boolean {
    return slot >= 0 && slot < this.free && !!this.state.alive![slot] && this.id[slot] === id && this.mode[slot] !== PED_STATE.dead;
  }

  /**
   * Fait sortir quelqu'un d'une voiture (J4 : le conducteur dont le joueur prend la voiture) : un passant de la recette `seed` apparaît en (x, y),
   * trébuche (poussé de `push` m/s dans la direction (ux, uy)), puis s'enfuit en courant pendant `FLEE_TIME` s, en s'éloignant de (fromX, fromY).
   * Un emplacement libre est pris, sinon celui du passant le plus éloigné. Renvoie l'emplacement, ou −1 s'il n'y a pas de file piétonne à 25 m.
   */
  eject(x: number, y: number, seed: number, ux: number, uy: number, push: number, fromX: number, fromY: number): number {
    const alive = this.state.alive!;
    let slot = -1, far = -1;
    for (let i = 0; i < this.free; i++) {
      if (!alive[i]) {
        slot = i;
        break;
      }
      if (this.borrowed[i]) continue;
      const d = Math.hypot(this.x[i]! - x, this.y[i]! - y);
      if (d > far) {
        far = d;
        slot = i;
      }
    }
    const hit = slot < 0 ? null : this.graph.nearest(x, y, 25, MASK_WALK);
    if (!hit) return -1;
    if (alive[slot]) this.stats.despawns++;
    this.place0(slot, hit.edge, hit.s, x, y, seed);
    // Le passant est sur la file la plus proche ; son écart le met à la portière. Il trébuche, puis repart dans la direction opposée au joueur.
    this.graph.pointAt(hit.edge, hit.s, this.pt);
    this.jx[slot] = x - this.pt.x;
    this.jy[slot] = y - this.pt.y;
    this.x[slot] = x;
    this.y[slot] = y;
    this.heading[slot] = Math.atan2(x - fromX, y - fromY);
    this.knock(slot, HIT_POSE.stumble, ux, uy, push);
    this.stats.hits--;
    this.panic[slot] = FLEE_TIME;
    this.threatX[slot] = fromX;
    this.threatY[slot] = fromY;
    this.event("startled", slot, push);
    return slot;
  }

  /**
   * Fait apparaître quelqu'un debout en (x, y), tourné vers `heading` (phase 4 : un conducteur qui descend de sa voiture, un gendarme), de la
   * recette `recipe` (ou de la graine `seed`), dans un emplacement libre (sinon celui du passant le plus éloigné, jamais un réquisitionné) ; il est
   * aussitôt réquisitionné, immobile. Renvoie l'emplacement, ou −1 s'il n'y a pas de file piétonne à 25 m.
   */
  appear(x: number, y: number, seed: number, heading: number, recipe: Recipe | null = null): number {
    const alive = this.state.alive!;
    let slot = -1, far = -1;
    for (let i = 0; i < this.free; i++) {
      if (!alive[i]) {
        slot = i;
        break;
      }
      if (this.borrowed[i]) continue;
      const d = Math.hypot(this.x[i]! - x, this.y[i]! - y);
      if (d > far) {
        far = d;
        slot = i;
      }
    }
    const hit = slot < 0 ? null : this.graph.nearest(x, y, 25, MASK_WALK);
    if (!hit) return -1;
    if (alive[slot]) this.stats.despawns++;
    this.place0(slot, hit.edge, hit.s, x, y, seed);
    if (recipe) this.setRecipe(slot, recipe);
    this.graph.pointAt(hit.edge, hit.s, this.pt);
    this.jx[slot] = x - this.pt.x;
    this.jy[slot] = y - this.pt.y;
    this.x[slot] = x;
    this.y[slot] = y;
    this.heading[slot] = heading;
    this.state.yaw[slot] = -heading;
    this.speed[slot] = 0;
    this.borrowed[slot] = 1;
    this.order[slot] = ORDER.hold;
    this.ordX[slot] = x + Math.sin(heading);
    this.ordY[slot] = y + Math.cos(heading);
    this.ordPose[slot] = 0;
    return slot;
  }

  /** Le passant `i` disparaît (il monte dans une voiture, il entre quelque part). */
  vanish(i: number): void {
    if (i < 0 || i >= this.free || !this.state.alive![i]) return;
    this.state.alive![i] = 0;
    this.borrowed[i] = 0;
    this.order[i] = ORDER.none;
    this.state.held![i] = 0;
    this.stats.despawns++;
  }

  /** Premier emplacement réservé (voir `PedSimOptions.reserved`) et leur nombre. */
  get reservedStart(): number {
    return this.free;
  }

  /**
   * Place un personnage d'un emplacement réservé (J4 : gendarme à pied) : `recipe` à sa première apparition (null pour la garder), position, cap
   * (rad, 0 = nord), vitesse (m/s, l'animation de marche ou de course la suit), pose de choc (`HIT_POSE`, 0 debout) et temps écoulé depuis le choc.
   * `on` false : l'emplacement est vide (rien n'est dessiné).
   */
  setExternal(
    i: number, on: boolean, recipe: Recipe | null, x: number, y: number, heading: number, speed: number, pose: number, poseT: number, dt: number,
    armed = false, dead = false, fallDir = NaN, fallAmp = 0,
  ): void {
    if (i < this.free || i >= this.n) return;
    const st = this.state;
    if (!on) {
      st.alive![i] = 0;
      return;
    }
    const appeared = !!recipe || !st.alive![i];
    if (recipe) {
      st.recipes[i] = recipe;
      this.onSpawn?.(i, recipe);
    }
    st.alive![i] = 1;
    this.x[i] = x;
    this.y[i] = y;
    this.heading[i] = heading;
    this.speed[i] = speed;
    this.mode[i] = dead ? PED_STATE.dead : pose === HIT_POSE.down ? PED_STATE.down : PED_STATE.walk;
    const hit = (p: number): boolean => p === HIT_POSE.down || p === HIT_POSE.stumble;
    // D209 : au choc, la vitesse d'avant (fondu depuis la course) et une pose au sol propre à ce gendarme.
    if (hit(pose) && !hit(st.pose![i]!)) {
      st.poseV![i] = st.speed[i]!;
      st.poseVar![i] = lyingVariant(i + Math.floor(x * 7 + y * 13));
      // D211, D212 : la poussée au choc (direction par rapport au cap d'avant le choc, `pushDir`, et intensité en m/s) donne le sens du
      // trébuchement ou de la chute, et son intensité.
      st.poseDir![i] = Number.isNaN(fallDir) ? Math.PI : fallDir;
      st.poseAmp![i] = fallAmp > 0 ? fallAmp : 1.5;
      st.poseSide![i] = Math.cos(st.poseDir![i]!) > 0 ? -1 : 1;
    }
    // Un mort tombe au moins comme une chute forte (D212), et garde la pose couchée.
    if (dead) {
      st.poseAmp![i] = Math.max(st.poseAmp![i]!, STRONG_FALL);
      poseT = Math.min(poseT, lyingTime(st.poseAmp![i]!));
    }
    st.held![i] = armed ? 1 : 0;
    st.x[i] = x;
    st.z[i] = -y;
    st.y[i] = this.terrain.heightAt(x, y);
    // D213 : hors chute, le corps se tourne vers son cap en quelques centièmes de seconde au lieu d'y sauter (au relevé, le cap de poursuite peut
    // être à un quart de tour de celui de la chute). Pendant une chute, le cap exact : la pose fait elle-même le quart de tour.
    st.yaw[i] = appeared || hit(pose) ? -heading : -heading + angleDiff(st.yaw[i]!, -heading) * Math.exp(-dt * 10);
    st.speed[i] = pose === HIT_POSE.down || pose === HIT_POSE.stumble ? 0 : speed;
    st.pose![i] = pose;
    st.poseT![i] = poseT;
    st.phase[i] = (st.phase[i]! + phaseRate(pose === HIT_POSE.down || pose === HIT_POSE.stumble ? 0 : speed, st.recipes[i]!.height) * dt) % TAU;
  }

  /** Le passant de cet emplacement s'enfuit-il encore ? (tests, diagnostic) */
  fleeing(i: number): boolean {
    return !!this.state.alive![i] && this.panic[i]! > 0;
  }

  /**
   * Pousse un passant : impulsion (ix, iy) en m/s. Au-delà de 3,5 m/s il tombe (et se relève ensuite), en dessous il trébuche. C'est l'entrée prévue
   * pour J5 (coups, explosions, véhicules des autres) ; elle ne retire pas de santé (J5 ajoutera ses champs).
   */
  applyImpulse(i: number, ix: number, iy: number): void {
    if (i >= this.free || !this.state.alive![i] || this.mode[i]! >= PED_STATE.stumble) return;
    const v = Math.hypot(ix, iy);
    if (v < 0.05) return;
    this.knock(i, v >= 3.5 ? HIT_POSE.down : HIT_POSE.stumble, ix / v, iy / v, v);
    this.event(v >= 3.5 ? "hit" : "stumble", i, v);
  }

  /**
   * Plaquage (phase 4) : le passant tombe, poussé de (ix, iy) m/s, même s'il était en train de trébucher (`applyImpulse` ignore un choc pendant
   * un trébuchement, D211 : un joueur qui sprinte dans un fuyard le fait d'abord trébucher par simple contact). Rien sur un passant à terre ou mort.
   */
  tackle(i: number, ix: number, iy: number): void {
    if (i >= this.free || !this.state.alive![i] || this.mode[i]! > PED_STATE.stumble) return;
    const v = Math.max(Math.hypot(ix, iy), 3.6);
    const n = Math.hypot(ix, iy) || 1;
    this.knock(i, HIT_POSE.down, ix / n, iy / n, v);
    this.event("hit", i, v);
  }

  /**
   * Premier passant touché par le rayon qui part de (x, y) dans la direction (dx, dy) (unitaire), sur au plus `maxDist` m : son emplacement et la
   * distance du point d'impact (`out.slot` −1 s'il n'y en a pas). Le passant est un cercle de 40 cm de rayon vu de dessus (la hauteur est ignorée) ;
   * un passant à terre compte, un mort non (un cadavre n'arrête pas les balles). Les emplacements réservés (gendarmes à pied, J5-5) sont des cibles comme les autres ; c'est `PedsController.hurt` qui les envoie à `Officers`.
   */
  rayPed(x: number, y: number, dx: number, dy: number, maxDist: number, out: { slot: number; dist: number }): boolean {
    out.slot = -1;
    out.dist = maxDist;
    const alive = this.state.alive!, R = BODY + 0.12;
    for (let i = 0; i < this.n; i++) {
      if (!alive[i] || this.mode[i] === PED_STATE.dead) continue;
      const rx = this.x[i]! - x, ry = this.y[i]! - y;
      const along = rx * dx + ry * dy;
      if (along < 0 || along > out.dist + R) continue;
      const side2 = rx * rx + ry * ry - along * along;
      if (side2 > R * R) continue;
      const t = along - Math.sqrt(R * R - side2);
      if (t >= 0 && t < out.dist) {
        out.dist = t;
        out.slot = i;
      }
    }
    return out.slot >= 0;
  }

  /** Points de vie d'un passant (tests, diagnostic). */
  health(i: number): number {
    return this.hp[i]!;
  }

  /**
   * Passants debout (ni à terre ni qui trébuchent) dans le cône de cap `heading` et de demi-angle `halfAngle`, à moins de `range` de (x, y) mesuré
   * de centre à centre moins le rayon du corps ; leurs emplacements, du plus proche au plus loin (au plus `max`), dans `out` (vidé d'abord).
   * Les emplacements réservés (gendarmes à pied, J5-5) sont des cibles comme les autres. Sans allocation.
   */
  pick(x: number, y: number, heading: number, range: number, halfAngle: number, max: number, out: number[]): number {
    out.length = 0;
    const alive = this.state.alive!, reach = range + BODY;
    for (let i = 0; i < this.n; i++) {
      // Un passant à terre reste une cible (coup de grâce) ; celui qui trébuche (0,9 s) ou qui est mort, non.
      if (!alive[i] || this.mode[i] === PED_STATE.stumble || this.mode[i] === PED_STATE.dead) continue;
      const dx = this.x[i]! - x, dy = this.y[i]! - y, d = Math.hypot(dx, dy);
      if (d > reach) continue;
      // Tout contre le joueur (moins de 0,4 m), l'angle ne veut plus rien dire : il est dans le cône.
      if (d > 0.4 && Math.abs(angleDiff(Math.atan2(dx, dy), heading)) > halfAngle) continue;
      // Insertion triée (au plus `max` éléments, très petit).
      let k = out.length;
      if (k < max) out.push(i);
      else if (d >= Math.hypot(this.x[out[k - 1]!]! - x, this.y[out[k - 1]!]! - y)) continue;
      else k--;
      while (k > 0 && Math.hypot(this.x[out[k - 1]!]! - x, this.y[out[k - 1]!]! - y) > d) {
        out[k] = out[k - 1]!;
        k--;
      }
      out[k] = i;
    }
    return out.length;
  }

  /**
   * Frappe un passant (J5, D80) : retire `amount` points de vie, le pousse de `impulse` m/s dans la direction (ux, uy) (trébuche ou tombe, comme
   * `applyImpulse`), et le fait fuir loin du coup (blessé sous 40 points : plus longtemps, et il boite). À 0 point il meurt : il reste à terre
   * (`MAX_CORPSES` cadavres au plus). Renvoie 0 (rien : emplacement réservé, absent, qui trébuche ou mort), 1 (touché), 2 (tué). Un passant déjà à terre prend le coup sans retomber (coup de grâce).
   */
  damage(i: number, amount: number, ux: number, uy: number, impulse: number): number {
    if (i >= this.free || !this.state.alive![i] || this.mode[i] === PED_STATE.stumble || this.mode[i] === PED_STATE.dead || !(amount > 0)) return 0;
    this.hp[i]! -= amount;
    const dead = this.hp[i]! <= 0;
    if (this.mode[i] === PED_STATE.down) {
      // Coup de grâce sur un passant à terre : des points de vie en moins, pas de nouvelle chute ; il fuira en se relevant.
      this.event("hurt", i, 0);
      if (dead) {
        this.kill(i);
        this.fell(i);
      }
      else this.wound(i, ux, uy);
      return dead ? 2 : 1;
    }
    const v = Math.max(impulse, dead ? 4 : 0);
    const len = Math.hypot(ux, uy) || 1;
    this.knock(i, v >= KNOCK_SPEED ? HIT_POSE.down : HIT_POSE.stumble, ux / len, uy / len, v);
    this.event("hurt", i, v);
    if (dead || v >= KNOCK_SPEED) this.fell(i);
    if (dead) this.kill(i);
    else this.wound(i, ux, uy);
    return dead ? 2 : 1;
  }

  /** Position d'un passant (repère du jeu), pour les tests et les autres systèmes. */
  position(i: number, out: { x: number; y: number }): void {
    out.x = this.x[i]!;
    out.y = this.y[i]!;
  }

  /**
   * Altitude des pieds et hauteur du corps d'un passant pour le tir (D205) : debout, sa taille ; assis 0,75 de sa taille ; qui trébuche 0,8 ;
   * à terre ou mort 0,45 m.
   */
  span(i: number, out: { z: number; h: number }): void {
    const st = this.state, mode = this.mode[i]!, tall = st.recipes[i]?.height ?? 1.75;
    out.z = st.y[i]!;
    out.h = mode >= PED_STATE.down ? 0.45 : mode === PED_STATE.stumble ? tall * 0.8 : mode === PED_STATE.sit ? tall * 0.75 : tall;
  }

  /** Empreinte de l'état (tests de reproductibilité) : somme pondérée des positions, caps et modes des passants vivants. */
  checksum(): number {
    let h = 0;
    for (let i = 0; i < this.n; i++) {
      if (!this.state.alive![i]) continue;
      h = (Math.imul(h, 31) + Math.round(this.x[i]! * 100) * 7 + Math.round(this.y[i]! * 100) * 13 + this.mode[i]! + (this.id[i]! & 0xffff)) | 0;
    }
    return h;
  }
}


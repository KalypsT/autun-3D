import { FrameLimiter } from "../core/frame-limit";
import { PERCH } from "../core/officers";
import { withRoofs } from "../core/roofs";
import { rescaleDate } from "../core/calendar";
import { Seats } from "../core/seats";
import { MarketController } from "./market";
import { FeastsController } from "./feasts";
import { AnimalsController } from "./animals";
import { Sailboats } from "../render/sailboats";
import { GolfersController } from "./golfers";
import { marketCenter, marketLevel, servicesWanted, trafficWeek } from "../core/week";
import { crowdWeather, surfaceGrip, weatherInfo, trafficWeather, walkWeather } from "../core/weather";
import { setDriverCaution } from "../core/driver";
import * as THREE from "three";
import { HEAD_HEIGHT, solveCamera } from "../core/camera-rig";
import { createPlayer, groundPlayer, PLAYER_RADIUS, slidePlayer, stepPlayer, SWIM_FAST, SWIM_SPEED } from "../core/player";
import { airborne, contactAngle, FALLEN_LEAN, landWheelie, rampThrottle, setSurfaceGrip, stepVehicle } from "../core/vehicle";
import { DriftTracker, DRIFT_SHOW, featLabel, JumpTracker, JUMP_SHOW, slipAngle, TimeScale } from "../core/feats";
import { RecordBook } from "../core/records";
import { crowdMurmur, footingAt, type Footing } from "../core/footing";
import { DAMAGE, ZONES, type DamageTier } from "../core/damage";
import { GarageStop } from "../core/garages";
import { arrestFine, deathBill, formatMoney, repairCost, Wallet, walletDrop } from "../core/wallet";
import { MoneyHud } from "../ui/money-hud";
import { canBuy, canBuyVehicle, canBuyVest, canBuyWeapon, shopAt, shopHours, shopOpen, VEST_MAX, vestAbsorb, type Shop } from "../core/shops";
import { GENDARMERIE, IMPOUND_FEE, OwnedVehicles, type OwnedVehicle } from "../core/owned";
import { isOpen as scheduleOpen, openingText, scheduleOf } from "../core/opening";
import { ShopScreen } from "../ui/shop-screen";
import { arcPoints, GRENADE, stepGrenade, throwVelocity, type GrenadeBody, type GrenadeWorld } from "../core/grenade";
import type { GarageRow } from "../ui/pause-menu";
import { challengeGoal, Challenges, TIER_NAMES, type ChallengeHit } from "../core/challenges";
import { Notebook } from "../core/collections";
import { COLLECTIONS, TREASURE_SITES } from "./collections-list";
import { onDuty, UNIQUE, UniqueKeeper, UNIQUES } from "../core/uniques";
import { chimneyOf, hasBeacon, vendorOf } from "../render/car-model";
import { applyAppearance, recipeFromSeed, WHITE } from "../core/character";
import { blastShare, EXPLOSION, wreckStage } from "../core/explosion";
import { rayHull } from "../core/vehicle-contact";
import { Smoke } from "../render/smoke";
import { DOWN_TIME, downTime, fallShift, LYING_VARIANTS, STRONG_FALL } from "../core/character-rig";
import { StuntMeter } from "../core/stunt";
import { ALARM_SHOT, ALARM_SHOT_FLEE, type Observer, type TrafficBody } from "../core/pedestrians";
import { pigeonCapacity } from "../core/pigeons";
import { SaveStore } from "../core/save";
import { Controls } from "../input/controls";
import { AppearanceStore } from "../core/appearance";
import type { Recipe } from "../core/character";
import { createPlayerModel } from "../render/player-model";
import type { GameContext } from "./context";
import { FrameMeter } from "./hud";
import { SkidMarks } from "../render/skid-marks";
import { Speedo } from "../ui/speedo";
import { WITNESS, Wanted } from "../core/wanted";
import { WantedHud } from "../ui/wanted-hud";
import { VehicleNameHud } from "../ui/vehicle-name";
import { bailOutDamage, canStepOut, DEATH_HOURS, dropDamage, fallDamage, Health, MAX_HEALTH, nearestHospital } from "../core/health";
import { HealthHud } from "../ui/health-hud";
import { Inventory, WEAPON_ORDER, WEAPONS, type AttackStyle, type GunId, type WeaponId } from "../core/weapons";
import { FAR_VICTIM, farImpacts, Gun, MUZZLE, type GunView, type ShootWorld } from "../core/gun";
import { AimAssist, type AimAssistInput } from "../core/aim-assist";
import { KICK, scopePan, scopeSway } from "../core/scope";
import { Threats } from "../core/threat";
import type { CrowdScope } from "../render/crowd/crowd-types";
import { CACHE_ROUNDS, CACHES, cacheId, Pickups } from "../core/pickups";
import type { BrokenEvent } from "../core/collision";
import { FallingProps } from "../render/falling-props";
import { Fx, type PickupView } from "../render/fx";
import { EventsController } from "./events";
import { EventBook } from "../core/events/book";
import { streetNear } from "../ui/map-data";
import { Melee } from "../core/melee";
import { WeaponHud } from "../ui/weapon-hud";
import { icon, vehicleIcon } from "../ui/icons";
import { ARREST_HOURS, ARREST_SPAWN, PoliceController, SEEN } from "./police";
import type { VehicleModel } from "../render/vehicle-model";
import { gameSpawn } from "./start";
import { NavDebug } from "../render/nav-debug";
import { NavManager } from "./nav-manager";
import { PedsController } from "./peds-controller";
import { Signals } from "../core/signals";
import { Traffic, type Abandoned } from "./traffic";
import { PigeonsController } from "./pigeons-controller";
import { UiBridge } from "./ui-bridge";
import { Fleet, chaseOf, drivenSpec, familyOf, smokeOrigin, tyreOf, type Vehicle } from "./vehicles";
import { FAMILIES, LEGACY_MODELS, vehicleDef } from "../core/vehicle-catalog";
import { AudioSystem } from "../audio/audio-system";
import { stepCrossed } from "../core/sound-model";
import { waterDepth } from "../core/shore";
import { GameAudio, type TrafficVisit } from "./game-audio";
import { CameraShake, Haptics, speedFov, speedLines } from "../core/feel";
import { VehicleLights } from "../render/vehicle-lights";
import { SchoolGate } from "./school-gate";
import { PassageGates } from "./passage-gate";
import { TouristTrain, TRAIN_CLEAR, type TrainEnv } from "./tourist-train";
import { ArrivalController } from "./arrival";

export { gameSpawn } from "./start";
const STEP = 1 / 60;
const MIN_PITCH = -0.3;
const MAX_PITCH = 1.25;
/**
 * Mode visée (D205) : caméra à l'épaule, plus près (m), décalée à droite (m), plus serrée (part du champ de vision retirée) ; on y regarde plus haut
 * et moins bas qu'en balade ; on y marche à 75 % de l'allure, sans courir.
 */
const AIM_DIST = 1.55;
const AIM_SHOULDER = 0.55;
const AIM_ZOOM = 0.18;
const AIM_MIN_PITCH = -0.85;
const AIM_MAX_PITCH = 0.95;
const AIM_WALK = 0.75;
/** À la nage (D241) : la caméra vise si bas sous les pieds (m) que le point visé (+ HEAD_HEIGHT) tombe sur la tête, au ras de l'eau. */
const SWIM_FOCUS = 0.9;
/** Voiture qui coule (D242) : on en sort après ce temps (s), quand l'eau atteint les vitres. */
const SINK_EXIT = 2.2;
const SHADOW_HALF = 80;
/** Vitesse (m/s) sous laquelle on peut prendre une voiture de la circulation avec son conducteur (J4-1). */
const CARJACK_SPEED = 3;
/** Caméra de poursuite : inclinaison de repos. */
const CHASE_PITCH = 0.24;

function angleDelta(from: number, to: number): number {
  return ((((to - from) % (2 * Math.PI)) + 3 * Math.PI) % (2 * Math.PI)) - Math.PI;
}

/** Carte d'ombres centrée sur le joueur (plus fine qu'une carte pour toute la zone) ; renvoie de quoi placer le soleil à chaque image. */
export function followSun(ctx: GameContext): (x: number, y: number, z: number) => void {
  const { scene, sunLight, sunDir, atmosphere } = ctx;
  const sc = sunLight.shadow.camera;
  sc.left = -SHADOW_HALF; sc.right = SHADOW_HALF; sc.top = SHADOW_HALF; sc.bottom = -SHADOW_HALF; sc.near = 20; sc.far = 700;
  sc.updateProjectionMatrix();
  scene.add(sunLight.target);
  return (x, y, z) => {
    sunDir.copy(atmosphere.lightDir);
    // Cases de 0,5 m pour que les ombres ne scintillent pas.
    const sx = Math.round(x / 0.5) * 0.5, sy = Math.round(y / 0.5) * 0.5;
    sunLight.target.position.set(sx, z, -sy);
    sunLight.position.set(sx + sunDir.x * 300, z + sunDir.y * 300, -sy + sunDir.z * 300);
    sunLight.target.updateMatrixWorld();
  };
}

export function startGame(ctx: GameContext): void {
  const { camera, renderer, scene, sky, atmosphere, world, params, debugEl, tiles, terrainView, vista, colliders } = ctx;
  const { terrain } = world;
  // Toits praticables (D214, D215) : la surface du joueur et de son véhicule ; tout le reste (circulation, passants, gendarmes) suit le relief.
  const surface = withRoofs(terrain, colliders.roofs);
  /**
   * Altitude où poser le joueur en (x, y), lui qui était à l'altitude z (descente de véhicule, chute) : la surface, toits compris ; au-dessus
   * du vide (au bord d'un toit), il garde son altitude et tombe au pas suivant.
   */
  const footZ = (x: number, y: number, z: number): number => {
    const g = surface.heightAt(x, y, z);
    return z - g > 0.5 ? z : g;
  };
  const spawn = ctx.start ?? { ...gameSpawn(params), save: null, noSave: true, intro: false };
  const startYaw = spawn.yaw;
  const saved = spawn.save;
  // La sauvegarde ne garde que x et y : un point dans l'emprise d'un bâtiment est sur son toit (D215), d'où la surface la plus haute.
  const player = createPlayer(spawn.x, spawn.y, surface, startYaw);
  // Apparence du joueur : enregistrée à part de la partie (survit à « nouvelle partie »), appliquée tout de suite.
  const appearanceStore = new AppearanceStore(ctx.storage);
  let appearance: Recipe = appearanceStore.load();
  const model = createPlayerModel(appearance);
  scene.add(model.group);

  const placeSun = followSun(ctx);

  // Véhicules garés : aux parkings à vélos des tuiles déjà construites, puis de chaque nouvelle tuile.
  const fleet = new Fleet(scene, colliders, surface);
  // Départ neuf : aucune voiture garée sur le joueur. Partie reprise : les véhicules laissés ailleurs reviennent où ils étaient.
  if (saved) fleet.restore(saved.vehicles);
  else fleet.keepClear(spawn.x, spawn.y, 4);
  // Aucune voiture garée sur la place d'un véhicule unique (D115 : la rôtisserie est au milieu du parking du Champ de Mars).
  for (const spot of UNIQUES) {
    const def = vehicleDef(spot.model);
    if (def) fleet.keepClear(spot.x, spot.y, def.size.length / 2 + 1.5);
  }
  for (const extras of tiles.loadedExtras()) fleet.addFromTile(extras);
  tiles.onBuild = (extras) => fleet.addFromTile(extras);
  tiles.onUnload = (id) => fleet.removeTile(id);

  const controls = new Controls(
    document.getElementById("touch")!,
    document.getElementById("stick-base")!,
    document.getElementById("stick-knob")!,
    document.getElementById("gas"),
    document.getElementById("brake"),
    document.getElementById("handbrake"),
    document.getElementById("horn"),
    document.getElementById("attack"),
    document.getElementById("jump"),
    document.getElementById("aim"),
    document.getElementById("sprint"),
  );
  if (params.has("debug")) debugEl.style.display = "block";

  const settings = ctx.settings!;
  controls.sensitivity = settings.values.sensitivity;
  // Sons (J7, D89) : rien ne joue avant le premier geste (règle des navigateurs) ; `?sound=0` les coupe.
  const audioSys = new AudioSystem(settings.values.volume);
  const audio = new GameAudio(audioSys);
  // Places assises des tuiles chargées (bancs, terrasses, D198), que les passants réservent.
  const seats = new Seats();
  // Marché du mercredi et du vendredi matin sur la place du Champ de Mars (D201) : étals, marchands, voitures qui laissent la place.
  const market = new MarketController(scene, fleet, colliders, seats, terrain);
  for (const extras of tiles.loadedExtras()) market.addTile(extras);
  tiles.onBuild = (extras) => {
    fleet.addFromTile(extras);
    market.addTile(extras);
  };
  tiles.onSeats = (id, list) => (list.length ? seats.addTile(id, list) : seats.removeTile(id));
  tiles.forEachSeats((id, list) => seats.addTile(id, list));
  // Animaux (D203) : chiens seuls, chats, canards, hérons, martinets, chauves-souris ; `?animals=0` les coupe.
  const animals = new AnimalsController(scene, terrain, () => (nav as NavManager | null)?.graph ?? null, () => tiles.loadedExtras(), audio, params.get("animals") !== "0");
  // Voiliers du plan d'eau du Vallon (D249) : l'été en journée, au printemps et en automne le week-end.
  const sailboats = new Sailboats();
  scene.add(sailboats.group);
  // Golfeurs du golf municipal (D291).
  const golfers = new GolfersController(scene, terrain);
  golfers.setShadows((ctx.settings?.values.shadows ?? 1) !== 0);
  let sailClock = 0;
  // Fêtes (D202) : illuminations, feu d'artifice du 14 juillet, fête de la musique.
  const feasts = new FeastsController(scene, terrain, colliders, seats, audio, () => tiles.loadedExtras());
  // Tonnerre (D196) : l'ambiance tire les éclairs, le son suit avec le retard de la distance.
  atmosphere.onThunder = (delay, strength) => audio.thunder(delay, strength);
  // Ressenti (D90) : vibrations du téléphone, tremblement de la caméra.
  const haptics = new Haptics(typeof navigator.vibrate === "function" ? (p) => void navigator.vibrate(p) : null);
  haptics.enabled = settings.values.vibration;
  const shake = new CameraShake();
  // Plein écran (et paysage) au premier appui sur le jeu, et de nouveau après en être sorti ; il faut un geste, d'où l'écoute des appuis.
  // Dans DomoThib, c'est lui qui met le cadre du jeu en plein écran, avec sa poignée (contrat §6) : le jeu ne le demande pas.
  const enterFullscreen = (): void => {
    if (ctx.host || !settings.values.fullscreen || document.fullscreenElement || !document.documentElement.requestFullscreen) return;
    document.documentElement.requestFullscreen().then(async () => {
      try {
        await (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> }).lock?.("landscape");
      } catch {
        /* le verrouillage d'orientation n'existe pas partout */
      }
    }, () => {
      /* refusé (navigateur, réglage du téléphone) : on réessaiera au prochain appui */
    });
  };
  document.getElementById("touch")?.addEventListener("pointerdown", enterFullscreen);
  settings.listeners.push((v, changed) => {
    controls.sensitivity = v.sensitivity;
    // Le changement vient d'un appui dans le menu : c'est un geste, le plein écran peut s'ouvrir ou se fermer tout de suite.
    if (changed.includes("fullscreen")) {
      if (v.fullscreen) enterFullscreen();
      else if (document.fullscreenElement) void document.exitFullscreen();
    }
    if (changed.includes("volume")) audioSys.setVolume(v.volume);
    if (changed.includes("vibration")) haptics.enabled = v.vibration;
    if (changed.includes("slowmo")) timeScale.slowmoEnabled = v.slowmo;
    // Calendrier (D194) : une autre durée de saison garde la saison et le jour de la semaine ; figer une saison ne touche pas à la date.
    if (changed.includes("seasonLength") || changed.includes("season")) {
      const old = atmosphere.calendarConfig;
      atmosphere.setCalendar({ length: v.seasonLength, frozen: v.season === -1 ? null : v.season }, rescaleDate(atmosphere.date, old.length, v.seasonLength));
    }
    if (changed.includes("shadows")) {
      (peds as PedsController | null)?.setShadows(v.shadows !== 0);
      golfers.setShadows(v.shadows !== 0);
    }
    // « Foule » change en direct ; si la navigation n'était pas chargée (réglage sur « Aucune » au départ), elle se charge maintenant.
    if (changed.includes("traffic")) startTraffic(v.traffic);
    if (changed.includes("crowd")) {
      if (v.crowd > 0) startPeds(v.crowd);
      else {
        (peds as PedsController | null)?.setCapacity(0);
        (pigeons as PigeonsController | null)?.setCapacity(0);
      }
    }
  });

  let yaw = startYaw;
  let pitch = saved ? saved.camera.pitch : 0.28;
  const distance = Number(params.get("dist") ?? 3.6);
  let camDist = distance;
  let riding: Vehicle | null = null;
  /** Dernier véhicule utilisé (D301) : on ne l'oublie pas quand on s'en éloigne, tant qu'on n'en prend pas un autre. */
  let lastRidden: Vehicle | null = saved?.last ? fleet.get(saved.last) : null;
  let rideModel: VehicleModel | null = null;
  // Gyrophare de la voiture de gendarmerie conduite (D281) : allumé ou non, son horloge (clignotement), le prochain « coup » qui fait se ranger
  // les voitures et s'écarter les passants devant.
  let beaconOn = false, beaconClock = 0, beaconPulse = 0;
  /** Feux du véhicule conduit (D90). */
  let lights: VehicleLights | null = null;
  /** Véhicules abandonnés en roulant (saut hors d'une voiture en marche) : ils finissent leur course sur leur élan, sans conducteur. */
  const rolling: { v: Vehicle; t: number }[] = [];
  let crank = 0;
  let lookIdle = 0;
  /** Mode visée (D205), basculé par le bouton Viser ; `aimB` : fondu de la caméra (0 à 1). */
  let aiming = false;
  let aimB = 0;
  const camDir = new THREE.Vector3();
  const gunView: GunView = { z: 0, aim: null };
  const aimRay = { ox: 0, oy: 0, oz: 0, dx: 0, dy: 1, dz: 0 };
  /** Aide à la visée (D206) : le viseur colle aux passants et les suit, en visée seulement, selon le réglage. */
  const assist = new AimAssist();
  const assistIn: AimAssistInput = { cx: 0, cy: 0, cz: 0, yaw: 0, pitch: 0, dYaw: 0, dPitch: 0, x: 0, y: 0, speed: 0, range: 0 };
  /**
   * Lunette (T3, D207) : en visée avec une arme qui en a une, vue à l'œil, champ divisé par le grossissement, cache noir autour ; on ne marche pas,
   * le joystick balaie. `scopeB` : fondu (0 à 1) ; balancement du souffle et temps depuis le dernier tir.
   */
  let scopeB = 0;
  let scopeT = 0;
  let sinceShot = Infinity;
  const sway = { yaw: 0, pitch: 0 };
  const pan = { yaw: 0, pitch: 0 };
  const crowdScope: CrowdScope = { dirX: 0, dirZ: 1, cos: 1, zoom: 1 };
  /** Tombé d'un deux-roues (D98) : temps restant au sol (s) et sens de la chute (+1 sur le dos, −1 en avant). */
  let downFor = 0;
  let downSide = -1;
  /** Pose au sol de la dernière chute (D209), tirée à chaque chute ; poussée du choc (D212 : intensité de la chute) et durée de la chute. */
  let downVariant = 0;
  let downAmp = STRONG_FALL;
  let downTotal = DOWN_TIME;
  /** Le joueur tombe : durée et intensité selon sa vitesse (D212, comme un passant renversé : 0,7 × v + 1,5, de 4 à 9 m/s). */
  const startFall = (speed: number, side: number): void => {
    downAmp = Math.min(9, Math.max(4, 0.7 * speed + 1.5));
    downTotal = downFor = downTime(downAmp);
    downSide = side;
    downVariant = Math.floor(Math.random() * LYING_VARIANTS);
  };
  /** Roue arrière et roue avant : distance sur une roue, affichée au-dessus du compteur de vitesse. */
  const stunt = new StuntMeter();
  const stuntEl = document.getElementById("stunt");
  // Sensations (D311) : sauts et dérapages mesurés, ralenti des grands sauts, arrêt sur image des coups ; records (D312), à part de la partie.
  const records = new RecordBook(spawn.noSave ? null : ctx.storage);
  stunt.best.wheelie = records.values.wheelie;
  stunt.best.stoppie = records.values.stoppie;
  const jumps = new JumpTracker(), drifts = new DriftTracker(), timeScale = new TimeScale();
  timeScale.slowmoEnabled = ctx.settings!.values.slowmo;
  const featEl = document.getElementById("feat");
  let featTimer: ReturnType<typeof setTimeout> | null = null;
  /** Bandeaux en attente (D319) : un défi gagné par un saut s'affiche après le bandeau du saut, au lieu de l'effacer. */
  const featQueue: string[] = [];
  const nextFeat = (): void => {
    const text = featQueue.shift();
    if (!featEl || text === undefined) {
      featTimer = null;
      featEl?.classList.remove("show");
      return;
    }
    featEl.textContent = text;
    featEl.classList.remove("show");
    void featEl.offsetWidth;
    featEl.classList.add("show");
    featTimer = setTimeout(nextFeat, 2600);
  };
  /** Bandeau d'exploit au centre de l'écran (« Saut 34 m »), quelques secondes ; les suivants attendent leur tour (trois au plus). */
  const showFeat = (text: string): void => {
    if (!featEl) return;
    if (featQueue.length >= 3) featQueue.shift();
    featQueue.push(text);
    if (!featTimer) nextFeat();
  };
  /** Temps tenu (s) sans interruption à 3 étoiles ou plus, et à 5 étoiles. */
  let stars3 = 0, stars5 = 0;
  const speedOf = (): number => (riding ? riding.state.speed : player.speed);
  /** Exploits du véhicule conduit (D311, D312) : sauts, dérapages (voitures), vitesse maximale, distance. */
  const trackFeats = (family: string, s: { x: number; y: number; z: number; vx: number; vy: number; vz: number; air: number; heading: number; speed: number }): void => {
    const fly = airborne(s as Parameters<typeof airborne>[0]);
    const jump = jumps.update(fly, s.x, s.y, s.z, s.z - s.air, s.vx, s.vy, s.vz, lastDt, lastRealDt);
    if (jump && jump.distance >= JUMP_SHOW) showFeat(featLabel("jump", jump.distance, records.offer("jump", jump.distance)));
    if (jump) reward(challenges.offer("jump", jump.distance));
    if (family === "car") {
      const drift = drifts.update(slipAngle(s.heading, s.vx, s.vy), Math.abs(s.speed), !fly, lastDt);
      if (drift && drift.distance >= DRIFT_SHOW) showFeat(featLabel("drift", drift.distance, records.offer("drift", drift.distance)));
      if (drift) reward(challenges.offer("drift", drift.distance));
    }
    records.offer("topSpeed", Math.abs(s.speed));
    records.add("vehicle", Math.abs(s.speed) * lastDt);
    reward(challenges.offer("topSpeed", Math.abs(s.speed)));
    reward(challenges.add("vehicle", Math.abs(s.speed) * lastDt));
  };
  let lastDt = 0, lastRealDt = 0;
  /** Sol sous les pieds (D313) : relu au plus tous les 1,5 m (les polygones des tuiles chargées). */
  let footing: Footing = "hard", footingX = Infinity, footingY = Infinity;
  const footingNow = (): Footing => {
    if (Math.hypot(player.x - footingX, player.y - footingY) > 1.5) {
      footingX = player.x;
      footingY = player.y;
      footing = player.z - terrain.heightAt(player.x, player.y, player.z) > 0.6 ? "hard" : footingAt(tiles.loadedExtras().map((e) => e.footing ?? []), player.x, player.y);
    }
    return footing;
  };
  let murmurTimer = 0, murmur = 0;
  const murmurNear: number[] = [];
  // Navigation et passants (J2) : chargés autour du joueur dès que « Foule » n'est pas sur « Aucune » (ou avec ?nav=1 / ?nav=all pour le recouvrement de contrôle).
  const navParam = params.get("nav");
  const crowdSetting = ctx.settings!.values.crowd;
  let nav: NavManager | null = null;
  let peds: PedsController | null = null;
  let pigeons: PigeonsController | null = null;
  let navDebug: NavDebug | null = null;
  // Feux de circulation (J3-3) : une horloge de simulation, avancée à chaque image jouée (la pause la fige), pour les voitures et les passants.
  let signals: Signals | null = null;
  const startNav = (): NavManager => {
    if (!nav) {
      const n = (nav = new NavManager());
      signals = new Signals(n.graph.road, { t: 0 });
      if (navParam) {
        navDebug = new NavDebug(n.graph, terrain, navParam === "all");
        scene.add(navDebug.group);
      }
      void n.init().then(() => n.preload(player.x, player.y));
    }
    return nav;
  };
  const startPeds = (capacity: number): void => {
    if (capacity <= 0) return;
    if (!peds) {
      peds = new PedsController(scene, startNav(), terrain, colliders, capacity, 7, seats);
      peds.setSignals(signals);
      peds.setShadows(ctx.settings!.values.shadows !== 0);
    } else peds.setCapacity(capacity);
    // Pigeons (J2-7) : leur nombre suit la foule ; ?pigeons=N le force (0 : aucun).
    const pg = params.has("pigeons") ? Math.max(0, Math.min(60, Math.round(Number(params.get("pigeons")) || 0))) : pigeonCapacity(capacity);
    if (!pigeons) {
      pigeons = new PigeonsController(scene, startNav(), terrain, colliders, pg, 7);
      pigeons.onScatter = (x, y) => audio.scatter(x, y);
    } else pigeons.setCapacity(pg);
  };
  /** La foule, même vide (« Foule : Aucune ») : les gendarmes à pied y sont dessinés (J4-5). */
  const needPeds = (): PedsController => {
    if (!peds) {
      peds = new PedsController(scene, startNav(), terrain, colliders, 0, 7, seats);
      peds.setSignals(signals);
      peds.setShadows(ctx.settings!.values.shadows !== 0);
    }
    return peds;
  };
  const startSignals = (): Signals => {
    startNav();
    return signals!;
  };
  if (navParam) startNav();
  startPeds(crowdSetting);
  // Circulation (J3) : réglage « Circulation » (nombre maximal de voitures, qui naissent et disparaissent autour du joueur selon l'heure et le quartier, D64) ;
  // `?traffic=N` l'impose.
  let traffic: Traffic | null = null;
  const startTraffic = (capacity: number): void => {
    if (capacity <= 0) {
      (traffic as Traffic | null)?.setCapacity(0);
      return;
    }
    if (!traffic) traffic = new Traffic(scene, startNav(), terrain, colliders, (x, y) => tiles.solidAt(x, y), capacity, startSignals(), 11);
    else (traffic as Traffic).setCapacity(capacity);
  };
  startTraffic(settings.values.traffic);
  // `?chase=N` (essais, J4-3) : N voitures de gendarmerie poursuivent le joueur, quel que soit le niveau de recherche (la circulation est créée au besoin).
  const chaseParam = params.has("chase") ? Math.max(0, Math.min(6, Math.round(Number(params.get("chase")) || 0))) : 0;
  // La circulation pour la police (J4) : créée au besoin, même avec « Circulation : Aucune » (elle n'a alors que des voitures de police).
  const needTraffic = (create: boolean): Traffic | null => {
    if (!traffic && create) traffic = new Traffic(scene, startNav(), terrain, colliders, (x, y) => tiles.solidAt(x, y), Math.max(0, settings.values.traffic), startSignals(), 11);
    return traffic as Traffic | null;
  };
  const navInfo = (): string => {
    if (!nav) return "";
    const p = peds as PedsController | null, d = navDebug as NavDebug | null, st = p?.stats;
    const pedText = p && st ? ` · passants ${st.alive}/${st.target} (max ${p.capacity})${st.corpses ? `, ${st.corpses} cadavres` : ""} sim ${p.simMs.toFixed(2)} ms dessin ${p.drawMs.toFixed(2)} ms` : "";
    const g = pigeons as PigeonsController | null, gs = g?.stats;
    const pigText = g && gs ? ` · pigeons ${gs.alive}/${g.capacity} (${gs.flocks} volées, ${(g.simMs + g.drawMs).toFixed(2)} ms)` : "";
    const tr = traffic as Traffic | null;
    const trafficText = tr ? ` · circulation ${tr.cars.length}/${tr.target} voitures (max ${tr.capacity}, ${tr.models.drawn} maillages, sim ${tr.simMs.toFixed(2)} ms)${tr.policeCount ? ` · police ${tr.policeCount} (${tr.chasing} en poursuite)` : ""}` : "";
    return ` · nav ${nav.graph.cells.size} cellules${trafficText}${d ? ` ${nav.graph.edgeCount} arêtes (${d.stats.edges} dessinées, ${d.stats.ms.toFixed(1)} ms)` : ""}${pedText}${pigText}`;
  };
  const meter = new FrameMeter(renderer, debugEl, () => ` · x ${player.x.toFixed(0)} y ${player.y.toFixed(0)} · ${(Math.abs(speedOf()) * 3.6).toFixed(1)} km/h · ${tiles.stats.loaded.length} tuiles · ${atmosphere.clock} · ${weatherInfo(atmosphere.weather)} · minimap ${miniCost()}${wantedInfo()}${navInfo()}${damageInfo()}${events.debug()} · ${audio.info}`);

  const wantedInfo = (): string => (wanted.stars > 0 || wanted.pendingCalls > 0 ? ` · recherche ${wanted.stars}★${wanted.seen ? " vu" : ` fuite ${Math.round(wanted.escape * 100)} %`}${wanted.pendingCalls ? ` (${wanted.pendingCalls} appel)` : ""}` : "");
  /** Coût de la minimap (préparation et dessin) depuis le dernier affichage : moyenne et pire cas, en ms. */
  const miniCost = (): string => {
    const c = ui.minimap.cost;
    const text = c.calls ? `${(c.totalMs / c.calls).toFixed(2)} ms (max ${c.maxMs.toFixed(2)})` : "–";
    Object.assign(c, { calls: 0, totalMs: 0, maxMs: 0 });
    return text;
  };

  const actionEl = document.getElementById("action") as HTMLButtonElement;
  const gasEl = document.getElementById("gas")!;
  const hornEl = document.getElementById("horn")!;
  // Pédales (D104) : pictogramme et mot ; le mot de l'accélérateur suit la famille du véhicule (Pédaler, Accélérer).
  gasEl.innerHTML = `${icon("gas")}<span></span>`;
  const gasLabel = gasEl.querySelector("span")!;
  document.getElementById("brake")!.innerHTML = `${icon("brake")}<span>Frein</span>`;
  document.getElementById("handbrake")!.innerHTML = `${icon("handbrake")}<span>Frein<br>à main</span>`;
  document.getElementById("jump")!.innerHTML = icon("jump");
  document.getElementById("sprint")!.innerHTML = icon("sprint");
  const speedo = new Speedo(document.getElementById("speedo")!);
  // Niveau de recherche (J4, D70) : la police ne voit encore personne (J4-4) ; `?wanted=N` impose un niveau de départ (essais, captures).
  const wanted = new Wanted();
  const wantedHud = new WantedHud(document.getElementById("wanted")!);
  // Vue et tirs des gendarmes en 3D (D216) : ils sont au sol (relief et ponts, sans les toits), le joueur peut être sur un toit.
  const police = new PoliceController(wanted, colliders, () => (nav as NavManager | null)?.graph.road ?? null, () => signals as Signals | null, needTraffic, (x, y) => terrain.heightAt(x, y), (x, y) => waterDepth(terrain, x, y));
  // Les témoins (D341) : les passants du moment (la foule peut être refabriquée).
  police.bystanders = {
    witnesses: (x, y, z, sight, hear, out) => (peds as PedsController | null)?.witnesses(x, y, z, sight, hear, out) ?? 0,
    idOf: (slot) => (peds as PedsController | null)?.idOf(slot) ?? -1,
    present: (slot, id) => (peds as PedsController | null)?.present(slot, id) ?? false,
  };
  police.minPursuers = chaseParam;
  // Santé (J5-0, D80) : reprise de la sauvegarde ; `?hurt=N` impose N points de vie (0 : mort au départ, essais et captures).
  const health = new Health(params.has("hurt") ? Number(params.get("hurt")) || 0 : (saved?.health ?? undefined));
  const healthHud = new HealthHud(document.getElementById("health")!);
  const hurtEl = document.getElementById("hurt")!;
  // Armes (J5, D80) : les poings sont toujours là ; reprise de la sauvegarde ; `?arms=knife,bat,pistol` (ou `all`) en donne pour les essais ; on en trouve dans les caches de la ville (D84).
  const inventory = new Inventory();
  if (saved) inventory.restore(saved.arms);
  // Argent (D317) : reprise de la sauvegarde ; `?money=N` impose un solde (essais, captures).
  const wallet = new Wallet(params.has("money") ? Number(params.get("money")) : (saved?.money ?? 0));
  const moneyHud = new MoneyHud(document.getElementById("money")!);
  /** Points du gilet pare-balles (D327), 0 sans gilet ; détruit à la mort, confisqué à l'arrestation. */
  let armor = Math.min(Math.max(saved?.armor ?? 0, 0), VEST_MAX);
  // Véhicules achetés (D323) : à toi, jamais oubliés (la flotte le sait), remplacés par l'assurance, retenus à la fourrière.
  const owned = new OwnedVehicles(saved?.garage);
  fleet.isOwned = (id) => owned.isOwned(id);
  // Défis et carnet de collections (D319) : de la partie, enregistrés avec elle.
  const challenges = new Challenges(saved?.challenges);
  const notebook = new Notebook(COLLECTIONS, saved?.book);
  /** Paliers de défis franchis : la prime au porte-monnaie, un bandeau chacun. */
  const reward = (hits: readonly ChallengeHit[]): void => {
    for (const h of hits) {
      wallet.earn(h.reward, `Défi ${TIER_NAMES[h.tier - 1]}`);
      showFeat(`Défi ${TIER_NAMES[h.tier - 1]} : ${challengeGoal(h.kind, h.tier)}`);
    }
  };
  // Événements aléatoires (phase 4) : vols, plus tard accidents, poursuites… ; `?event=vol` en lance un tout de suite (essais, captures).
  /** Le joueur porte secours (malaise, phase 4) : un genou à terre. */
  let eventKneel = false;
  const events: EventsController = new EventsController({
    peds: () => peds as PedsController | null,
    camera,
    colliders,
    policeAt: (visit) => {
      (traffic as Traffic | null)?.forEachPolice((_id, x, y) => visit(x, y));
      for (const o of police.officers.list) visit(o.x, o.y);
    },
    cry: (kind, x, y, slot) => audio.cry(kind, x, y, slot),
    earn: (n, label) => wallet.earn(n, label),
    take: (n, label) => wallet.take(n, label),
    money: () => wallet.balance,
    playerHead: () => ({ x: player.x, y: player.y, z: (riding ? riding.state.z : player.z) + 1.75 }),
    bark: (x, y) => audio.animal("bark", x, y),
    honk: (x, y) => audio.honk(x, y),
    kneel: (on) => {
      eventKneel = on;
    },
    // Un bagarreur frappe le joueur (rixe) : le coup, la douleur.
    hurtPlayer: (n) => {
      if (riding || health.dead) return;
      health.damage(n);
      audio.swing("punch");
      audio.hurt();
    },
    bars: () => ui.bars,
    applause: (x, y, t) => audio.applause(x, y, t),
    bells: (x, y, t) => audio.bells(x, y, t),
    // Le braqueur tire sur le joueur (phase 4) : comme un tir de gendarme (D85) : éclair, trait, son, gilet, points de vie, arc du tir reçu.
    shoot: (x0, y0, x1, y1, hit, damage) => {
      const z0 = terrain.heightAt(x0, y0) + 1.3;
      fx.flash(x0, y0, z0);
      fx.tracer(x0, y0, z0, x1, y1, hit ? player.z + 1.1 : z0);
      audio.shot("pistol", x0, y0, false);
      threats.add(x0, y0, player.x, player.y, hit);
      if (hit) {
        fx.sparks(x1, y1, player.z + 1.1, true, Math.random);
        if (!health.dead) {
          const v = vestAbsorb(damage * (riding ? 0.5 : 1), armor);
          armor = v.armor;
          health.damage(v.hurt);
        }
      } else audio.nearMiss(x0, y0, x1, y1, player.x, player.y);
    },
    dropGun: (x, y) => pickups.drop(x, y, "pistol", CACHE_ROUNDS.pistol! / 2),
    shopAlarm: (x, y, t) => audio.shopAlarm(x, y, t),
    openShops: () => ui.shops.filter((q) => shopOpen(q, atmosphere.calendar.weekday, atmosphere.hour)),
    // Les corbeilles de rue des tuiles chargées (cherchées seulement au lancement d'un feu de poubelle).
    bins: () => {
      const out: { x: number; y: number }[] = [];
      for (const t of tiles.loadedExtras()) for (const f of t.furniture) if (f.kind === "waste_basket") out.push({ x: f.x, y: f.y });
      return out;
    },
    traffic: () => traffic as Traffic | null,
    road: () => (nav as NavManager | null)?.graph.road ?? null,
    pedNav: () => (nav as NavManager | null)?.graph ?? null,
    feat: (t) => showFeat(t),
    crime: (k, x, y) => police.crime(k, x, y, SEEN),
    street: (x: number, y: number): string | null => streetNear(ui.streets, x, y),
  }, 13, saved?.events ? new EventBook(saved.events) : null, params.get("event"));
  /** Le joueur tel que les événements le voient (réécrit à chaque appel). */
  const evPlayer = { x: 0, y: 0, vx: 0, vy: 0, speed: 0, onFoot: true, yaw: 0, aiming: false };
  const evFill = (): typeof evPlayer => {
    const st = riding?.state;
    evPlayer.x = player.x;
    evPlayer.y = player.y;
    evPlayer.vx = st ? st.vx : player.vx;
    evPlayer.vy = st ? st.vy : player.vy;
    evPlayer.speed = Math.abs(speedOf());
    evPlayer.onFoot = !riding && !player.swim;
    evPlayer.yaw = yaw;
    evPlayer.aiming = aiming;
    return evPlayer;
  };
  let discoverTimer = 0;
  /** Tintement des pièces d'or proches (D321) : distance d'écoute (m) et attente avant le prochain. */
  const COIN_HEAR = 25;
  let glintTimer = 0;
  /** Bouton « Lire la fiche » de la dernière découverte (D320) et le temps qu'il reste affiché (s de jeu). */
  const discoverEl = document.getElementById("discover")!;
  let discoverFor: { tab: string; id: string } | null = null, discoverLeft = 0;
  discoverEl.addEventListener("click", () => {
    if (!discoverFor) return;
    discoverEl.classList.remove("show");
    ui.showCarnet(discoverFor.tab, discoverFor.id);
    discoverFor = null;
  });
  /** Passants mis à terre par le joueur à cette image (D317) : chacun lâche peut-être son portefeuille. */
  const felled: { x: number; y: number }[] = [];
  const melee = new Melee();
  const gun = new Gun(0x51f7);
  const pickups = new Pickups();
  // Caches déjà prises dans cette partie (D324) : elles ne reviennent plus.
  pickups.retire(new Set(CACHES.map(cacheId).filter((id) => saved?.book?.[`caches:${id}`] !== undefined)));
  // Pharmacies (D322) : leur croix n'est là qu'aux heures d'ouverture ; celles de l'hôpital toujours.
  const pharmacy = scheduleOf("pharmacy");
  pickups.closed = (p) => p.price > 0 && !scheduleOpen(pharmacy, atmosphere.calendar.weekday, atmosphere.hour);
  const armsParam = params.get("arms");
  if (armsParam) for (const id of armsParam === "all" ? WEAPON_ORDER : armsParam.split(",")) if (id in WEAPONS) inventory.grant(id as WeaponId, WEAPONS[id as WeaponId].kind === "throw" ? 5 : (CACHE_ROUNDS[id as WeaponId] ?? WEAPONS[id as WeaponId].mag) * 2);
  const weaponHud = new WeaponHud(document.getElementById("weapon")!, document.getElementById("attack"), () => {
    inventory.cycle();
    melee.cancel();
    gun.cancel();
  });
  // Rechargement demandé au clavier (R) ou au bouton (arme à feu en main, à pied), pris en compte à l'image suivante.
  let reloadAsked = false;
  let gunInHand = false;
  document.getElementById("reload")?.addEventListener("click", () => {
    reloadAsked = true;
  });
  let heldId: WeaponId | null = null;
  // Grenades (D326) : celles qui volent ou roulent, l'arc de lancer de cette image, le bouton tenu à l'image d'avant, le geste en cours.
  const grenades: (GrenadeBody & { smoke: boolean })[] = [];
  /** Nuages de fumigène (D327) : centre et secondes écoulées ; la police ne voit ni ne vise personne à moins de `FUMIGENE.radius`. */
  const clouds: { x: number; y: number; z: number; t: number }[] = [];
  const FUMIGENE = { pop: 1.5, life: 12, radius: 7 } as const;
  const SMOKE_COLOR = new THREE.Color("#d9d7cf");
  police.concealed = (x, y) => clouds.some((c) => c.t < FUMIGENE.life && Math.hypot(c.x - x, c.y - y) < FUMIGENE.radius);
  const grenadeArc: number[] = [];
  let throwHeld = false, throwAnim = 0;
  const grenadeWorld: GrenadeWorld = {
    ground: (x, y, z) => surface.heightAt(x, y, z + 0.5),
    wall: (x0, y0, x1, y1) => colliders.raycast(x0, y0, x1, y1, true),
  };
  let aimW = 0;
  /** Victimes touchées loin du tireur à ce tir (T4, D208). */
  const farHits: { x: number; y: number }[] = [];
  if (params.has("wanted")) wanted.set(Number(params.get("wanted")) || 0, spawn.x, spawn.y);

  const vehicleName = new VehicleNameHud(document.getElementById("vname")!);
  const mount = (v: Vehicle): void => {
    riding = v;
    lastRidden = v;
    // Un deux-roues tombé se relève quand on remonte dessus.
    Object.assign(v.state, { lean: 0, wheelie: 0, wheelieRate: 0, fallen: false, impact: 0, vz: 0, air: 0 });
    rideModel = fleet.take(v);
    rideModel.group.add(model.group);
    lights = new VehicleLights(v.def);
    shownDamage = -1;
    rideModel.group.add(lights.group);
    model.group.visible = rideModel.pose !== "hidden";
    controls.mode = "drive";
    controls.lift = v.family !== "car";
    gasLabel.textContent = familyOf(v).gas;
    gasEl.setAttribute("aria-label", familyOf(v).gas);
    // Klaxon ou sonnette : un bouton rond avec son pictogramme, le mot dans son libellé. Dans une voiture de gendarmerie, le même bouton allume
    // et éteint le gyrophare et le deux-tons (D281).
    beaconOn = false;
    hornEl.classList.remove("on");
    const label = hasBeacon(v.def) ? "Gyrophare" : familyOf(v).horn;
    hornEl.innerHTML = icon(hasBeacon(v.def) ? "beacon" : familyOf(v).horn === "Sonnette" ? "bell" : "horn");
    hornEl.setAttribute("aria-label", label);
    hornEl.title = label;
    document.body.classList.add("driving");
    document.body.classList.toggle("car", v.spec.handbrake);
    audio.setRide({ id: v.def.id, family: v.family, spec: v.spec });
    vehicleName.show(v.def.badge);
  };
  /**
   * Descend du véhicule ; `lean` : inclinaison où on le laisse (un deux-roues tombé reste couché) ; `roll` : le véhicule garde sa vitesse
   * et finit sa course seul (`rolling`) au lieu d'être garé net.
   */
  const dismount = (lean = 0, roll = false): void => {
    const v = riding!;
    vehicleName.hide();
    const s = v.state;
    // Pied à terre du côté gauche (portière d'une voiture), hors des obstacles.
    const side = familyOf(v).dismount;
    const r = colliders.resolve(s.x - Math.cos(s.heading) * side, s.y + Math.sin(s.heading) * side, PLAYER_RADIUS, 0, s.z);
    Object.assign(player, { x: r.x, y: r.y, z: footZ(r.x, r.y, s.z), vx: 0, vy: 0, speed: 0, heading: s.heading });
    groundPlayer(player);
    landWheelie(s, v.spec);
    if (!roll) {
      s.vx = s.vy = s.yawRate = s.steer = 0;
      s.speed = 0;
    }
    s.lean = lean;
    s.fallen = false;
    stunt.end();
    jumps.reset();
    drifts.reset();
    rideModel?.setBeacon?.(null);
    beaconOn = false;
    hornEl.classList.remove("on");
    rideModel?.update(s);
    lights?.dispose();
    lights = null;
    scene.add(model.group);
    model.group.visible = true;
    rideModel = null;
    if (roll) rolling.push({ v, t: 0 });
    else fleet.park(v);
    riding = null;
    controls.mode = "foot";
    document.body.classList.remove("driving", "car");
    audio.setRide(null);
  };
  // Dégâts (D109, D110) : les véhicules abîmés par le joueur (celui qu'il conduit, et ceux qu'il a laissés) brûlent jusqu'à leur fin
  // et fument tant qu'on est à moins de 150 m ; la voiture conduite montre sa carrosserie froissée, ses phares et ses vitres cassés.
  // Une épave n'a plus de moteur et ne se reprend pas.
  const damaged = new Set<Vehicle>();
  const abandoned: Abandoned[] = [];
  const garageStop = new GarageStop();
  // Véhicules uniques (D114) : apparition à leur place (selon leur horaire), retrait hors service, retour à leur place après un moment.
  const keeper = new UniqueKeeper();
  let uniqueTimer = 0;
  const updateUniques = (dt: number): void => {
    uniqueTimer -= dt;
    if (uniqueTimer > 0) return;
    const step = 0.5 - uniqueTimer;
    uniqueTimer = 0.5;
    // Véhicules laissés (D301) : loin du joueur depuis un moment, ils reviennent à leur place ou disparaissent ; le dernier utilisé reste.
    for (const v of fleet.forget(player.x, player.y, step, lastRidden, (c) => market.holdHome(c))) damaged.delete(v);
    for (const spot of UNIQUES) {
      const v = fleet.get(spot.id) ?? null;
      const view = {
        exists: !!v, atHome: !!v && Math.hypot(v.state.x - spot.x, v.state.y - spot.y) < UNIQUE.home, usable: !!v && v.damage.usable, ridden: !!v && v === riding,
        toVehicle: v ? Math.hypot(v.state.x - player.x, v.state.y - player.y) : Infinity, toHome: Math.hypot(spot.x - player.x, spot.y - player.y),
      };
      const action = keeper.decide(spot, view, atmosphere.hour, step);
      if ((action === "despawn" || action === "respawn") && v) {
        damaged.delete(v);
        fleet.remove(v);
      }
      // Une couleur de sa palette tirée au hasard à chaque apparition (D277 : la supercar en a six ; les autres n'en ont qu'une).
      if (action === "spawn" || action === "respawn") fleet.add(spot.model, spot.id, spot.x, spot.y, spot.heading, Math.floor(Math.random() * (vehicleDef(spot.model)?.palette.length ?? 1)));
      // Camions-restaurants (D115) : un vendeur en tablier blanc derrière le comptoir quand le camion est ouvert, à sa place, et qu'on est assez près.
      const w = fleet.get(spot.id);
      const spotAt = vendorOf(spot.model);
      const open = !!w && !!spotAt && w !== riding && w.damage.usable && onDuty(spot, atmosphere.hour)
        && Math.hypot(w.state.x - spot.x, w.state.y - spot.y) < UNIQUE.home && Math.hypot(w.state.x - player.x, w.state.y - player.y) < 90;
      let vendor = vendors.get(spot.id);
      if (!open && vendor) {
        scene.remove(vendor.group);
        vendor.dispose();
        vendors.delete(spot.id);
      } else if (open && w && spotAt) {
        if (!vendor) {
          vendor = createPlayerModel(applyAppearance(recipeFromSeed(vendorSeed(spot.id)), { top: "apron", topColor: WHITE, hat: "none" }));
          scene.add(vendor.group);
          vendors.set(spot.id, vendor);
        }
        const p = vendorWorld(w, spotAt);
        vendor.update(p.x, p.y, p.z, w.state.heading + (spotAt.side * Math.PI) / 2, 0, 0);
      }
    }
  };
  // Petit train touristique (D117) : il tourne sur son circuit, montré de 11 h à 18 h. `?train=<m>` : le place à tant de mètres du départ.
  const train = new TouristTrain(scene, colliders, terrain, fleet, Number(params.get("train") ?? 0) || 0);
  // Aucune voiture garée sur le circuit : une place dont le centre est à moins de la demi-largeur du train et d'une demi-voiture.
  fleet.keepClearAlong(train.route.samples(), TRAIN_CLEAR);
  const trainCars: TrainEnv["cars"][number][] = [];
  const trainParked: TrainEnv["parked"][number][] = [];
  // Grille du collège du Vallon (D174) : fermée en dehors des heures de classe.
  const schoolGate = new SchoolGate(scene, colliders, terrain);
  // Grilles du passage Balthus (D190) : fermées de 20 h à 7 h.
  const passageGates = new PassageGates(scene, colliders);
  const updateTrain = (dt: number): void => {
    const t = traffic as Traffic | null, at = train.position;
    trainCars.length = 0;
    if (t) for (const c of t.cars) trainCars.push(c.sim);
    // Véhicules de la flotte qui ne sont plus à leur place (laissés par le joueur sur la chaussée) : le train s'arrête devant.
    trainParked.length = 0;
    for (const v of fleet.vehicles) {
      if (v.ridden || v.def.train || Math.abs(v.state.x - at.x) > 80 || Math.abs(v.state.y - at.y) > 80) continue;
      if (!v.home || Math.hypot(v.state.x - v.home.x, v.state.y - v.home.y) > 0.5) trainParked.push(v);
    }
    train.update(dt, {
      x: player.x, y: player.y, hour: atmosphere.hour, vehicle: riding ? { state: riding.state, spec: riding.spec } : null,
      cars: trainCars, peds: peds as PedsController | null, parked: trainParked, road: (nav as NavManager | null)?.graph.road ?? null, signals: signals as Signals | null,
    });
    t?.setExtra(train.visible ? train.seenByTraffic : []);
    // Train volé (D119) : des passagers sautent des wagons et s'enfuient loin de la locomotive.
    const off = train.takeAlighting();
    off.forEach((a, i) => (peds as PedsController | null)?.eject(a.x, a.y, 7001 + i, a.ux, a.uy, 1.2, at.x, at.y));
  };
  /** Les voitures que voient les passants, et le train quand il est là. */
  const withTrain = (bodies: readonly TrafficBody[]): readonly TrafficBody[] => (train.visible ? [...bodies, ...train.seenByPeds] : bodies);
  /** On prend la locomotive du petit train (D118) : le conducteur saute de la cabine et s'enfuit, c'est un vol sous les yeux de témoins. */
  const robTrain = (v: Vehicle): boolean => {
    if (!v.def.train) return false;
    const at = train.takeConductor();
    if (!at) return false;
    const lx = -Math.cos(at.heading), ly = Math.sin(at.heading);
    const driver = (peds as PedsController | null)?.eject(at.x + lx * 1.4, at.y + ly * 1.4, 20240611, lx, ly, 1.4, v.state.x, v.state.y) ?? -1;
    police.crime("carjack", v.state.x, v.state.y, { ...SEEN, victim: driver });
    return true;
  };
  /** Vendeurs des camions-restaurants (D115), par identifiant de véhicule unique. */
  const vendors = new Map<string, ReturnType<typeof createPlayerModel>>();
  const vendorSeed = (id: string): number => [...id].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261) >>> 0;
  /** Position dans le monde d'un point du repère du véhicule (x à droite, y en haut, z vers l'arrière). */
  const vendorWorld = (v: Vehicle, at: { x: number; y: number; z: number }): { x: number; y: number; z: number } => {
    const hx = Math.sin(v.state.heading), hy = Math.cos(v.state.heading);
    return { x: v.state.x - hx * at.z + hy * at.x, y: v.state.y - hy * at.z - hx * at.x, z: v.state.z + at.y };
  };
  /** On prend un camion-restaurant ouvert (D115) : le vendeur saute dehors et s'enfuit, c'est un vol sous les yeux de témoins. */
  const robVendor = (v: Vehicle): boolean => {
    const vendor = vendors.get(v.id), at = vendorOf(v.def.id);
    if (!vendor || !at) return false;
    scene.remove(vendor.group);
    vendor.dispose();
    vendors.delete(v.id);
    // Il sort par l'ouverture, du côté où elle est.
    const p = vendorWorld(v, { ...at, x: at.x + at.side * 1.6 });
    const ux = at.side * Math.cos(v.state.heading), uy = -at.side * Math.sin(v.state.heading);
    const seller = (peds as PedsController | null)?.eject(p.x, p.y, vendorSeed(v.id), ux, uy, 1.4, v.state.x, v.state.y) ?? -1;
    police.crime("carjack", v.state.x, v.state.y, { ...SEEN, victim: seller });
    return true;
  };
  const CHIMNEY_SMOKE = new THREE.Color("#cfcac0");
  // Véhicules abîmés retrouvés dans la sauvegarde (D113) : ils fument (ou brûlent) de nouveau.
  for (const v of fleet.vehicles) if (v.damage.version > 0 && (v.damage.health < DAMAGE.max || v.damage.end)) damaged.add(v);
  /** Véhicules sur la trajectoire d'un tir (D113) : de la flotte, ou de la circulation (état, fiche et dégâts). */
  const shotTargets: (Vehicle | { state: Vehicle["state"]; spec: Vehicle["spec"]; damage: Vehicle["damage"] })[] = [];
  const smoke = new Smoke(scene);
  const SMOKE: Partial<Record<DamageTier, { rate: number; color: THREE.Color; size: [number, number]; life: number }>> = {
    smoke: { rate: 7, color: new THREE.Color("#e9e5dc"), size: [0.22, 0.7], life: 1.8 },
    heavy: { rate: 12, color: new THREE.Color("#4a4a50"), size: [0.28, 0.95], life: 2.2 },
    fire: { rate: 16, color: new THREE.Color("#2a2a2e"), size: [0.32, 1.15], life: 2.6 },
  };
  let shownDamage = -1;
  /** Montre l'état des dégâts sur le modèle conduit (seulement quand il a changé). */
  const showDamage = (): void => {
    if (!riding || !rideModel || riding.damage.version === shownDamage) return;
    shownDamage = riding.damage.version;
    const broken = rideModel.setDamage?.(riding.damage.zones);
    if (broken) lights?.setBroken(broken);
  };
  /** Fumée d'un véhicule abîmé (de la flotte ou de la circulation), selon son palier. */
  const emitSmoke = (s: Vehicle["state"], def: Vehicle["def"], tier: DamageTier, dt: number): void => {
    const style = SMOKE[tier];
    if (!style || Math.hypot(s.x - player.x, s.y - player.y) > 150) return;
    const [ox, oy, oz] = smokeOrigin(def);
    const hx = Math.sin(s.heading), hy = Math.cos(s.heading);
    for (let n = Math.floor(dt * style.rate + Math.random()); n > 0; n--) {
      const x = s.x + hx * oz + hy * ox + (Math.random() - 0.5) * 0.3, y = s.y + hy * oz - hx * ox + (Math.random() - 0.5) * 0.3;
      smoke.emit(x, y, s.z + oy, s.vx * 0.2 + (Math.random() - 0.5) * 0.4, s.vy * 0.2 + (Math.random() - 0.5) * 0.4, 0.9 + Math.random() * 0.6,
        style.color, style.size[0], style.size[1] * (0.8 + Math.random() * 0.4), style.life * (0.8 + Math.random() * 0.4), Math.random);
    }
  };
  /** Point du choc : au bord de la carrosserie, dans la direction du choc. */
  const contactPoint = (v: Vehicle, angle: number): { x: number; y: number } => {
    const s = v.state, ca = Math.cos(angle), sa = Math.sin(angle);
    const r = 1 / Math.hypot(ca / (v.def.size.length / 2), sa / (v.def.size.width / 2));
    const hx = Math.sin(s.heading), hy = Math.cos(s.heading);
    return { x: s.x + (hx * ca + hy * sa) * r, y: s.y + (hy * ca - hx * sa) * r };
  };
  /** Le joueur percute un véhicule garé (D112) : celui dont la coque touche le point du choc prend le même choc, de son côté. */
  const hitParked = (v: Vehicle, impact: number, angle: number): void => {
    if (Number.isNaN(angle)) return;
    const p = contactPoint(v, angle);
    for (const w of fleet.around(p.x, p.y, 4, near)) {
      if (w === v) continue;
      const ws = w.state, hx = Math.sin(ws.heading), hy = Math.cos(ws.heading);
      if (!w.spec.hull.some(([off, r]) => Math.hypot(ws.x + hx * off - p.x, ws.y + hy * off - p.y) < r + 0.35)) continue;
      w.damage.hit(impact, contactAngle(ws, p.x - ws.x, p.y - ws.y));
      damaged.add(w);
      fleet.refresh();
      return;
    }
  };
  // Mobilier arraché (D160) : il disparaît de sa tuile, tombe dans le sens de la marche du véhicule et lance des étincelles.
  const fallen = new FallingProps(scene, terrain);
  const breakOne = (b: BrokenEvent): void => {
    const f = tiles.breakProp(b.id);
    if (!f) return;
    fallen.spawn(f, b.dx, b.dy);
    fx.sparks(b.x, b.y, terrain.heightAt(b.x, b.y) + (b.kind === "street_lamp" || b.kind === "traffic_signals" ? 1 : 0.4), false, Math.random);
  };
  const updateBroken = (dt: number): void => {
    for (const b of colliders.takeBroken()) breakOne(b);
    for (const b of fleet.carOnly.takeBroken()) breakOne(b);
    fallen.update(dt);
  };
  /** Étincelles au point du choc (au bord de la carrosserie, dans la direction du choc). */
  const crashSparks = (v: Vehicle, angle: number): void => {
    if (Number.isNaN(angle) || v.family === "bike" || v.family === "kickscooter") return;
    const p = contactPoint(v, angle);
    fx.sparks(p.x, p.y, v.state.z + 0.45, false, Math.random);
  };
  // Feu et explosion (D111) : flammes sans éclairage (un second maillage de bouffées), boule de feu, souffle qui blesse et pousse,
  // épave noircie qui brûle, puis fume, puis disparaît quand on ne la voit plus.
  const flames = new Smoke(scene, false);
  const FLAME_COLORS = ["#fff1a8", "#f1b24a", "#e8641e", "#d9472b"].map((c) => new THREE.Color(c));
  const WRECK_SMOKE = new THREE.Color("#3a3a3f");
  const near: Vehicle[] = [];
  const blastPeds: number[] = [];
  const blastPos = { x: 0, y: 0 };
  /** Flammes : sur le capot (véhicule en feu) ou sur toute la caisse (épave qui brûle). */
  const emitFlames = (s: Vehicle["state"], def: Vehicle["def"], dt: number, rate: number, spread: boolean): void => {
    if (Math.hypot(s.x - player.x, s.y - player.y) > 150) return;
    const [ox, oy, oz] = smokeOrigin(def);
    const hx = Math.sin(s.heading), hy = Math.cos(s.heading), half = def.size.length / 2 - 0.3;
    const n = Math.floor(dt * rate + Math.random());
    for (let i = 0; i < n; i++) {
      const along = spread ? (Math.random() * 2 - 1) * half : oz, side = spread ? (Math.random() - 0.5) * def.size.width * 0.7 : ox;
      const x = s.x + hx * along + hy * side, y = s.y + hy * along - hx * side;
      flames.emit(x, y, s.z + (spread ? 0.5 + Math.random() * 0.5 : oy), (Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.6, 2 + Math.random() * 1.5,
        FLAME_COLORS[Math.floor(Math.random() * FLAME_COLORS.length)]!, 0.22, spread ? 0.75 : 0.55, 0.4 + Math.random() * 0.35, Math.random);
    }
    if (Math.random() < dt * 4) audio.crackle(s.x, s.y);
  };
  const emitWreckSmoke = (v: Vehicle, dt: number, rate: number): void => {
    if (Math.hypot(v.state.x - player.x, v.state.y - player.y) > 150) return;
    const s = v.state, n = Math.floor(dt * rate + Math.random());
    for (let i = 0; i < n; i++) {
      smoke.emit(s.x + (Math.random() - 0.5), s.y + (Math.random() - 0.5), s.z + 1.1, (Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.4, 1.1 + Math.random() * 0.6,
        WRECK_SMOKE, 0.25, 0.85 + Math.random() * 0.3, 2.2 + Math.random(), Math.random);
    }
  };
  /** Le véhicule explose : boule de feu, débris, bruit ; le souffle tue le conducteur, blesse et projette autour, abîme les véhicules voisins. */
  /**
   * Explosion en (x, y, z) : celle d'un véhicule (`v`, qui ne se blesse pas lui-même et tue son conducteur), ou d'une grenade (D326, `v` nul).
   */
  const blastAt = (x: number, y: number, z: number, v: Vehicle | null): void => {
    // Boule de feu (jaune au cœur, orange et rouge autour), puis, un peu après, le nuage de fumée qui monte au-dessus.
    for (let i = 0; i < 36; i++) {
      const a = Math.random() * Math.PI * 2, sp = 1 + Math.random() * 4.5, core = i < 12;
      flames.emit(x + Math.cos(a) * 0.4, y + Math.sin(a) * 0.4, z + 0.8, Math.cos(a) * sp, Math.sin(a) * sp, 1 + Math.random() * 4,
        FLAME_COLORS[core ? Math.floor(Math.random() * 2) : 1 + Math.floor(Math.random() * 3)]!, 0.6, core ? 2.6 + Math.random() : 1.8 + Math.random() * 1.2,
        0.7 + Math.random() * 0.5, Math.random);
    }
    for (let i = 0; i < 12; i++) {
      const a = Math.random() * Math.PI * 2, sp = 0.4 + Math.random() * 1.5;
      smoke.emit(x + Math.cos(a) * 0.8, y + Math.sin(a) * 0.8, z + 1.8 + Math.random(), Math.cos(a) * sp, Math.sin(a) * sp, 2 + Math.random() * 1.5, WRECK_SMOKE,
        0.6, 1.6 + Math.random() * 0.8, 3 + Math.random() * 1.5, Math.random, 0.45 + Math.random() * 0.4);
    }
    for (let i = 0; i < 6; i++) fx.sparks(x + (Math.random() - 0.5) * 2, y + (Math.random() - 0.5) * 2, z + 0.6 + Math.random(), false, Math.random);
    audio.explosion(x, y);
    const dPlayer = Math.hypot(player.x - x, player.y - y);
    if (dPlayer < 45) shake.impact(Math.max(2, 8 - dPlayer / 5));
    if (dPlayer < 25) haptics.crash(8);
    // Le joueur : tué s'il est dedans ; à pied, blessé selon la distance ; dans un autre véhicule, protégé de moitié.
    if (!health.dead) {
      if (v && riding === v) health.damage(10000);
      else {
        const hurt = EXPLOSION.player * blastShare(dPlayer) * (riding ? EXPLOSION.sheltered : 1);
        if (hurt > 0) health.damage(hurt);
      }
    }
    // Les véhicules voisins (dont celui du joueur) : abîmés du côté du souffle ; une voiture déjà très touchée peut prendre feu à son tour.
    for (const w of fleet.around(x, y, EXPLOSION.radius, near)) {
      if (w === v) continue;
      const points = EXPLOSION.vehicle * blastShare(Math.hypot(w.state.x - x, w.state.y - y));
      if (points <= 0) continue;
      w.damage.damage(points, contactAngle(w.state, x - w.state.x, y - w.state.y));
      damaged.add(w);
    }
    (traffic as Traffic | null)?.blast(x, y, EXPLOSION.radius, (d) => EXPLOSION.vehicle * blastShare(d));
    // Les passants et les gendarmes à pied : blessés ou tués, projetés.
    let hits = 0, killed = 0;
    const n = shootWorld.pick(x, y, 0, EXPLOSION.radius, Math.PI, 24, blastPeds);
    for (let i = 0; i < n; i++) {
      const slot = blastPeds[i]!;
      shootWorld.position(slot, blastPos);
      const dx = blastPos.x - x, dy = blastPos.y - y, d = Math.hypot(dx, dy), share = blastShare(d);
      if (share <= 0) continue;
      const r = shootWorld.hurt(slot, EXPLOSION.ped * share, d > 0.01 ? dx / d : 1, d > 0.01 ? dy / d : 0, EXPLOSION.impulse * share);
      if (r > 0) hits++;
      if (r === 2) killed++;
    }
    // Une explosion en public est une infraction, ses morts des meurtres ; un passant qui la voit (40 m) ou l'entend (25 m) peut appeler (D341).
    const heard = { sight: WITNESS.loud, hear: WITNESS.blast };
    police.crime("explosion", x, y, heard, z);
    if (hits > 0) police.crime(killed > 0 ? "murder" : "assault", x, y, heard, z, Math.max(1, killed));
    fleet.refresh();
  };
  const explode = (v: Vehicle): void => blastAt(v.state.x, v.state.y, v.state.z, v);
  // Taches sombres au-dessus des épaves noyées (D242) : l'eau est opaque, on devine la voiture sous la surface.
  const wreckMarks = new Map<Vehicle, THREE.Mesh>();
  const wreckMarkGeo = new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2);
  const wreckMarkMat = new THREE.MeshBasicMaterial({ color: 0x0b2a33, transparent: true, opacity: 0.45, depthWrite: false });
  const showWreckMark = (v: Vehicle): void => {
    const s = v.state, level = terrain.waterAt(s.x, s.y);
    let m = wreckMarks.get(v);
    if (level === undefined || level - s.z < 1) {
      if (m) m.visible = false;
      return;
    }
    if (!m) {
      m = new THREE.Mesh(wreckMarkGeo, wreckMarkMat);
      m.name = "épave noyée";
      m.scale.set(1.1, 1, (v.spec.front + v.spec.rear) * 0.75);
      scene.add(m);
      wreckMarks.set(v, m);
    }
    m.visible = true;
    m.position.set(s.x, level + 0.08, -s.y);
    m.rotation.set(0, -s.heading, 0);
  };
  const dropWreckMark = (v: Vehicle): void => {
    const m = wreckMarks.get(v);
    if (m) scene.remove(m);
    wreckMarks.delete(v);
  };
  const updateDamage = (dt: number): void => {
    if (riding && riding.damage.version > 0) damaged.add(riding);
    showDamage();
    for (const v of damaged) {
      v.damage.update(dt);
      for (const e of v.damage.takeEvents()) if (e.kind === "explode") explode(v);
      const d = v.damage;
      if (d.end === "explosion") {
        const stage = wreckStage(d.sinceEnd);
        if (stage === "fire") {
          emitFlames(v.state, v.def, dt, 26, true);
          emitWreckSmoke(v, dt, 6);
        } else if (stage === "smoke") emitWreckSmoke(v, dt, 3.5);
        // Une épave froide, hors de vue depuis longtemps, disparaît (une voiture de stationnement reviendra à sa place avec sa tuile).
        else if (d.sinceEnd > EXPLOSION.vanish && v !== riding && Math.hypot(v.state.x - player.x, v.state.y - player.y) > EXPLOSION.vanishDistance) {
          fleet.remove(v);
          damaged.delete(v);
        }
        continue;
      }
      if (d.drowned) {
        // Épave noyée (D242) : une tache sombre à la surface la signale ; loin du joueur, elle disparaît.
        if (v !== riding && Math.hypot(v.state.x - player.x, v.state.y - player.y) > EXPLOSION.vanishDistance) {
          fleet.remove(v);
          damaged.delete(v);
          dropWreckMark(v);
        } else showWreckMark(v);
        continue;
      }
      if (d.end === "breakdown") {
        if (d.profile.burns && wreckStage(d.sinceEnd) !== "cold") emitWreckSmoke(v, dt, 3);
        continue;
      }
      if (d.burning >= 0) emitFlames(v.state, v.def, dt, 18, false);
      emitSmoke(v.state, v.def, d.tier, dt);
      if (v.damage.version > 0 && v.damage.tier === "ok" && v.damage.health >= DAMAGE.max) damaged.delete(v);
    }
    // La circulation (D112) : ses voitures abîmées fument et brûlent ; celles que leur conducteur abandonne rejoignent la flotte (garées, avec leurs dégâts),
    // et le conducteur civil descend et s'enfuit ; une gendarmerie en feu est hors d'usage.
    const tr = traffic as Traffic | null;
    if (tr) {
      tr.forEachDamaged((st, def, dmg) => {
        if (dmg.burning >= 0) emitFlames(st, def, dt, 18, false);
        emitSmoke(st, def, dmg.tier, dt);
      });
      for (const a of tr.takeAbandoned(abandoned)) {
        // Sa place d'origine est celle où on l'a laissée : elle n'est enregistrée que si le joueur la déplace.
        const v = fleet.add(a.model, `abandon-${Date.now().toString(36)}-${++stolen}`, a.x, a.y, a.heading, a.variant);
        v.damage = a.damage;
        damaged.add(v);
        fleet.refresh();
        if (a.police) continue;
        const lx = -Math.cos(a.heading), ly = Math.sin(a.heading), side = FAMILIES.car.dismount;
        (peds as PedsController | null)?.eject(a.x + lx * side, a.y + ly * side, a.driver, lx, ly, 1.2, a.x, a.y);
      }
    }
    // Fumée de la cheminée du four à pizza (D115), tant que le camion est ouvert.
    for (const [id] of vendors) {
      const w = fleet.get(id), top = w ? chimneyOf(w.def.id) : null;
      if (!w || !top || Math.random() > dt * 3) continue;
      const p = vendorWorld(w, { x: top[0], y: top[1], z: top[2] });
      smoke.emit(p.x, p.y, p.z, 0, 0, 0.8 + Math.random() * 0.4, CHIMNEY_SMOKE, 0.15, 0.55, 2.2, Math.random);
    }
    smoke.update(dt);
    flames.update(dt);
    // Garage (D113) : arrêté devant, au volant d'un véhicule abîmé, on repart réparé ; le nom du garage s'affiche comme celui d'un véhicule.
    if (riding) {
      const d = riding.damage, needs = d.usable && d.version > 0 && (d.health < DAMAGE.max || ZONES.some((z) => d.zones[z] > 0));
      const g = garageStop.update(dt, ui.garages, riding.state.x, riding.state.y, riding.state.speed, needs);
      if (g) {
        // Réparation payante (D317) : 50 à 800 € selon les dégâts ; sans assez d'argent, le garage refuse et dit combien il manque.
        const cost = repairCost(d.health, d.zones, DAMAGE.max);
        if (wallet.spend(cost, "Réparation")) {
          d.repair();
          damaged.delete(riding);
          vehicleName.show({ make: g.name, model: `Réparée · ${formatMoney(cost)}` });
        } else vehicleName.show({ make: `${g.name} · ${formatMoney(cost)}`, model: `Il manque ${formatMoney(cost - wallet.balance)}` });
      }
    }
    const tier = riding?.damage.tier;
    audio.setDamage(tier === "smoke" ? 0.3 : tier === "heavy" ? 0.7 : tier === "fire" || tier === "wrecked" ? 1 : 0);
    speedo.setHurt(!!riding && (riding.damage.health <= DAMAGE.heavy || !riding.damage.usable));
  };
  const damageInfo = (): string => {
    const d = riding?.damage;
    if (!d) return "";
    const z = d.zones;
    return ` · dégâts ${d.health.toFixed(0)} ${d.tier}${d.burning >= 0 ? ` feu ${d.burning.toFixed(1)} s` : ""} (av ${z.front.toFixed(2)} ar ${z.rear.toFixed(2)} g ${z.left.toFixed(2)} d ${z.right.toFixed(2)})`;
  };

  // Vol avec conducteur (J4-1, D71) : une voiture de la circulation lente (feu rouge, file) à portée de la main peut être prise ;
  // elle devient un véhicule de la flotte, son conducteur sort côté gauche, trébuche et s'enfuit, et il appelle la police.
  let stolen = 0;
  const reachable = (): { fleet: Vehicle | null; traffic: string | null } => {
    // À la nage (D241), on ne monte dans rien.
    if (player.swim) return { fleet: null, traffic: null };
    const n = fleet.nearest(player.x, player.y);
    const near = n && n.distance < familyOf(n.vehicle).reach ? n : null;
    const t = (traffic as Traffic | null)?.nearest(player.x, player.y, FAMILIES.car.reach);
    const jack = !!t && t.speed < CARJACK_SPEED && (!near || t.distance < near.distance);
    return { fleet: jack ? null : (near?.vehicle ?? null), traffic: jack ? t.def.name : null };
  };
  const carjack = (): void => {
    const got = (traffic as Traffic | null)?.extract(player.x, player.y, FAMILIES.car.reach);
    if (!got) return;
    const v = fleet.add(got.model, `volee-${Date.now().toString(36)}-${++stolen}`, got.x, got.y, got.heading, got.variant, null);
    const s = v.state;
    s.vx = got.vx;
    s.vy = got.vy;
    s.yawRate = got.yawRate;
    s.speed = got.vx * Math.sin(got.heading) + got.vy * Math.cos(got.heading);
    // Portière du conducteur : à gauche (même côté que la descente du joueur) ; il est tiré vers l'extérieur et s'enfuit loin du joueur.
    // Personne au volant (une voiture accidentée dont les conducteurs sont descendus, phase 4) : c'est un vol de véhicule, vu par la police seulement.
    const lx = -Math.cos(got.heading), ly = Math.sin(got.heading), side = FAMILIES.car.dismount;
    if (got.driver >= 0) {
      const driver = (peds as PedsController | null)?.eject(got.x + lx * side, got.y + ly * side, got.driver, lx, ly, 1.6, player.x, player.y) ?? -1;
      police.crime("carjack", got.x, got.y, { ...SEEN, victim: driver });
    } else police.crime("theft", got.x, got.y, false);
    mount(v);
  };
  /**
   * Chute d'un deux-roues (D98) : choc trop fort contre un obstacle ou une voiture, ou cabrage trop poussé. Le deux-roues reste couché
   * là où il est ; le pilote est projeté dans le sens de la marche, glisse, reste au sol puis se relève ; blessure selon la vitesse, jamais mortelle.
   */
  const fall = (speed: number): void => {
    const v = riding!;
    const s = v.state;
    // Basculé en arrière (roue arrière trop poussée) : il tombe sur le dos, derrière ; sinon (choc), en avant.
    const back = s.fallen && s.wheelie > 0 && s.impact < v.spec.fallImpact;
    const sp = Math.hypot(s.vx, s.vy);
    const dx = sp > 0.3 ? s.vx / sp : Math.sin(s.heading), dy = sp > 0.3 ? s.vy / sp : Math.cos(s.heading);
    audio.impact(Math.max(s.impact, 4));
    haptics.crash(Math.max(s.impact, 4));
    shake.impact(Math.min(Math.max(s.impact, 2), 8));
    const x = s.x, y = s.y;
    dismount(s.lean >= 0 ? FALLEN_LEAN : -FALLEN_LEAN);
    // Devant le deux-roues (ou derrière, s'il a basculé en arrière), hors de sa coque.
    const ahead = back ? -1.2 : 1.2;
    const r = colliders.resolve(x + dx * ahead, y + dy * ahead, PLAYER_RADIUS, 0, s.z);
    const throw_ = back ? 0 : 0.6 * speed;
    Object.assign(player, { x: r.x, y: r.y, z: footZ(r.x, r.y, s.z), vx: dx * throw_, vy: dy * throw_, speed: 0, heading: Math.atan2(dx, dy) });
    groundPlayer(player);
    startFall(speed, back ? 1 : -1);
    health.damage(fallDamage(speed, health.hp));
  };
  /** On quitte le véhicule dans l'eau de la ville (D242) : il reste noyé à sa place, on nage (ou l'on a pied) à côté, sans blessure. */
  const intoWater = (lean: number): void => {
    const s = riding!.state;
    dismount(s.lean >= 0 ? lean : -lean);
    player.splash = 1.5;
  };
  /**
   * Saut hors d'une voiture qui roule (au-delà de 8 km/h) : le joueur est projeté par la portière, dans le sens de la marche, glisse et reste au sol ;
   * la voiture, sans conducteur, finit sa course sur son élan. Blessure selon la vitesse, jamais mortelle.
   */
  const bailOut = (): void => {
    const v = riding!;
    const s = v.state;
    const speed = Math.hypot(s.vx, s.vy);
    const dx = s.vx / speed, dy = s.vy / speed;
    // Côté de la portière, à gauche du véhicule.
    const lx = -Math.cos(s.heading), ly = Math.sin(s.heading);
    audio.impact(Math.min(4 + speed / 3, 8));
    haptics.crash(Math.min(4 + speed / 3, 8));
    shake.impact(Math.min(2 + speed / 5, 7));
    const x = s.x, y = s.y, side = familyOf(v).dismount;
    dismount(0, true);
    const r = colliders.resolve(x + lx * side, y + ly * side, PLAYER_RADIUS, 0, s.z);
    // Projeté à 60 % de la vitesse du véhicule, vers l'avant et vers l'extérieur.
    const throw_ = 0.6 * speed;
    Object.assign(player, { x: r.x, y: r.y, z: footZ(r.x, r.y, s.z), vx: dx * throw_ + lx * 1.5, vy: dy * throw_ + ly * 1.5, speed: 0, heading: Math.atan2(dx, dy) });
    groundPlayer(player);
    startFall(speed, -1);
    health.damage(bailOutDamage(speed, health.hp));
  };
  /** Un pas de la course des voitures abandonnées en roulant : elles ralentissent seules (frein léger), cognent ce qu'elles trouvent, puis se garent où elles s'arrêtent. */
  const stepRolling = (dt: number): void => {
    for (let i = rolling.length - 1; i >= 0; i--) {
      const r = rolling[i]!, v = r.v, s = v.state;
      r.t += dt;
      stepVehicle(s, drivenSpec(v), { throttle: 0, brake: 0.2, steer: 0 }, dt, surface, colliders, fleet.carOnly, true, true);
      // Partie seule dans l'eau de la ville (D242) : elle s'y noie aussi.
      if (s.drowned && !v.damage.drowned) {
        v.damage.drown();
        damaged.add(v);
      }
      if (s.impact > 0) {
        if (v.damage.hit(s.impact, s.impactAngle) > 0) {
          damaged.add(v);
          crashSparks(v, s.impactAngle);
          hitParked(v, s.impact, s.impactAngle);
        }
        const d = Math.hypot(s.x - player.x, s.y - player.y);
        if (d < 60) audio.impact(Math.min(s.impact, 8));
        s.impact = 0;
      }
      v.model?.update(s);
      // Arrêtée (ou trop longtemps en route) : elle redevient un obstacle garé à sa place.
      if (Math.abs(s.speed) < 0.3 || r.t > 25) {
        s.vx = s.vy = s.yawRate = s.steer = 0;
        s.speed = 0;
        rolling.splice(i, 1);
        fleet.park(v);
      }
    }
  };
  // Magasins (D322) : à pied, au sol, près d'un commerce ; ouvert, l'écran d'achat met le jeu en pause ; fermé, un bandeau dit quand il ouvre.
  const shopScreen = new ShopScreen();
  /** Lieu de livraison d'un véhicule acheté : son vendeur, ou la gendarmerie (fourrière). */
  const deliveryPlace = (o: OwnedVehicle): { x: number; y: number; name: string } | null => {
    if (o.deliver === GENDARMERIE) return { x: ARREST_SPAWN.x, y: ARREST_SPAWN.y, name: "la gendarmerie" };
    const s = ui.shops.find((q) => q.id === o.deliver);
    return s ? { x: s.x, y: s.y, name: s.name } : null;
  };
  const spotNear: Vehicle[] = [];
  /** Le point est-il enfermé (murs dans les huit directions à moins de 60 m) ? Alors il est dans un bâtiment dont le toit n'est pas praticable. */
  const enclosed = (px: number, py: number): boolean => {
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      if (colliders.raycast(px, py, px + Math.sin(a) * 60, py + Math.cos(a) * 60) === null) return false;
    }
    return true;
  };
  /**
   * Une place libre pour un véhicule près de (x, y) : hors des bâtiments et des toits, hors de l'eau, sans véhicule ni joueur à côté ; de
   * préférence en vue du joueur (une place derrière le magasin serait juste, mais on ne la verrait pas).
   */
  const freeSpot = (x: number, y: number): { x: number; y: number; heading: number } | null => {
    let hidden: { x: number; y: number; heading: number } | null = null;
    for (let r = 6; r <= 45; r += 3) {
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2 + r * 0.37, px = x + Math.sin(a) * r, py = y + Math.cos(a) * r;
        const q = colliders.resolve(px, py, 2.8);
        if (Math.hypot(q.x - px, q.y - py) > 0.05) continue;
        if (surface.heightAt(px, py) - terrain.heightAt(px, py) > 0.5 || waterDepth(terrain, px, py) > 0.1) continue;
        if (fleet.around(px, py, 4.5, spotNear).length || Math.hypot(player.x - px, player.y - py) < 3) continue;
        if (colliders.raycast(player.x, player.y, px, py) === null) return { x: px, y: py, heading: a };
        if (!hidden && !enclosed(px, py)) hidden = { x: px, y: py, heading: a };
      }
    }
    return hidden;
  };
  /** Livre un véhicule prêt (acheté, remplacé par l'assurance, sorti de la fourrière) à son lieu de livraison ; null s'il n'y a pas de place. */
  const deliver = (o: OwnedVehicle): Vehicle | null => {
    const at = deliveryPlace(o);
    if (!at) return null;
    const spot = freeSpot(at.x, at.y);
    if (!spot) return null;
    const old = fleet.get(o.id);
    if (old) {
      if (old.ridden) return null;
      fleet.remove(old);
      damaged.delete(old);
    }
    const v = fleet.add(o.model, o.id, spot.x, spot.y, spot.heading, o.variant, null);
    owned.delivered(o.id);
    lastRidden = v;
    return v;
  };
  let ownedTimer = 0;
  /** Une fois par seconde (D323) : assurance des véhicules détruits, livraisons quand le joueur passe à moins de 250 m du lieu. */
  const tickOwned = (dt: number): void => {
    ownedTimer -= dt;
    if (ownedTimer > 0) return;
    ownedTimer = 1;
    const now = atmosphere.date * 24 + atmosphere.hour;
    for (const o of owned.list) {
      if (o.status !== "ok") continue;
      const v = fleet.get(o.id);
      if (v && !v.ridden && (v.damage.end !== null || v.damage.drowned)) {
        owned.wreck(o.id, now);
        const at = deliveryPlace(o);
        showFeat(`${v.def.name} hors d'usage · l'assurance livre ${at ? `devant ${at.name} ` : ""}dans une heure`);
      }
    }
    owned.update(now);
    for (const o of owned.list) {
      if (o.status !== "ready") continue;
      const at = deliveryPlace(o);
      if (!at || Math.hypot(at.x - player.x, at.y - player.y) > 250) continue;
      const v = deliver(o);
      if (v) showFeat(`${v.def.name} : livraison devant ${at.name}`);
    }
  };
  /** Lignes du carnet (D323) : chaque véhicule acheté, son état, l'action du moment. */
  const garageRows = (): GarageRow[] => owned.list.map((o) => {
    const def = vehicleDef(o.model);
    const color = def?.palette[o.variant] ?? "#888";
    const name = def?.name ?? o.model;
    const at = deliveryPlace(o);
    if (o.status === "impound") {
      return { name, color, status: "à la fourrière", action: { label: `Récupérer · ${IMPOUND_FEE} €`, run: () => {
        if (wallet.spend(IMPOUND_FEE, "Fourrière")) owned.release(o.id);
      } } };
    }
    if (o.status === "wreck") return { name, color, status: `hors d'usage · l'assurance livre${at ? ` devant ${at.name}` : ""} vers ${Math.floor((o.back ?? 0) % 24)} h` };
    if (o.status === "ready") {
      const row: GarageRow = { name, color, status: `t'attend${at ? ` devant ${at.name}` : ""}` };
      if (at) row.action = { label: "Repère", run: () => ui.setWaypoint({ x: at.x, y: at.y }) };
      return row;
    }
    const v = fleet.get(o.id);
    if (!v) return { name, color, status: "introuvable" };
    if (v.ridden) return { name, color, status: "tu es dessus" };
    const d = Math.hypot(v.state.x - player.x, v.state.y - player.y);
    return { name, color, status: `à ${d < 1000 ? `${Math.round(d)} m` : `${(d / 1000).toFixed(1).replace(".", ",")} km`}`, action: { label: "Repère", run: () => ui.setWaypoint({ x: v.state.x, y: v.state.y }) } };
  });
  const shopHere = (): Shop | null => {
    if (riding || health.dead || downFor > 0 || player.z - terrain.heightAt(player.x, player.y) > 1.5) return null;
    return shopAt(ui.shops, player.x, player.y);
  };
  const enterShop = (shop: Shop): void => {
    const day = atmosphere.calendar.weekday, hour = atmosphere.hour;
    if (!shopOpen(shop, day, hour)) {
      showFeat(`${shop.name} : ${openingText(shop.schedule, day, hour)}`);
      return;
    }
    ui.openOverlay(() => shopScreen.close());
    shopScreen.open(shop, {
      hours: () => shopHours(shop, day, hour),
      balance: () => wallet.balance,
      refusal: (item) => (item.vehicle ? canBuyVehicle(item, wallet.balance, owned.full) : item.weapon ? canBuyWeapon(item, wallet.balance, inventory)
        : item.armor ? canBuyVest(item, wallet.balance, armor) : canBuy(item, wallet.balance, health.hp, MAX_HEALTH)),
      palette: (item) => (item.vehicle ? vehicleDef(item.vehicle)?.palette ?? [] : []),
      buy: (item, variant) => {
        if (item.vehicle) {
          // Véhicule (D323) : payé, enregistré, livré tout de suite devant le magasin (la place est libre : on y est).
          if (canBuyVehicle(item, wallet.balance, owned.full) !== null || !wallet.spend(item.price, item.name)) return "";
          const o = owned.buy(item.vehicle, variant, shop.id)!;
          const v = deliver(o);
          moneyHud.set(wallet.balance, wallet.drain());
          ui.save();
          return v ? `${vehicleDef(o.model)?.name ?? "Véhicule"} : livraison devant ${shop.name}. À toi !` : "Livraison dès qu'une place se libère devant le magasin.";
        }
        if (item.armor) {
          // Gilet pare-balles (D327) : neuf, quel que soit l'état de l'ancien.
          if (canBuyVest(item, wallet.balance, armor) !== null || !wallet.spend(item.price, item.name)) return "";
          armor = item.armor;
          moneyHud.set(wallet.balance, wallet.drain());
          return `${item.name} : ${VEST_MAX} points de protection.`;
        }
        if (item.weapon) {
          // Armes et munitions (D324) : une arme neuve arrive chargée et passe dans la main ; des munitions vont au chargeur vide ou en réserve.
          if (canBuyWeapon(item, wallet.balance, inventory) !== null || !wallet.spend(item.price, item.name)) return "";
          const def = WEAPONS[item.weapon];
          if (item.ammo) inventory.grant(item.weapon, item.ammo);
          else {
            inventory.grant(item.weapon, def.kind === "gun" ? def.mag : 0);
            inventory.select(item.weapon);
          }
          audio.pickup();
          moneyHud.set(wallet.balance, wallet.drain());
          if (def.kind === "throw") return `${def.name} : ${inventory.reserveOf(item.weapon)} sur ${GRENADE.max}.`;
          return item.ammo ? `${item.name} : ${inventory.magOf(item.weapon) + inventory.reserveOf(item.weapon)} balles en tout.` : `${def.name} : à toi, en main.`;
        }
        if (canBuy(item, wallet.balance, health.hp, MAX_HEALTH) !== null || !wallet.spend(item.price, item.name)) return "";
        if (item.heal) {
          health.heal(item.heal);
          audio.heal();
        }
        moneyHud.set(wallet.balance, wallet.drain());
        return item.heal ? `${item.name} : santé ${Math.round(health.hp)} sur ${MAX_HEALTH}.` : `${item.name} acheté.`;
      },
      leave: () => ui.setPaused(false),
    });
  };
  const act = (): void => {
    if (downFor > 0) return;
    if (riding) {
      // Descente normale jusqu'à 8 km/h ; au-delà, un deux-roues tombe (D98), une voiture est quittée en sautant.
      if (canStepOut(riding.state.speed)) dismount();
      else if (riding.spec.leans) fall(Math.hypot(riding.state.vx, riding.state.vy));
      else bailOut();
      return;
    }
    const ea = events.action(evFill());
    if (ea) {
      ea.run();
      updateHud();
      return;
    }
    const r = reachable();
    if (r.traffic) carjack();
    else if (r.fleet) {
      // Prendre un véhicule garé n'est une infraction que sous les yeux de la police (D70).
      // Un véhicule acheté (D323) est à toi : le prendre n'est pas un vol.
      if (!robVendor(r.fleet) && !robTrain(r.fleet) && r.fleet.home && !owned.isOwned(r.fleet.id)) police.crime("theft", player.x, player.y, false, player.z);
      mount(r.fleet);
    } else {
      const shop = shopHere();
      if (shop) enterShop(shop);
    }
  };
  actionEl.addEventListener("click", act);
  window.addEventListener("keydown", (e) => {
    // En pause (menu, carte, saisie d'une note), les touches ne commandent plus le jeu.
    if (document.body.classList.contains("paused")) return;
    if (e.code === "KeyF") debugEl.style.display = debugEl.style.display === "block" ? "none" : "block";
    if (e.code === "KeyE" && !e.repeat) act();
    if (e.code === "KeyX" && !e.repeat) inventory.cycle();
    if (e.code === "KeyR" && !e.repeat) reloadAsked = true;
    if (e.code.startsWith("Digit") && !e.repeat) {
      const id = WEAPON_ORDER[Number(e.code.slice(5)) - 1];
      if (id) inventory.select(id);
    }
  });
  // ?ride=velo, trottinette, voiture ou moto, ou l'identifiant d'une entrée du catalogue (citadine, moto-routiere…) : départ sur un véhicule (captures, essais).
  const rideParam = params.get("ride") ?? "";
  const ride = vehicleDef(LEGACY_MODELS[rideParam] ?? rideParam)?.id;
  if (ride) {
    // `?ride=petit-train` : aux commandes du petit train, ses wagons derrière (D118).
    const v = vehicleDef(ride)?.train ? train.spawnFree(spawn.x, spawn.y, startYaw) : fleet.add(ride, "depart", spawn.x, spawn.y, startYaw, 1);
    // `?damage=N` : santé du véhicule de départ (essais des dégâts, D109), les points perdus répartis sur les zones de `&dent=front,left`
    // (défaut : l'avant et l'arrière).
    if (params.has("damage")) {
      const lost = DAMAGE.max - Math.min(DAMAGE.max, Math.max(0, Number(params.get("damage")) || 0));
      const ANGLE: Record<string, number> = { front: 0, right: Math.PI / 2, rear: Math.PI, left: -Math.PI / 2 };
      const where = (params.get("dent") ?? "").split(",").filter((z) => z in ANGLE);
      if (where.length === 0) v.damage.damage(lost);
      for (const z of where) v.damage.damage(lost / where.length, ANGLE[z]);
    }
    v.damage.takeEvents();
    mount(v);
  }
  else if (saved?.riding) {
    const v = fleet.get(saved.riding);
    if (v) mount(v);
  }

  // Traces de pneus derrière les roues bloquées ou qui glissent.
  const marks = new SkidMarks();
  scene.add(marks.mesh);
  const leaveMarks = (v: Vehicle): void => {
    const s = v.state, { track, width } = tyreOf(v);
    const fx = Math.sin(s.heading), fy = Math.cos(s.heading), rx = Math.cos(s.heading), ry = -Math.sin(s.heading);
    const sliding = s.skid > 0.6;
    for (const [axle, off, on] of [["av", v.spec.front, s.lockedFront || sliding], ["ar", -v.spec.rear, s.lockedRear || sliding]] as const) {
      for (const side of track > 0 ? [-1, 1] : [0]) {
        const x = s.x + fx * off + rx * track * side, y = s.y + fy * off + ry * track * side;
        marks.trail(`${v.id}-${axle}${side}`, x, y, surface.heightAt(x, y, s.z), on, width);
      }
    }
  };

  // Effets de tir et armes au sol (un seul maillage instancié), monde du tir, réticule de la visée assistée.
  const fx = new Fx(scene);
  const pickViews: PickupView[] = [];
  const reticleEl = document.getElementById("reticle")!;
  /** Viseur du mode visée (D205), au centre de l'écran ; rouge sur une personne. */
  const crosshairEl = document.getElementById("crosshair")!;
  /** Tirs reçus (T4, D208) : arcs au bord de l'écran tournés vers le tireur. */
  const threats = new Threats();
  const threatEls = [...document.querySelectorAll<HTMLElement>("#threats .threat")];
  let crosshairHot = false;
  const reticleV = new THREE.Vector3();
  const shootWorld: ShootWorld = {
    pick: (x, y, h, r, a, m, out) => {
      const p = peds as PedsController | null;
      if (!p) {
        out.length = 0;
        return 0;
      }
      return p.pick(x, y, h, r, a, m, out);
    },
    position: (slot, out) => (peds as PedsController | null)?.position(slot, out),
    // Hauteur des corps et relief (D205) : une balle peut passer au-dessus d'une tête ou finir dans une pente.
    span: (slot, out) => {
      const p = peds as PedsController | null;
      if (p) p.span(slot, out);
      else {
        out.z = 0;
        out.h = 0;
      }
    },
    ground: (x, y, z) => surface.heightAt(x, y, z),
    hurt: (slot, d, ux, uy, i) => (peds as PedsController | null)?.hurt(slot, d, ux, uy, i) ?? 0,
    rayPed: (x, y, dx, dy, m, out) => {
      const p = peds as PedsController | null;
      if (!p) {
        out.slot = -1;
        out.dist = m;
        return false;
      }
      return p.rayPed(x, y, dx, dy, m, out);
    },
    // Les balles s'arrêtent aussi sur les obstacles ronds : véhicules garés, troncs, poteaux (D113).
    // Avec les altitudes (D216), un mur de bâtiment passé par-dessus n'arrête pas la balle (tirs depuis un toit) ; les toits l'arrêtent (`ground`).
    wall: (ax, ay, bx, by, az, bz) => colliders.raycast(ax, ay, bx, by, true, az, bz),
    // Véhicules visés (D113) : ceux de la flotte et de la circulation à moins de 80 m ; la balle les abîme du côté où elle entre.
    rayVehicle: (x, y, dx, dy, maxDist) => {
      shotTargets.length = 0;
      // Jusqu'à 80 m, et plus loin pour un tir qui porte plus loin (fusil de précision, D207).
      const reach = Math.min(170, Math.max(80, maxDist + 10));
      for (const v of fleet.around(x, y, reach, near)) if (!v.ridden) shotTargets.push(v);
      for (const c of (traffic as Traffic | null)?.cars ?? []) if (Math.hypot(c.sim.state.x - x, c.sim.state.y - y) < reach) shotTargets.push({ state: c.sim.state, spec: c.sim.spec, damage: c.sim.damage });
      let best: { dist: number; id: number } | null = null;
      shotTargets.forEach((t, id) => {
        const d = rayHull(x, y, dx, dy, t, best?.dist ?? maxDist);
        if (d !== null) best = { dist: d, id };
      });
      return best;
    },
    hurtVehicle: (id, damage, x, y) => {
      const t = shotTargets[id];
      if (!t) return;
      t.damage.shot(damage, contactAngle(t.state, x - t.state.x, y - t.state.y));
      if ("def" in t) {
        damaged.add(t);
        fleet.refresh();
      }
    },
  };
  const drops: { x: number; y: number }[] = [];
  let hudTimer = 0;
  let actionLabel = "";
  // Bouton d'action (D103) : à pied, rond avec un pictogramme et un verbe court (le nom complet est dans son libellé accessible) ;
  // les objets proches ne sont plus signalés en haut à droite, la minimap les montre.
  const updateHud = (): void => {
    let verb = "", what = "", ico = "";
    const r = riding ? null : reachable();
    // Un événement propose son geste (« Rendre le sac ») avant tout le reste : c'est lui qu'on vient faire.
    const ea = riding || downFor > 0 ? null : events.action(evFill());
    if (riding) [verb, ico] = ["Descendre", icon("exit")];
    else if (ea) [verb, what, ico] = [ea.verb, ea.label.slice(ea.verb.length + 1), icon(ea.icon ?? "bag")];
    else if (r?.traffic) [verb, what, ico] = ["Prendre", r.traffic, icon("car")];
    else if (r?.fleet) [verb, what, ico] = ["Monter", r.fleet.def.name, vehicleIcon(r.fleet.def.id, r.fleet.def.family)];
    else {
      const shop = shopHere();
      if (shop) [verb, what, ico] = shopOpen(shop, atmosphere.calendar.weekday, atmosphere.hour) ? ["Entrer", shop.name, icon("shop")] : ["Fermé", shop.name, icon("closed")];
    }
    const label = what ? `${verb} : ${what}` : verb;
    if (label !== actionLabel) {
      actionLabel = label;
      actionEl.innerHTML = ico ? `${ico}<span>${verb}</span>` : verb;
      actionEl.setAttribute("aria-label", label);
      actionEl.title = label;
      actionEl.classList.toggle("show", label !== "");
    }
  };

  const facing = (): number => (riding ? riding.state.heading : player.heading);
  // Arrivée à la gare et prologue « Le retour » (D338) : cinématique d'une nouvelle partie, SMS, objectif, Jojo.
  const arrival = new ArrivalController({
    scene, colliders, terrain,
    setWaypoint: (at) => ui.setWaypoint(at),
    banner: (title, sub) => banner(title, sub, false),
    save: () => void ui.save(),
    player: () => ({ x: player.x, y: player.y, z: player.z }),
    when: () => ({ weekday: atmosphere.calendar.weekday, hour: atmosphere.hour }),
  }, saved?.story ?? null, spawn.intro);
  const ui = new UiBridge(ctx, controls, fleet, spawn.noSave ? null : new SaveStore(ctx.storage), () => ({
    x: player.x, y: player.y, z: player.z, facing: facing(), yaw, pitch, ridingId: riding ? riding.id : null, lastId: lastRidden ? lastRidden.id : null, health: health.hp, arms: inventory.toSave(), money: wallet.balance, book: notebook.toSave(), challenges: challenges.toSave(), garage: owned.toSave(), armor: Math.round(armor), events: events.book.toSave(),
    story: arrival.story.toSave(),
  }), saved, {
    get: () => appearance,
    set: (r) => {
      appearance = r;
      model.setRecipe(r);
      appearanceStore.write(r);
    },
  }, () => records.values, { notebook: () => notebook, challenges: () => challenges, garage: () => garageRows(), events: () => events.book, date: () => atmosphere.date });

  ui.police = police.minimap;
  ui.events = events.markers;

  // Arrestation (J4-5, D75, D238) : le véhicule conduit est confisqué, on repart à pied devant le portail de la gendarmerie, six heures plus tard, sans étoile.
  const busted = document.getElementById("busted")!;
  const banner = (title: string, sub: string, dead: boolean): void => {
    busted.querySelector(".b-title")!.textContent = title;
    busted.querySelector(".b-sub")!.textContent = sub;
    busted.classList.toggle("dead", dead);
    busted.classList.remove("show");
    void busted.offsetWidth;
    busted.classList.add("show");
  };
  const arrest = (): void => {
    events.reset();
    const taken = riding;
    // Un véhicule acheté (D323) part à la fourrière (on le récupère dans le carnet, 300 €) ; un autre est confisqué.
    const impounded = !!taken && owned.isOwned(taken.id);
    if (taken) {
      dismount();
      fleet.remove(taken);
      if (impounded) owned.impound(taken.id);
    }
    police.reset();
    lastStars = 0;
    audio.arrest();
    haptics.arrest();
    inventory.loseAll();
    melee.cancel();
    gun.cancel();
    // Amende (D317) : 15 % du solde, 2 500 € au plus ; sans argent, rien (pas de dette).
    const fine = wallet.take(arrestFine(wallet.balance), "Amende");
    armor = 0;
    const r = colliders.resolve(ARREST_SPAWN.x, ARREST_SPAWN.y, PLAYER_RADIUS);
    Object.assign(player, { x: r.x, y: r.y, z: terrain.heightAt(r.x, r.y), vx: 0, vy: 0, speed: 0, heading: ARREST_SPAWN.heading });
    groundPlayer(player);
    yaw = ARREST_SPAWN.heading;
    if (atmosphere.speed > 0) atmosphere.advance(ARREST_HOURS / atmosphere.speed);
    banner(appearance.sex === "f" ? "Arrêtée" : "Arrêté", `${ARREST_HOURS} heures en cellule${impounded ? ", véhicule à la fourrière" : taken ? ", véhicule confisqué" : ""}${fine > 0 ? `, amende de ${formatMoney(fine)}` : ""}. Reprise à la sortie de la gendarmerie.`, false);
    controls.reset();
    ui.save();
  };

  // Mort (J5-0, D80) : le véhicule conduit reste où il était, on se réveille à l'hôpital le plus proche (D161) trois heures plus tard, santé pleine, sans étoile.
  // Depuis D317, on garde ses armes (elles s'achètent) et l'hôpital envoie sa facture : 10 % du solde, 1 000 € au plus.
  const die = (): void => {
    events.reset();
    if (riding) dismount();
    const hospital = nearestHospital(player.x, player.y);
    police.reset();
    lastStars = 0;
    audio.death();
    haptics.death();
    const bill = wallet.take(deathBill(wallet.balance), "Hôpital");
    armor = 0;
    melee.cancel();
    gun.cancel();
    const r = colliders.resolve(hospital.x, hospital.y, PLAYER_RADIUS);
    Object.assign(player, { x: r.x, y: r.y, z: terrain.heightAt(r.x, r.y), vx: 0, vy: 0, speed: 0, heading: hospital.heading });
    groundPlayer(player);
    yaw = hospital.heading;
    if (atmosphere.speed > 0) atmosphere.advance(DEATH_HOURS / atmosphere.speed);
    health.restore();
    banner(appearance.sex === "f" ? "Morte" : "Mort", `Réveil à l'hôpital de ${hospital.name}, ${DEATH_HOURS} heures plus tard${bill > 0 ? `. Facture : ${formatMoney(bill)}` : ""}.`, true);
    controls.reset();
    ui.save();
  };

  // Sons : dernière phase de marche (pas), dernier niveau de recherche, circulation à parcourir.
  let lastPhase = model.phase;
  let lastStars = wanted.stars;
  const eachCar = (visit: TrafficVisit): void => (traffic as Traffic | null)?.forEachSound(visit);
  const speedLinesEl = document.getElementById("speedlines")!;
  let speedLinesOn = false;
  // Klaxon (front montant) et bousculade d'un passant à pied (ralentit un instant).
  let hornHeld = false;
  let jumpHeld = false;
  /** Accélérateur dosé de la voiture conduite (la commande est tout ou rien). */
  let throttle = 0;
  let bumpTimer = 0;
  let last = performance.now();
  let acc = 0;
  let pausedRender = 0;
  const limiter = new FrameLimiter();
  /** Image demandée au navigateur ; une seule à la fois (la reprise après une pause de DomoThib en redemande une). */
  let rafId = 0;
  const schedule = (): void => {
    rafId = requestAnimationFrame(frame);
  };
  /** La partie a commencé : l'écran de chargement est fermé (D338). Le toucher qui le ferme est un geste : plein écran hors de DomoThib. */
  let begun = false;
  void ctx.started.then(() => {
    begun = true;
    last = performance.now();
    enterFullscreen();
    // Nouvelle partie : la cinématique de l'arrivée commence, la ville est calme (ni événement ni police).
    if (spawn.intro) events.reset();
    arrival.begin();
    // `?skipintro` (captures, outils) : ni écran de chargement à toucher, ni cinématique ; le joueur est déjà sur le quai.
    if (params.has("skipintro")) arrival.skip();
  });
  const frame = (now: number): void => {
    // Limite d'images par seconde (D221) : un appel arrivé trop tôt est sauté, sans rien simuler ni dessiner.
    if (!limiter.ready(now, settings.values.fps)) {
      schedule();
      return;
    }
    // Jamais négatif : l'horodatage de la première image peut précéder `last` (initialisation longue) ; un pas négatif faisait grimper la progression de l'arrestation sans gendarme (trouvé en J5-0).
    const realDt = Math.min(Math.max((now - last) / 1000, 0), 0.1);
    last = now;
    const input = controls.poll();
    audioSys.setPaused(ui.paused || !begun);
    // Avant le toucher de l'écran de chargement (D338), le jeu attend comme en pause : la ville finit de se construire, rien ne bouge.
    if (ui.paused || !begun) {
      // Pause : ni simulation ni horloge. Le chargement des tuiles continue, et l'image se rafraîchit à 4 Hz
      // (ou tout de suite quand un réglage change) : rien ne bouge, mais l'aperçu des réglages reste vrai.
      pausedRender += realDt;
      records.flush();
      tiles.update(player.x, player.y, 0, 0);
      terrainView.update(player.x, player.y);
      vista.update(player.x, player.y, camera.position.y, realDt);
      if (!ui.coversScreen && (pausedRender > 0.25 || ui.needsRender)) {
        pausedRender = 0;
        ui.needsRender = false;
        placeSun(player.x, player.y, player.z);
        ctx.post.render(scene, camera);
      }
      schedule();
      return;
    }
    // Temps du jeu (D311) : ralenti pendant un grand saut, figé un instant quand un coup porte. Tout ce qui suit avance de `dt`.
    const dt = realDt * timeScale.update(realDt, jumps.slowmo);
    // Cinématique de l'arrivée (D338) : commandes ignorées ; le personnage descend du train et marche vers la gare tout seul.
    arrival.update(dt);
    if (arrival.cinematic) {
      for (const k of Object.keys(input) as (keyof typeof input)[]) {
        const v = input[k];
        (input as unknown as Record<string, unknown>)[k] = typeof v === "number" ? 0 : typeof v === "boolean" ? false : v;
      }
      if (arrival.walking) {
        yaw = arrival.walkHeading;
        input.forward = 0.55;
      }
    }
    if (arrival.skipped) {
      arrival.skipped = false;
      player.x = arrival.walkEnd[0];
      player.y = arrival.walkEnd[1];
      player.z = footZ(player.x, player.y, player.z);
      player.heading = yaw = arrival.walkHeading;
    }
    lastDt = dt;
    lastRealDt = realDt;
    records.update(realDt);
    const hornPressed = input.horn && !hornHeld;
    hornHeld = input.horn;
    // Un appui, un saut : il ne compte qu'au premier pas de simulation de l'image.
    let jumpNow = input.jump && !jumpHeld && downFor <= 0 && !health.dead;
    jumpHeld = input.jump;
    const beaconCar = !!riding && hasBeacon(riding.def);
    // Gyrophare allumé : comme un coup de klaxon toutes les 1,2 s (les voitures devant se rangent, les passants s'écartent).
    let hornEvent = hornPressed && !!riding && !beaconCar;
    if (hornPressed && beaconCar) {
      beaconOn = !beaconOn;
      beaconPulse = 0;
      hornEl.classList.toggle("on", beaconOn);
      audio.siren(beaconOn);
    }
    if (beaconOn && riding) {
      beaconClock += dt;
      beaconPulse -= dt;
      if (beaconPulse <= 0) {
        beaconPulse = 1.2;
        hornEvent = true;
      }
    }
    if (hornEvent && riding) (traffic as Traffic | null)?.playerHorn(riding.state.x, riding.state.y, riding.state.heading);
    audio.horn(input.horn && !!riding && !beaconCar);
    bumpTimer = Math.max(0, bumpTimer - dt);
    // Visée (D205) : seulement à pied, debout, vivant, une arme à feu en main ; on en sort tout seul sinon.
    const canAim = !riding && !health.dead && downFor <= 0 && inventory.current.kind === "gun";
    if (input.aim && canAim) aiming = !aiming;
    if (!canAim) aiming = false;
    if (controls.aiming !== aiming) {
      controls.aiming = aiming;
      if (aiming) controls.stopSprint();
      document.body.classList.toggle("aiming", aiming);
    }
    // Lunette (D207) : la rotation au doigt est divisée par le grossissement (le réticule bouge à l'écran comme sans lunette).
    const zoom = aiming ? inventory.current.scope : 0, scoped = zoom > 0;
    if (document.body.classList.contains("scoped") !== scoped) document.body.classList.toggle("scoped", scoped);
    controls.lookScale = aiming ? settings.values.aimSensitivity / (scoped ? zoom : 1) : 1;
    aimB += ((aiming ? 1 : 0) - aimB) * Math.min(1, dt * 12);
    if (Math.abs(aimB - (aiming ? 1 : 0)) < 0.002) aimB = aiming ? 1 : 0;
    scopeB += ((scoped ? 1 : 0) - scopeB) * Math.min(1, dt * 14);
    if (Math.abs(scopeB - (scoped ? 1 : 0)) < 0.002) scopeB = scoped ? 1 : 0;
    scopeT += dt;
    sinceShot += dt;
    let dYaw = input.lookYaw, dPitch = input.lookPitch;
    if (scoped) {
      // Dans la lunette, le joystick gauche balaie lentement au lieu de faire marcher.
      scopePan(input.right, input.forward, zoom, dt, pan);
      dYaw += pan.yaw;
      dPitch += pan.pitch;
    }
    // Aide à la visée (D206) : une fois la caméra à l'épaule (l'axe de la caméra est alors le viseur), d'après la caméra de l'image précédente ; pas dans la lunette.
    if (aiming && !scoped && aimB > 0.9 && settings.values.aimAssist > 0) {
      const ai = assistIn;
      ai.cx = camera.position.x;
      ai.cy = -camera.position.z;
      ai.cz = camera.position.y;
      ai.yaw = yaw;
      ai.pitch = pitch;
      ai.dYaw = dYaw;
      ai.dPitch = dPitch;
      ai.x = player.x;
      ai.y = player.y;
      ai.speed = player.speed;
      ai.range = inventory.current.range;
      assist.step(dt, settings.values.aimAssist, ai, shootWorld);
      dYaw = assist.dYaw;
      dPitch = assist.dPitch;
    }
    yaw += dYaw;
    // Bornes du regard : celles de la visée ou de la balade. En changeant de mode, un regard hors des nouvelles bornes y revient doucement au lieu de sauter.
    const loP = aiming ? AIM_MIN_PITCH : MIN_PITCH, hiP = aiming ? AIM_MAX_PITCH : MAX_PITCH;
    pitch = Math.min(Math.max(pitch + dPitch, Math.min(loP, pitch)), Math.max(hiP, pitch));
    if (pitch < loP) pitch = Math.min(loP, pitch + (loP - pitch) * Math.min(1, dt * 8) + dt * 0.05);
    else if (pitch > hiP) pitch = Math.max(hiP, pitch - (pitch - hiP) * Math.min(1, dt * 8) - dt * 0.05);

    acc += dt;
    // Vitesse avant ce pas : celle d'une éventuelle chute (le choc l'a déjà réduite).
    const rideSpeed = riding ? Math.hypot(riding.state.vx, riding.state.vy) : 0;
    while (acc >= STEP) {
      if (riding) {
        throttle = riding.family === "car" || riding.family === "moto" ? rampThrottle(throttle, input.throttle, STEP) : input.throttle;
        const drive = { throttle, brake: input.brake, steer: input.steer, handbrake: input.handbrake, lift: input.lift };
        stepVehicle(riding.state, drivenSpec(riding), drive, STEP, surface, colliders, riding.family === "car" ? fleet.carOnly : null, true, true);
        if (drive.throttle > 0 && rideModel?.pose === "pedal") crank += (Math.max(riding.state.speed, 0.8) / riding.spec.wheelRadius) * 0.45 * STEP;
      } else {
        // Un coup en cours ralentit : on ne court pas en frappant.
        const k = (bumpTimer > 0 ? 0.7 : 1) * (melee.active ? 0.45 : scoped ? 0 : aiming ? AIM_WALK : gun.idle < 0.35 ? 0.6 : 1);
        if (downFor > 0) {
          downFor = Math.max(0, downFor - STEP);
          slidePlayer(player, STEP, surface, colliders);
          // D212 : en basculant, le corps s'éloigne de l'endroit où étaient les pieds (en arrière sur le dos, en avant à plat ventre).
          const t = downTotal - downFor, h = appearance.height;
          const shift = fallShift(t, downSide, downAmp, h) - fallShift(t - STEP, downSide, downAmp, h);
          if (shift !== 0) {
            const s = downSide > 0 ? -shift : shift;
            const r = colliders.resolve(player.x + Math.sin(player.heading) * s, player.y + Math.cos(player.heading) * s, PLAYER_RADIUS, 0, player.z);
            player.x = r.x;
            player.y = r.y;
          }
        } else {
          stepPlayer(player, { forward: input.forward * k, right: input.right * k, run: input.run && !melee.active && !aiming && gun.idle > 0.35 && !inventory.current.heavy, sprint: input.sprint && !melee.active && !aiming && gun.idle > 0.35 && !inventory.current.heavy, jump: jumpNow, face: aiming ? gun.facing : undefined }, yaw, STEP, surface, colliders);
          jumpNow = false;
        }
      }
      if (rolling.length) stepRolling(STEP);
      (traffic as Traffic | null)?.step(STEP, riding ? { kind: "vehicle", state: riding.state, spec: riding.spec } : { kind: "foot", x: player.x, y: player.y, vx: player.vx, vy: player.vy });
      acc -= STEP;
    }
    // Réception d'un saut ou d'une chute : choc ressenti au-delà de 1,5 m, blessure au-delà de SAFE_DROP.
    if (player.landed > 0) {
      const drop = player.landed;
      player.landed = 0;
      if (drop > 1.5) {
        audio.impact(Math.min(drop * 1.5, 8));
        haptics.crash(Math.min(drop * 1.5, 8));
        shake.impact(Math.min(drop, 8));
      }
      const hurt = dropDamage(drop);
      if (hurt > 0 && !health.dead) health.damage(hurt);
    }
    updateBroken(dt);
    updateDamage(dt);
    updateUniques(dt);
    updateTrain(dt);
    schoolGate.update(atmosphere.hour, atmosphere.calendar.weekday);
    market.update(atmosphere.calendar.weekday, atmosphere.hour, atmosphere.feasts.includes("marche-noel"));
    feasts.update(dt, atmosphere.feasts, atmosphere.hour, atmosphere.night);
    animals.update(dt, { x: player.x, y: player.y, yaw, speed: Math.abs(speedOf()), hour: atmosphere.hour, night: atmosphere.night, season: atmosphere.calendar.season });
    sailClock += dt;
    sailboats.update(sailClock, atmosphere.hour, atmosphere.calendar.season, atmosphere.calendar.weekday, tiles.loadedExtras().flatMap((e) => e.sail ?? []));
    golfers.setSite(tiles.loadedExtras().find((e) => e.golf)?.golf ?? null);
    golfers.update(dt, player.x, player.y, atmosphere.hour, atmosphere.weather.rain, camera.position.x, camera.position.z);
    // Météo (D195) : adhérence du sol et prudence des conducteurs, pour tous les véhicules (prise en compte au pas suivant).
    const wx = atmosphere.weather, wxTraffic = trafficWeather(wx);
    setSurfaceGrip(surfaceGrip(wx));
    setDriverCaution(wxTraffic.caution);
    passageGates.update(atmosphere.hour, player.x, player.y);
    (traffic as Traffic | null)?.setNight(atmosphere.headlights);
    (traffic as Traffic | null)?.update(dt, { x: player.x, y: player.y, yaw, speed: Math.abs(speedOf()), hour: atmosphere.hour, vehicle: riding ? { x: riding.state.x, y: riding.state.y } : null, weather: wxTraffic.density * trafficWeek(atmosphere.calendar.weekday), services: servicesWanted(atmosphere.calendar.weekday, atmosphere.hour) });
    if (riding) {
      const s = riding.state;
      // Dégâts (D109) : chaque choc de l'image abîme le véhicule, à l'endroit où il a porté.
      if (s.impact > 0 && riding.damage.hit(s.impact, s.impactAngle) > 0) {
        crashSparks(riding, s.impactAngle);
        hitParked(riding, s.impact, s.impactAngle);
      }
      // L'eau de la ville (D242) : moteur noyé, puis la voiture coule et l'on en sort à la nage ; d'un deux-roues, on tombe à l'eau.
      if (s.drowned) {
        riding.damage.drown();
        damaged.add(riding);
      }
      if (riding.spec.leans && s.drowned) intoWater(FALLEN_LEAN);
      else if ((s.sink ?? 0) > SINK_EXIT) intoWater(0);
      else if (riding.spec.leans && (s.fallen || s.impact >= riding.spec.fallImpact)) fall(Math.max(rideSpeed, s.impact));
      else {
        player.x = s.x;
        player.y = s.y;
        player.z = s.z;
        audio.impact(s.impact);
        audio.drive(dt, s, input.throttle, input.brake);
        haptics.crash(s.impact);
        if (s.impact >= 1.2) shake.impact(s.impact);
        lights?.update(atmosphere.headlights, input.brake > 0.05 && s.speed > 0.5, s.speed < -0.3);
        s.impact = 0;
        // Caméra de poursuite : se recale derrière le véhicule, sauf si l'on vient de regarder ailleurs.
        lookIdle = input.looking ? 0 : lookIdle + dt;
        if (lookIdle > 1.2) {
          const behind = s.heading + (s.speed < -0.3 ? Math.PI : 0);
          yaw += angleDelta(yaw, behind) * Math.min(1, dt * 2.5);
          pitch += (CHASE_PITCH - pitch) * Math.min(1, dt * 1.5);
        }
      }
    }

    // Caméra : la distance revient doucement quand l'obstacle disparaît, se resserre aussitôt à l'approche d'un mur.
    const speed = Math.abs(speedOf());
    const chase = riding ? chaseOf(riding) : null;
    const targetDist = chase ? (params.has("dist") ? distance : chase.distance) + speed * chase.perSpeed : distance + (AIM_DIST - distance) * aimB;
    // À la nage (D241), les pieds sont sous l'eau et le corps couché : la caméra vise la tête, au ras de l'eau.
    const focusZ = chase ? player.z + chase.height : player.swim ? player.z - SWIM_FOCUS : player.z;
    // En visée (D205), la caméra tourne autour d'un point à droite de la tête (à l'épaule), rapproché s'il y a un mur de ce côté.
    let px = player.x, py = player.y;
    if (aimB > 0) {
      const side = AIM_SHOULDER * aimB, rx = Math.cos(yaw), ry = -Math.sin(yaw);
      const hz = player.z + HEAD_HEIGHT;
      const t = colliders.raycast(player.x, player.y, player.x + rx * side, player.y + ry * side, false, hz, hz);
      const d = t === null ? side : Math.max(0, t * side - 0.2);
      px += rx * d;
      py += ry * d;
    }
    const rig = solveCamera({ x: px, y: py, z: focusZ, yaw, pitch, distance: targetDist }, colliders, surface);
    camDist = rig.distance < camDist ? rig.distance : Math.min(rig.distance, camDist + dt * 6);
    const k = rig.distance > 0 ? camDist / rig.distance : 1;
    const tz = focusZ + HEAD_HEIGHT;
    const cx = px + (rig.x - px) * k, cy = py + (rig.y - py) * k, cz = tz + (rig.z - tz) * k;
    // Sensation de vitesse (D90) : tremblement (vers la droite de l'écran et vers le haut), champ de vision qui s'ouvre, traits au-delà de 100 km/h.
    haptics.step(dt);
    shake.step(dt, riding ? speed : 0);
    const sx = shake.offset.x, sy = shake.offset.y;
    // Lunette (D207) : la caméra passe à l'œil, 15 cm devant le centre de la tête ; le regard suit le souffle.
    let ex = cx, ey = cy, ez = cz;
    if (scopeB > 0) {
      const eyeX = player.x + Math.sin(yaw) * 0.15, eyeY = player.y + Math.cos(yaw) * 0.15, eyeZ = player.z + HEAD_HEIGHT + 0.05;
      ex += (eyeX - cx) * scopeB;
      ey += (eyeY - cy) * scopeB;
      ez += (eyeZ - cz) * scopeB;
      scopeSway(scopeT, sinceShot, sway);
    }
    camera.position.set(ex + Math.cos(yaw) * sx, ez + sy, -(ey - Math.sin(yaw) * sx));
    if (aimB > 0) {
      // Visée : la caméra regarde droit devant, dans l'axe du regard (le viseur, au centre de l'écran, est l'axe de la caméra) ; fondu depuis le joueur.
      const vy = yaw + sway.yaw * scopeB, vp = pitch + sway.pitch * scopeB;
      const cp = Math.cos(vp), fx = Math.sin(vy) * cp * 30, fy = Math.cos(vy) * cp * 30, fz = -Math.sin(vp) * 30;
      const lx = player.x + (ex + fx - player.x) * aimB, ly = player.y + (ey + fy - player.y) * aimB, lz = tz - 0.1 + (ez + fz - (tz - 0.1)) * aimB;
      camera.lookAt(lx, lz, -ly);
    } else camera.lookAt(player.x, tz - 0.1, -player.y);
    audio.listen(cx, cy, yaw, riding ? riding.state.vx : player.vx, riding ? riding.state.vy : player.vy);
    const zoomNow = 1 + (Math.max(zoom, 1) - 1) * scopeB;
    const fov = camera.fov + (speedFov(speed, !!riding) * (1 - AIM_ZOOM * aimB) / zoomNow - camera.fov) * Math.min(1, dt * (aiming ? 10 : 3));
    if (Math.abs(camera.fov - fov) > 0.02) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    arrival.placeCamera(camera);
    const lines = riding ? speedLines(speed) : 0;
    if (lines > 0.01 || speedLinesOn) {
      speedLinesOn = lines > 0.01;
      speedLinesEl.style.display = speedLinesOn ? "block" : "none";
      // Les rayons tournent un peu à chaque image : ils défilent au lieu de rester figés.
      speedLinesEl.style.opacity = (Math.min(1, lines * 1.6) * 0.85).toFixed(2);
      speedLinesEl.style.transform = `rotate(${(Math.random() * 6).toFixed(1)}deg)`;
    }

    // Combat (J5) : à pied seulement. Mêlée : le coup tourne le joueur vers sa cible et touche à la frappe (J5-1). Arme à feu : tir instantané, visée assistée (J5-3).
    const weapon = inventory.current;
    const pedsNow0 = peds as PedsController | null;
    // Un gendarme blessé : d'un coup (arme blanche, mains nues) ou par balle ou explosion (D341).
    if (pedsNow0 && !pedsNow0.officerHurt) pedsNow0.officerHurt = (i, d, ux, uy, imp) => police.officers.hurt(i, d, ux, uy, imp, inventory.current.kind !== "melee");
    // Violence (J5-4) : frapper est une agression, tuer un meurtre ; la police l'ajoute si elle voit, sinon un passant qui voit la scène (25 m, sans
    // mur ; pas la victime, à terre) peut téléphoner (D341).
    const violence = (hits: number, killed: number): void => {
      // Arrêter un voleur en fuite n'est pas une agression (phase 4) ; le tuer reste un meurtre.
      hits -= pedsNow0?.takeLawfulHits() ?? 0;
      if (hits <= 0 && killed <= 0) return;
      police.crime(killed > 0 ? "murder" : "assault", player.x, player.y, SEEN, player.z, Math.max(1, killed));
    };
    let reticle: { x: number; y: number; z: number } | null = null;
    if (riding || health.dead || downFor > 0 || player.swim) {
      melee.cancel();
      gun.cancel();
      model.setStrike(null);
    } else if (weapon.kind === "melee") {
      gun.cancel();
      // Perché sur un toit (D217), les poings n'atteignent personne : tout le monde est en bas.
      const perched = player.z - terrain.heightAt(player.x, player.y, player.z) > PERCH;
      const res = melee.step(dt, input.attack, weapon, player.x, player.y, player.heading, perched ? null : pedsNow0);
      if (res.started && weapon.style !== "aim") audio.swing(weapon.style as AttackStyle);
      if (res.hits > 0) {
        audio.meleeHit(weapon.id);
        haptics.hit();
        timeScale.hitStop();
      }
      violence(res.hits, res.killed);
      if (melee.active && melee.facing !== null) player.heading += angleDelta(player.heading, melee.facing) * Math.min(1, 18 * dt);
      model.setStrike(melee.active && weapon.style !== "aim" ? { style: weapon.style, u: melee.progress, hitAt: weapon.hitAt, side: melee.side } : null);
    } else if (weapon.kind === "throw") {
      // Grenade (D326) : bouton tenu, l'arc s'affiche ; relâché, elle part dans la direction du regard (geste du bras), une de moins.
      melee.cancel();
      gun.cancel();
      grenadeArc.length = 0;
      if (input.attack) {
        player.heading = yaw;
        arcPoints(player.x, player.y, player.z + GRENADE.hand, throwVelocity(yaw, pitch), grenadeWorld, grenadeArc);
      } else if (throwHeld && inventory.throwOne(weapon.id)) {
        grenades.push({ x: player.x, y: player.y, z: player.z + GRENADE.hand, ...throwVelocity(yaw, pitch), t: 0, smoke: weapon.id === "smoke" });
        throwAnim = 0.45;
        audio.swing("punch");
      }
      throwHeld = input.attack;
      throwAnim = Math.max(0, throwAnim - dt);
      model.setStrike(throwAnim > 0 ? { style: "punch", u: 1 - throwAnim / 0.45, hitAt: 0.5, side: 1 } : null);
    } else {
      melee.cancel();
      model.setStrike(null);
      // Visée (D205) : le rayon du viseur est l'axe de la caméra (repère du monde : x est, y nord, z haut).
      gunView.z = player.z;
      gunView.aim = null;
      if (aiming) {
        camera.getWorldDirection(camDir);
        aimRay.ox = camera.position.x;
        aimRay.oy = -camera.position.z;
        aimRay.oz = camera.position.y;
        aimRay.dx = camDir.x;
        aimRay.dy = -camDir.z;
        aimRay.dz = camDir.y;
        gunView.aim = aimRay;
      }
      const res = gun.step(dt, input.attack, reloadAsked, weapon, inventory, player.x, player.y, yaw, shootWorld, gunView);
      reloadAsked = false;
      if (res.dry) audio.dry();
      if (res.reloadStarted) audio.reload(false);
      if (res.reloadDone) audio.reload(true);
      if (input.attack || gun.aim > 0) player.heading += angleDelta(player.heading, gun.facing) * Math.min(1, 18 * dt);
      if (crosshairHot !== (aiming && gun.aimKind >= 2)) crosshairEl.classList.toggle("hot", (crosshairHot = aiming && gun.aimKind >= 2));
      if (gun.targeted && pedsNow0) {
        const tp = { x: 0, y: 0 };
        pedsNow0.position(gun.target, tp);
        reticle = { x: tp.x, y: tp.y, z: terrain.heightAt(tp.x, tp.y) + 1.1 };
      }
      if (res.fired > 0) {
        // Lunette (D207) : le recul lève le regard et le souffle s'emballe un instant.
        sinceShot = 0;
        if (scoped) pitch -= KICK;
        // Traits, éclair de bouche et étincelles (un seul maillage, D84) ; le coup de feu effraie tout dans 40 m et la police l'entend si elle voit.
        const z0 = res.shots[0]!.z0;
        const mx = player.x + Math.sin(gun.facing) * MUZZLE, my = player.y + Math.cos(gun.facing) * MUZZLE;
        // Dans la lunette (D207), l'arme est juste sous l'œil : ni éclair, et le trait ne commence qu'à 6 m (sinon un faisceau barre la lunette).
        if (!scoped) fx.flash(mx, my, z0);
        audio.shot(weapon.id as GunId, mx, my, true);
        haptics.shot(weapon.id as GunId);
        for (let k = 0; k < res.fxCount; k++) {
          const sh = res.shots[k]!;
          const len = Math.hypot(sh.x1 - sh.x0, sh.y1 - sh.y0), cut = scoped && len > 0 ? Math.min(6, len * 0.8) / len : 0;
          fx.tracer(sh.x0 + (sh.x1 - sh.x0) * cut, sh.y0 + (sh.y1 - sh.y0) * cut, sh.z0 + (sh.z1 - sh.z0) * cut, sh.x1, sh.y1, sh.z1);
          if (sh.kind > 0) fx.sparks(sh.x1, sh.y1, sh.z1, sh.kind === 2, Math.random);
        }
        pedsNow0?.alarm(player.x, player.y, ALARM_SHOT, ALARM_SHOT_FLEE);
        // Un coup de feu se voit de loin (40 m sans mur) et s'entend de près (15 m), D341.
        police.crime("gunfire", player.x, player.y, { sight: WITNESS.loud, hear: WITNESS.hear }, player.z);
        violence(res.hits, res.killed);
        // Victime touchée de loin (T4, D208) : les passants autour d'elle s'enfuient, et s'il en reste un debout, il appelle (le crime est signalé
        // là où elle est tombée : la police fouille autour de la victime, pas du tireur, qu'aucun d'eux n'a vu).
        if (res.hits > 0) {
          for (let k = farImpacts(res, player.x, player.y, FAR_VICTIM, farHits) - 1; k >= 0; k--) {
            const v = farHits[k]!;
            pedsNow0?.alarm(v.x, v.y, FAR_VICTIM, ALARM_SHOT_FLEE);
            police.crime(res.killed > 0 ? "murder" : "assault", v.x, v.y, SEEN);
          }
        }
      }
    }
    // Position de tir : fondu de la garde à la visée, secousse du tir. Arme blanche : garde ; mains nues : rien.
    aimW += ((gun.aim > 0 || input.attack ? 1 : 0) - aimW) * Math.min(1, dt * 10);
    if (player.swim) {
      // À la nage (D241), l'arme est rangée ; on la reprend en sortant de l'eau.
      heldId = null;
      model.setHeld(null, null);
    } else if (weapon.kind === "gun") {
      heldId = null;
      model.setGun(weapon.part, weapon.id as GunId, aimW, gun.recoil);
    } else if (heldId !== weapon.id) {
      heldId = weapon.id;
      model.setHeld(weapon.part, weapon.part && weapon.style !== "aim" ? weapon.style : null);
    }
    // Bouton de rechargement : seulement avec une arme à feu en main (le CSS le cache aussi en véhicule).
    if ((weapon.kind === "gun") !== gunInHand) document.body.classList.toggle("gun", (gunInHand = weapon.kind === "gun"));
    weaponHud.set(weapon, weapon.kind === "gun" ? { mag: inventory.magOf(weapon.id), reserve: inventory.reserveOf(weapon.id), reloading: gun.reloading > 0 }
      : weapon.kind === "throw" ? { mag: inventory.reserveOf(weapon.id), reserve: GRENADE.max, reloading: false } : null);
    // Réticule sur la cible assistée (un point de l'écran) ; armes au sol et effets : mis à jour à chaque image.
    if (reticle) {
      reticleV.set(reticle.x, reticle.z, -reticle.y).project(camera);
      reticleEl.style.display = reticleV.z < 1 ? "block" : "none";
      reticleEl.style.left = `${((reticleV.x + 1) / 2) * window.innerWidth}px`;
      reticleEl.style.top = `${((1 - reticleV.y) / 2) * window.innerHeight}px`;
    } else reticleEl.style.display = "none";
    pickups.update(dt);
    // Ramassage automatique (D159) : à pied, vivant et debout, on prend ce qu'on foule (arme, balles, croix de pharmacie), sans bouton.
    if (!riding && !health.dead && downFor <= 0) {
      const pk = pickups.collect(player.x, player.y, inventory, health, wallet);
      // Cache d'armes (D324) : notée dans le carnet, elle ne reviendra plus.
      if (pk?.site && notebook.mark("caches", pk.site, atmosphere.date)) showFeat(`Cache d'armes · ${notebook.count("caches")} sur ${CACHES.length}`);
      if (pk?.kind === "heal") audio.heal();
      else if (pk) audio.pickup();
    }
    pickViews.length = 0;
    for (const pk of pickups.list) {
      if (!pickups.available(pk) || Math.hypot(pk.x - player.x, pk.y - player.y) > 90) continue;
      pickViews.push({ x: pk.x, y: pk.y, z: terrain.heightAt(pk.x, pk.y), weapon: pk.weapon, heal: pk.kind === "heal", cash: pk.kind === "cash" });
    }
    // Objets d'un événement (phase 4) : le sac volé, au sol.
    for (const it of events.items) {
      const z = terrain.heightAt(it.x, it.y);
      if (it.kind === "fire") {
        // Feu de poubelle (phase 4) : flammes (leur force dans `color`, de 0 à 1) et fumée grise qui monte, crépitement.
        if (Math.hypot(it.x - player.x, it.y - player.y) > 150) continue;
        const k = it.color, nf = Math.floor(dt * 22 * k + Math.random()), ns = Math.floor(dt * (2 + 4 * k) + Math.random());
        for (let i = 0; i < nf; i++) {
          flames.emit(it.x + (Math.random() - 0.5) * 0.35, it.y + (Math.random() - 0.5) * 0.35, z + 0.75, (Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.4, 1.6 + Math.random() * 1.2,
            FLAME_COLORS[Math.floor(Math.random() * FLAME_COLORS.length)]!, 0.18, 0.35 + 0.25 * k, 0.35 + Math.random() * 0.3, Math.random);
        }
        for (let i = 0; i < ns; i++) {
          smoke.emit(it.x + (Math.random() - 0.5) * 0.4, it.y + (Math.random() - 0.5) * 0.4, z + 1.1, (Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.3, 1 + Math.random() * 0.6,
            WRECK_SMOKE, 0.22, 0.7 + Math.random() * 0.4, 2.4 + Math.random(), Math.random);
        }
        if (k > 0.2 && Math.random() < dt * 3) audio.crackle(it.x, it.y);
        continue;
      }
      pickViews.push(it.kind === "cash" ? { x: it.x, y: it.y, z, weapon: null, cash: true } : { x: it.x, y: it.y, z, weapon: null, bag: it.color });
    }
    // Grenades (D326) : elles volent, rebondissent et explosent au bout de la mèche ; l'arc de lancer en petits cubes, l'impact plus gros.
    for (let i = grenades.length - 1; i >= 0; i--) {
      const g = grenades[i]!;
      stepGrenade(g, dt, grenadeWorld);
      if (g.smoke && g.t >= FUMIGENE.pop) {
        // Fumigène (D327) : il s'ouvre en nuage, avec un chuintement (le son du ramassage, grave, fera l'affaire en attendant mieux).
        grenades.splice(i, 1);
        clouds.push({ x: g.x, y: g.y, z: g.z, t: 0 });
        audio.swing("swing");
      } else if (!g.smoke && g.t >= GRENADE.fuse) {
        grenades.splice(i, 1);
        blastAt(g.x, g.y, g.z, null);
      } else pickViews.push({ x: g.x, y: g.y, z: g.z, weapon: null, grenade: true });
    }
    for (let i = clouds.length - 1; i >= 0; i--) {
      const c = clouds[i]!;
      c.t += dt;
      if (c.t >= FUMIGENE.life + 3) {
        clouds.splice(i, 1);
        continue;
      }
      // Des bouffées claires qui gonflent et montent lentement, tant que le fumigène brûle.
      if (c.t < FUMIGENE.life && Math.random() < dt * 22) {
        const a = Math.random() * Math.PI * 2, r = Math.random() * FUMIGENE.radius * 0.6, sp = 0.3 + Math.random() * 0.6;
        smoke.emit(c.x + Math.cos(a) * r, c.y + Math.sin(a) * r, c.z + 0.3 + Math.random(), Math.cos(a) * sp, Math.sin(a) * sp, 0.25 + Math.random() * 0.3, SMOKE_COLOR,
          1.5, 4.5 + Math.random() * 2, 3 + Math.random() * 2, Math.random);
      }
    }
    for (let i = 0; i < grenadeArc.length; i += 6) pickViews.push({ x: grenadeArc[i]!, y: grenadeArc[i + 1]!, z: grenadeArc[i + 2]!, weapon: null, dot: true });
    if (grenadeArc.length >= 3) {
      const n = grenadeArc.length;
      pickViews.push({ x: grenadeArc[n - 3]!, y: grenadeArc[n - 2]!, z: grenadeArc[n - 1]! + 0.05, weapon: "grenade", dot: true });
    }
    // Pièces d'or des toits (D321) : dessinées à moins de 70 m tant qu'elles ne sont pas trouvées ; la plus proche tinte à moins de 25 m.
    let coinNear = Infinity;
    for (const t of TREASURE_SITES) {
      const d = Math.hypot(t.x - player.x, t.y - player.y);
      if (d > 70 || notebook.has("tresors", t.id)) continue;
      pickViews.push({ x: t.x, y: t.y, z: t.z, weapon: null, coin: true });
      coinNear = Math.min(coinNear, Math.hypot(d, t.z - (riding ? riding.state.z : player.z)));
    }
    glintTimer -= dt;
    if (coinNear < COIN_HEAR && glintTimer <= 0) {
      glintTimer = 1.6 + coinNear / 12;
      audio.glint(1 - coinNear / COIN_HEAR);
    }
    fx.update(dt, pickViews, pickups.time);
    ui.caches.length = 0;
    for (const pk of pickups.list) if (pk.kind !== "cash" && pickups.available(pk) && Math.hypot(pk.x - player.x, pk.y - player.y) < 250) ui.caches.push(pk);
    // Portefeuilles (D317) : un passant mis à terre par le joueur lâche peut-être des billets là où il est tombé.
    felled.length = 0;
    (peds as PedsController | null)?.takeFelled(felled);
    for (const f of felled) {
      const cash = walletDrop(Math.random);
      if (cash > 0) pickups.dropCash(f.x, f.y, cash);
    }
    moneyHud.set(wallet.balance, wallet.drain());
    if (riding && rideModel) {
      rideModel.update(riding.state);
      rideModel.setBeacon?.(beaconOn ? beaconClock : null);
      leaveMarks(riding);
      model.ride(rideModel, crank);
      stunt.update(riding.state.wheelie, riding.state.speed, dt);
      trackFeats(riding.family, riding.state);
    } else {
      model.setDown(downFor > 0 ? { t: downTotal - downFor, side: downSide, variant: downVariant, impulse: downAmp } : null);
      model.setKneel(eventKneel && downFor <= 0);
      model.setAir(player.climb ? { climb: true, vz: 0, t: player.z } : player.air ? { climb: false, vz: player.vz, t: 0 } : null);
      model.setSwim(player.swim ? { crawl: Math.min(1, Math.max(0, (player.speed - SWIM_SPEED) / (SWIM_FAST - SWIM_SPEED))) } : null);
      if (player.splash > 0) {
        audio.splash(Math.min(1, player.splash / 8));
        player.splash = 0;
      }
      // Pas de côté et à reculons (T4, D208) : la direction de la marche par rapport au corps, quand il ne suit pas la marche (visée, tir).
      const moveRel = player.speed > 0.3 && weapon.kind === "gun" && (aiming || gun.aim > 0) ? angleDelta(player.heading, Math.atan2(player.vx, player.vy)) : 0;
      model.update(player.x, player.y, player.z, player.heading, player.stride, player.speed, moveRel);
      // Dans la lunette, la caméra est dans la tête : le personnage est caché.
      model.group.visible = camDist > 0.9 && scopeB < 0.5 && !arrival.playerHidden;
      if (stepCrossed(lastPhase, model.phase) && (player.swim ? player.speed > 0.2 : player.speed > 0.3)) {
        if (player.swim) audio.stroke();
        else audio.footstep(player.speed > 3, footingNow());
      }
      lastPhase = model.phase;
    }
    if (riding) speedo.set(riding.state.speed, riding.spec.topSpeed);
    if (!riding) {
      stunt.update(0, 0, dt);
      records.add("foot", player.speed * dt);
      reward(challenges.add("foot", player.speed * dt));
    }
    records.offer("wheelie", stunt.best.wheelie);
    records.offer("stoppie", stunt.best.stoppie);
    // Défis (D319) : la figure en cours, pas le meilleur de tous les temps (qui part des records d'avant).
    if (stunt.active && stunt.kind) reward(challenges.offer(stunt.kind, stunt.distance));
    // Temps tenu à 3 et 5 étoiles (D312) : sans interruption.
    stars3 = wanted.stars >= 3 && !health.dead ? stars3 + dt : 0;
    stars5 = wanted.stars >= 5 && !health.dead ? stars5 + dt : 0;
    records.offer("stars3", stars3);
    records.offer("stars5", stars5);
    reward(challenges.offer("stars3", stars3));
    reward(challenges.offer("stars5", stars5));
    if (discoverLeft > 0 && (discoverLeft -= dt) <= 0) {
      discoverEl.classList.remove("show");
      discoverFor = null;
    }
    tickOwned(dt);
    // Carnet (D319) : découvertes, quatre fois par seconde, à pied ou en véhicule (vivant).
    discoverTimer -= dt;
    if (discoverTimer <= 0 && !health.dead && !arrival.cinematic) {
      discoverTimer = 0.25;
      const at = riding ? riding.state : player;
      const found = notebook.check(at.x, at.y, at.z, atmosphere.date);
      if (found) {
        wallet.earn(found.reward, found.entry.name);
        const coin = found.collection.id === "tresors";
        showFeat(coin ? `Pièce d'or · ${notebook.count("tresors")} sur ${found.collection.entries.length}` : `Découverte : ${found.entry.name}`);
        if (coin) audio.coin();
        else audio.discovery();
        // « Lire la fiche » (D320) : quelques secondes sous le bandeau ; un appui met en pause sur la fiche, dans le carnet.
        if (found.entry.fiche) {
          discoverFor = { tab: found.collection.id, id: found.entry.id };
          discoverEl.classList.add("show");
          discoverLeft = 7;
        }
        if (found.bonus > 0) {
          wallet.earn(found.bonus, found.collection.label);
          showFeat(`${found.collection.label} : tout est trouvé !`);
        }
        ui.save();
      }
    }
    if (stuntEl) {
      const text = stunt.label();
      if (stuntEl.textContent !== text) stuntEl.textContent = text;
    }
    fleet.cull(cx, cy);
    hudTimer -= dt;
    if (hudTimer <= 0) {
      hudTimer = 0.2;
      updateHud();
    }

    // Les tuiles vers lesquelles on se dirige se chargent en premier.
    if (riding) tiles.update(player.x, player.y, riding.state.vx, riding.state.vy);
    else tiles.update(player.x, player.y, player.vx, player.vy);
    terrainView.update(player.x, player.y);
    vista.update(player.x, player.y, camera.position.y, dt);
    const navNow = nav as NavManager | null, pedsNow = peds as PedsController | null, dbgNow = navDebug as NavDebug | null;
    if (navNow) {
      const vx = riding ? riding.state.vx : player.vx, vy = riding ? riding.state.vy : player.vy;
      navNow.update(player.x, player.y, vx, vy);
      dbgNow?.update(player.x, player.y);
      // Les passants jouent avec le temps du jeu : la pause fige tout (cette partie de la boucle n'est pas atteinte).
      const obs: Observer = {
        x: player.x, y: player.y, vx, vy, yaw, onFoot: !riding, hour: atmosphere.hour,
        weather: { crowd: crowdWeather(atmosphere.weather), walk: walkWeather(atmosphere.weather), season: atmosphere.calendar.season, rain: atmosphere.weather.rain },
        weekday: atmosphere.calendar.weekday,
        feasts: atmosphere.feasts,
        vehicle: riding ? { x: player.x, y: player.y, vx, vy, heading: riding.state.heading, hull: riding.spec.hull, hornRange: familyOf(riding).hornRange } : null,
        horn: hornEvent,
        ...(traffic ? { vehicles: withTrain((traffic as Traffic).bodies()), honks: (traffic as Traffic).takeHonks() } : train.visible ? { vehicles: train.seenByPeds } : {}),
      };
      for (const h of obs.honks ?? []) audio.honk(h.x, h.y);
      (traffic as Traffic | null)?.setPeds(pedsNow);
      // Lunette (D207) : les passants dans son champ gardent le détail complet aussi loin que le grossissement.
      if (pedsNow) {
        if (scoped && scopeB > 0.5) {
          camera.getWorldDirection(camDir);
          const h = Math.hypot(camDir.x, camDir.z) || 1;
          const half = Math.atan(Math.tan((camera.fov * Math.PI) / 360) * camera.aspect) * 1.25;
          crowdScope.dirX = camDir.x / h;
          crowdScope.dirZ = camDir.z / h;
          crowdScope.cos = Math.cos(Math.min(half, 1.2));
          crowdScope.zoom = zoom;
          pedsNow.scope = crowdScope;
        } else pedsNow.scope = null;
      }
      if (pedsNow && !pedsNow.lawful) pedsNow.lawful = (slot) => events.lawful(slot);
      pedsNow?.update(dt, obs, camera.position.x, camera.position.z);
      if (pedsNow) audio.pedEvents(pedsNow.events);
      (traffic as Traffic | null)?.applyImpacts();
      (pigeons as PigeonsController | null)?.update(dt, obs, pedsNow);
      // Effet des passants sur le joueur : un choc ralentit le véhicule (10 à 30 %, jamais plus de 50 % d'un coup) ; à pied, une bousculade ralentit un instant.
      const imp = pedsNow?.impact;
      if (imp && riding && imp.hits > 0) {
        haptics.hit();
        shake.impact(Math.min(imp.speed, 6));
      }
      if (imp && riding && imp.slow > 0) {
        const keep = 1 - imp.slow, s = riding.state;
        s.speed *= keep;
        s.vx *= keep;
        s.vy *= keep;
      } else if (imp && !riding && imp.bump > 0) bumpTimer = 0.3;
    }

    {
      const imp = (peds as PedsController | null)?.impact;
      const s = riding?.state;
      // Voleur en fuite renversé par le joueur (phase 4) : pas d'infraction s'il n'en meurt pas.
      const lawfulRuns = (): number => {
        let n = 0;
        for (const e of (peds as PedsController | null)?.events ?? []) if (e.kind === "hit" && riding && events.lawful(e.slot) && Math.hypot(e.x - riding.state.x, e.y - riding.state.y) < 8) n++;
        return n;
      };
      police.update(dt, {
        x: player.x, y: player.y, z: player.z, swimming: !riding && player.swim, vx: s ? s.vx : player.vx, vy: s ? s.vy : player.vy, heading: s ? s.heading : player.heading, speed: Math.abs(speedOf()), driving: !!riding,
        vehicle: riding ? { state: riding.state, spec: riding.spec } : null,
        pedHits: riding && imp ? Math.max(0, imp.hits - lawfulRuns()) : 0, pedHitSpeed: imp ? imp.speed : 0, pedKills: riding && imp ? imp.kills : 0,
      });
    }
    // Événements aléatoires (phase 4) : le directeur, les scènes en cours, les bulles ; un palier des défis « Faits divers » paie sa prime.
    events.setLevel(settings.values.events);
    for (const h of events.update(dt, {
      player: evFill(), hour: atmosphere.hour, date: atmosphere.date, weekday: atmosphere.calendar.weekday, rain: atmosphere.weather.rain, stars: wanted.stars,
      blocked: health.dead || downFor > 0 || player.swim || (!riding && player.z - terrain.heightAt(player.x, player.y, player.z) > PERCH),
      traffic: settings.values.traffic > 0,
    })) {
      wallet.earn(h.reward, `Défi ${TIER_NAMES[h.tier - 1]}`);
      showFeat(EventsController.tierText(h));
    }
    // Police armée (J5-5, D85) : les balles qui portent retirent des points de vie (la moitié au volant) ; traits et éclairs de la police, passants effrayés ;
    // le pistolet d'un gendarme tué tombe à terre (on peut le ramasser).
    {
      const dmg = police.takeDamage();
      // Au volant, les balles des gendarmes abîment aussi le véhicule (D113).
      if (dmg > 0 && riding) riding.damage.shot(dmg);
      if (dmg > 0 && !health.dead) {
        // Gilet pare-balles (D327) : il prend la moitié de chaque balle tant qu'il lui reste des points.
        const v = vestAbsorb(dmg * (riding ? 0.5 : 1), armor);
        armor = v.armor;
        health.damage(v.hurt);
      }
      if (police.shots.length > 0) {
        for (const sh of police.shots) threats.add(sh.x0, sh.y0, player.x, player.y, sh.hit);
        for (let i = 0; i < police.shots.length && i < 4; i++) {
          const sh = police.shots[i]!;
          audio.shot("pistol", sh.x0, sh.y0, false);
          if (!sh.hit) audio.nearMiss(sh.x0, sh.y0, sh.x1, sh.y1, player.x, player.y);
        }
        for (const sh of police.shots) {
          const z0 = terrain.heightAt(sh.x0, sh.y0) + 1.3;
          fx.flash(sh.x0, sh.y0, z0);
          fx.tracer(sh.x0, sh.y0, z0, sh.x1, sh.y1, sh.hit ? player.z + 1.1 : z0);
          if (sh.hit) fx.sparks(sh.x1, sh.y1, player.z + 1.1, true, Math.random);
        }
        (peds as PedsController | null)?.alarm(police.shots[0]!.x0, police.shots[0]!.y0, ALARM_SHOT, ALARM_SHOT_FLEE);
        police.clearShots();
      }
      // Arcs des tirs reçus : tournés vers le tireur selon le regard de la caméra.
      threats.step(dt);
      for (let i = 0; i < threatEls.length; i++) {
        const el = threatEls[i]!, t = threats.list[i];
        if (!t) {
          if (el.style.display !== "none") el.style.display = "none";
          continue;
        }
        el.style.display = "block";
        el.style.opacity = Threats.alpha(t).toFixed(2);
        el.style.transform = `rotate(${Threats.screenAngle(t, yaw).toFixed(3)}rad)`;
      }
      drops.length = 0;
      police.takeDrops(drops);
      for (const d of drops) pickups.drop(d.x, d.y, "pistol", CACHE_ROUNDS.pistol! / 2);
    }
    // Gendarmes à pied : dessinés par la foule (emplacements réservés, aucun appel de dessin de plus) ; la foule est créée au besoin.
    if (police.officers.list.length > 0 || peds) needPeds().setOfficers(police.officers.list, dt);
    if (police.takeArrest()) arrest();
    health.update(dt);
    if (health.takeDeath()) die();
    if (health.takeHurt() > 0) {
      audio.hurt();
      haptics.hurt();
      hurtEl.classList.add("flash");
      void hurtEl.offsetWidth;
      hurtEl.classList.remove("flash");
    }
    healthHud.set(health.hp, armor);
    wantedHud.set(wanted);
    if (wanted.stars !== lastStars) {
      audio.stars(wanted.stars, lastStars);
      lastStars = wanted.stars;
    }
    audio.traffic(dt, eachCar);
    audio.weekday = atmosphere.calendar.weekday;
    {
      // Brouhaha du marché : à son plus fort au milieu des étals, éteint à 120 m.
      const [mx, my] = marketCenter(), d = Math.hypot(player.x - mx, player.y - my);
      // Passants proches (D313) : un murmure de conversations dans les rues animées, étouffé en voiture ; le plus fort des deux l'emporte.
      murmurTimer -= dt;
      if (murmurTimer <= 0) {
        murmurTimer = 0.5;
        murmurNear.length = 0;
        const n = (peds as PedsController | null)?.queryCircle(player.x, player.y, 20, murmurNear) ?? 0;
        murmur = crowdMurmur(n) * (riding?.family === "car" ? 0.35 : 1);
      }
      audio.crowd = Math.max(murmur, marketLevel(atmosphere.calendar.weekday, atmosphere.hour) * Math.max(0, Math.min(1, (120 - d) / 80)));
    }
    audio.update(dt, atmosphere.hour, atmosphere.day, atmosphere.weather);
    if (signals) (signals as Signals).clock.t += dt;
    atmosphere.advance(dt);
    placeSun(player.x, player.y, player.z);
    sky.position.copy(camera.position);
    ui.tick(dt, now / 1000);
    arrival.drawBubbles(camera, window.innerWidth, window.innerHeight, dt);

    ctx.post.render(scene, camera);
    meter.tick(dt);
    schedule();
  };
  schedule();
  // Pause de DomoThib (D305 ; menu de sa poignée, arrière-plan, mauvais sens de l'écran, veille, conflit de sauvegarde, départ) :
  // plus aucune image, ni son, ni temps de jeu ; la partie est enregistrée. La pause du jeu lui-même (carte, menu) n'est pas touchée :
  // à la reprise, on retrouve l'écran qu'on avait laissé.
  ctx.host?.onPause(() => {
    if (ui.suspended) return;
    cancelAnimationFrame(rafId);
    ui.suspend(true);
    audioSys.setPaused(true);
  });
  ctx.host?.onResume(() => {
    if (!ui.suspended) return;
    ui.suspend(false);
    // Le temps passé en pause ne compte pas : la première image repart d'ici (le son reprend avec elle, sauf si le jeu est en pause).
    last = performance.now();
    cancelAnimationFrame(rafId);
    schedule();
  });
  ctx.ready({
    player, colliders, fleet, marks, ui, wanted, health, inventory, melee, gun, pickups, fx, renderer, wallet, challenges, notebook,
    /** Captures et mesures : redessine la scène telle quelle. */
    renderOnce: () => ctx.post.render(scene, camera),
    /** Captures : bandeau d'exploit, carnet de records, temps du jeu (D311, D312). */
    showFeat,
    records,
    timeScale,
    traffic: () => traffic as Traffic | null,
    police,
    /** Essais et captures : les passants (voir `PedsController`). */
    pedsController: () => peds as PedsController | null,
    /** Essais et captures : le petit train (D117), les feux et les rues chargées. */
    train,
    signals: () => signals as Signals | null,
    road: () => (nav as NavManager | null)?.graph.road ?? null,
    /** Captures : tourner la caméra (rad, 0 = nord). */
    look: (v: number) => {
      yaw = v;
    },
    /** Captures : incliner la caméra (rad, positif : on regarde plus bas). */
    tilt: (v: number) => {
      pitch = v;
    },
    /** Essais : les fêtes en cours et ce qu'elles montrent (D202). */
    feasts: () => ({ list: atmosphere.feasts, ...feasts.state }),
    /** Essais : animaux présents par espèce (D203). */
    animals: () => animals.counts(),
    /** Essais et captures : les événements (phase 4). */
    events,
    /** Essais et captures : l'arrivée à la gare et le prologue (D338). */
    arrival,
    riding: () => riding,
    peds: () => {
      const p = peds as PedsController | null;
      return p ? { capacity: p.capacity, stats: p.stats, simMs: p.simMs, drawMs: p.drawMs } : null;
    },
    pigeons: () => {
      const g = pigeons as PigeonsController | null;
      return g ? { capacity: g.capacity, stats: g.stats, simMs: g.simMs, drawMs: g.drawMs } : null;
    },
    camera: () => ({ x: camera.position.x, y: -camera.position.z, z: camera.position.y }),
    /** Essais : état du son (contexte, voix). */
    sound: () => ({ state: audioSys.ctx?.state ?? "aucun", info: audio.info }),
  });
}

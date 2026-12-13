/**
 * Niveau de recherche (J4, D70) : logique pure. Les infractions arrivent par `report` ; le niveau (0 à `MAX_STARS` étoiles) monte selon la
 * gravité de l'infraction et selon qui l'a vue, et redescend quand la police perd la piste.
 *
 * Gravité (D341) : chaque infraction a un niveau, et le niveau de recherche est le plus grave atteint. Recommencer la même infraction ne fait pas
 * monter : dix passants renversés restent une étoile. Seuls deux crimes montent en se répétant, parce qu'ils deviennent plus graves : la tuerie
 * (plusieurs meurtres en peu de temps) et le second gendarme tué.
 *
 * Analogie : un chien de piste. Tant qu'un policier te voit, il a l'odeur fraîche (« dernière position connue ») ; dès qu'il te perd, il fouille un
 * cercle autour de cet endroit (la zone de recherche). Hors du cercle et hors de vue, la piste refroidit vite ; dans le cercle, quatre fois moins vite.
 * Au bout du délai propre au niveau, il lâche une étoile, et la fouille recommence autour du même point pour le niveau d'en dessous.
 *
 * Témoins : un policier qui voit l'infraction la compte tout de suite ; un passant qui l'a vue (ou le conducteur dont on prend la voiture) peut
 * téléphoner : l'infraction compte après un délai, seulement si elle est de celles que les passants signalent, et seulement si celui qui appelle
 * est encore là au bout du délai (un témoin tué entre-temps n'appelle pas).
 */

/** Cinq étoiles depuis J5 (D80) : les quatrième et cinquième viennent des gendarmes tués et des tueries. */
export const MAX_STARS = 5;

export type Crime =
  /** Prendre une voiture avec son conducteur (le conducteur témoigne). */
  | "carjack"
  /** Prendre un véhicule garé. */
  | "theft"
  /** Renverser un passant (chute : événement `hit` de `PedSim`). */
  | "hit_ped"
  /** Bousculer ou renverser un policier. */
  | "hit_cop"
  /** Percuter une voiture de police (au-delà de `RAM_IMPACT`). */
  | "ram_police"
  /** Rouler à plus de la limite + 20 km/h. */
  | "speeding"
  /** Franchir un feu rouge. */
  | "red_light"
  /** Ne pas s'arrêter quand la police le demande (une étoile devient deux). */
  | "evade"
  /** Frapper un passant (J5-1). */
  | "assault"
  /** Frapper un gendarme (D341). */
  | "assault_cop"
  /** Blesser un gendarme par balle ou par explosion (D341). */
  | "shoot_cop"
  /** Tuer un passant (J5-2) : à la main, à l'arme ou en le renversant. */
  | "murder"
  /** Tirer en public avec une arme à feu (J5-3). */
  | "gunfire"
  /** Tuer un gendarme (J5-5). */
  | "kill_cop"
  /** Faire exploser un véhicule en public (D111). */
  | "explosion"
  /** Voler quelqu'un (phase 4 : garder le sac volé qu'on a repris au voleur, sous les yeux d'un passant). */
  | "robbery";

export type Witness = "police" | "civilian";

interface CrimeRule {
  /** Gravité : le niveau de recherche que l'infraction justifie (il ne fait jamais baisser le niveau). */
  level: number;
  /** Probabilité qu'un passant qui l'a vue téléphone (0 : seule la police compte). */
  call: number;
}

export const CRIMES: Record<Crime, CrimeRule> = {
  // ★ Délits : une étoile, même répétés.
  carjack: { level: 1, call: 1 },
  theft: { level: 1, call: 0 },
  hit_ped: { level: 1, call: 0.35 },
  hit_cop: { level: 1, call: 0.5 },
  ram_police: { level: 1, call: 0 },
  speeding: { level: 1, call: 0 },
  red_light: { level: 1, call: 0 },
  assault: { level: 1, call: 0.6 },
  robbery: { level: 1, call: 0.8 },
  // ★★ Délits graves : refus d'obtempérer, arme, explosion, gendarme frappé, meurtre (le premier ; voir `SPREE`).
  evade: { level: 2, call: 0 },
  gunfire: { level: 2, call: 1 },
  explosion: { level: 2, call: 1 },
  assault_cop: { level: 2, call: 1 },
  murder: { level: 2, call: 1 },
  // ★★★ Tirer sur la police.
  shoot_cop: { level: 3, call: 1 },
  // ★★★★ Gendarme tué ; le second, cinq étoiles (voir `COP_KILLS_5`).
  kill_cop: { level: 4, call: 1 },
};

/**
 * Tuerie (D341) : les meurtres signalés dans les `window` dernières secondes s'additionnent ; à `three` meurtres, trois étoiles ; à `five`, cinq.
 * Remis à zéro quand le niveau retombe à zéro.
 */
export const SPREE = { window: 120, three: 3, five: 6 } as const;
/** Gendarmes tués (depuis que le joueur est recherché) qui font cinq étoiles. */
export const COP_KILLS_5 = 2;

/**
 * Portée des témoins (m, D341) : un passant voit une infraction à moins de `sight` m s'il n'y a pas de mur entre eux ; une infraction bruyante
 * (coup de feu, explosion) s'entend aussi sans la voir à moins de `hear` m (`blast` pour une explosion), et se voit de plus loin (`loud`).
 */
export const WITNESS = { sight: 25, loud: 40, hear: 15, blast: 25 } as const;

/** Délai d'un signalement par téléphone (s). */
export const CALL_DELAY = 6;
/** Appels en attente au plus (les plus anciens arrivent d'abord ; au-delà, les nouveaux sont ignorés). */
const MAX_CALLS = 32;
/** Impact minimal (m/s) contre une voiture de police pour compter comme une infraction. */
export const RAM_IMPACT = 1.5;
/** Rayon de la zone de recherche (m) par niveau (indice = étoiles). */
export const SEARCH_RADIUS = [0, 80, 120, 160, 200, 240] as const;
/** Temps hors de vue (s) pour perdre une étoile, par niveau. */
export const ESCAPE_TIME = [0, 15, 25, 40, 55, 70] as const;
/** Dans la zone de recherche, la piste refroidit à cette fraction de la vitesse normale. */
export const INSIDE_RATE = 1 / 4;

/** Ce que l'interface et les autres systèmes lisent (aucune allocation par image). */
export interface WantedView {
  stars: number;
  /** Un policier voit le joueur en ce moment. */
  seen: boolean;
  /** Progression de la fuite pour l'étoile courante (0 à 1) ; 0 quand on est vu ou sans étoile. */
  escape: number;
  /** Dernière position connue de la police et rayon de la zone de recherche (0 sans étoile). */
  lastX: number;
  lastY: number;
  radius: number;
}

/** Celui qui téléphone : emplacement du passant et son identité (pour vérifier qu'il est encore là au bout du délai). */
export interface Caller {
  slot: number;
  id: number;
}

interface PendingCall {
  crime: Crime;
  x: number;
  y: number;
  /** Heure de l'appel (arrivée) et heure de l'infraction (deux signalements d'une même infraction ont la même). */
  t: number;
  at: number;
  /** Victimes (meurtres : pour la tuerie). */
  count: number;
  /** Emplacement et identité du témoin qui appelle (−1 : témoin non simulé, il appelle toujours). */
  slot: number;
  id: number;
}

export class Wanted implements WantedView {
  stars = 0;
  seen = false;
  escape = 0;
  lastX = 0;
  lastY = 0;
  radius = 0;
  /** Nombre de changements de niveau (l'interface s'en sert pour faire clignoter une montée). */
  changes = 0;
  /**
   * Le témoin de l'emplacement `slot` (identité `id`) est-il encore là, vivant ? Branché par la police sur les passants ; null : toujours.
   * Un appel dont le témoin est mort ou parti avant la fin du délai est perdu.
   */
  present: ((slot: number, id: number) => boolean) | null = null;
  /** Appels perdus parce que le témoin n'était plus là (diagnostic et tests). */
  dropped = 0;
  /** Dernier niveau atteint par une montée (pour l'annonce) ; remis à 0 par `takeRise`. */
  private rise = 0;
  private cool = 0;
  private time = 0;
  private readonly calls: PendingCall[] = [];
  /** Meurtres signalés (heure de l'infraction, victimes), pour la tuerie. */
  private readonly murders: { at: number; count: number }[] = [];
  /** Gendarmes tués depuis que le joueur est recherché. */
  private copKills = 0;

  /**
   * Infraction commise en (x, y), vue par la police ou par un passant (qui téléphone). Une infraction que personne ne voit n'est pas signalée.
   * `count` : victimes (meurtre, gendarme tué). `caller` : le passant qui appelle (absent : un témoin qui appelle quoi qu'il arrive).
   */
  report(crime: Crime, x: number, y: number, witness: Witness, count = 1, caller?: Caller): void {
    if (witness === "civilian") {
      if (!(CRIMES[crime].call > 0) || this.calls.length >= MAX_CALLS) return;
      this.calls.push({ crime, x, y, t: this.time + CALL_DELAY, at: this.time, count, slot: caller?.slot ?? -1, id: caller?.id ?? 0 });
      return;
    }
    this.apply(crime, x, y, count, this.time);
  }

  /** Appels en attente (pour le diagnostic et les tests). */
  get pendingCalls(): number {
    return this.calls.length;
  }

  /** Impose un niveau (essais : `?wanted=N`), dernière position connue en (x, y). */
  set(stars: number, x: number, y: number): void {
    const s = Math.max(0, Math.min(MAX_STARS, Math.round(stars)));
    if (s !== this.stars) this.changes++;
    if (s > this.stars) this.rise = s;
    this.stars = s;
    this.lastX = x;
    this.lastY = y;
    this.radius = SEARCH_RADIUS[s] ?? 0;
    this.cool = 0;
    this.escape = 0;
    if (s === 0) this.forget();
  }

  /** Arrestation ou nouvelle partie : plus d'étoile, plus d'appel en attente. */
  clear(): void {
    this.set(0, 0, 0);
    this.calls.length = 0;
    this.seen = false;
    this.rise = 0;
  }

  /** Niveau atteint par la dernière montée, une seule fois (0 sinon). */
  takeRise(): number {
    const r = this.rise;
    this.rise = 0;
    return r;
  }

  /**
   * À chaque image jouée : `seen` dit si un policier voit le joueur (en (x, y)). Les appels arrivent, la piste refroidit hors de vue,
   * une étoile tombe au bout de `ESCAPE_TIME`.
   */
  update(dt: number, x: number, y: number, seen: boolean): void {
    this.time += dt;
    // Du plus ancien au plus récent : l'ordre des signalements est celui des infractions.
    for (let i = 0; i < this.calls.length; ) {
      const c = this.calls[i]!;
      if (c.t > this.time) {
        i++;
        continue;
      }
      this.calls.splice(i, 1);
      if (c.slot >= 0 && this.present && !this.present(c.slot, c.id)) {
        this.dropped++;
        continue;
      }
      this.apply(c.crime, c.x, c.y, c.count, c.at);
    }
    this.seen = seen && this.stars > 0;
    if (this.stars === 0) {
      this.escape = 0;
      return;
    }
    if (this.seen) {
      this.lastX = x;
      this.lastY = y;
      this.cool = 0;
      this.escape = 0;
      return;
    }
    const dx = x - this.lastX, dy = y - this.lastY;
    const inside = dx * dx + dy * dy < this.radius * this.radius;
    this.cool += dt * (inside ? INSIDE_RATE : 1);
    const need = ESCAPE_TIME[this.stars] ?? 1;
    if (this.cool >= need) {
      // Une étoile de moins : la fouille recommence autour du même point, plus petite.
      const s = this.stars - 1;
      this.stars = s;
      this.changes++;
      this.radius = SEARCH_RADIUS[s] ?? 0;
      this.cool = 0;
      // La piste est perdue : la tuerie et les gendarmes tués sont oubliés.
      if (s === 0) this.forget();
    }
    this.escape = this.stars > 0 ? Math.min(1, this.cool / (ESCAPE_TIME[this.stars] ?? 1)) : 0;
  }

  /** Meurtres signalés comptés pour la tuerie en ce moment (diagnostic et tests). */
  get spree(): number {
    let n = 0;
    for (const m of this.murders) if (this.time - m.at <= SPREE.window) n += m.count;
    return n;
  }

  private forget(): void {
    this.murders.length = 0;
    this.copKills = 0;
  }

  /** Gravité d'une infraction, compte tenu de la tuerie et des gendarmes déjà tués. `at` : heure de l'infraction. */
  private level(crime: Crime, count: number, at: number): number {
    if (crime === "murder") {
      // Deux signalements d'une même infraction (même heure : un témoin près du tireur, un autre près de la victime) ne s'additionnent pas.
      const same = this.murders.find((m) => m.at === at);
      if (same) same.count = Math.max(same.count, count);
      else this.murders.push({ at, count });
      for (let i = this.murders.length - 1; i >= 0; i--) if (this.time - this.murders[i]!.at > SPREE.window) this.murders.splice(i, 1);
      const n = this.spree;
      return n >= SPREE.five ? 5 : n >= SPREE.three ? 3 : CRIMES.murder.level;
    }
    if (crime === "kill_cop") {
      this.copKills += count;
      return this.copKills >= COP_KILLS_5 ? 5 : CRIMES.kill_cop.level;
    }
    return CRIMES[crime].level;
  }

  private apply(crime: Crime, x: number, y: number, count: number, at: number): void {
    // Le niveau est le plus grave atteint : jamais de baisse, jamais d'étoile pour une infraction qui n'est pas plus grave.
    const next = Math.max(this.stars, Math.min(MAX_STARS, this.level(crime, count, at)));
    // Toute infraction signalée remet la piste à jour, même sans étoile de plus.
    this.lastX = x;
    this.lastY = y;
    this.cool = 0;
    this.escape = 0;
    if (next !== this.stars) {
      this.changes++;
      if (next > this.stars) this.rise = next;
      this.stars = next;
    }
    this.radius = SEARCH_RADIUS[this.stars] ?? 0;
  }
}

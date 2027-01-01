/* NEON NOVA — datos del juego (stats de armas, enemigos, mundos). Los PRECIOS viven en el servidor (/juegos/catalog). */
export const W = 540, H = 960;

export const WORLDS = [
  { id: 1, es: "Nebulosa Prisma", en: "Prism Nebula", bg: "img/bg1.jpg", hue: 280, accent: "#c46bff", boss: "prism" },
  { id: 2, es: "Anillos de Hielo", en: "Ice Rings", bg: "img/bg2.jpg", hue: 190, accent: "#5ff0ff", boss: "glacier" },
  { id: 3, es: "Sol Infernal", en: "Inferno Sun", bg: "img/bg3.jpg", hue: 18, accent: "#ff8a3d", boss: "magma" },
  { id: 4, es: "Núcleo del Vacío", en: "Void Core", bg: "img/bg4.jpg", hue: 150, accent: "#4dffb0", boss: "void" },
];
export const LEVELS = 12;
export const worldOf = (lvl) => WORLDS[Math.min(3, Math.max(0, Math.ceil(Math.max(1, lvl) / 3) - 1))];
export const isBossLevel = (lvl) => lvl > 0 && lvl % 3 === 0;

/* Armas: stats por nivel (1..5). dmg = daño por impacto, rate = disparos por segundo. */
export const WEAPONS = {
  blaster: { color: "#5ff0ff", es: "Bláster Gemelo", en: "Twin Blaster",
    es_d: "Dos rayos rápidos. Desde el nivel 3 suma un rayo central.", en_d: "Two fast bolts. Adds a center bolt from level 3.",
    stat: (lv) => ({ dmg: 10 + 3 * (lv - 1), rate: 9 + 0.6 * (lv - 1) }) },
  spread: { color: "#ffd84d", es: "Cañón Abanico", en: "Fan Cannon",
    es_d: "Abanico de 3 a 7 proyectiles. Ideal contra enjambres.", en_d: "Fan of 3 to 7 shots. Great against swarms.",
    stat: (lv) => ({ dmg: 8 + 2 * (lv - 1), rate: 6.5 + 0.4 * (lv - 1), n: 3 + Math.floor((lv - 1) / 1.3) }) },
  laser: { color: "#ff4fd8", es: "Láser Pulso", en: "Pulse Laser",
    es_d: "Rayo continuo que atraviesa todo lo que toca.", en_d: "Continuous beam that pierces everything it touches.",
    stat: (lv) => ({ dps: 150 + 55 * (lv - 1), width: 14 + 3 * (lv - 1) }) },
  plasma: { color: "#7dff6b", es: "Orbe de Plasma", en: "Plasma Orb", premium: true,
    es_d: "Orbes que atraviesan 3 enemigos y explotan en área.", en_d: "Orbs that pierce 3 enemies and explode in an area.",
    stat: (lv) => ({ dmg: 30 + 8 * (lv - 1), rate: 4.5 + 0.3 * (lv - 1), pierce: 3, splash: 46 + 6 * (lv - 1) }) },
  lance: { color: "#8fa8ff", es: "Lanza Nova", en: "Nova Lance", premium: true,
    es_d: "Rieles de energía que perforan todo + dos lanzas laterales.", en_d: "Rail shots that pierce everything + two side lances.",
    stat: (lv) => ({ dmg: 34 + 9 * (lv - 1), rate: 6 + 0.4 * (lv - 1) }) },
  storm: { color: "#b98cff", es: "Tormenta Arco", en: "Arc Storm", premium: true,
    es_d: "Rayos en cadena que saltan entre 4 a 7 enemigos.", en_d: "Chain lightning that jumps between 4 to 7 enemies.",
    stat: (lv) => ({ dmg: 38 + 10 * (lv - 1), rate: 6 + 0.3 * (lv - 1), chain: 4 + Math.floor((lv - 1) * 0.8) }) },
  singularity: { color: "#ff5a7a", es: "Singularidad", en: "Singularity", premium: true,
    es_d: "Rayos gemelos + agujeros negros que atraen y trituran.", en_d: "Twin beams + black holes that pull and crush.",
    stat: (lv) => ({ dps: 190 + 60 * (lv - 1), width: 12, hole: 1.6 - 0.15 * (lv - 1), holeDmg: 160 + 45 * (lv - 1) }) },
};
export const SUPPORTS = {
  missiles: { color: "#ffa14d", es: "Misiles Rastreadores", en: "Homing Missiles",
    es_d: "Misiles que persiguen al enemigo más cercano.", en_d: "Missiles that chase the nearest enemy.",
    stat: (lv) => ({ dmg: 26 + 10 * (lv - 1), rate: 1.6 + 0.5 * (lv - 1) }) },
  drones: { color: "#62ffe0", es: "Drones Orbitales", en: "Orbit Drones", premium: true,
    es_d: "Dos drones que giran a tu alrededor, disparan y bloquean balas.", en_d: "Two drones orbit you, shoot and block bullets.",
    stat: (lv) => ({ dmg: 12 + 5 * (lv - 1), rate: 5 + 1 * (lv - 1), n: lv >= 3 ? 3 : 2 }) },
};
export const ARMOR = {
  hull: { es: "Casco", en: "Hull", es_d: "+1 de vida por nivel.", en_d: "+1 life per level.", icon: "♥" },
  shield: { es: "Escudo", en: "Shield", es_d: "Escudo al empezar y escudos que duran más.", en_d: "Start shield and longer shields.", icon: "◈" },
  magnet: { es: "Imán", en: "Magnet", es_d: "Atrae monedas desde más lejos.", en_d: "Pull coins from farther away.", icon: "⟁" },
  bombs: { es: "Bombas", en: "Bombs", es_d: "+1 bomba por nivel (limpia la pantalla).", en_d: "+1 bomb per level (clears the screen).", icon: "✹" },
};
export const SKINS = {
  nova: { es: "Nova", en: "Nova", c1: "#5ff0ff", c2: "#ff4fd8", shape: 0 },
  viper: { es: "Víbora", en: "Viper", c1: "#7dff6b", c2: "#ffd84d", shape: 1 },
  aurora: { es: "Aurora", en: "Aurora", c1: "#ff9de6", c2: "#8fa8ff", shape: 2, premium: true },
  phantom: { es: "Fantasma", en: "Phantom", c1: "#cfd6ff", c2: "#7b4dff", shape: 3, premium: true },
  solar: { es: "Rey Solar", en: "Solar King", c1: "#ffd84d", c2: "#ff5a2a", shape: 4, premium: true },
};

/* Enemigos base (hp se multiplica por la dificultad del nivel) */
export const ENEMIES = {
  dart: { hp: 18, r: 15, speed: 230, coin: 1, score: 50, color: "#ff4f8b" },
  weaver: { hp: 30, r: 17, speed: 140, coin: 1, score: 80, color: "#ffd84d" },
  gunner: { hp: 70, r: 22, speed: 120, coin: 3, score: 150, color: "#5ff0ff" },
  diver: { hp: 26, r: 16, speed: 420, coin: 2, score: 110, color: "#ff8a3d" },
  tank: { hp: 260, r: 34, speed: 55, coin: 10, score: 500, color: "#b98cff" },
  splitter: { hp: 60, r: 24, speed: 110, coin: 3, score: 160, color: "#7dff6b" },
  mine: { hp: 45, r: 18, speed: 70, coin: 2, score: 120, color: "#ff5a7a" },
  rock: { hp: 90, r: 30, speed: 120, coin: 3, score: 90, color: "#9aa6c8" },
};
export const BOSSES = {
  prism: { hp: 5200, es: "GUARDIÁN PRISMA", en: "PRISM WARDEN", color: "#c46bff", c2: "#5ff0ff" },
  glacier: { hp: 12000, es: "REINA GLACIAR", en: "GLACIER QUEEN", color: "#5ff0ff", c2: "#ffffff" },
  magma: { hp: 22000, es: "TITÁN MAGMA", en: "MAGMA TITAN", color: "#ff8a3d", c2: "#ffd84d" },
  void: { hp: 38000, es: "NÚCLEO DEL VACÍO", en: "VOID HEART", color: "#4dffb0", c2: "#b98cff" },
};
export const difficulty = (lvl) => (lvl <= 0 ? 1 : 1 + 0.36 * (lvl - 1) + 0.02 * (lvl - 1) * (lvl - 1));

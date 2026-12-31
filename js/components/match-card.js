
/* ==========================================================
   TRIVIAS WRESTLING — MATCH CARD
   PC 16:9 | MOBILE 4:5
   ========================================================== */

import { wrestlers } from "../luchadores.js";
import { teams } from "../equipos.js";
import { players } from "../../data/jugadores.js";

import AAA from "../../data/campeonatos/AAA-megacampeonato.json" with { type: "json" };
import NXT from "../../data/campeonatos/NXT-championship.json" with { type: "json" };
import USA from "../../data/campeonatos/USA-championship.json" with { type: "json" };
import TAG from "../../data/campeonatos/World-tag-championship.json" with { type: "json" };
import CROWN from "../../data/campeonatos/crown-jewel.json" with { type: "json" };
import IC from "../../data/campeonatos/intercontinental.json" with { type: "json" };
import SPEED from "../../data/campeonatos/speed.json" with { type: "json" };
import WWE from "../../data/campeonatos/undisputed-wwe.json" with { type: "json" };
import WHC from "../../data/campeonatos/world-heavyweight.json" with { type: "json" };

/* ==========================================================
   CONFIGURACIÓN
   ========================================================== */

const CONFIG = {
  fallbackImage: "images/renders/Vacante.webp",

  routes: {
    wrestler: "records.html",
    player: "records.html",
    team: "teams.html"
  }
};

const SIDE_KEYS = [
  "sideA", "sideB", "sideC", "sideD",
  "sideE", "sideF", "sideG", "sideH"
];

const arr = value => Array.isArray(value) ? value : [];

const esc = value => String(value ?? "").replace(/[&<>"']/g, char => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;"
}[char]));

const norm = value => String(value ?? "")
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .toLowerCase()
  .replace(/[^a-z0-9]/g, "");

const cssUrl = value => value
  ? `url("${String(value).replace(/["\\\n\r]/g, "")}")`
  : "none";

/* ==========================================================
   MARCAS Y COLORES
   ========================================================== */

const BRAND_THEMES = {
  RAW: {
    accent: "#d62828",
    dark: "#111111",
    label: "RAW"
  },

  SMACKDOWN: {
    accent: "#287bd1",
    dark: "#10151e",
    label: "SMACKDOWN"
  },

  NXT: {
    accent: "#c4c8ce",
    dark: "#111111",
    label: "NXT"
  },

  SPEED: {
    accent: "#25c9b5",
    dark: "#071b1a",
    label: "SPEED"
  },

  AAA: {
    accent: "#d9b65c",
    dark: "#15110a",
    label: "AAA"
  },

  AEW: {
    accent: "#eeeeee",
    dark: "#111111",
    label: "AEW"
  },

  TNA: {
    accent: "#d7d7d7",
    dark: "#111111",
    label: "TNA"
  },

  PLE: {
    accent: "#e5c66f",
    dark: "#111111",
    label: "PLE"
  },

  DEFAULT: {
    accent: "#d0d0d0",
    dark: "#111111",
    label: "EVENT"
  }
};

/* ==========================================================
   FONDOS, OVERLAYS Y LOGOS
   ========================================================== */

const BRAND_ERAS = {
  RAW: [
    {
      from: "01/01/2023",
      to: "07/06/2025",

      backgroundDesktop: "images/RAW_2023.jpg",
      backgroundMobile: "images/RAW_2023.jpg",

      positionDesktop: "center center",
      positionMobile: "center center",

      sizeDesktop: "cover",
      sizeMobile: "cover",

      overlayDesktop: "images/RAW_2023_overlay.png",
      overlayMobile: "images/RAW_2023_overlay.png",

      logo: "",
      overlayIncludesLogo: true
    }
  ],

  SMACKDOWN: [],
  NXT: [],
  SPEED: [],
  AAA: [],
  AEW: [],
  TNA: [],
  PLE: []
};

/* ==========================================================
   FECHAS
   ========================================================== */

function dateValue(value) {
  if (!value) return 0;

  const raw = String(value).trim();

  let day;
  let month;
  let year;

  if (/^\d{2}\/\d{2}\/\d{4}$/.test(raw)) {
    [day, month, year] = raw.split("/").map(Number);

  } else if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    [year, month, day] = raw.split("-").map(Number);

  } else {
    const parsed = new Date(raw);

    return Number.isNaN(parsed.getTime())
      ? 0
      : parsed.getTime();
  }

  const date = new Date(Date.UTC(year, month - 1, day));

  const valid =
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day;

  return valid ? date.getTime() : 0;
}

function dateIncludes(from, to, date) {
  const current = dateValue(date);

  if (!current) return false;

  const start = from ? dateValue(from) : 0;
  const end = to ? dateValue(to) : Infinity;

  if (from && !start) return false;
  if (to && !end) return false;

  return current >= start && current <= end;
}

/*
  CAMPEONATOS:

  El inicio del reinado se excluye.
  El final del reinado se incluye.

  Ejemplo:
  startDate: 19/03/2023
  endDate:   12/06/2023

  19/03 -> NO campeón
  20/03 -> SÍ campeón
  12/06 -> SÍ campeón
  13/06 -> NO campeón
*/

function dateIncludesAfterStart(from, to, date) {
  const current = dateValue(date);

  if (!current) return false;

  const start = from ? dateValue(from) : 0;
  const end = to ? dateValue(to) : Infinity;

  if (from && !start) return false;
  if (to && !end) return false;

  return current > start && current <= end;
}

function formatDate(value) {
  if (!value) return "FECHA NO REGISTRADA";

  const raw = String(value).trim();

  let date;

  if (/^\d{2}\/\d{2}\/\d{4}$/.test(raw)) {
    const [d, m, y] = raw.split("/").map(Number);
    date = new Date(Date.UTC(y, m - 1, d));

  } else if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    date = new Date(`${raw}T00:00:00Z`);

  } else {
    date = new Date(raw);
  }

  if (Number.isNaN(date.getTime())) return raw;

  return new Intl.DateTimeFormat("es-AR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    timeZone: "UTC"
  }).format(date).toUpperCase();
}

/* ==========================================================
   IDENTIDAD DEL EVENTO
   ========================================================== */

function identityFor(event = {}) {
  const rawBrand = String(
    event.brand || event.promotion || "DEFAULT"
  ).toUpperCase();

  const isPLE =
    String(event.category || "").toLowerCase() === "ple" ||
    String(event.type || "").toUpperCase() === "PLE" ||
    event.isPLE === true;

  const brand = isPLE ? "PLE" : rawBrand;

  const theme =
    BRAND_THEMES[brand] || BRAND_THEMES.DEFAULT;

  const era = arr(BRAND_ERAS[brand]).find(item =>
    dateIncludes(item.from, item.to, event.date)
  );

  const desktop =
    event.cardBackground ||
    event.background ||
    era?.backgroundDesktop ||
    "";

  const mobile =
    event.cardBackgroundMobile ||
    event.backgroundMobile ||
    era?.backgroundMobile ||
    desktop;

  const overlayDesktop =
    event.cardOverlayDesktop ||
    era?.overlayDesktop ||
    "";

  const overlayMobile =
    event.cardOverlayMobile ||
    era?.overlayMobile ||
    overlayDesktop;

  return {
    brand,
    theme,

    desktop,
    mobile,

    overlayDesktop,
    overlayMobile,

    logo:
      event.cardLogo ||
      event.showLogo ||
      era?.logo ||
      "",

    overlayIncludesLogo:
      event.overlayIncludesLogo ??
      era?.overlayIncludesLogo ??
      false,

    positionDesktop:
      event.backgroundPositionDesktop ||
      era?.positionDesktop ||
      "center center",

    positionMobile:
      event.backgroundPositionMobile ||
      era?.positionMobile ||
      "center center",

    sizeDesktop:
      event.backgroundSizeDesktop ||
      era?.sizeDesktop ||
      "cover",

    sizeMobile:
      event.backgroundSizeMobile ||
      era?.sizeMobile ||
      "cover"
  };
}

/* ==========================================================
   PARTICIPANTES
   ========================================================== */

function normalizePerson(item, side = "") {
  if (typeof item === "string" || typeof item === "number") {
    return {
      name: String(item),
      side
    };
  }

  if (!item || typeof item !== "object") {
    return {
      name: "",
      side
    };
  }

  return {
    ...item,

    name:
      item.name ||
      item.wrestlerName ||
      item.displayName ||
      item.wrestlerId ||
      "",

    side: item.side || side
  };
}

/* ==========================================================
   NORMALIZACIÓN DE COMBATES
   ========================================================== */

export function normalizeMatchData(raw) {
  if (Array.isArray(raw)) {
    const metadata =
      raw[4] && typeof raw[4] === "object"
        ? raw[4]
        : {};

    if (Array.isArray(raw[0]) && Array.isArray(raw[1])) {
      return {
        ...metadata,

        type: metadata.type || "TAG TEAM",

        sideA: raw[0],
        sideB: raw[1],

        scores: [raw[2], raw[3]]
      };
    }

    return {
      ...metadata,

      type: metadata.type || metadata.format || "SINGLES",

      wrestler1: raw[0],
      wrestler2: raw[1],

      score1: raw[2],
      score2: raw[3]
    };
  }

  const match =
    raw && typeof raw === "object"
      ? raw
      : {};

  const hasExplicitSides = SIDE_KEYS.some(key =>
    Array.isArray(match[key])
  );

  if (hasExplicitSides) {
    const participants = [];

    SIDE_KEYS.forEach(key => {
      if (!Array.isArray(match[key])) return;

      const side = key.replace("side", "");

      match[key].forEach(item => {
        participants.push(normalizePerson(item, side));
      });
    });

    return {
      ...match,
      participants
    };
  }

  if (
    Array.isArray(match.team1) ||
    Array.isArray(match.team2)
  ) {
    return {
      ...match,

      sideA: arr(match.team1),
      sideB: arr(match.team2),

      participants: [
        ...arr(match.team1).map(item =>
          normalizePerson(item, "A")
        ),

        ...arr(match.team2).map(item =>
          normalizePerson(item, "B")
        )
      ]
    };
  }

  if (match.wrestler1 || match.wrestler2) {
    return {
      ...match,

      participants: [
        normalizePerson({
          name: match.wrestler1,
          wrestlerId: match.wrestler1Id
        }, "A"),

        normalizePerson({
          name: match.wrestler2,
          wrestlerId: match.wrestler2Id
        }, "B")
      ]
    };
  }

  return {
    ...match,

    participants: arr(match.participants).map((item, index) => {
      const participant = normalizePerson(item);

      return {
        ...participant,

        score:
          participant.score ??
          arr(match.scores)[index]
      };
    })
  };
}

/* ==========================================================
   LUCHADORES Y RENDERS HISTÓRICOS
   ========================================================== */

function findWrestler(id, name) {
  const keys = [
    norm(id),
    norm(name)
  ].filter(Boolean);

  return wrestlers.find(w =>
    [w.id, w.name, w.nickname].some(value =>
      keys.includes(norm(value))
    )
  ) || null;
}

/* ==========================================================
   CAMPEONATOS
   ========================================================== */

const CHAMPIONSHIPS = [
  AAA,
  NXT,
  USA,
  TAG,
  CROWN,
  IC,
  SPEED,
  WWE,
  WHC
].filter(Boolean);

/*
  Busca el render de campeón correspondiente a una fecha.

  REGLA:
  - startDate: día de la victoria, todavía render anterior.
  - Día siguiente: comienza el render de campeón.
  - endDate: último día con render de campeón.
  - Día siguiente: deja de mostrar el render de campeón.

  Formato individual:
  {
    champion: "Bryan Danielson",
    startDate: "19/03/2023",
    endDate: "12/06/2023",
    image: "images/..."
  }

  Formato compartido:
  {
    champions: [
      {
        id: "wrestler-id",
        image: "images/..."
      }
    ]
  }
*/

function championPresentation(wrestler, date) {
  if (!wrestler || !date) return null;

  const keys = [
    wrestler.id,
    wrestler.name,
    wrestler.nickname
  ].map(norm).filter(Boolean);

  for (const championship of CHAMPIONSHIPS) {
    for (const reign of arr(championship.reigns)) {
      if (!reign || typeof reign !== "object") continue;

      /*
        El reinado individual empieza a contar desde
        el día siguiente a startDate.
      */

      if (
        !dateIncludesAfterStart(
          reign.startDate,
          reign.endDate,
          date
        )
      ) {
        continue;
      }

      /* ------------------------------------------
         REINADOS COMPARTIDOS / TAG TEAM / FREEBIRD
         ------------------------------------------ */

      const members = arr(reign.champions);

      const member = members.find(item => {
        const isObject =
          item && typeof item === "object";

        const id = isObject
          ? item.id ||
            item.wrestlerId ||
            item.name
          : item;

        const from =
          isObject && item.from !== undefined
            ? item.from
            : reign.startDate;

        const to =
          isObject && item.to !== undefined
            ? item.to
            : reign.endDate;

        return (
          keys.includes(norm(id)) &&
          dateIncludesAfterStart(from, to, date)
        );
      });

      if (member && typeof member === "object" && member.image) {
        return {
          name: wrestler.name,
          image: member.image,
          isChampion: true
        };
      }

      /* ------------------------------------------
         REINADOS INDIVIDUALES
         ------------------------------------------ */

      if (
        keys.includes(norm(reign.champion)) &&
        reign.image
      ) {
        return {
          name: wrestler.name,
          image: reign.image,
          isChampion: true
        };
      }
    }
  }

  return null;
}

/* ==========================================================
   PRESENTACIÓN HISTÓRICA DEL LUCHADOR
   ========================================================== */

export function wrestlerPresentation(wrestler, date) {
  if (!wrestler) {
    return {
      name: "",
      image: CONFIG.fallbackImage
    };
  }

  /* 1. PRIORIDAD: RENDER DE CAMPEÓN */

  const champion = championPresentation(wrestler, date);

  if (champion) return champion;

  /* 2. ALTEREGOS */

  const alternate = arr(wrestler.alteregos).find(item =>
    item.image &&
    dateIncludes(item.from, item.to, date)
  );

  if (alternate) {
    return {
      name: alternate.name || wrestler.name,
      image: alternate.image
    };
  }

  /* 3. TIMELINE HISTÓRICO */

  const timeline = arr(wrestler.timeline);

  const historical = timeline.find(item =>
    item.image &&
    dateIncludes(item.from, item.to, date)
  );

  if (historical) {
    return {
      name: wrestler.name,
      image: historical.image
    };
  }

  /* 4. RENDER ACTUAL COMO RESPALDO */

  const current = [...timeline].reverse().find(item =>
    item.image && item.to == null
  );

  const latest = [...timeline].reverse().find(item =>
    item.image
  );

  return {
    name: wrestler.name,

    image:
      current?.image ||
      latest?.image ||
      CONFIG.fallbackImage
  };
}

function historicalRender(wrestler, date) {
  return wrestlerPresentation(wrestler, date).image;
}

/* ==========================================================
   JUGADORES DE ESA NOCHE
   ========================================================== */

function findPlayerByWrestler(wrestler, date, interpreterId) {
  if (interpreterId) {
    const explicit = players.find(p =>
      norm(p.id) === norm(interpreterId) ||
      norm(p.name) === norm(interpreterId)
    );

    if (explicit) return explicit;
  }

  if (!wrestler) return null;

  const keys = [
    wrestler.id,
    wrestler.name
  ].map(norm).filter(Boolean);

  for (const player of players) {
    const assignment = arr(player.wrestlers).find(item =>
      keys.includes(norm(item.id)) &&
      dateIncludes(item.from, item.to, date)
    );

    if (assignment) return player;
  }

  return null;
}

/* ==========================================================
   LINKS
   ========================================================== */

function profileLink(type, id, label, className = "") {
  const route = CONFIG.routes[type];

  if (!route || !id) return esc(label);

  const params = new URLSearchParams();

  if (type === "wrestler") {
    params.set("category", "wrestlers");
  }

  if (type === "player") {
    params.set("category", "players");
  }

  params.set("id", id);

  return `
    <a
      class="${className}"
      href="${route}?${params.toString()}"
      title="Ver ficha de ${esc(label)}"
    >
      ${esc(label)}
    </a>
  `;
}

function championshipLink(name) {
  const label = String(name || "").trim();

  if (!label) return "";

  return `
    <a
      class="tw-match-card__championship-link"
      href="championships.html?name=${encodeURIComponent(label)}"
      title="Ver ficha de ${esc(label)}"
    >
      ${esc(label)} ↗
    </a>
  `;
}

/* ==========================================================
   EQUIPOS Y STABLES — RECONOCIMIENTO HISTÓRICO
   ========================================================== */

function activeTeamMembers(team, date) {
  if (!team || !date) return [];

  if (team.type === "tag") {
    if (!dateIncludes(team.from, team.to, date)) {
      return [];
    }

    return arr(team.id).map(member => ({
      id: typeof member === "object"
        ? member.id || member.name
        : member
    }));
  }

  const period = arr(team.timeline).find(item =>
    dateIncludes(item.from, item.to, date)
  );

  if (!period) return [];

  return arr(period.members)
    .filter(member =>
      dateIncludes(member.from, member.to, date)
    )
    .map(member => ({
      id: typeof member === "object"
        ? member.id || member.name
        : member
    }));
}

function teamByMembers(members, date) {
  const keys = arr(members)
    .map(p => norm(p.wrestlerId || p.name))
    .filter(Boolean);

  if (!keys.length || !date) return null;

  const candidates = teams
    .map(team => {
      const active = activeTeamMembers(team, date)
        .map(member => norm(member.id))
        .filter(Boolean);

      if (!active.length) return null;

      const exact =
        active.length === keys.length &&
        keys.every(key => active.includes(key));

      const subset =
        team.type === "stable" &&
        keys.length >= 2 &&
        keys.every(key => active.includes(key));

      if (!exact && !subset) return null;

      return {
        team,
        exact,
        rosterSize: active.length
      };
    })
    .filter(Boolean)
    .sort((a, b) =>
      Number(b.exact) - Number(a.exact) ||
      a.rosterSize - b.rosterSize
    );

  return candidates[0]?.team || null;
}

function teamById(id) {
  const key = norm(id);

  if (!key) return null;

  return teams.find(team =>
    norm(team.name) === key ||
    (
      !Array.isArray(team.id) &&
      norm(team.id) === key
    )
  ) || null;
}

/* ==========================================================
   LADOS DEL COMBATE
   ========================================================== */

function getSides(match, date = match.date || "") {
  const participants = arr(match.participants);

  const sides = SIDE_KEYS
    .filter(key => Array.isArray(match[key]))
    .map(key => {
      const letter = key.replace("side", "");

      const members = participants
        .map((participant, index) => ({
          participant,
          index
        }))
        .filter(item =>
          norm(item.participant.side) === norm(letter)
        );

      return {
        key: letter,
        label: match[`${key}Label`] || "",
        members
      };
    })
    .filter(side => side.members.length);

  if (sides.length) {
    return sides.map(side => {
      const team =
        teamById(side.key) ||
        teamById(match[`side${side.key}Team`]) ||
        teamByMembers(
          side.members.map(item => item.participant),
          date
        );

      return {
        ...side,
        team,

        label:
          team?.name ||
          side.label ||
          side.members
            .map(item => item.participant.name)
            .filter(Boolean)
            .join(" & ")
      };
    });
  }

  const groups = new Map();

  participants.forEach((participant, index) => {
    const key = participant.side || participant.teamId;

    if (!key) return;

    if (!groups.has(String(key))) {
      groups.set(String(key), []);
    }

    groups.get(String(key)).push({
      participant,
      index
    });
  });

  if (groups.size >= 2) {
    return [...groups.entries()].map(([key, members]) => {
      const team =
        teamById(key) ||
        teamByMembers(
          members.map(item => item.participant),
          date
        );

      return {
        key,
        team,

        label:
          team?.name ||
          members.map(item => item.participant.name).join(" & "),

        members
      };
    });
  }

  if (participants.length === 2) {
    return participants.map((participant, index) => ({
      key: index === 0 ? "A" : "B",
      label: participant.name,

      members: [{
        participant,
        index
      }],

      team: null
    }));
  }

  const type = norm(match.type || match.format);

  if (
    !type.includes("tagteam") &&
    !type.includes("handicap") &&
    !type.includes("team")
  ) {
    return participants.map((participant, index) => ({
      key: String.fromCharCode(65 + index),
      label: participant.name,

      members: [{
        participant,
        index
      }],

      team: null
    }));
  }

  return [];
}

/* ==========================================================
   FORMATOS
   ========================================================== */

const TYPE_LABELS = {
  singles: "ONE ON ONE",
  team: "TAG TEAM",
  handicap: "HANDICAP MATCH",

  "triple-threat": "TRIPLE THREAT",
  "fatal-four-way": "FATAL 4-WAY",
  "five-way": "FIVE WAY",
  "six-way": "SIX WAY",
  "seven-way": "SEVEN WAY",
  "eight-way": "EIGHT WAY",
  "multi-way": "MULTI-PERSON MATCH",

  ladder: "LADDER MATCH",
  "multi-ladder": "LADDER MATCH",

  "elimination-chamber": "ELIMINATION CHAMBER",
  "tag-team-chamber": "TAG TEAM ELIMINATION CHAMBER",

  "battle-royal": "BATTLE ROYAL",
  "royal-rumble": "ROYAL RUMBLE",

  unknown: "MATCH"
};

export function inferMatchType(raw = {}, eventDate = "") {
  const match = normalizeMatchData(raw);

  const participants = arr(match.participants);

  const date = eventDate || match.date || "";

  const sides = getSides(match, date);

  const description = norm([
    match.type,
    match.format,
    match.stipulation,
    match.match
  ].filter(Boolean).join(" "));

  if (description.includes("royalrumble")) {
    return "royal-rumble";
  }

  if (description.includes("battleroyal")) {
    return "battle-royal";
  }

  if (description.includes("eliminationchamber")) {
    return description.includes("tagteam")
      ? "tag-team-chamber"
      : "elimination-chamber";
  }

  if (description.includes("ladder")) {
    return participants.length > 2
      ? "multi-ladder"
      : "ladder";
  }

  if (sides.length >= 3) {
    const labels = {
      3: "triple-threat",
      4: "fatal-four-way",
      5: "five-way",
      6: "six-way",
      7: "seven-way",
      8: "eight-way"
    };

    return labels[sides.length] || "multi-way";
  }

  if (description.includes("handicap")) {
    return "handicap";
  }

  if (
    description.includes("tagteam") ||
    description.includes("trios") ||
    description.includes("tag") ||
    description === "team"
  ) {
    return "team";
  }

  if (sides.length === 2) {
    const countA = sides[0].members.length;
    const countB = sides[1].members.length;

    if (countA !== countB) return "handicap";
    if (countA === 1) return "singles";

    return "team";
  }

  if (participants.length === 2) return "singles";
  if (participants.length === 3) return "triple-threat";
  if (participants.length === 4) return "fatal-four-way";
  if (participants.length === 5) return "five-way";
  if (participants.length === 6) return "six-way";
  if (participants.length === 7) return "seven-way";

  return participants.length > 7
    ? "multi-way"
    : "unknown";
}

/* ==========================================================
   PARTICIPANTES VISUALES
   ========================================================== */

function participantMarkup(participant, index, total, date) {
  const wrestler = findWrestler(
    participant.wrestlerId,
    participant.name
  );

  const presentation = wrestlerPresentation(wrestler, date);

  const name =
    presentation.name ||
    participant.name ||
    participant.wrestlerName ||
    participant.wrestlerId ||
    "SUPERSTAR";

  const image = presentation.image;

  return `
    <article
      class="tw-match-person"
      style="--person-index:${index};--person-total:${total}"
    >
      <div class="tw-match-person__portrait">
        <img
          src="${esc(image)}"
          alt="${esc(name)}"
          loading="lazy"
          onerror="this.onerror=null;this.src='${esc(CONFIG.fallbackImage)}'"
        >
      </div>
    </article>
  `;
}

/* ==========================================================
   ROYAL RUMBLE — GANADOR + PARTICIPANTES
   ========================================================== */

function royalRumbleMarkup(match, participants, date) {
  const rawWinner = match.winner;

  const winnerName = typeof rawWinner === "object"
    ? normalizePerson(rawWinner).name
    : String(rawWinner ?? "");

  const winnerId = typeof rawWinner === "object"
    ? rawWinner.wrestlerId || rawWinner.id || ""
    : "";

  const winnerIndex = participants.findIndex(participant =>
    norm(participant.name) === norm(winnerName) ||
    (
      winnerId &&
      norm(participant.wrestlerId) === norm(winnerId)
    )
  );

  const winnerParticipant =
    winnerIndex >= 0
      ? participants[winnerIndex]
      : null;

  const winner = findWrestler(
    winnerParticipant?.wrestlerId || winnerId,
    winnerParticipant?.name || winnerName
  );

  const winnerPresentation =
    wrestlerPresentation(winner, date);

  const winnerDisplayName =
    winnerPresentation.name ||
    winnerParticipant?.name ||
    winnerName ||
    "WINNER";

  const winnerImage = winnerPresentation.image;

  const remaining = participants.filter((participant, index) =>
    index !== winnerIndex
  );

  const rows = [
    remaining.slice(0, 9),
    remaining.slice(9, 19),
    remaining.slice(19)
  ];

  return `
    <div class="tw-rumble-winner">
      <img
        src="${esc(winnerImage)}"
        alt="${esc(winnerDisplayName)}"
        loading="lazy"
        onerror="this.onerror=null;this.src='${esc(CONFIG.fallbackImage)}'"
      >

      <span>WINNER</span>
      <strong>${esc(winnerDisplayName)}</strong>
    </div>

    <div class="tw-rumble-participants">
      ${rows.map((row, rowIndex) => `
        <div class="tw-rumble-row ${rowIndex === 0 ? "tw-rumble-row--top" : ""}">
          ${row.map(participant => {
            const wrestler = findWrestler(
              participant.wrestlerId,
              participant.name
            );

            const presentation =
              wrestlerPresentation(wrestler, date);

            const name =
              presentation.name ||
              participant.name ||
              "SUPERSTAR";

            const image = presentation.image;

            return `
              <div
                class="tw-rumble-person"
                title="${esc(name)}"
              >
                <img
                  src="${esc(image)}"
                  alt="${esc(name)}"
                  loading="lazy"
                  onerror="this.onerror=null;this.src='${esc(CONFIG.fallbackImage)}'"
                >
              </div>
            `;
          }).join("")}
        </div>
      `).join("")}
    </div>
  `;
}

/* ==========================================================
   MARCADORES
   ========================================================== */

function scoreValues(match, sides) {
  const scores = Array.isArray(match.scores)
    ? match.scores
    : Array.isArray(match.sideScores)
      ? match.sideScores
      : null;

  if (scores) return scores;

  if (
    match.score1 !== undefined ||
    match.score2 !== undefined
  ) {
    return [
      match.score1,
      match.score2
    ];
  }

  if (
    sides.length &&
    sides.every(side =>
      side.score !== undefined &&
      side.score !== null
    )
  ) {
    return sides.map(side => side.score);
  }

  return [];
}

/* ==========================================================
   PLACAS DE NOMBRES Y MARCADOR
   ========================================================== */

function nameplatesMarkup(match, participants, type, sides, date) {
  if (
    type === "battle-royal" ||
    type === "royal-rumble"
  ) {
    return "";
  }

  const scores = scoreValues(match, sides);

  const hasScores =
    scores.length > 0 &&
    scores.some(value =>
      value !== undefined && value !== null
    );

  const scoreMarkup = hasScores
    ? `
      <div class="tw-match-nameplate-score">
        ${esc(scores.map(value => value ?? "—").join(" - "))}
      </div>
    `
    : "";

  const displayName = participant => {
    const wrestler = findWrestler(
      participant.wrestlerId,
      participant.name
    );

    return (
      wrestlerPresentation(wrestler, date).name ||
      participant.name ||
      "SUPERSTAR"
    );
  };

  if (sides.length >= 3) {
    return `
      <div
        class="tw-match-nameplates is-multi"
        style="--side-count:${sides.length}"
      >
        ${sides.map(side => `
          <div class="tw-match-nameplate">
            ${esc(
              side.label ||
              side.members.map(item =>
                displayName(item.participant)
              ).join(" & ")
            )}
          </div>
        `).join("")}

        ${scoreMarkup}
      </div>
    `;
  }

  if (
    sides.length === 2 &&
    (type === "team" || type === "handicap")
  ) {
    return `
      <div class="tw-match-nameplates">

        <div class="tw-match-nameplate is-left">
          ${esc(
            sides[0].label ||
            sides[0].members.map(item =>
              displayName(item.participant)
            ).join(" & ")
          )}
        </div>

        ${scoreMarkup}

        <div class="tw-match-nameplate is-right">
          ${esc(
            sides[1].label ||
            sides[1].members.map(item =>
              displayName(item.participant)
            ).join(" & ")
          )}
        </div>

      </div>
    `;
  }

  const names = participants
    .slice(0, 2)
    .map(displayName);

  if (names.length < 2) return "";

  return `
    <div class="tw-match-nameplates">

      <div class="tw-match-nameplate is-left">
        ${esc(names[0])}
      </div>

      ${scoreMarkup}

      <div class="tw-match-nameplate is-right">
        ${esc(names[1])}
      </div>

    </div>
  `;
}

/* ==========================================================
   LOGO Y OVERLAY
   ========================================================== */

function logoMarkup(identity) {
  if (!identity.logo) return "";

  return `
    <div class="tw-match-brand-logo-wrap">
      <img
        class="tw-match-brand-logo"
        src="${esc(identity.logo)}"
        alt="${esc(identity.theme.label)}"
        loading="lazy"
      >
    </div>
  `;
}

function overlayMarkup(identity) {
  if (
    !identity.overlayDesktop &&
    !identity.overlayMobile
  ) {
    return "";
  }

  return `
    <picture class="tw-match-overlay">

      ${identity.overlayMobile ? `
        <source
          media="(max-width:700px)"
          srcset="${esc(identity.overlayMobile)}"
        >
      ` : ""}

      <img
        src="${esc(identity.overlayDesktop || identity.overlayMobile)}"
        alt=""
        aria-hidden="true"
      >

    </picture>
  `;
}

/* ==========================================================
   DETALLES Y VÍNCULOS
   ========================================================== */

function participantDetails(participant, date) {
  const wrestler = findWrestler(
    participant.wrestlerId,
    participant.name
  );

  const name =
    wrestler?.name ||
    participant.name ||
    participant.wrestlerId ||
    "Luchador";

  const player = findPlayerByWrestler(
    wrestler || {
      id: participant.wrestlerId,
      name: participant.name
    },
    date,
    participant.interpreterId
  );

  const wrestlerLink = wrestler
    ? profileLink(
        "wrestler",
        wrestler.id,
        name,
        "tw-profile-link"
      )
    : esc(name);

  const playerLink = player
    ? profileLink(
        "player",
        player.id,
        player.name,
        "tw-profile-link"
      )
    : `<span class="tw-unassigned">SIN ASIGNAR</span>`;

  return `
    <li class="tw-match-details__person">

      <div>
        <span class="tw-detail-label">LUCHADOR</span>
        <strong>${wrestlerLink}</strong>
      </div>

      <div>
        <span class="tw-detail-label">JUGADOR</span>
        ${playerLink}
      </div>

    </li>
  `;
}

/* ==========================================================
   RENDER PRINCIPAL
   ========================================================== */

export function renderMatchCard(rawMatch, event = {}) {
  const match = normalizeMatchData(rawMatch);

  const participants = arr(match.participants);

  const date = match.date || event.date || "";

  const type = inferMatchType(match, date);

  const label = TYPE_LABELS[type] || "MATCH";

  const identity = identityFor({
    ...event,
    date
  });

  const sides = getSides(match, date);

  const isTeam =
    type === "team" &&
    sides.length === 2;

  const isHandicap =
    type === "handicap" &&
    sides.length === 2;

  const isRumble = type === "royal-rumble";

  const isMulti =
    participants.length >= 3 &&
    !isTeam &&
    !isRumble;

  const backgroundStyle = [
    `--mc-bg-desktop:${cssUrl(identity.desktop)}`,
    `--mc-bg-mobile:${cssUrl(identity.mobile)}`,

    `--mc-bg-position-desktop:${identity.positionDesktop}`,
    `--mc-bg-position-mobile:${identity.positionMobile}`,

    `--mc-bg-size-desktop:${identity.sizeDesktop}`,
    `--mc-bg-size-mobile:${identity.sizeMobile}`,

    `--mc-accent:${identity.theme.accent}`,
    `--mc-dark:${identity.theme.dark}`
  ].join(";");

  const championship =
    match.championship ||
    match.championshipName ||
    "";

  const stipulation =
    match.stipulation ||
    match.match ||
    "";

  const people = isRumble
    ? royalRumbleMarkup(match, participants, date)
    : participants.map((participant, index) =>
        participantMarkup(
          participant,
          index,
          participants.length,
          date
        )
      ).join("");

  const teamLabels = isTeam
    ? sides.map((side, index) => `
        ${side.team ? `
          <span
            class="tw-match-team-label"
            style="--team-index:${index}"
          >
            ${profileLink(
              "team",
              side.team.id || side.team.name,
              side.label,
              "tw-profile-link"
            )}
          </span>
        ` : ""}
      `).join("")
    : "";

  const details = participants
    .map(participant =>
      participantDetails(participant, date)
    )
    .join("");

  const nameplates = nameplatesMarkup(
    match,
    participants,
    type,
    sides,
    date
  );

  return `
    <article
      class="
        tw-match-card
        is-${type}
        ${isMulti ? "is-multi-participant" : ""}
        ${isTeam ? "is-tag-team" : ""}
        ${isHandicap ? "is-handicap" : ""}
        ${isRumble ? "is-royal-rumble" : ""}
      "
      data-match-type="${esc(type)}"
      data-brand="${esc(identity.brand)}"
      data-participant-count="${participants.length}"
      data-side-count="${sides.length}"
      style="${backgroundStyle}"
    >

      <div class="tw-match-card__visual">

        <header class="tw-match-card__header">

          <div class="tw-match-card__heading">

            <span class="tw-match-card__eyebrow">
              ${esc(match.position || label)}
            </span>

            <span class="tw-match-card__format">
              ${esc(label)}
            </span>

          </div>

          <time>${esc(formatDate(date))}</time>

        </header>

        ${championship ? `
          <div class="tw-match-card__championship">
            ${championshipLink(championship)}
          </div>
        ` : ""}

        <div class="tw-match-card__participants">
          ${people}
          ${teamLabels}
        </div>

        ${overlayMarkup(identity)}

        ${!identity.overlayIncludesLogo
          ? logoMarkup(identity)
          : ""}

        ${nameplates}

      </div>

      <footer class="tw-match-card__footer">

        <span>
          ${esc(event.name || event.title || "EVENTO")}
        </span>

        <span>
          ${esc(stipulation || identity.theme.label)}
        </span>

      </footer>

      <details class="tw-match-details">

        <summary>
          <span>DETALLES DEL COMBATE</span>
          <span class="tw-match-details__arrow">⌄</span>
        </summary>

        <div class="tw-match-details__content">

          <p>
            <strong>Formato:</strong> ${esc(label)}
          </p>

          <p>
            <strong>Fecha:</strong> ${esc(formatDate(date))}
          </p>

          <p>
            <strong>Participantes:</strong> ${participants.length}
          </p>

          <p>
            <strong>Lados:</strong> ${sides.length}
          </p>

          ${stipulation ? `
            <p>
              <strong>Estipulación:</strong>
              ${esc(stipulation)}
            </p>
          ` : ""}

          ${championship ? `
            <p>
              <strong>Campeonato:</strong>
              ${championshipLink(championship)}
            </p>
          ` : ""}

          <h5>PARTICIPANTES Y JUGADORES</h5>

          <ul class="tw-match-details__list">
            ${details}
          </ul>

        </div>

      </details>

    </article>
  `;
}

/* ==========================================================
   COMPATIBILIDAD GLOBAL
   ========================================================== */

if (typeof window !== "undefined") {
  window.TriviasMatchCard = {
    renderMatchCard,
    normalizeMatchData,
    inferMatchType,
    wrestlerPresentation
  };
}

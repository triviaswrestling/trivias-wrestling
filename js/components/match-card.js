
/* ==========================================================
   TRIVIAS WRESTLING — MATCH CARD UNIVERSAL
   SINGLES · TAG TEAM · MULTIWAY · RUMBLE · CHAMBER
   Compatible con objetos y arrays JSON
   ========================================================== */

import { wrestlers } from "../luchadores.js";
import { teams } from "../equipos.js";
import { players } from "../../data/jugadores.js";

const esc = value => String(value ?? "").replace(/[&<>"']/g, char => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;"
})[char]);

const normalize = value => String(value ?? "")
  .toLowerCase()
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .replace(/[^a-z0-9]/g, "");

const asArray = value => Array.isArray(value) ? value : [];

/* ----------------------------------------------------------
   FECHAS
   ---------------------------------------------------------- */

function formatDate(value) {
  if (!value) return "FECHA NO REGISTRADA";

  const raw = String(value).trim();
  let date;

  if (/^\d{2}\/\d{2}\/\d{4}$/.test(raw)) {
    const [day, month, year] = raw.split("/").map(Number);
    date = new Date(Date.UTC(year, month - 1, day));
  } else if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    date = new Date(`${raw}T00:00:00Z`);
  } else {
    date = new Date(raw);
  }

  if (Number.isNaN(date.getTime())) return raw;

  return new Intl.DateTimeFormat("es-AR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC"
  }).format(date).toUpperCase();
}

/* ----------------------------------------------------------
   CONVERSIÓN DE FORMATOS JSON
   ---------------------------------------------------------- */

export function normalizeMatchData(raw) {
  // Formato array:
  // ["AJ Styles","Damian Priest",3,2,{championship:"..."}]
  if (Array.isArray(raw)) {
    const metadata = raw[4] && typeof raw[4] === "object"
      ? raw[4]
      : {};

    return {
      ...metadata,
      type: "SINGLES",
      participants: [
        { name: raw[0], score: raw[2], side: "side-a" },
        { name: raw[1], score: raw[3], side: "side-b" }
      ],
      sideScores: [raw[2], raw[3]]
    };
  }

  const match = raw && typeof raw === "object" ? raw : {};

  // Formato TAG TEAM:
  // team1: ["Luchador A", "Luchador B"]
  // team2: ["Luchador C", "Luchador D"]
  if (Array.isArray(match.team1) || Array.isArray(match.team2)) {
    const team1 = asArray(match.team1);
    const team2 = asArray(match.team2);

    return {
      ...match,
      type: match.type || "TAG TEAM",
      participants: [
        ...team1.map(item => ({
          name: typeof item === "string" ? item : item.name,
          wrestlerId: typeof item === "object" ? item.id : undefined,
          side: "side-a"
        })),
        ...team2.map(item => ({
          name: typeof item === "string" ? item : item.name,
          wrestlerId: typeof item === "object" ? item.id : undefined,
          side: "side-b"
        }))
      ],
      sideScores: [match.score1, match.score2]
    };
  }

  // Formato FATAL 4-WAY:
  // participants: ["A", "B", "C", "D"]
  // scores: [1, 0, 5, 3]
  if (
    Array.isArray(match.participants) &&
    match.participants.some(item => typeof item === "string")
  ) {
    return {
      ...match,
      participants: match.participants.map((item, index) => ({
        name: typeof item === "string" ? item : item.name,
        wrestlerId: typeof item === "object" ? item.id : undefined,
        score: asArray(match.scores)[index]
      }))
    };
  }

  // Formato SINGLES:
  // wrestler1 / wrestler2
  if (match.wrestler1 || match.wrestler2) {
    return {
      ...match,
      participants: [
        {
          name: match.wrestler1,
          wrestlerId: match.wrestler1Id,
          score: match.score1,
          side: "side-a"
        },
        {
          name: match.wrestler2,
          wrestlerId: match.wrestler2Id,
          score: match.score2,
          side: "side-b"
        }
      ],
      sideScores: [match.score1, match.score2],
      stipulation: match.stipulation || match.match || ""
    };
  }

  // Formato de participantes ya normalizado.
  return {
    ...match,
    participants: asArray(match.participants).map(item =>
      typeof item === "string" ? { name: item } : item
    )
  };
}

/* ----------------------------------------------------------
   BASE DE DATOS
   ---------------------------------------------------------- */

function findWrestler(id, name) {
  const keys = [normalize(id), normalize(name)].filter(Boolean);

  return wrestlers.find(wrestler => {
    const candidates = [
      wrestler.id,
      wrestler.name,
      wrestler.nickname
    ].map(normalize);

    return keys.some(key => candidates.includes(key));
  }) || null;
}

function findPlayer(id) {
  const key = normalize(id);
  if (!key) return null;

  return players.find(player =>
    [player.id, player.name].some(value => normalize(value) === key)
  ) || null;
}

function currentRender(wrestler) {
  if (!wrestler) return "images/renders/Vacante.webp";

  const timeline = asArray(wrestler.timeline);

  const current = [...timeline].reverse().find(item =>
    item && item.to == null && item.image
  );

  if (current) return current.image;

  const latest = [...timeline].reverse().find(item =>
    item && item.image
  );

  if (latest) return latest.image;

  const alteregos = asArray(wrestler.alteregos);

  const alternate =
    [...alteregos].reverse().find(item => item && item.to == null && item.image) ||
    [...alteregos].reverse().find(item => item && item.image);

  return alternate?.image || "images/renders/Vacante.webp";
}

function getTeamName(teamId) {
  const key = normalize(teamId);
  if (!key) return "";

  const team = teams.find(item =>
    normalize(item.name) === key ||
    asArray(item.id).some(id => normalize(id) === key)
  );

  return team?.name || "";
}

/* ----------------------------------------------------------
   TIPO DE COMBATE
   ---------------------------------------------------------- */

const TYPE_LABELS = {
  singles: "ONE ON ONE",
  team: "TAG TEAM",
  "triple-threat": "TRIPLE THREAT",
  "fatal-four-way": "FATAL 4-WAY",
  "five-way": "FIVE WAY",
  "six-way": "SIX WAY",
  "seven-way": "SEVEN WAY",
  "multi-way": "MULTI-PERSON MATCH",
  ladder: "LADDER MATCH",
  "multi-ladder": "LADDER MATCH",
  "elimination-chamber": "ELIMINATION CHAMBER",
  "tag-team-chamber": "TAG TEAM ELIMINATION CHAMBER",
  "battle-royal": "BATTLE ROYAL",
  "royal-rumble": "ROYAL RUMBLE",
  unknown: "MATCH"
};

function matchText(match, event) {
  return [
    match.type,
    match.format,
    match.stipulation,
    match.match,
    event?.title,
    event?.name
  ].filter(Boolean).join(" ").toLowerCase();
}

export function inferMatchType(raw = {}, event = {}) {
  const match = normalizeMatchData(raw);
  const text = normalize(matchText(match, event));
  const participants = asArray(match.participants);
  const count = participants.length;
  const explicit = normalize(match.type);

  if (text.includes("royalrumble")) return "royal-rumble";
  if (text.includes("battleroyal")) return "battle-royal";
  if (text.includes("eliminationchamber") && count >= 10) return "tag-team-chamber";
  if (text.includes("eliminationchamber")) return "elimination-chamber";
  if (text.includes("ladder")) return count > 2 ? "multi-ladder" : "ladder";

  if (explicit.includes("tag") || explicit.includes("team") || explicit.includes("trios")) {
    return "team";
  }

  if (count === 2) return "singles";
  if (count === 3) return "triple-threat";
  if (count === 4) return "fatal-four-way";
  if (count === 5) return "five-way";
  if (count === 6) return "six-way";
  if (count === 7) return "seven-way";

  return count > 7 ? "multi-way" : "unknown";
}

/* ----------------------------------------------------------
   DISTRIBUCIÓN DE EQUIPOS
   ---------------------------------------------------------- */

function getSides(match, participants, type) {
  const groups = new Map();

  participants.forEach((participant, index) => {
    const key = participant.side || participant.teamId;
    if (!key) return;

    if (!groups.has(key)) groups.set(key, []);

    groups.get(key).push({ participant, index });
  });

  if (groups.size > 1) {
    return [...groups.entries()].map(([key, members], index) => ({
      key,
      label: getTeamName(key) || `EQUIPO ${index + 1}`,
      members
    }));
  }

  if (type === "team" && participants.length > 2) {
    const half = Math.ceil(participants.length / 2);

    return [
      {
        key: "side-a",
        label: "EQUIPO 1",
        members: participants.slice(0, half).map((participant, index) => ({
          participant,
          index
        }))
      },
      {
        key: "side-b",
        label: "EQUIPO 2",
        members: participants.slice(half).map((participant, index) => ({
          participant,
          index: index + half
        }))
      }
    ];
  }

  return [{
    key: "individual",
    label: "",
    members: participants.map((participant, index) => ({
      participant,
      index
    }))
  }];
}

/* ----------------------------------------------------------
   PARTICIPANTES
   ---------------------------------------------------------- */

function participantMarkup(match, participant, index, total) {
  const wrestler = findWrestler(
    participant.wrestlerId,
    participant.name
  );

  const name =
    wrestler?.name ||
    participant.name ||
    participant.wrestlerName ||
    participant.wrestlerId ||
    "SUPERSTRELLA";

  const image = currentRender(wrestler);
  const player = findPlayer(participant.interpreterId);
  const interpreter = player?.name || participant.interpreterId || "";

  return `
    <article class="tw-match-person"
      style="--person-index:${index};--person-total:${total};--person-depth:${index % 4}">
      <div class="tw-match-person__portrait">
        <img src="${esc(image)}" alt="${esc(name)}" loading="lazy"
          onerror="this.onerror=null;this.src='images/renders/Vacante.webp';">
      </div>

      <div class="tw-match-person__name">${esc(name)}</div>

      ${participant.score !== undefined && participant.score !== null
        ? `<span class="tw-match-person__score">${esc(participant.score)}</span>`
        : ""}

      ${interpreter
        ? `<span class="tw-match-person__interpreter">${esc(interpreter)}</span>`
        : ""}
    </article>
  `;
}

/* ----------------------------------------------------------
   MARCADOR
   ---------------------------------------------------------- */

function scoreMarkup(match, type, participants) {
  if (type === "battle-royal" || type === "royal-rumble") return "";

  let scores = null;

  if (Array.isArray(match.scores) && match.scores.length) {
    scores = match.scores;
  } else if (Array.isArray(match.sideScores)) {
    scores = match.sideScores;
  } else if (
    match.score1 !== undefined &&
    match.score2 !== undefined
  ) {
    scores = [match.score1, match.score2];
  }

  if (scores) {
    return `
      <div class="tw-match-score-marker" aria-label="Marcador">
        <span class="tw-match-score-marker__label">RESULTADO</span>
        <strong>${esc(scores.join(" – "))}</strong>
      </div>
    `;
  }

  const participantScores = participants.some(p =>
    p.score !== undefined && p.score !== null
  );

  if (!participantScores) return "";

  return `
    <div class="tw-match-score-marker">
      <span class="tw-match-score-marker__label">RESULTADO</span>
      <strong>${esc(participants.map(p => p.score ?? "—").join(" – "))}</strong>
    </div>
  `;
}

/* ----------------------------------------------------------
   TARJETA UNIVERSAL
   ---------------------------------------------------------- */

export function renderMatchCard(rawMatch, event = {}) {
  const match = normalizeMatchData(rawMatch);
  const participants = asArray(match.participants);
  const type = inferMatchType(match, event);
  const label = TYPE_LABELS[type] || "MATCH";
  const sides = getSides(match, participants, type);

  const date = formatDate(match.date || event.date);
  const stipulation = match.stipulation || match.match || "";

  const championship =
    match.championship ||
    match.championshipName ||
    "";

  const sideMarkup = sides.map((side, sideIndex) => `
    <section class="tw-match-side"
      data-side="${esc(side.key)}"
      data-side-index="${sideIndex}">
      ${side.label
        ? `<h4 class="tw-match-side__title">${esc(side.label)}</h4>`
        : ""}
      <div class="tw-match-portraits">
        ${side.members.map(item =>
          participantMarkup(match, item.participant, item.index, participants.length)
        ).join("")}
      </div>
    </section>
  `).join("");

  const details = participants.map(participant => {
    const wrestler = findWrestler(participant.wrestlerId, participant.name);
    const player = findPlayer(participant.interpreterId);

    return `
      <li>
        <strong>${esc(wrestler?.name || participant.name || "Luchador")}</strong>
        ${player?.name
          ? `<span>Intérprete: ${esc(player.name)}</span>`
          : ""}
      </li>
    `;
  }).join("");

  return `
    <article class="tw-match-card is-${type}"
      data-match-type="${esc(type)}"
      data-participant-count="${participants.length}">

      <header class="tw-match-card__header">
        <div>
          <span class="tw-match-card__eyebrow">
            ${esc(match.position || label)}
          </span>
          <span class="tw-match-card__format">
            ${esc(match.type || label)}
          </span>
        </div>
        <time>${esc(date)}</time>
      </header>

      ${championship
        ? `<div class="tw-match-card__championship">${esc(championship)}</div>`
        : ""}

      <div class="tw-match-card__visual">
        <div class="tw-match-card__participants">
          ${sideMarkup}
        </div>

        ${sides.length > 1 && participants.length <= 12
          ? `<span class="tw-match-card__versus">VS</span>`
          : ""}

        ${scoreMarkup(match, type, participants)}
      </div>

      <footer class="tw-match-card__footer">
        <span>${esc(event.name || event.title || "EVENTO")}</span>
        ${stipulation ? `<span>${esc(stipulation)}</span>` : ""}
      </footer>

      <details class="tw-match-details">
        <summary>
          <span>DETALLES DEL COMBATE</span>
          <span class="tw-match-details__arrow">⌄</span>
        </summary>

        <div class="tw-match-details__content">
          <p><strong>Formato:</strong> ${esc(label)}</p>
          <p><strong>Participantes:</strong> ${participants.length}</p>
          ${stipulation ? `<p><strong>Estipulación:</strong> ${esc(stipulation)}</p>` : ""}
          <h5>PARTICIPANTES</h5>
          <ul>${details}</ul>
        </div>
      </details>
    </article>
  `;
}

/* API compartida */

window.TriviasMatchCard = Object.freeze({
  render: renderMatchCard,
  normalize: normalizeMatchData,
  inferType: inferMatchType
});

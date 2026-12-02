
/* ==========================================================
   TRIVIAS WRESTLING — MATCH CARD UNIVERSAL
   1v1 · TAG · TRÍOS · MULTIWAY · CHAMBER · RUMBLE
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
  const alternate = [...alteregos].reverse().find(item =>
    item && item.to == null && item.image
  ) || [...alteregos].reverse().find(item =>
    item && item.image
  );

  return alternate?.image || "images/renders/Vacante.webp";
}

function formatDate(value) {
  if (!value) return "FECHA NO REGISTRADA";

  const date = new Date(`${value}T00:00:00Z`);

  if (Number.isNaN(date.getTime())) return String(value);

  return new Intl.DateTimeFormat("es-AR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC"
  }).format(date).toUpperCase();
}

function matchText(match, event) {
  return [
    match.type,
    match.format,
    match.stipulation,
    ...asArray(match.stipulationIds),
    event?.title,
    event?.name
  ].filter(Boolean).join(" ").toLowerCase();
}

/* ----------------------------------------------------------
   DETECCIÓN AUTOMÁTICA DEL FORMATO
   ---------------------------------------------------------- */

export function inferMatchType(match = {}, event = {}) {
  const text = normalize(matchText(match, event));
  const participants = asArray(match.participants).filter(p =>
    !p.role || p.role === "competitor"
  );

  const count = participants.length;
  const explicit = normalize(match.type);

  if (text.includes("royalrumble")) return "royal-rumble";
  if (text.includes("battleroyal")) return "battle-royal";

  if (text.includes("eliminationchamber") && count >= 10) {
    return "tag-team-chamber";
  }

  if (text.includes("eliminationchamber")) {
    return "elimination-chamber";
  }

  if (text.includes("ladder")) {
    return count > 2 ? "multi-ladder" : "ladder";
  }

  if (explicit.includes("rumble")) return "royal-rumble";
  if (explicit.includes("battle")) return "battle-royal";
  if (explicit.includes("chamber") && count >= 10) {
    return "tag-team-chamber";
  }
  if (explicit.includes("chamber")) return "elimination-chamber";

  if (
    explicit.includes("tag") ||
    explicit.includes("team") ||
    explicit.includes("trios") ||
    explicit.includes("six-man")
  ) {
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
   DISTRIBUCIÓN DE LADOS Y EQUIPOS
   ---------------------------------------------------------- */

function getSides(match, participants, type) {
  const explicitGroups = new Map();

  participants.forEach((participant, index) => {
    const key = participant.side || participant.teamId;

    if (!key) return;

    const groupKey = String(key);

    if (!explicitGroups.has(groupKey)) {
      explicitGroups.set(groupKey, []);
    }

    explicitGroups.get(groupKey).push({
      participant,
      index
    });
  });

  if (explicitGroups.size > 1) {
    return [...explicitGroups.entries()].map(([key, members], index) => ({
      key,
      label: getTeamName(key) || members[0]?.participant?.sideLabel ||
        `LADO ${index + 1}`,
      members
    }));
  }

  const format = normalize(match.format);
  const teamFormat = format.match(/^(\d+)v(\d+)$/);

  if (teamFormat) {
    const leftSize = Number(teamFormat[1]);
    const rightSize = Number(teamFormat[2]);

    if (leftSize + rightSize === participants.length) {
      return [
        {
          key: "side-a",
          label: "EQUIPO 1",
          members: participants.slice(0, leftSize).map((participant, index) => ({
            participant,
            index
          }))
        },
        {
          key: "side-b",
          label: "EQUIPO 2",
          members: participants.slice(leftSize, leftSize + rightSize).map((participant, index) => ({
            participant,
            index: index + leftSize
          }))
        }
      ];
    }
  }

  if (
    type === "tag-team-chamber" &&
    participants.length === 12
  ) {
    return Array.from({ length: 6 }, (_, teamIndex) => ({
      key: `team-${teamIndex + 1}`,
      label: `EQUIPO ${teamIndex + 1}`,
      members: participants.slice(teamIndex * 2, teamIndex * 2 + 2)
        .map((participant, index) => ({
          participant,
          index: teamIndex * 2 + index
        }))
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

function participantResult(match, participant) {
  if (participant.result) return participant.result;

  const winnerIds = asArray(match.winnerIds).map(normalize);
  const participantId = normalize(participant.wrestlerId);

  if (participantId && winnerIds.includes(participantId)) {
    return "win";
  }

  return "unknown";
}

function participantMarkup(match, participant, index, total) {
  const wrestler = findWrestler(
    participant.wrestlerId,
    participant.name
  );

  const displayName =
    wrestler?.name ||
    participant.name ||
    participant.wrestlerName ||
    participant.wrestlerId ||
    "SUPERSTRELLA";

  const image = currentRender(wrestler);
  const result = participantResult(match, participant);
  const score = participant.score;

  const player = findPlayer(participant.interpreterId);
  const interpreter = player?.name || participant.interpreterId || "";

  const winnerClass = result === "win" ? "is-winner" : "";
  const depth = index % 4;

  return `
    <article
      class="tw-match-person ${winnerClass}"
      data-result="${esc(result)}"
      style="--person-index:${index};--person-total:${total};--person-depth:${depth}"
    >
      <div class="tw-match-person__portrait">
        <img
          src="${esc(image)}"
          alt="${esc(displayName)}"
          loading="lazy"
          onerror="this.onerror=null;this.src='images/renders/Vacante.webp';"
        >
      </div>

      <div class="tw-match-person__name">
        ${esc(displayName)}
      </div>

      ${score !== undefined && score !== null ? `
        <span class="tw-match-person__score">${esc(score)}</span>
      ` : ""}

      ${result === "win" ? `
        <span class="tw-match-person__winner">GANADOR</span>
      ` : ""}
      
      ${interpreter ? `
        <span class="tw-match-person__interpreter">
          ${esc(interpreter)}
        </span>
      ` : ""}
    </article>
  `;
}

/* ----------------------------------------------------------
   PUNTUACIÓN
   ---------------------------------------------------------- */

function scoreMarkup(match, type, participants) {
  if (
    type === "battle-royal" ||
    type === "royal-rumble"
  ) {
    return "";
  }

  const sideScores = Array.isArray(match.sideScores)
    ? match.sideScores
    : Array.isArray(match.score)
      ? match.score
      : null;

  const legacy = match.legacy || {};
  const legacyScores = [
    legacy.score1,
    legacy.score2
  ];

  const hasLegacyScores = legacyScores.every(value =>
    value !== null &&
    value !== undefined &&
    value !== "" &&
    Number.isFinite(Number(value))
  );

  const scores = sideScores ||
    (hasLegacyScores ? legacyScores : null);

  const hasParticipantScores = participants.some(p =>
    p.score !== null && p.score !== undefined
  );

  if (!scores && !hasParticipantScores) return "";

  const label = scores
    ? `${scores[0] ?? "—"} – ${scores[1] ?? "—"}`
    : "RESULTADO";

  return `
    <div class="tw-match-score-marker" aria-label="Marcador">
      <span class="tw-match-score-marker__label">RESULTADO</span>
      <strong>${esc(label)}</strong>
    </div>
  `;
}

/* ----------------------------------------------------------
   COMPONENTE PÚBLICO
   ---------------------------------------------------------- */

export function renderMatchCard(match, event = {}) {
  const participants = asArray(match.participants).filter(p =>
    !p.role || p.role === "competitor"
  );

  const type = inferMatchType(match, event);
  const label = TYPE_LABELS[type] || "MATCH";
  const sides = getSides(match, participants, type);

  const isRoyal = type === "royal-rumble";
  const isBattleRoyal = type === "battle-royal";
  const isLarge = participants.length >= 8;

  const date = formatDate(match.date || event.date);
  const stipulation = match.stipulation ||
    asArray(match.stipulationIds).join(" · ");

  const championship =
    match.championship ||
    match.championshipName ||
    "";

  const sideMarkup = sides.map((side, sideIndex) => `
    <section
      class="tw-match-side"
      data-side="${esc(side.key)}"
      data-side-index="${sideIndex}"
    >
      ${side.label ? `
        <h4 class="tw-match-side__title">${esc(side.label)}</h4>
      ` : ""}

      <div class="tw-match-portraits">
        ${side.members.map(item =>
          participantMarkup(
            match,
            item.participant,
            item.index,
            participants.length
          )
        ).join("")}
      </div>
    </section>
  `).join("");

  const detailsParticipants = participants.map(participant => {
    const wrestler = findWrestler(
      participant.wrestlerId,
      participant.name
    );

    const player = findPlayer(participant.interpreterId);

    return `
      <li>
        <strong>${esc(wrestler?.name || participant.name || participant.wrestlerId || "Luchador")}</strong>
        ${player?.name || participant.interpreterId
          ? `<span>Intérprete: ${esc(player?.name || participant.interpreterId)}</span>`
          : ""}
        ${participant.result
          ? `<span>Resultado: ${esc(participant.result)}</span>`
          : ""}
      </li>
    `;
  }).join("");

  const classes = [
    "tw-match-card",
    `is-${type}`,
    isLarge ? "is-large" : "",
    isRoyal ? "is-rumble" : "",
    isBattleRoyal ? "is-battle-royal" : ""
  ].filter(Boolean).join(" ");

  return `
    <article
      class="${classes}"
      data-match-id="${esc(match.id || "")}"
      data-match-type="${esc(type)}"
      data-participant-count="${participants.length}"
    >
      <header class="tw-match-card__header">
        <div>
          <span class="tw-match-card__eyebrow">${esc(label)}</span>
          <span class="tw-match-card__format">
            ${esc(match.format || `${participants.length} PARTICIPANTES`)}
          </span>
        </div>
        <time>${esc(date)}</time>
      </header>

      ${championship ? `
        <div class="tw-match-card__championship">
          ${esc(championship)}
        </div>
      ` : ""}

      <div class="tw-match-card__visual">
        <div class="tw-match-card__participants">
          ${sideMarkup}
        </div>

        ${sides.length > 1 && participants.length <= 12 ? `
          <span class="tw-match-card__versus">VS</span>
        ` : ""}

        ${scoreMarkup(match, type, participants)}
      </div>

      <footer class="tw-match-card__footer">
        <span>${esc(event.title || event.name || "EVENTO")}</span>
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
          <h5>PARTICIPANTES E INTÉRPRETES</h5>
          <ul>${detailsParticipants || "<li>Sin participantes registrados.</li>"}</ul>
          ${match.notes ? `<p>${esc(match.notes)}</p>` : ""}
        </div>
      </details>
    </article>
  `;
}

/* API reutilizable para otras secciones */

window.TriviasMatchCard = Object.freeze({
  render: renderMatchCard,
  inferType: inferMatchType
});

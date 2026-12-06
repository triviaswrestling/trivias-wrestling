/* =========================================================================
   TRIVIAS WRESTLING — RECORDS ARCHIVE
   Catálogo + estadísticas + historial de combates + fichas integradas.
   Fuentes: luchadores.js, jugadores.js, equipos.js y JSON de eventos.
   ========================================================================= */

import { wrestlers } from "../luchadores.js";
import { players } from "../../data/jugadores.js";
import { teams } from "../equipos.js";

/* =========================================================================
   CONFIGURACIÓN
   ========================================================================= */

const $ = (selector, scope = document) => scope.querySelector(selector);
const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];

const root = $("[data-records-root]");
const detail = $("[data-record-detail]");

if (!root || !detail) {
  throw new Error("[Records] Falta la estructura principal de Records.");
}

const PAGE_SIZE = 24;
const FALLBACK_IMAGE = "images/renders/Vacante.webp";

const DATA_FILES = [
  { path: "data/weekly/raw.json", label: "RAW", category: "WEEKLY" },
  { path: "data/weekly/smackdown.json", label: "SMACKDOWN", category: "WEEKLY" },
  { path: "data/weekly/nxt.json", label: "NXT", category: "WEEKLY" },
  { path: "data/weekly/speed.json", label: "SPEED", category: "WEEKLY" },
  { path: "data/weekly/AAA.json", label: "AAA", category: "WEEKLY" },
  { path: "data/events/PLE.json", label: "PLE", category: "PLE" },
  { path: "data/events/lives.json", label: "LIVE", category: "LIVE EVENT" },
  { path: "data/events/speciales.json", label: "ESPECIAL", category: "SPECIAL" },
  { path: "data/events/takeovers.json", label: "TAKEOVER", category: "TAKEOVER" }
];

const state = {
  category: "wrestlers",
  search: "",
  type: "all",
  status: "all",
  brand: "all",
  letter: "all",
  sort: "name",
  page: 1,
  filtered: []
};

let wrestlerRecords = [];
let playerRecords = [];
let teamRecords = [];

let allEvents = [];
let wrestlerHistory = new Map();
let totalMatches = 0;

let lastFocusedElement = null;
let activeTheme = "dark";

/* =========================================================================
   UTILIDADES
   ========================================================================= */

const normalize = value =>
  String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[🇺🇸🇺🇲]/gu, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLocaleLowerCase("es");

const safe = value =>
  String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);

const number = value => {
  const result = Number(value);
  return Number.isFinite(result) ? result : 0;
};

function unique(values) {
  return [...new Set(values.filter(value =>
    value !== undefined && value !== null && value !== ""
  ))];
}

function setText(selector, value, scope = root) {
  const element = $(selector, scope);
  if (element) element.textContent = value ?? "";
}

function setHidden(selector, hidden, scope = root) {
  const element = $(selector, scope);
  if (element) element.hidden = hidden;
}

function datePeriod(from, to) {
  const start = from || "FECHA NO INDICADA";
  const end = to == null ? "ACTUALIDAD" : to || "FECHA NO INDICADA";
  return `${start} — ${end}`;
}

function parseDate(value) {
  if (!value) return null;

  const raw = String(value).trim();
  let day, month, year;

  if (/^\d{2}\/\d{2}\/\d{4}$/.test(raw)) {
    [day, month, year] = raw.split("/").map(Number);
  } else if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    [year, month, day] = raw.split("-").map(Number);
  } else {
    const parsed = new Date(raw);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }

  const date = new Date(Date.UTC(year, month - 1, day));

  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) return null;

  return date;
}

function dateNumber(value) {
  return parseDate(value)?.getTime() || 0;
}

function dateLabel(value) {
  const date = parseDate(value);

  if (!date) return value || "FECHA NO INDICADA";

  return new Intl.DateTimeFormat("es-AR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    timeZone: "UTC"
  }).format(date).toUpperCase();
}

function setImage(element, image, alt = "") {
  if (!element) return;

  element.onerror = () => {
    element.onerror = null;
    element.src = FALLBACK_IMAGE;
  };

  element.src = image || FALLBACK_IMAGE;
  element.alt = alt;
}

/* =========================================================================
   LUCHADORES: NOMBRES, IDS Y ALTER EGOS
   ========================================================================= */

const wrestlerById = new Map(
  wrestlers.map(wrestler => [normalize(wrestler.id), wrestler])
);

const wrestlerAliases = new Map();

wrestlers.forEach(wrestler => {
  [wrestler.id, wrestler.name].forEach(value => {
    if (value) wrestlerAliases.set(normalize(value), wrestler.id);
  });

  (wrestler.alteregos || []).forEach(alias => {
    if (alias?.name) {
      wrestlerAliases.set(normalize(alias.name), wrestler.id);
    }
  });
});

function findWrestler(value) {
  const key = normalize(value);
  if (!key) return null;

  const direct = wrestlerById.get(key);
  if (direct) return direct;

  const id = wrestlerAliases.get(key);
  return id ? wrestlerById.get(normalize(id)) || null : null;
}

function canonicalWrestler(value) {
  return findWrestler(value)?.id || null;
}

function wrestlerImage(wrestler) {
  if (!wrestler) return FALLBACK_IMAGE;

  const timeline = Array.isArray(wrestler.timeline)
    ? wrestler.timeline : [];

  const alteregos = Array.isArray(wrestler.alteregos)
    ? wrestler.alteregos : [];

  const currentTimeline = [...timeline].reverse().find(item =>
    item?.to == null && item.image
  );

  const currentAlterego = [...alteregos].reverse().find(item =>
    item?.to == null && item.image
  );

  return currentTimeline?.image ||
    currentAlterego?.image ||
    [...timeline].reverse().find(item => item?.image)?.image ||
    [...alteregos].reverse().find(item => item?.image)?.image ||
    FALLBACK_IMAGE;
}

function wrestlerName(value) {
  return findWrestler(value)?.name || String(value || "Participante");
}

/* =========================================================================
   EQUIPOS
   ========================================================================= */

function teamIds(team) {
  return Array.isArray(team?.id)
    ? team.id.filter(Boolean).map(String)
    : [];
}

function teamTypeLabel(type) {
  const value = normalize(type);

  if (["tag", "team", "tag team", "pareja", "duo", "dúo"].includes(value)) {
    return "TAG TEAM";
  }

  if (["trio", "trios", "trío"].includes(value)) {
    return "TRÍO";
  }

  return "STABLE";
}

function teamMemberIds(team) {
  const collected = [];

  (team.timeline || []).forEach(stage => {
    (stage.members || []).forEach(member => {
      const id = member.id || member.name;

      if (
        id &&
        !collected.some(item => normalize(item) === normalize(id))
      ) {
        collected.push(id);
      }
    });
  });

  return collected.length ? collected : teamIds(team);
}

function teamMemberPeriods(team, wrestlerId) {
  const periods = [];

  (team.timeline || []).forEach(stage => {
    (stage.members || []).forEach(member => {
      if (normalize(member.id) !== normalize(wrestlerId)) return;

      periods.push({
        from: member.from || stage.from || "",
        to: member.to ?? stage.to ?? null
      });
    });
  });

  if (!periods.length && (team.from || team.to)) {
    periods.push({ from: team.from, to: team.to });
  }

  return periods;
}

/* =========================================================================
   CARGA DE EVENTOS Y SHOWS
   ========================================================================= */

async function loadJSON(path) {
  try {
    const response = await fetch(path, {
      headers: { Accept: "application/json" }
    });

    if (!response.ok) {
      throw new Error(`${response.status} ${path}`);
    }

    const content = await response.text();
    return content.trim() ? JSON.parse(content) : {};
  } catch (error) {
    console.warn("[Records] No se pudo cargar:", path, error);
    return {};
  }
}

function recordsFrom(data, source) {
  if (!data || typeof data !== "object") return [];

  if (data.shows && typeof data.shows === "object") {
    return Object.entries(data.shows).map(([id, item]) => ({
      ...item,
      id: item?.id || id
    }));
  }

  if (Array.isArray(data.events)) {
    return data.events.map((item, index) => ({
      ...item,
      id: item.id || `${source.label}-${index + 1}`
    }));
  }

  if (Array.isArray(data)) {
    return data.map((item, index) => ({
      ...item,
      id: item.id || `${source.label}-${index + 1}`
    }));
  }

  return Object.entries(data)
    .filter(([key, item]) =>
      !["year", "season", "metadata", "config"].includes(key) &&
      item &&
      typeof item === "object" &&
      !Array.isArray(item) &&
      Array.isArray(item.matches)
    )
    .map(([id, item]) => ({
      ...item,
      id: item.id || id
    }));
}

async function loadEvents() {
  const loaded = await Promise.all(
    DATA_FILES.map(async source => {
      const data = await loadJSON(source.path);

      return recordsFrom(data, source).map(item => ({
        ...item,
        id: String(item.id || ""),
        name: item.name || item.title || item.id || "EVENTO SIN NOMBRE",
        date: item.date || item.startDate || "",
        brand: item.brand || source.label,
        category: source.category,
        sourcePath: source.path,
        sourceLabel: source.label,
        road: item.road || "",
        matches: Array.isArray(item.matches) ? item.matches : []
      }));
    })
  );

  const uniqueEvents = new Map();

  loaded.flat().forEach(event => {
    if (!event.id) return;

    uniqueEvents.set(`${event.sourcePath}:${event.id}`, event);
  });

  allEvents = [...uniqueEvents.values()]
    .sort((a, b) => dateNumber(b.date) - dateNumber(a.date));

  return allEvents;
}

/* =========================================================================
   LECTURA DE LADOS Y PARTICIPANTES
   ========================================================================= */

function extractSides(match) {
  const sides = Object.entries(match || {})
    .filter(([key, value]) =>
      /^side[A-Z]$/i.test(key) && Array.isArray(value)
    )
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([, value]) => value.map(item =>
      typeof item === "string"
        ? item
        : item?.name || item?.id || ""
    ).filter(Boolean));

  if (sides.length) return sides;

  if (Array.isArray(match?.participants)) {
    const participants = match.participants.map(item =>
      typeof item === "string"
        ? item
        : item?.name || item?.id || ""
    ).filter(Boolean);

    if (participants.length) return [participants];
  }

  return [];
}

function extractParticipantIds(match) {
  const names = extractSides(match).flat();
  return unique(names.map(canonicalWrestler));
}

function matchLabel(match) {
  return [
    match.position || "",
    match.type || "",
    match.match || "",
    match.stipulation || ""
  ].filter(Boolean).join(" · ");
}

function matchSideNames(side) {
  return side.map(name => wrestlerName(name)).join(" & ");
}

function matchDescription(match) {
  const sides = extractSides(match);

  if (!sides.length) return "Participantes no especificados";

  if (sides.length === 1) {
    return sides[0].map(name => wrestlerName(name)).join(" · ");
  }

  return sides.map((side, index) =>
    `${String.fromCharCode(65 + index)}: ${matchSideNames(side)}`
  ).join("  VS  ");
}

/* =========================================================================
   RESULTADOS DE COMBATES
   ========================================================================= */

function createStats() {
  return {
    matches: 0,
    appearances: 0,
    wins: 0,
    losses: 0,
    draws: 0,
    titleMatches: 0
  };
}

function resultMapForMatch(match, sides) {
  const results = new Map();
  const scores = Array.isArray(match?.scores)
    ? match.scores.map(Number)
    : [];

  if (scores.length && sides.length === scores.length) {
    if (scores.every(Number.isFinite)) {
      const highest = Math.max(...scores);
      const lowest = Math.min(...scores);
      const draw = scores.every(score => score === highest);

      sides.forEach((side, index) => {
        const result = draw
          ? "draw"
          : scores[index] === highest
            ? "win"
            : scores[index] === lowest
              ? "loss"
              : "unknown";

        side.forEach(name => {
          const id = canonicalWrestler(name);
          if (id) results.set(id, result);
        });
      });
    }

    return results;
  }

  if (Array.isArray(match?.participants)) {
    const entries = match.participants;
    const hasScores = entries.some(item =>
      item &&
      typeof item === "object" &&
      item.score !== undefined &&
      Number.isFinite(Number(item.score))
    );

    if (hasScores) {
      const values = entries.map(item =>
        Number(typeof item === "object" ? item.score : NaN)
      );

      if (values.every(Number.isFinite)) {
        const highest = Math.max(...values);
        const draw = values.every(value => value === highest);

        entries.forEach((item, index) => {
          const id = canonicalWrestler(
            typeof item === "string" ? item : item?.name || item?.id
          );

          if (!id) return;

          results.set(id, draw
            ? "draw"
            : values[index] === highest ? "win" : "loss"
          );
        });
      }

      return results;
    }
  }

  if (match?.winner) {
    const winners = new Set(
      (Array.isArray(match.winner) ? match.winner : [match.winner])
        .map(canonicalWrestler)
        .filter(Boolean)
    );

    sides.flat().forEach(name => {
      const id = canonicalWrestler(name);
      if (id) results.set(id, winners.has(id) ? "win" : "loss");
    });
  }

  return results;
}

function resultLabel(result) {
  const labels = {
    win: "VICTORIA",
    loss: "DERROTA",
    draw: "EMPATE",
    unknown: "RESULTADO NO DETERMINADO"
  };

  return labels[result] || "SIN RESULTADO REGISTRADO";
}

/* =========================================================================
   HISTORIAL INDIVIDUAL Y ESTADÍSTICAS
   ========================================================================= */

function registerMatch(event, match, matchIndex, statsMap, historyMap) {
  const sides = extractSides(match);
  const participants = extractParticipantIds(match);

  if (!participants.length) return false;

  const results = resultMapForMatch(match, sides);
  const isTitleMatch = Boolean(match.championship);

  const matchId = `${event.sourcePath}:${event.id}:${matchIndex}`;

  const record = {
    id: matchId,
    eventId: event.id,
    eventName: event.name,
    eventDate: event.date,
    eventBrand: event.brand,
    eventCategory: event.category,
    eventSource: event.sourcePath,
    eventRoad: event.road,
    matchIndex,
    position: match.position || "",
    type: match.type || "",
    stipulation: match.match || match.stipulation || "",
    championship: match.championship || "",
    sides,
    participantIds: participants,
    description: matchDescription(match),
    scores: Array.isArray(match.scores) ? match.scores : [],
    results
  };

  participants.forEach(id => {
    if (!statsMap.has(id)) statsMap.set(id, createStats());

    const stats = statsMap.get(id);
    stats.matches++;
    stats.appearances++;

    if (isTitleMatch) stats.titleMatches++;

    const result = results.get(id);

    if (result === "win") stats.wins++;
    if (result === "loss") stats.losses++;
    if (result === "draw") stats.draws++;

    if (!historyMap.has(id)) historyMap.set(id, []);
    historyMap.get(id).push(record);
  });

  return true;
}

function buildMatchHistory() {
  const statsMap = new Map();
  const historyMap = new Map();
  let count = 0;

  allEvents.forEach(event => {
    event.matches.forEach((match, index) => {
      if (registerMatch(event, match, index, statsMap, historyMap)) {
        count++;
      }
    });
  });

  historyMap.forEach(records => {
    records.sort((a, b) =>
      dateNumber(b.eventDate) - dateNumber(a.eventDate)
    );
  });

  wrestlerHistory = historyMap;
  totalMatches = count;

  return statsMap;
}

function statsFor(id, statsMap) {
  return {
    ...createStats(),
    ...(statsMap.get(id) || {})
  };
}

function winRate(stats) {
  const decided = stats.wins + stats.losses + stats.draws;
  return decided ? Math.round(stats.wins / decided * 100) : null;
}

/* =========================================================================
   CONSTRUCCIÓN DE REGISTROS
   ========================================================================= */

function makeWrestlerRecords(statsMap) {
  return wrestlers.map(wrestler => {
    const stats = statsFor(wrestler.id, statsMap);
    const history = wrestlerHistory.get(wrestler.id) || [];

    return {
      kind: "wrestler",
      id: wrestler.id,
      name: wrestler.name || wrestler.id,
      image: wrestlerImage(wrestler),
      brand: wrestler.brand || "",
      status: normalize(wrestler.brand) === "alumni" ? "Alumni" : "Roster",
      type: "Superstar",
      nickname: wrestler.nickname || "",
      stats,
      wins: stats.wins,
      losses: stats.losses,
      matches: stats.matches,
      titles: stats.titleMatches,
      winrate: winRate(stats),
      history,
      source: wrestler
    };
  });
}

function makePlayerRecords(statsMap) {
  return players.map(player => {
    const linked = (player.wrestlers || []).map(item => {
      const wrestler = findWrestler(item.id);

      return {
        wrestler,
        id: wrestler?.id || item.id,
        from: item.from || "",
        to: item.to ?? null
      };
    });

    const combined = createStats();
    const history = new Map();

    linked.forEach(item => {
      if (!item.wrestler) return;

      const stats = statsFor(item.wrestler.id, statsMap);

      Object.keys(combined).forEach(key => {
        combined[key] += stats[key];
      });

      (wrestlerHistory.get(item.wrestler.id) || []).forEach(match => {
        history.set(match.id, match);
      });
    });

    const sortedHistory = [...history.values()].sort((a, b) =>
      dateNumber(b.eventDate) - dateNumber(a.eventDate)
    );

    const firstWrestler = linked.find(item => item.wrestler)?.wrestler;

    return {
      kind: "player",
      id: player.id,
      name: player.name || player.id,
      image: wrestlerImage(firstWrestler),
      country: player.country || "",
      status: player.status || "",
      brand: "",
      type: "Player",
      linkedCount: linked.length,
      stats: combined,
      wins: combined.wins,
      losses: combined.losses,
      matches: sortedHistory.length,
      titles: combined.titleMatches,
      winrate: winRate(combined),
      history: sortedHistory,
      source: player,
      linked
    };
  });
}

function makeTeamRecords() {
  return teams.map(team => {
    const ids = teamIds(team);
    const members = teamMemberIds(team);
    const memberRecords = members.map(findWrestler).filter(Boolean);

    const image = team.image ||
      wrestlerImage(memberRecords[0]);

    return {
      kind: "team",
      id: ids.join("|") || String(team.name || ""),
      name: team.name || "Equipo sin nombre",
      image,
      status: team.status || "",
      brand: "",
      type: team.type || "stable",
      members: members.length,
      memberNames: memberRecords.map(member => member.name),
      wins: null,
      losses: null,
      matches: null,
      titles: null,
      winrate: null,
      history: [],
      source: team
    };
  });
}

/* =========================================================================
   HISTORIAL DE COMBATES: PRESENTACIÓN Y ENLACES
   ========================================================================= */

function matchEventUrl(match) {
  const params = new URLSearchParams({
    event: match.eventId,
    source: match.eventSource
  });

  /*
    El enlace lleva al catálogo de eventos con el identificador del evento.
    La apertura automática de la ficha concreta requiere que events.js
    interprete esos parámetros.
  */
  return `events.html?${params.toString()}`;
}

function matchResultForWrestler(match, wrestlerId) {
  return match.results.get(wrestlerId) || "";
}

function matchMarkup(match, wrestlerId = null) {
  const result = wrestlerId
    ? matchResultForWrestler(match, wrestlerId)
    : "";

  const score = match.scores.length
    ? `MARCADOR ${match.scores.join(" — ")}`
    : "";

  const metadata = [
    match.position,
    match.type,
    match.stipulation
  ].filter(Boolean).join(" · ");

  return `
    <article class="tw-record-match">
      <span class="tw-record-match__number">
        ${String(match.matchIndex + 1).padStart(2, "0")}
      </span>

      <div class="tw-record-match__body">
        <time>${safe(dateLabel(match.eventDate))}</time>

        <a class="tw-record-match__event"
          href="${safe(matchEventUrl(match))}">
          ${safe(match.eventName)}
          <span aria-hidden="true">↗</span>
        </a>

        ${metadata
          ? `<small class="tw-record-match__type">${safe(metadata)}</small>`
          : ""}

        ${match.championship
          ? `<strong class="tw-record-match__championship">${safe(match.championship)}</strong>`
          : ""}

        <p class="tw-record-match__participants">
          ${safe(match.description)}
        </p>

        <div class="tw-record-match__footer">
          ${score ? `<span>${safe(score)}</span>` : ""}
          ${result
            ? `<b class="tw-record-match__result is-${safe(result)}">${safe(resultLabel(result))}</b>`
            : ""}
        </div>
      </div>
    </article>
  `;
}

function renderMatches(history, wrestlerId = null, emptyMessage = "") {
  const container = $("[data-detail-matches]", detail);
  if (!container) return;

  const matches = Array.isArray(history) ? history : [];

  if (!matches.length) {
    container.innerHTML = `
      <p class="tw-record-empty-note">
        ${safe(emptyMessage || "No hay combates registrados para este perfil.")}
      </p>
    `;
    setSectionVisible("matches", true);
    return;
  }

  const grouped = new Map();

  matches.forEach(match => {
    const year = parseDate(match.eventDate)?.getUTCFullYear() || "SIN AÑO";

    if (!grouped.has(year)) grouped.set(year, []);
    grouped.get(year).push(match);
  });

  container.innerHTML = `
    <div class="tw-record-match-summary">
      <strong>${matches.length}</strong>
      <span>COMBATES EN EL ARCHIVO</span>
    </div>

    <div class="tw-record-match-list">
      ${[...grouped.entries()].map(([year, entries]) => `
        <section class="tw-record-match-year">
          <h3>${safe(year)}</h3>
          ${entries.map(match =>
            matchMarkup(match, wrestlerId)
          ).join("")}
        </section>
      `).join("")}
    </div>
  `;

  setSectionVisible("matches", true);
}

/* =========================================================================
   FILTROS Y CATÁLOGO
   ========================================================================= */

const categoryConfig = {
  wrestlers: {
    title: "CATÁLOGO DE LUCHADORES",
    kicker: "SUPERSTAR DATABASE",
    description: "Roster, Alumni y estadísticas individuales.",
    resultTitle: "SUPERSTARS"
  },
  players: {
    title: "CATÁLOGO DE JUGADORES",
    kicker: "PLAYER DATABASE",
    description: "Intérpretes, personajes y trayectoria.",
    resultTitle: "PLAYERS"
  },
  teams: {
    title: "CATÁLOGO DE AGRUPACIONES",
    kicker: "TEAMS & FACTIONS DATABASE",
    description: "Parejas, tríos y stables registrados.",
    resultTitle: "TEAMS & FACTIONS"
  }
};

function getCategoryRecords() {
  if (state.category === "players") return playerRecords;
  if (state.category === "teams") return teamRecords;
  return wrestlerRecords;
}

function getFilterValue(record, key) {
  if (key === "type") {
    return state.category === "teams"
      ? teamTypeLabel(record.type)
      : record.type || "";
  }

  if (key === "status") return record.status || "";
  if (key === "brand") return record.brand || "";

  return "";
}

function renderFilterOptions() {
  ["type", "status", "brand"].forEach(key => {
    const container = $(`[data-filter-options="${key}"]`, root);
    const wrapper = $(`[data-filter-container="${key}"]`, root);

    if (!container || !wrapper) return;

    const values = unique(
      getCategoryRecords()
        .map(record => getFilterValue(record, key))
        .filter(Boolean)
    ).sort((a, b) => a.localeCompare(b, "es"));

    if (!values.length) {
      wrapper.hidden = true;
      container.innerHTML = "";
      state[key] = "all";
      return;
    }

    wrapper.hidden = false;

    const options = [
      { value: "all", label: "TODOS" },
      ...values.map(value => ({ value, label: value }))
    ];

    container.innerHTML = options.map(item => `
      <button
        class="tw-record-filter-button ${state[key] === item.value ? "is-active" : ""}"
        type="button"
        data-filter-key="${key}"
        data-filter-value="${safe(item.value)}"
        aria-pressed="${state[key] === item.value}">
        ${safe(item.label)}
      </button>
    `).join("");
  });
}

function matchesFilters(record) {
  const query = normalize(state.search);

  const haystack = normalize([
    record.name,
    record.id,
    record.nickname,
    record.brand,
    record.status,
    record.country,
    ...(record.memberNames || []),
    ...(record.linked || []).map(item =>
      item.wrestler?.name || item.id
    )
  ].join(" "));

  if (query && !haystack.includes(query)) return false;

  if (
    state.type !== "all" &&
    getFilterValue(record, "type") !== state.type
  ) return false;

  if (
    state.status !== "all" &&
    getFilterValue(record, "status") !== state.status
  ) return false;

  if (
    state.brand !== "all" &&
    getFilterValue(record, "brand") !== state.brand
  ) return false;

  if (state.letter !== "all") {
    const first = normalize(record.name).charAt(0);
    if (first !== normalize(state.letter)) return false;
  }

  return true;
}

function sortRecords(records) {
  return [...records].sort((a, b) => {
    if (state.sort === "name") {
      return a.name.localeCompare(b.name, "es");
    }

    if (state.sort === "winrate") {
      return number(b.winrate) - number(a.winrate) ||
        number(b.matches) - number(a.matches);
    }

    return number(b[state.sort]) - number(a[state.sort]) ||
      a.name.localeCompare(b.name, "es");
  });
}

function cardMarkup(record, index) {
  let details = "";
  let metrics = "";

  if (record.kind === "wrestler") {
    details = `
      <span>${safe(record.brand || "MARCA NO INDICADA")}</span>
      <span>${safe(record.status)}</span>
    `;

    metrics = `
      <span class="tw-record-card__metric">
        <strong>${record.wins}</strong><small>VICTORIAS</small>
      </span>
      <span class="tw-record-card__metric">
        <strong>${record.matches}</strong><small>COMBATES</small>
      </span>
    `;
  } else if (record.kind === "player") {
    details = `
      <span>${safe(record.country || "PAÍS NO INDICADO")}</span>
      <span>${record.linkedCount} PERSONAJES</span>
    `;

    metrics = `
      <span class="tw-record-card__metric">
        <strong>${record.linkedCount}</strong><small>PERSONAJES</small>
      </span>
      <span class="tw-record-card__metric">
        <strong>${record.matches}</strong><small>COMBATES</small>
      </span>
    `;
  } else {
    details = `
      <span>${safe(teamTypeLabel(record.type))}</span>
      <span>${record.members} INTEGRANTES</span>
    `;

    metrics = `
      <span class="tw-record-card__metric">
        <strong>${record.members}</strong><small>INTEGRANTES</small>
      </span>
      <span class="tw-record-card__metric">
        <strong>${safe(record.status || "—")}</strong><small>ESTADO</small>
      </span>
    `;
  }

  return `
    <button class="tw-record-card" type="button"
      data-record-index="${index}"
      aria-label="Abrir ficha de ${safe(record.name)}">

      <span class="tw-record-card__visual">
        <img src="${safe(record.image || FALLBACK_IMAGE)}"
          alt="${safe(record.name)}" loading="lazy">

        <span class="tw-record-card__index">
          ${safe(record.kind === "team"
            ? teamTypeLabel(record.type)
            : record.kind.toUpperCase())}
        </span>

        <span class="tw-record-card__arrow" aria-hidden="true">↗</span>
      </span>

      <span class="tw-record-card__content">
        <strong class="tw-record-card__name">${safe(record.name)}</strong>
        <span class="tw-record-card__details">${details}</span>
        <span class="tw-record-card__stats">${metrics}</span>
      </span>
    </button>
  `;
}

function renderCards() {
  const grid = $("[data-record-grid]", root);
  const empty = $("[data-record-empty]", root);
  const pagination = $("[data-record-pagination]", root);

  if (!grid) return;

  const total = state.filtered.length;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  state.page = Math.min(state.page, pages);

  const start = (state.page - 1) * PAGE_SIZE;
  const visible = state.filtered.slice(start, start + PAGE_SIZE);

  grid.innerHTML = visible.map((record, index) =>
    cardMarkup(record, start + index)
  ).join("");

  grid.setAttribute("aria-busy", "false");

  $$("img", grid).forEach(img => {
    img.addEventListener("error", () => {
      img.onerror = null;
      img.src = FALLBACK_IMAGE;
    }, { once: true });
  });

  if (empty) empty.hidden = total !== 0;
  if (pagination) pagination.hidden = total <= PAGE_SIZE;

  setText("[data-results-visible]", total);
  setText("[data-directory-counter]", String(total).padStart(2, "0"));
  setText("[data-record-page]", `${state.page} / ${pages}`);
  setText("[data-results-title]", categoryConfig[state.category].resultTitle);

  const previous = $("[data-record-prev]", root);
  const next = $("[data-record-next]", root);

  if (previous) previous.disabled = state.page <= 1;
  if (next) next.disabled = state.page >= pages;
}

function updateFilteredRecords() {
  state.filtered = sortRecords(
    getCategoryRecords().filter(matchesFilters)
  );

  state.page = 1;
  renderCards();
}

function renderAlphabet() {
  $$("[data-record-letter]", root).forEach(button => {
    const active = normalize(button.dataset.recordLetter) ===
      normalize(state.letter);

    button.classList.toggle("is-active", active);
    button.setAttribute("aria-pressed", String(active));
  });
}

function changeCategory(category) {
  if (!categoryConfig[category]) return;

  state.category = category;
  state.type = "all";
  state.status = "all";
  state.brand = "all";
  state.letter = "all";
  state.page = 1;

  $$("[data-record-category]", root).forEach(button => {
    const active = button.dataset.recordCategory === category;

    button.classList.toggle("is-active", active);
    button.setAttribute("aria-pressed", String(active));
  });

  const config = categoryConfig[category];

  setText("[data-directory-kicker]", config.kicker);
  setText("[data-directory-title]", config.title);
  setText("[data-directory-description]", config.description);

  renderFilterOptions();
  renderAlphabet();
  updateFilteredRecords();
}

function resetFilters() {
  state.search = "";
  state.type = "all";
  state.status = "all";
  state.brand = "all";
  state.letter = "all";
  state.sort = "name";
  state.page = 1;

  const search = $("[data-record-search]", root);
  const sort = $("[data-record-sort]", root);

  if (search) search.value = "";
  if (sort) sort.value = "name";

  renderFilterOptions();
  renderAlphabet();
  updateFilteredRecords();
}

/* =========================================================================
   CONTADORES Y DESTACADOS
   ========================================================================= */

function bestRecord(records, key) {
  return [...records]
    .filter(record =>
      Number.isFinite(Number(record[key])) &&
      Number(record[key]) > 0
    )
    .sort((a, b) => number(b[key]) - number(a[key]))[0] || null;
}

function renderHighlights() {
  const highlights = {
    wins: bestRecord(wrestlerRecords, "wins"),
    matches: bestRecord(wrestlerRecords, "matches"),
    titles: bestRecord(wrestlerRecords, "titles"),
    winrate: [...wrestlerRecords]
      .filter(record => record.winrate !== null && record.matches > 0)
      .sort((a, b) =>
        number(b.winrate) - number(a.winrate) ||
        number(b.matches) - number(a.matches)
      )[0] || null
  };

  Object.entries(highlights).forEach(([key, record]) => {
    const container = $(`[data-highlight="${key}"]`, root);
    if (!container) return;

    const value = $("strong", container);
    const label = $("small", container);

    if (!record) {
      if (value) value.textContent = "—";
      if (label) label.textContent = "SIN DATOS";
      return;
    }

    if (value) {
      value.textContent = key === "winrate"
        ? `${record.winrate}%`
        : record.name;
    }

    if (label) {
      const labels = {
        wins: `${record.wins} VICTORIAS`,
        matches: `${record.matches} COMBATES`,
        titles: `${record.titles} COMBATES TITULARES`,
        winrate: `${record.wins} VICTORIAS REGISTRADAS`
      };

      label.textContent = labels[key];
    }
  });
}

function renderOverview() {
  setText("[data-total-wrestlers]", wrestlers.length);
  setText("[data-total-players]", players.length);
  setText("[data-total-teams]", teams.length);
  setText("[data-total-matches]", totalMatches);

  setText("[data-category-count='wrestlers']", `${wrestlers.length} REGISTROS`);
  setText("[data-category-count='players']", `${players.length} REGISTROS`);
  setText("[data-category-count='teams']", `${teams.length} REGISTROS`);
}

/* =========================================================================
   FICHA: SECCIONES E IDENTIDAD
   ========================================================================= */

function setSectionVisible(name, visible) {
  const section = $(`[data-detail-section="${name}"]`, detail);
  if (section) section.hidden = !visible;
}

function resetDetailSections() {
  [
    "stats",
    "info",
    "attributes",
    "characters",
    "members",
    "timeline",
    "matches",
    "achievements"
  ].forEach(name => setSectionVisible(name, false));

  [
    "detail-stats",
    "detail-info",
    "detail-attributes",
    "detail-characters",
    "detail-members",
    "detail-timeline",
    "detail-matches",
    "detail-achievements"
  ].forEach(selector => {
    const element = $(`[data-${selector}]`, detail);
    if (element) element.innerHTML = "";
  });
}

function setProfileIdentity({
  image,
  name,
  kicker,
  nickname = "",
  type = "",
  status = "",
  brand = "",
  id = ""
}) {
  setImage($("[data-detail-image]", detail), image, name);

  setText("[data-detail-title]", name, detail);
  setText("[data-detail-kicker]", kicker, detail);
  setText("[data-detail-nickname]", nickname, detail);
  setText("[data-detail-type]", type, detail);
  setText("[data-detail-status]", status, detail);
  setText("[data-detail-brand]", brand, detail);
  setText("[data-detail-id]", id, detail);

  setHidden("[data-detail-nickname]", !nickname, detail);
  setHidden("[data-detail-brand]", !brand, detail);
}

function infoMarkup(label, value) {
  if (value === undefined || value === null || value === "") return "";

  return `
    <div class="tw-record-info-item">
      <span>${safe(label)}</span>
      <strong>${safe(value)}</strong>
    </div>
  `;
}

function renderInfo(items) {
  const container = $("[data-detail-info]", detail);
  if (!container) return;

  const html = items.map(([label, value]) =>
    infoMarkup(label, value)
  ).filter(Boolean).join("");

  container.innerHTML = html ||
    `<p class="tw-record-empty-note">No hay información adicional registrada.</p>`;

  setSectionVisible("info", Boolean(html));
}

function renderStats(stats) {
  const container = $("[data-detail-stats]", detail);
  if (!container) return;

  const rate = winRate(stats);

  const values = [
    ["COMBATES", stats.matches],
    ["VICTORIAS", stats.wins],
    ["DERROTAS", stats.losses],
    ["EMPATES", stats.draws],
    ["COMBATES TITULARES", stats.titleMatches],
    ["VICTORIAS %", rate == null ? "—" : `${rate}%`]
  ];

  container.innerHTML = values.map(([label, value]) => `
    <article class="tw-record-stat">
      <span>${safe(label)}</span>
      <strong>${safe(value)}</strong>
    </article>
  `).join("");

  setSectionVisible("stats", true);
}

function renderAttributes(attributes) {
  const container = $("[data-detail-attributes]", detail);
  if (!container) return;

  const definitions = [
    ["power", "PODER"],
    ["charisma", "CARISMA"],
    ["micro", "MICRÓFONO"]
  ];

  const values = definitions
    .map(([key, label]) => ({ label, value: attributes?.[key] }))
    .filter(item =>
      item.value !== undefined &&
      item.value !== null &&
      item.value !== ""
    );

  container.innerHTML = values.length
    ? values.map(item => `
        <article class="tw-record-attribute">
          <span>${safe(item.label)}</span>
          <strong>${safe(item.value)}</strong>
        </article>
      `).join("")
    : `<p class="tw-record-empty-note">Atributos todavía no registrados.</p>`;

  setSectionVisible("attributes", true);
}

/* =========================================================================
   FICHA: TRAYECTORIA
   ========================================================================= */

function renderTimeline(entries, emptyMessage = "No hay etapas registradas.") {
  const container = $("[data-detail-timeline]", detail);
  if (!container) return;

  const valid = (entries || []).filter(Boolean);

  if (!valid.length) {
    container.innerHTML = `<p class="tw-record-empty-note">${safe(emptyMessage)}</p>`;
    setSectionVisible("timeline", true);
    return;
  }

  container.innerHTML = `
    <div class="tw-record-timeline-list">
      ${valid.map((entry, index) => `
        <article class="tw-record-timeline-item">
          <span class="tw-record-timeline-item__number">
            ${String(index + 1).padStart(2, "0")}
          </span>
          <div>
            <strong>${safe(entry.name || entry.label || "ETAPA")}</strong>
            <span>${safe(datePeriod(entry.from, entry.to))}</span>
            ${entry.description ? `<p>${safe(entry.description)}</p>` : ""}
          </div>
        </article>
      `).join("")}
    </div>
  `;

  setSectionVisible("timeline", true);
}

function renderWrestlerHistory(wrestler) {
  const timeline = (wrestler.timeline || []).map(item => ({
    name: item.name || wrestler.name,
    from: item.from,
    to: item.to,
    description: item.brand || ""
  }));

  const alteregos = (wrestler.alteregos || []).map(item => ({
    name: item.name || "ALTER EGO",
    from: item.from,
    to: item.to,
    description: "Personaje alternativo"
  }));

  renderTimeline(
    [...timeline, ...alteregos],
    "No hay trayectoria histórica registrada."
  );
}

/* =========================================================================
   FICHA: PERSONAJES DEL JUGADOR
   ========================================================================= */

function renderCharacters(record) {
  const container = $("[data-detail-characters]", detail);
  if (!container) return;

  const linked = record.linked || [];

  if (!linked.length) {
    container.innerHTML = `<p class="tw-record-empty-note">No hay personajes vinculados.</p>`;
    setSectionVisible("characters", true);
    return;
  }

  container.innerHTML = linked.map(item => {
    const wrestler = item.wrestler;
    const name = wrestler?.name || item.id;

    return `
      <article class="tw-record-character">
        <div class="tw-record-character__visual">
          <img src="${safe(wrestlerImage(wrestler))}"
            alt="${safe(name)}" loading="lazy">
        </div>
        <div class="tw-record-character__caption">
          <strong>${safe(name)}</strong>
          <span>${safe(datePeriod(item.from, item.to))}</span>
        </div>
      </article>
    `;
  }).join("");

  $$("img", container).forEach(img => {
    img.addEventListener("error", () => {
      img.onerror = null;
      img.src = FALLBACK_IMAGE;
    }, { once: true });
  });

  setSectionVisible("characters", true);
}

/* =========================================================================
   FICHA: INTEGRANTES DE EQUIPOS Y STABLES
   ========================================================================= */

function renderTeamMembers(team) {
  const container = $("[data-detail-members]", detail);
  if (!container) return;

  const ids = teamMemberIds(team);

  if (!ids.length) {
    container.innerHTML = `<p class="tw-record-empty-note">No hay integrantes registrados.</p>`;
    setSectionVisible("members", true);
    return;
  }

  container.innerHTML = ids.map(id => {
    const wrestler = findWrestler(id);
    const name = wrestler?.name || id;
    const periods = teamMemberPeriods(team, id);

    return `
      <article class="tw-record-member">
        <div class="tw-record-member__visual">
          <img src="${safe(wrestlerImage(wrestler))}"
            alt="${safe(name)}" loading="lazy">
        </div>
        <div class="tw-record-member__caption">
          <strong>${safe(name)}</strong>
          ${periods.length
            ? periods.map(period => `
                <span>${safe(datePeriod(period.from, period.to))}</span>
              `).join("")
            : `<span>PERÍODO NO INDICADO</span>`}
        </div>
      </article>
    `;
  }).join("");

  $$("img", container).forEach(img => {
    img.addEventListener("error", () => {
      img.onerror = null;
      img.src = FALLBACK_IMAGE;
    }, { once: true });
  });

  setSectionVisible("members", true);
}

function renderTeamTimeline(team) {
  const entries = (team.timeline || []).map(stage => ({
    name: team.name,
    from: stage.from,
    to: stage.to,
    description: `${(stage.members || []).length} integrantes registrados`
  }));

  if (!entries.length && (team.from || team.to)) {
    entries.push({
      name: team.name,
      from: team.from,
      to: team.to
    });
  }

  renderTimeline(entries, "No hay etapas de actividad registradas.");
}

/* =========================================================================
   FICHA: LOGROS
   ========================================================================= */

function renderAchievements(source) {
  const container = $("[data-detail-achievements]", detail);
  if (!container) return;

  const achievements = Array.isArray(source.achievements)
    ? source.achievements : [];

  if (!achievements.length) {
    container.innerHTML = `
      <p class="tw-record-empty-note">
        No hay logros individuales cargados en la base de datos.
      </p>
    `;
    setSectionVisible("achievements", true);
    return;
  }

  container.innerHTML = achievements.map(item => {
    const title = typeof item === "string"
      ? item
      : item.title || item.name || "LOGRO";

    const date = typeof item === "object" ? item.date : "";
    const description = typeof item === "object"
      ? item.description : "";

    return `
      <article class="tw-record-achievement">
        <span>★</span>
        <div>
          <strong>${safe(title)}</strong>
          ${date ? `<time>${safe(date)}</time>` : ""}
          ${description ? `<p>${safe(description)}</p>` : ""}
        </div>
      </article>
    `;
  }).join("");

  setSectionVisible("achievements", true);
}

/* =========================================================================
   APERTURA DE PERFILES
   ========================================================================= */

function openWrestler(record) {
  const wrestler = record.source;

  setProfileIdentity({
    image: record.image,
    name: record.name,
    kicker: "SUPERSTAR PROFILE",
    nickname: record.nickname,
    type: "SUPERSTAR",
    status: record.status,
    brand: record.brand,
    id: record.id
  });

  renderStats(record.stats);

  renderInfo([
    ["NOMBRE", wrestler.name],
    ["APODO", wrestler.nickname],
    ["MARCA", wrestler.brand],
    ["STABLE", wrestler.stable],
    ["FINISHER", wrestler.finisher]
  ]);

  renderAttributes(wrestler.attributes || {});
  renderWrestlerHistory(wrestler);
  renderMatches(record.history, wrestler.id);
  renderAchievements(wrestler);
}

function openPlayer(record) {
  const player = record.source;

  setProfileIdentity({
    image: record.image,
    name: record.name,
    kicker: "PLAYER PROFILE",
    type: "PLAYER",
    status: record.status,
    id: record.id
  });

  renderStats(record.stats);

  renderInfo([
    ["JUGADOR", player.name],
    ["PAÍS", player.country],
    ["ESTADO", player.status],
    ["PERSONAJES VINCULADOS", record.linkedCount]
  ]);

  renderCharacters(record);

  renderTimeline(
    record.linked.map(item => ({
      name: item.wrestler?.name || item.id,
      from: item.from,
      to: item.to
    })),
    "No hay trayectoria de personajes registrada."
  );

  renderMatches(
    record.history,
    null,
    "No hay combates vinculados a los personajes de este jugador."
  );
}

function openTeam(record) {
  const team = record.source;

  setProfileIdentity({
    image: record.image,
    name: record.name,
    kicker: "TEAM & FACTION PROFILE",
    type: teamTypeLabel(team.type),
    status: team.status,
    id: record.id
  });

  renderInfo([
    ["AGRUPACIÓN", team.name],
    ["TIPO", teamTypeLabel(team.type)],
    ["ESTADO", team.status],
    ["INTEGRANTES REGISTRADOS", record.members],
    ["INICIO", team.from],
    ["FINALIZACIÓN", team.to]
  ]);

  renderTeamMembers(team);
  renderTeamTimeline(team);

  renderMatches(
    [],
    null,
    "El historial colectivo requiere identificar los combates disputados por la agrupación como equipo."
  );

  renderAchievements(team);
}

function openRecord(index) {
  const record = state.filtered[index];
  if (!record) return;

  lastFocusedElement = document.activeElement;
  resetDetailSections();

  if (record.kind === "wrestler") openWrestler(record);
  if (record.kind === "player") openPlayer(record);
  if (record.kind === "team") openTeam(record);

  detail.classList.add("is-open");
  detail.setAttribute("aria-hidden", "false");
  document.body.classList.add("tw-record-detail-open");

  const scroll = $("[data-record-detail-scroll]", detail);
  if (scroll) scroll.scrollTop = 0;

  window.setTimeout(() => {
    $("[role='dialog']", detail)?.focus({ preventScroll: true });
  }, 350);
}

function closeRecord() {
  if (!detail.classList.contains("is-open")) return;

  detail.classList.remove("is-open");
  detail.setAttribute("aria-hidden", "true");
  document.body.classList.remove("tw-record-detail-open");

  if (lastFocusedElement?.focus) lastFocusedElement.focus();
}

/* =========================================================================
   TEMA
   ========================================================================= */

function applyTheme(theme) {
  activeTheme = theme === "light" ? "light" : "dark";

  document.documentElement.dataset.recordsTheme = activeTheme;
  document.body.dataset.recordsTheme = activeTheme;

  const isDark = activeTheme === "dark";

  $$("[data-records-theme-icon]", document).forEach(element => {
    element.textContent = isDark ? "☼" : "☾";
  });

  $$("[data-records-theme-label]", document).forEach(element => {
    element.textContent = isDark ? "CLARO" : "OSCURO";
  });

  const meta = $("meta[name='theme-color']");
  if (meta) meta.content = isDark ? "#090909" : "#f4f4f4";

  try {
    localStorage.setItem("tw-records-theme", activeTheme);
  } catch (_) {}
}

function initTheme() {
  let saved = "dark";

  try {
    saved = localStorage.getItem("tw-records-theme") || "dark";
  } catch (_) {}

  applyTheme(saved);

  $$("[data-records-theme-toggle]", document).forEach(button => {
    button.addEventListener("click", () => {
      applyTheme(activeTheme === "dark" ? "light" : "dark");
    });
  });
}

/* =========================================================================
   EVENTOS DE INTERFAZ
   ========================================================================= */

function bindEvents() {
  $$("[data-record-category]", root).forEach(button => {
    button.addEventListener("click", () => {
      changeCategory(button.dataset.recordCategory);
    });
  });

  const search = $("[data-record-search]", root);

  search?.addEventListener("input", () => {
    state.search = search.value;
    updateFilteredRecords();
  });

  $("[data-record-search-clear]", root)?.addEventListener("click", () => {
    if (search) search.value = "";

    state.search = "";
    updateFilteredRecords();
    search?.focus();
  });

  const sort = $("[data-record-sort]", root);

  sort?.addEventListener("change", () => {
    state.sort = sort.value || "name";
    updateFilteredRecords();
  });

  root.addEventListener("click", event => {
    const target = event.target;

    const filter = target.closest("[data-filter-key]");

    if (filter) {
      const key = filter.dataset.filterKey;
      state[key] = filter.dataset.filterValue || "all";

      $$(`[data-filter-key="${key}"]`, root).forEach(button => {
        const active = button === filter;

        button.classList.toggle("is-active", active);
        button.setAttribute("aria-pressed", String(active));
      });

      updateFilteredRecords();
      return;
    }

    const letter = target.closest("[data-record-letter]");

    if (letter) {
      state.letter = letter.dataset.recordLetter || "all";
      renderAlphabet();
      updateFilteredRecords();
      return;
    }

    const card = target.closest("[data-record-index]");

    if (card) {
      openRecord(Number(card.dataset.recordIndex));
      return;
    }

    if (target.closest("[data-record-reset]")) {
      resetFilters();
      return;
    }

    if (target.closest("[data-record-prev]")) {
      state.page = Math.max(1, state.page - 1);
      renderCards();
      return;
    }

    if (target.closest("[data-record-next]")) {
      const pages = Math.max(
        1,
        Math.ceil(state.filtered.length / PAGE_SIZE)
      );

      state.page = Math.min(pages, state.page + 1);
      renderCards();
    }
  });

  $$("[data-record-detail-close]", detail).forEach(button => {
    button.addEventListener("click", closeRecord);
  });

  document.addEventListener("keydown", event => {
    if (event.key === "Escape") closeRecord();
  });

  document.addEventListener("gesturestart", event => {
    event.preventDefault();
  }, { passive: false });

  document.addEventListener("gesturechange", event => {
    event.preventDefault();
  }, { passive: false });
}

/* =========================================================================
   INICIALIZACIÓN
   ========================================================================= */

async function init() {
  try {
    await loadEvents();

    const statsMap = buildMatchHistory();

    wrestlerRecords = makeWrestlerRecords(statsMap);
    playerRecords = makePlayerRecords(statsMap);
    teamRecords = makeTeamRecords();

    renderOverview();
    renderHighlights();

    initTheme();
    bindEvents();
    changeCategory("wrestlers");

    console.info("[Trivias Wrestling] Records Archive listo.", {
      wrestlers: wrestlerRecords.length,
      players: playerRecords.length,
      teams: teamRecords.length,
      events: allEvents.length,
      matches: totalMatches
    });

  } catch (error) {
    console.error("[Records]", error);

    const grid = $("[data-record-grid]", root);

    if (grid) {
      grid.innerHTML = `
        <div class="tw-records-loading">
          <strong>ERROR AL CARGAR EL ARCHIVO</strong>
          <small>${safe(error.message || "REVISÁ LOS DATOS Y VOLVÉ A INTENTAR.")}</small>
        </div>
      `;

      grid.setAttribute("aria-busy", "false");
    }
  }
}

init();

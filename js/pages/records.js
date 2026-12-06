
/* =========================================================
   TRIVIAS WRESTLING — RECORDS ARCHIVE
   Catálogo conectado: Superstars / Players / Teams / Championships
   ========================================================= */

import { wrestlers } from "../luchadores.js";
import { players } from "../../data/jugadores.js";
import { teams } from "../equipos.js";

const $ = (s, p = document) => p.querySelector(s);
const $$ = (s, p = document) => [...p.querySelectorAll(s)];

const root = $("[data-records-root]");
const detail = $("[data-record-detail]");

if (!root || !detail) {
  throw new Error("[Records] Estructura HTML incompleta.");
}

const PAGE_SIZE = 24;
const FALLBACK = "images/renders/Vacante.webp";

const EVENT_FILES = [
  ["data/weekly/raw.json", "RAW", "WEEKLY"],
  ["data/weekly/smackdown.json", "SMACKDOWN", "WEEKLY"],
  ["data/weekly/nxt.json", "NXT", "WEEKLY"],
  ["data/weekly/speed.json", "SPEED", "WEEKLY"],
  ["data/weekly/AAA.json", "AAA", "WEEKLY"],
  ["data/events/PLE.json", "PLE", "PLE"],
  ["data/events/lives.json", "LIVE", "LIVE EVENT"],
  ["data/events/speciales.json", "ESPECIAL", "SPECIAL"],
  ["data/events/takeovers.json", "TAKEOVER", "TAKEOVER"]
];

const CHAMPIONSHIP_FILES = [
  "data/campeonatos/NXT-championship.json",
  "data/campeonatos/USA-championship.json",
  "data/campeonatos/World-tag-championship.json",
  "data/campeonatos/intercontinental.json",
  "data/campeonatos/undisputed-wwe.json",
  "data/campeonatos/world-heavyweight.json"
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

let events = [];
let championships = [];
let wrestlerHistory = new Map();
let wrestlerReigns = new Map();
let totalMatches = 0;

let wrestlerRecords = [];
let playerRecords = [];
let teamRecords = [];
let championshipRecords = [];

let activeTheme = "dark";
let lastFocus = null;

/* =========================================================
   UTILIDADES
   ========================================================= */

const norm = value =>
  String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLocaleLowerCase("es");

const esc = value =>
  String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[char]));

const num = value =>
  Number.isFinite(Number(value)) ? Number(value) : 0;

const uniq = values =>
  [...new Set(values.filter(value =>
    value !== undefined &&
    value !== null &&
    value !== ""
  ))];

const date = value => {
  if (!value) return null;

  const string = String(value).trim();
  let result;

  if (/^\d{2}\/\d{2}\/\d{4}$/.test(string)) {
    const [day, month, year] = string.split("/").map(Number);
    result = new Date(Date.UTC(year, month - 1, day));
  } else if (/^\d{4}-\d{2}-\d{2}$/.test(string)) {
    const [year, month, day] = string.split("-").map(Number);
    result = new Date(Date.UTC(year, month - 1, day));
  } else {
    result = new Date(string);
  }

  return Number.isNaN(result.getTime()) ? null : result;
};

const dateNum = value => date(value)?.getTime() || 0;

const dateText = value => {
  const result = date(value);

  return result
    ? new Intl.DateTimeFormat("es-AR", {
        day: "2-digit",
        month: "long",
        year: "numeric",
        timeZone: "UTC"
      }).format(result).toUpperCase()
    : (value || "FECHA NO INDICADA");
};

const period = (from, to) =>
  `${from || "FECHA NO INDICADA"} — ${
    to == null ? "ACTUALIDAD" : to || "FECHA NO INDICADA"
  }`;

const text = (selector, value, parent = root) => {
  const element = $(selector, parent);
  if (element) element.textContent = value ?? "";
};

const visible = (selector, enabled, parent = detail) => {
  const element = $(selector, parent);
  if (element) element.hidden = !enabled;
};

const setImage = (element, source, alt = "") => {
  if (!element) return;

  element.onerror = () => {
    element.onerror = null;
    element.src = FALLBACK;
  };

  element.src = source || FALLBACK;
  element.alt = alt;
};

/* =========================================================
   IDENTIFICACIÓN DE LUCHADORES
   ========================================================= */

const wrestlerById = new Map(
  wrestlers.map(wrestler => [norm(wrestler.id), wrestler])
);

const aliases = new Map();

wrestlers.forEach(wrestler => {
  [
    wrestler.id,
    wrestler.name,
    ...(wrestler.alteregos || []).map(alterego => alterego.name)
  ]
    .filter(Boolean)
    .forEach(name => aliases.set(norm(name), wrestler.id));
});

function wrestler(value) {
  const key = norm(value);

  return (
    wrestlerById.get(key) ||
    wrestlerById.get(norm(aliases.get(key))) ||
    null
  );
}

function canonical(value) {
  return wrestler(value)?.id || null;
}

function wrestlerImage(record) {
  if (!record) return FALLBACK;

  const timeline = [...(record.timeline || [])].reverse();
  const alteregos = [...(record.alteregos || [])].reverse();

  return (
    timeline.find(item => item.to == null && item.image)?.image ||
    alteregos.find(item => item.to == null && item.image)?.image ||
    [...timeline, ...alteregos].find(item => item.image)?.image ||
    FALLBACK
  );
}

function wrestlerLabel(value) {
  return wrestler(value)?.name || String(value || "Participante");
}

/* =========================================================
   CARGA DE JSON
   ========================================================= */

async function json(path) {
  try {
    const response = await fetch(path, {
      headers: { Accept: "application/json" }
    });

    if (!response.ok) {
      throw new Error(`${response.status} ${path}`);
    }

    return await response.json();
  } catch (error) {
    console.warn("[Records] No se pudo cargar:", path, error);
    return null;
  }
}

function eventEntries(data, label) {
  if (!data || typeof data !== "object") return [];

  if (data.shows && typeof data.shows === "object") {
    return Object.entries(data.shows).map(([id, event]) => ({
      ...event,
      id: event.id || id
    }));
  }

  if (Array.isArray(data.events) || Array.isArray(data)) {
    return (data.events || data).map((event, index) => ({
      ...event,
      id: event.id || `${label}-${index + 1}`
    }));
  }

  return Object.entries(data)
    .filter(([key, event]) =>
      !["year", "season", "metadata", "config"].includes(key) &&
      event &&
      Array.isArray(event.matches)
    )
    .map(([id, event]) => ({
      ...event,
      id: event.id || id
    }));
}

async function loadEvents() {
  const batches = await Promise.all(
    EVENT_FILES.map(async ([path, label, category]) => {
      const data = await json(path);

      return eventEntries(data, label).map(event => ({
        ...event,
        id: String(event.id || ""),
        name: event.name || event.title || event.id || "EVENTO",
        date: event.date || event.startDate || "",
        brand: event.brand || label,
        category,
        sourcePath: path,
        matches: Array.isArray(event.matches) ? event.matches : []
      }));
    })
  );

  const map = new Map();

  batches.flat().forEach(event => {
    if (event.id) {
      map.set(`${event.sourcePath}:${event.id}`, event);
    }
  });

  events = [...map.values()].sort(
    (a, b) => dateNum(b.date) - dateNum(a.date)
  );
}

async function loadChampionships() {
  const files = await Promise.all(
    CHAMPIONSHIP_FILES.map(async path => {
      const data = await json(path);

      if (!data) return null;

      const id =
        data.id ||
        path.split("/").pop().replace(".json", "");

      return {
        ...data,
        id,
        sourcePath: path,
        reigns: Array.isArray(data.reigns) ? data.reigns : [],
        timeline: Array.isArray(data.timeline) ? data.timeline : []
      };
    })
  );

  championships = files.filter(Boolean);
}

/* =========================================================
   SISTEMA DE COMBATES
   ========================================================= */

function sidesOf(match) {
  const sides = Object.entries(match || {})
    .filter(([key, value]) =>
      /^side[A-Z]$/i.test(key) && Array.isArray(value)
    )
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([, values]) =>
      values
        .map(value =>
          typeof value === "string"
            ? value
            : value?.id || value?.name || ""
        )
        .filter(Boolean)
    );

  if (sides.length) return sides;

  if (Array.isArray(match?.participants)) {
    const participants = match.participants
      .map(value =>
        typeof value === "string"
          ? value
          : value?.id || value?.name || ""
      )
      .filter(Boolean);

    if (participants.length) return [participants];
  }

  return [];
}

function resultsOf(match, sides) {
  const results = new Map();
  const scores = Array.isArray(match.scores)
    ? match.scores.map(Number)
    : [];

  if (
    scores.length === sides.length &&
    scores.every(Number.isFinite)
  ) {
    const highest = Math.max(...scores);
    const draw = scores.every(score => score === highest);

    sides.forEach((side, index) => {
      side.forEach(name => {
        const id = canonical(name);

        if (id) {
          results.set(
            id,
            draw
              ? "draw"
              : scores[index] === highest
                ? "win"
                : "loss"
          );
        }
      });
    });

    return results;
  }

  if (match.winner) {
    const winners = new Set(
      (Array.isArray(match.winner) ? match.winner : [match.winner])
        .map(canonical)
        .filter(Boolean)
    );

    sides.flat().forEach(name => {
      const id = canonical(name);

      if (id) {
        results.set(id, winners.has(id) ? "win" : "loss");
      }
    });
  }

  return results;
}

const emptyStats = () => ({
  matches: 0,
  appearances: 0,
  wins: 0,
  losses: 0,
  draws: 0,
  titleMatches: 0
});

function buildMatchHistory() {
  const stats = new Map();
  const history = new Map();
  let count = 0;

  events.forEach(event => {
    event.matches.forEach((match, index) => {
      const sides = sidesOf(match);

      const ids = uniq(
        sides.flat().map(canonical).filter(Boolean)
      );

      if (!ids.length) return;

      const results = resultsOf(match, sides);

      const record = {
        id: `${event.sourcePath}:${event.id}:${index}`,
        eventId: event.id,
        eventName: event.name,
        eventDate: event.date,
        eventBrand: event.brand,
        eventSource: event.sourcePath,
        matchIndex: index,
        position: match.position || "",
        type: match.type || "",
        stipulation: match.match || match.stipulation || "",
        championship: match.championship || "",
        sides,
        participantIds: ids,
        description:
          sides.length > 1
            ? sides
                .map((side, sideIndex) =>
                  `${String.fromCharCode(65 + sideIndex)}: ${
                    side.map(wrestlerLabel).join(" & ")
                  }`
                )
                .join(" VS ")
            : sides[0].map(wrestlerLabel).join(" · "),
        scores: Array.isArray(match.scores) ? match.scores : [],
        results
      };

      ids.forEach(id => {
        if (!stats.has(id)) {
          stats.set(id, emptyStats());
        }

        const wrestlerStats = stats.get(id);

        wrestlerStats.matches++;
        wrestlerStats.appearances++;

        if (record.championship) {
          wrestlerStats.titleMatches++;
        }

        const result = results.get(id);

        if (result === "win") wrestlerStats.wins++;
        if (result === "loss") wrestlerStats.losses++;
        if (result === "draw") wrestlerStats.draws++;

        if (!history.has(id)) {
          history.set(id, []);
        }

        history.get(id).push(record);
      });

      count++;
    });
  });

  history.forEach(list => {
    list.sort(
      (a, b) => dateNum(b.eventDate) - dateNum(a.eventDate)
    );
  });

  wrestlerHistory = history;
  totalMatches = count;

  return stats;
}

const statsFor = (id, map) => ({
  ...emptyStats(),
  ...(map.get(id) || {})
});

const rate = stats => {
  const total = stats.wins + stats.losses + stats.draws;

  return total
    ? Math.round(stats.wins / total * 100)
    : null;
};

/* =========================================================
   CONSTRUCCIÓN DE CATÁLOGOS
   ========================================================= */

function makeWrestlers(stats) {
  return wrestlers.map(record => {
    const wrestlerStats = statsFor(record.id, stats);

    return {
      kind: "wrestler",
      id: record.id,
      name: record.name || record.id,
      image: wrestlerImage(record),
      brand: record.brand || "",
      status: norm(record.brand) === "alumni" ? "Alumni" : "Roster",
      type: "Superstar",
      nickname: record.nickname || "",
      stats: wrestlerStats,
      wins: wrestlerStats.wins,
      losses: wrestlerStats.losses,
      matches: wrestlerStats.matches,
      titles: wrestlerStats.titleMatches,
      winrate: rate(wrestlerStats),
      history: wrestlerHistory.get(record.id) || [],
      source: record
    };
  });
}

function makePlayers(stats) {
  return players.map(player => {
    const linked = (player.wrestlers || []).map(item => ({
      wrestler: wrestler(item.id),
      id: wrestler(item.id)?.id || item.id,
      from: item.from || "",
      to: item.to ?? null
    }));

    const playerStats = emptyStats();
    const historyMap = new Map();

    linked.forEach(item => {
      if (!item.wrestler) return;

      const wrestlerStats = statsFor(item.wrestler.id, stats);

      Object.keys(playerStats).forEach(key => {
        playerStats[key] += wrestlerStats[key];
      });

      (wrestlerHistory.get(item.wrestler.id) || []).forEach(match => {
        historyMap.set(match.id, match);
      });
    });

    const history = [...historyMap.values()].sort(
      (a, b) => dateNum(b.eventDate) - dateNum(a.eventDate)
    );

    return {
      kind: "player",
      id: player.id,
      name: player.name || player.id,
      image: wrestlerImage(linked.find(item => item.wrestler)?.wrestler),
      country: player.country || "",
      status: player.status || "",
      type: "Player",
      linked,
      linkedCount: linked.length,
      stats: playerStats,
      wins: playerStats.wins,
      losses: playerStats.losses,
      matches: history.length,
      titles: playerStats.titleMatches,
      winrate: rate(playerStats),
      history,
      source: player
    };
  });
}

function teamType(type) {
  const value = norm(type);

  if (["tag", "team", "tag team", "pareja", "duo"].includes(value)) {
    return "TAG TEAM";
  }

  if (["trio", "trios"].includes(value)) {
    return "TRÍO";
  }

  return "STABLE";
}

function teamIds(team) {
  return Array.isArray(team.id)
    ? team.id.map(String).filter(Boolean)
    : [];
}

function teamMembersAt(team, when) {
  const timestamp = dateNum(when);
  const stages = team.timeline || [];

  const stage = [...stages].reverse().find(item =>
    (!item.from || dateNum(item.from) <= timestamp) &&
    (item.to == null || dateNum(item.to) >= timestamp)
  );

  if (stage?.members?.length) {
    return stage.members
      .map(item => String(item.id || item.name))
      .filter(Boolean);
  }

  return teamIds(team);
}

function teamHistory(team) {
  const history = [];

  events.forEach(event => {
    event.matches.forEach((match, index) => {
      const sides = sidesOf(match);

      if (sides.length < 2) return;

      const members = teamMembersAt(team, event.date);

      if (members.length < 2) return;

      const found = sides.some(side => {
        const ids = side.map(canonical).filter(Boolean);

        return members.every(id =>
          ids.some(value => norm(value) === norm(id))
        );
      });

      if (!found) return;

      const participantIds = sides.flat()
        .map(canonical)
        .filter(Boolean);

      const sourceHistory = wrestlerHistory.get(participantIds[0]) || [];

      const record = sourceHistory.find(item =>
        item.eventSource === event.sourcePath &&
        item.eventId === event.id &&
        item.matchIndex === index
      );

      if (record) history.push(record);
    });
  });

  return history.sort(
    (a, b) => dateNum(b.eventDate) - dateNum(a.eventDate)
  );
}

function makeTeams() {
  return teams.map(team => {
    const members = teamIds(team).length
      ? teamIds(team)
      : uniq(
          (team.timeline || []).flatMap(stage =>
            (stage.members || []).map(member => member.id || member.name)
          )
        );

    const memberRecords = members.map(wrestler).filter(Boolean);
    const history = teamHistory(team);

    const wins = history.filter(match =>
      match.sides.some(side =>
        side.every(id => match.results.get(canonical(id)) === "win") &&
        match.results.size > 0
      )
    ).length;

    return {
      kind: "team",
      id: members.join("|") || team.name,
      name: team.name || "AGRUPACIÓN",
      image: team.image || wrestlerImage(memberRecords[0]),
      status: team.status || "",
      type: team.type || "stable",
      brand: "",
      members: members.length,
      memberNames: memberRecords.map(item => item.name),
      history,
      matches: history.length,
      wins,
      losses: null,
      titles: history.filter(item => item.championship).length,
      winrate: null,
      source: team
    };
  });
}

function reignChampionNames(reign) {
  const value =
    reign.champion ??
    reign.champions ??
    reign.wrestlers ??
    "";

  if (Array.isArray(value)) {
    return value
      .map(item =>
        typeof item === "string"
          ? item
          : item?.name || item?.id || ""
      )
      .filter(Boolean);
  }

  return String(value)
    .split(/\s*&\s*|\s*,\s*/)
    .filter(Boolean);
}

function makeChampionshipRecords() {
  return championships.map(championship => {
    const current = championship.reigns
      .filter(reign => reign.endDate == null || reign.endDate === "")
      .slice(-1);

    const reigns = championship.reigns;
    const champion = current[0] || reigns[0] || null;
    const championNames = champion
      ? reignChampionNames(champion)
      : [];

    const image =
      champion?.image ||
      championship.timeline.find(item => item.to == null)?.image ||
      championship.timeline.at(-1)?.image ||
      FALLBACK;

    return {
      kind: "championship",
      id: championship.id,
      name: championship.name || championship.id,
      image,
      status: championship.status || "",
      type: "Championship",
      brand: "",
      reigns: reigns.length,
      currentChampion: championNames.join(" & "),
      history: [],
      source: championship
    };
  });
}

/* =========================================================
   HISTORIAL DE CAMPEONATOS
   ========================================================= */

function buildReigns() {
  const map = new Map();

  championships.forEach(championship => {
    championship.reigns.forEach(reign => {
      reignChampionNames(reign).forEach(name => {
        const id = canonical(name);

        if (!id) return;

        if (!map.has(id)) {
          map.set(id, []);
        }

        map.get(id).push({
          ...reign,
          championshipId: championship.id,
          championshipName: championship.name || championship.id
        });
      });
    });
  });

  map.forEach(list => {
    list.sort(
      (a, b) => dateNum(b.startDate) - dateNum(a.startDate)
    );
  });

  wrestlerReigns = map;
}

/* =========================================================
   CATEGORÍAS Y FILTROS
   ========================================================= */

const configs = {
  wrestlers: {
    title: "CATÁLOGO DE LUCHADORES",
    kicker: "SUPERSTAR DATABASE",
    desc: "Roster, Alumni y estadísticas individuales.",
    result: "SUPERSTARS"
  },

  players: {
    title: "CATÁLOGO DE JUGADORES",
    kicker: "PLAYER DATABASE",
    desc: "Intérpretes, personajes y trayectorias.",
    result: "PLAYERS"
  },

  teams: {
    title: "CATÁLOGO DE AGRUPACIONES",
    kicker: "TEAMS & FACTIONS DATABASE",
    desc: "Parejas, tríos y stables registrados.",
    result: "TEAMS & STABLES"
  },

  championships: {
    title: "CATÁLOGO DE CAMPEONATOS",
    kicker: "CHAMPIONSHIP DATABASE",
    desc: "Campeones, reinados y linajes históricos.",
    result: "CHAMPIONSHIPS"
  }
};

const records = () => ({
  wrestlers: wrestlerRecords,
  players: playerRecords,
  teams: teamRecords,
  championships: championshipRecords
}[state.category] || []);

function filterValue(record, key) {
  if (key === "type" && state.category === "teams") {
    return teamType(record.type);
  }

  return record[key] || "";
}

function renderFilters() {
  ["type", "status", "brand"].forEach(key => {
    const box = $(`[data-filter-options="${key}"]`);
    const wrap = $(`[data-filter-container="${key}"]`);

    if (!box || !wrap) return;

    const values = uniq(
      records()
        .map(record => filterValue(record, key))
        .filter(Boolean)
    ).sort((a, b) => a.localeCompare(b, "es"));

    if (!values.length) {
      wrap.hidden = true;
      box.innerHTML = "";
      state[key] = "all";
      return;
    }

    wrap.hidden = false;

    box.innerHTML = [
      { value: "all", label: "TODOS" },
      ...values.map(value => ({
        value,
        label: value
      }))
    ].map(item => `
      <button
        type="button"
        class="tw-record-filter-button ${
          state[key] === item.value ? "is-active" : ""
        }"
        data-filter-key="${key}"
        data-filter-value="${esc(item.value)}"
        aria-pressed="${state[key] === item.value}"
      >${esc(item.label)}</button>
    `).join("");
  });
}

function matches(record) {
  const searchable = norm([
    record.name,
    record.id,
    record.nickname,
    record.brand,
    record.status,
    record.country,
    record.currentChampion,
    ...(record.memberNames || []),
    ...(record.linked || []).map(item =>
      item.wrestler?.name || item.id
    )
  ].join(" "));

  if (state.search && !searchable.includes(norm(state.search))) {
    return false;
  }

  for (const key of ["type", "status", "brand"]) {
    if (
      state[key] !== "all" &&
      filterValue(record, key) !== state[key]
    ) {
      return false;
    }
  }

  if (
    state.letter !== "all" &&
    norm(record.name).charAt(0) !== norm(state.letter)
  ) {
    return false;
  }

  return true;
}

function sortList(list) {
  return [...list].sort((a, b) =>
    state.sort === "name"
      ? a.name.localeCompare(b.name, "es")
      : num(b[state.sort]) - num(a[state.sort]) ||
        a.name.localeCompare(b.name, "es")
  );
}

/* =========================================================
   TARJETAS DEL CATÁLOGO
   ========================================================= */

function card(record, index) {
  const tag = record.kind === "team"
    ? teamType(record.type)
    : record.kind.toUpperCase();

  const line =
    record.kind === "wrestler"
      ? `${record.brand || "MARCA NO INDICADA"} · ${record.status}`
      : record.kind === "player"
        ? `${record.country || "PAÍS NO INDICADO"} · ${record.linkedCount} PERSONAJES`
        : record.kind === "team"
          ? `${tag} · ${record.members} INTEGRANTES`
          : record.status || "TÍTULO";

  const metrics =
    record.kind === "wrestler"
      ? [["VICTORIAS", record.wins], ["COMBATES", record.matches]]
      : record.kind === "player"
        ? [["PERSONAJES", record.linkedCount], ["COMBATES", record.matches]]
        : record.kind === "team"
          ? [["INTEGRANTES", record.members], ["COMBATES", record.matches]]
          : [["REINADOS", record.reigns], ["CAMPEÓN", record.currentChampion || "—"]];

  return `
    <button
      class="tw-record-card"
      type="button"
      data-record-index="${index}"
      aria-label="Abrir ficha de ${esc(record.name)}"
    >
      <span class="tw-record-card__visual">
        <img
          src="${esc(record.image)}"
          alt="${esc(record.name)}"
          loading="lazy"
        >
        <small>${esc(tag)}</small>
        <i>↗</i>
      </span>

      <span class="tw-record-card__content">
        <strong>${esc(record.name)}</strong>
        <span>${esc(line)}</span>

        <span class="tw-record-card__metrics">
          ${metrics.map(([label, value]) => `
            <span>
              <b>${esc(value ?? "—")}</b>
              <small>${esc(label)}</small>
            </span>
          `).join("")}
        </span>
      </span>
    </button>
  `;
}

function renderCards() {
  const grid = $("[data-record-grid]");
  const empty = $("[data-record-empty]");
  const pagination = $("[data-record-pagination]");

  const total = state.filtered.length;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  state.page = Math.min(state.page, pages);

  const start = (state.page - 1) * PAGE_SIZE;
  const items = state.filtered.slice(start, start + PAGE_SIZE);

  grid.innerHTML = items
    .map((record, index) => card(record, start + index))
    .join("");

  grid.setAttribute("aria-busy", "false");

  $$("img", grid).forEach(img => {
    img.addEventListener("error", () => {
      img.onerror = null;
      img.src = FALLBACK;
    }, { once: true });
  });

  empty.hidden = total !== 0;
  pagination.hidden = total <= PAGE_SIZE;

  text("[data-results-visible]", total);
  text("[data-directory-counter]", String(total).padStart(2, "0"));
  text("[data-record-page]", `${state.page} / ${pages}`);
  text("[data-results-title]", configs[state.category].result);

  $("[data-record-prev]").disabled = state.page <= 1;
  $("[data-record-next]").disabled = state.page >= pages;
}

function update() {
  state.filtered = sortList(
    records().filter(matches)
  );

  state.page = 1;
  renderCards();
}

function alphabet() {
  $$("[data-record-letter]").forEach(button => {
    const active =
      norm(button.dataset.recordLetter) === norm(state.letter);

    button.classList.toggle("is-active", active);
    button.setAttribute("aria-pressed", String(active));
  });
}

function changeCategory(category) {
  if (!configs[category]) return;

  state.category = category;
  state.type = "all";
  state.status = "all";
  state.brand = "all";
  state.letter = "all";
  state.page = 1;

  $$("[data-record-category]").forEach(button => {
    const active = button.dataset.recordCategory === category;

    button.classList.toggle("is-active", active);
    button.setAttribute("aria-pressed", String(active));
  });

  const config = configs[category];

  text("[data-directory-kicker]", config.kicker);
  text("[data-directory-title]", config.title);
  text("[data-directory-description]", config.desc);

  renderFilters();
  alphabet();
  update();
}

function reset() {
  state.search = "";
  state.type = "all";
  state.status = "all";
  state.brand = "all";
  state.letter = "all";
  state.sort = "name";

  const search = $("[data-record-search]");
  const sort = $("[data-record-sort]");

  if (search) search.value = "";
  if (sort) sort.value = "name";

  renderFilters();
  alphabet();
  update();
}

/* =========================================================
   FICHA LATERAL
   ========================================================= */

function section(key, enabled = true) {
  visible(`[data-detail-section="${key}"]`, enabled);
}

function resetDetail() {
  $$("[data-detail-section]", detail).forEach(section => {
    section.hidden = true;
  });

  $$(
    "[data-detail-stats], [data-detail-info], [data-detail-attributes], " +
    "[data-detail-characters], [data-detail-members], [data-detail-timeline], " +
    "[data-detail-matches], [data-detail-reigns], [data-detail-achievements]",
    detail
  ).forEach(element => {
    element.innerHTML = "";
  });
}

function identity(record, kicker, type) {
  setImage(
    $("[data-detail-image]", detail),
    record.image,
    record.name
  );

  text("[data-detail-title]", record.name);
  text("[data-detail-kicker]", kicker);
  text("[data-detail-type]", type);
  text("[data-detail-status]", record.status || "");
  text("[data-detail-brand]", record.brand || "");
  text("[data-detail-id]", record.id);
  text("[data-detail-nickname]", record.nickname || "");

  visible("[data-detail-nickname]", !!record.nickname);
  visible("[data-detail-brand]", !!record.brand);
}

function info(items) {
  const html = items
    .filter(([, value]) =>
      value !== undefined &&
      value !== null &&
      value !== ""
    )
    .map(([label, value]) => `
      <article>
        <small>${esc(label)}</small>
        <b>${esc(value)}</b>
      </article>
    `)
    .join("");

  $("[data-detail-info]").innerHTML = html;
  section("info", !!html);
}

function stats(recordStats) {
  const winRate = rate(recordStats);

  const values = [
    ["COMBATES", recordStats.matches],
    ["VICTORIAS", recordStats.wins],
    ["DERROTAS", recordStats.losses],
    ["EMPATES", recordStats.draws],
    ["COMBATES TITULARES", recordStats.titleMatches],
    ["WIN RATE", winRate === null ? "—" : `${winRate}%`]
  ];

  $("[data-detail-stats]").innerHTML = values
    .map(([label, value]) => `
      <article>
        <small>${esc(label)}</small>
        <b>${esc(value)}</b>
      </article>
    `)
    .join("");

  section("stats");
}

function attributes(values) {
  const items = [
    ["PODER", values?.power],
    ["CARISMA", values?.charisma],
    ["MICRÓFONO", values?.micro]
  ].filter(([, value]) =>
    value !== undefined &&
    value !== null &&
    value !== ""
  );

  $("[data-detail-attributes]").innerHTML = items.length
    ? items.map(([label, value]) => `
        <article>
          <small>${label}</small>
          <b>${esc(value)}</b>
        </article>
      `).join("")
    : "<p>No hay atributos registrados.</p>";

  section("attributes");
}

function timeline(entries, emptyLabel = "No hay trayectoria registrada.") {
  const list = (entries || []).filter(Boolean);

  $("[data-detail-timeline]").innerHTML = list.length
    ? `
      <div class="tw-record-timeline">
        ${list.map((item, index) => `
          <article>
            <b>${String(index + 1).padStart(2, "0")}</b>
            <div>
              <strong>${esc(item.name || item.label || "ETAPA")}</strong>
              <small>${esc(period(item.from, item.to))}</small>
              ${item.description
                ? `<p>${esc(item.description)}</p>`
                : ""}
            </div>
          </article>
        `).join("")}
      </div>
    `
    : `<p class="tw-record-empty-note">${esc(emptyLabel)}</p>`;

  section("timeline");
}

/* =========================================================
   ENLACES A EVENTOS Y COMBATES
   ========================================================= */

function matchUrl(match) {
  const params = new URLSearchParams({
    event: match.eventId,
    source: match.eventSource,
    match: String(match.matchIndex)
  });

  return `events.html?${params}`;
}

function matchList(history, id = null, empty = "No hay combates registrados.") {
  const box = $("[data-detail-matches]");
  const list = Array.isArray(history) ? history : [];

  box.innerHTML = list.length
    ? `
      <div class="tw-record-match-count">
        <b>${list.length}</b>
        <span>COMBATES EN EL ARCHIVO</span>
      </div>

      ${list.map(match => {
        const result = id
          ? match.results.get(id)
          : "";

        return `
          <article class="tw-record-match">
            <small>
              ${esc(dateText(match.eventDate))}
              ·
              ${esc(match.position || match.type || "MATCH")}
            </small>

            <a href="${esc(matchUrl(match))}">
              ${esc(match.eventName)}
              <i>↗</i>
            </a>

            ${match.championship
              ? `<b>${esc(match.championship)}</b>`
              : ""}

            <p>${esc(match.description)}</p>

            <footer>
              ${match.scores.length
                ? `<span>MARCADOR ${esc(match.scores.join(" — "))}</span>`
                : ""}

              ${result
                ? `<strong class="is-${result}">
                    ${
                      result === "win"
                        ? "VICTORIA"
                        : result === "loss"
                          ? "DERROTA"
                          : "EMPATE"
                    }
                  </strong>`
                : ""}
            </footer>
          </article>
        `;
      }).join("")}
    `
    : `<p class="tw-record-empty-note">${esc(empty)}</p>`;

  section("matches");
}

/* =========================================================
   PERFILES RELACIONADOS
   ========================================================= */

function miniProfiles(selector, items) {
  const box = $(selector);

  box.innerHTML = items.length
    ? items.map(item => `
        <article>
          <img
            src="${esc(item.image || FALLBACK)}"
            alt="${esc(item.name)}"
            loading="lazy"
          >
          <div>
            <b>${esc(item.name)}</b>
            <small>${esc(item.meta || "")}</small>
          </div>
        </article>
      `).join("")
    : "<p>No hay registros vinculados.</p>";

  $$("img", box).forEach(img => {
    img.addEventListener("error", () => {
      img.onerror = null;
      img.src = FALLBACK;
    }, { once: true });
  });
}

/* =========================================================
   REINADOS Y LOGROS
   ========================================================= */

function reignsMarkup(list) {
  const box = $("[data-detail-reigns]");

  box.innerHTML = list.length
    ? list.map(reign => `
        <article class="tw-record-reign">
          <small>
            ${esc(reign.championshipName || "CHAMPIONSHIP")}
            ·
            REINADO ${esc(reign.reignNumber ?? "—")}
          </small>

          <b>${esc(reign.champion || "CAMPEÓN")}</b>

          <span>
            ${esc(period(reign.startDate, reign.endDate))}
          </span>

          ${reign.event
            ? `<a href="events.html?event=${encodeURIComponent(reign.event)}">
                ${esc(reign.event)}
              </a>`
            : ""}
        </article>
      `).join("")
    : `
      <p class="tw-record-empty-note">
        No hay reinados vinculados registrados.
      </p>
    `;

  section("reigns");
}

function achievements(source) {
  const list = Array.isArray(source.achievements)
    ? source.achievements
    : [];

  $("[data-detail-achievements]").innerHTML = list.length
    ? list.map(item => `
        <article>
          <b>★</b>
          <div>
            <strong>
              ${esc(
                typeof item === "string"
                  ? item
                  : item.title || item.name || "LOGRO"
              )}
            </strong>

            ${
              typeof item === "object" && item.date
                ? `<small>${esc(item.date)}</small>`
                : ""
            }

            ${
              typeof item === "object" && item.description
                ? `<p>${esc(item.description)}</p>`
                : ""
            }
          </div>
        </article>
      `).join("")
    : `
      <p class="tw-record-empty-note">
        No hay logros cargados.
      </p>
    `;

  section("achievements");
}

/* =========================================================
   FICHA: SUPERSTAR
   ========================================================= */

function openWrestler(record) {
  const source = record.source;

  identity(record, "SUPERSTAR PROFILE", "SUPERSTAR");
  stats(record.stats);

  info([
    ["NOMBRE", source.name],
    ["APODO", source.nickname],
    ["MARCA", source.brand],
    ["STABLE", source.stable],
    ["FINISHER", source.finisher]
  ]);

  attributes(source.attributes || {});

  timeline([
    ...(source.timeline || []).map(item => ({
      name: item.name || source.name,
      from: item.from,
      to: item.to,
      description: item.brand || ""
    })),

    ...(source.alteregos || []).map(item => ({
      name: item.name,
      from: item.from,
      to: item.to,
      description: "ALTER EGO"
    }))
  ]);

  matchList(record.history, source.id);
  reignsMarkup(wrestlerReigns.get(source.id) || []);
  achievements(source);
}

/* =========================================================
   FICHA: PLAYER
   ========================================================= */

function openPlayer(record) {
  const source = record.source;

  identity(record, "PLAYER PROFILE", "PLAYER");
  stats(record.stats);

  info([
    ["JUGADOR", source.name],
    ["PAÍS", source.country],
    ["ESTADO", source.status],
    ["PERSONAJES", record.linkedCount]
  ]);

  miniProfiles(
    "[data-detail-characters]",
    record.linked.map(item => ({
      name: item.wrestler?.name || item.id,
      image: wrestlerImage(item.wrestler),
      meta: period(item.from, item.to)
    }))
  );

  section("characters");

  timeline(
    record.linked.map(item => ({
      name: item.wrestler?.name || item.id,
      from: item.from,
      to: item.to
    }))
  );

  matchList(
    record.history,
    null,
    "No hay combates vinculados a los personajes de este jugador."
  );
}

/* =========================================================
   FICHA: TEAM / STABLE
   ========================================================= */

function openTeam(record) {
  const source = record.source;

  identity(record, "TEAM & FACTION PROFILE", teamType(source.type));

  info([
    ["AGRUPACIÓN", source.name],
    ["TIPO", teamType(source.type)],
    ["ESTADO", source.status],
    ["INTEGRANTES", record.members],
    ["INICIO", source.from],
    ["FINALIZACIÓN", source.to]
  ]);

  const ids = uniq([
    ...(source.id || []),
    ...(source.timeline || []).flatMap(stage =>
      (stage.members || []).map(member => member.id || member.name)
    )
  ]);

  miniProfiles(
    "[data-detail-members]",
    ids.map(id => ({
      name: wrestler(id)?.name || id,
      image: wrestlerImage(wrestler(id)),
      meta: (source.timeline || [])
        .flatMap(stage =>
          (stage.members || [])
            .filter(member =>
              norm(member.id || member.name) === norm(id)
            )
            .map(member =>
              period(member.from || stage.from, member.to ?? stage.to)
            )
        )
        .filter(Boolean)
        .join(" · ")
    }))
  );

  section("members");

  timeline(
    (source.timeline || []).map(stage => ({
      name: source.name,
      from: stage.from,
      to: stage.to,
      description: `${(stage.members || []).length} integrantes registrados`
    }))
  );

  matchList(
    record.history,
    null,
    "No hay combates colectivos identificados para esta agrupación."
  );
}

/* =========================================================
   FICHA: CHAMPIONSHIP
   ========================================================= */

function openChampionship(record) {
  const source = record.source;

  identity(record, "CHAMPIONSHIP PROFILE", "CHAMPIONSHIP");

  const active = source.reigns
    .filter(item => item.endDate == null || item.endDate === "")
    .slice(-1)[0];

  info([
    ["CAMPEONATO", source.name],
    ["ESTADO", source.status],
    [
      "CAMPEÓN ACTUAL",
      active
        ? reignChampionNames(active).join(" & ")
        : "VACANTE / NO INDICADO"
    ],
    ["TOTAL DE REINADOS", source.reigns.length],
    ["ID", source.id]
  ]);

  timeline(
    source.timeline.map(item => ({
      name: item.name || source.name,
      from: item.from,
      to: item.to
    }))
  );

  const list = [...source.reigns].sort(
    (a, b) => num(b.reignNumber) - num(a.reignNumber)
  );

  $("[data-detail-reigns]").innerHTML = list.length
    ? list.map(item => `
        <article class="tw-record-reign">
          <small>
            REINADO ${esc(item.reignNumber ?? "—")}
          </small>

          <b>
            ${esc(reignChampionNames(item).join(" & ") || "VACANTE")}
          </b>

          <span>
            ${esc(period(item.startDate, item.endDate))}
          </span>

          ${
            item.event
              ? `<a href="events.html?event=${encodeURIComponent(item.event)}">
                  EVENTO: ${esc(item.event)} ↗
                </a>`
              : ""
          }

          ${
            item.description
              ? `<p>${esc(item.description)}</p>`
              : ""
          }
        </article>
      `).join("")
    : "<p>No hay reinados registrados.</p>";

  section("reigns");
}

/* =========================================================
   APERTURA Y CIERRE DE FICHA
   ========================================================= */

function openRecord(index) {
  const record = state.filtered[index];

  if (!record) return;

  lastFocus = document.activeElement;

  resetDetail();

  if (record.kind === "wrestler") {
    openWrestler(record);
  } else if (record.kind === "player") {
    openPlayer(record);
  } else if (record.kind === "team") {
    openTeam(record);
  } else {
    openChampionship(record);
  }

  detail.classList.add("is-open");
  detail.setAttribute("aria-hidden", "false");

  document.body.classList.add("tw-record-detail-open");

  $("[data-record-detail-scroll]").scrollTop = 0;

  window.setTimeout(() => {
    $("[role=dialog]", detail)?.focus({
      preventScroll: true
    });
  }, 360);
}

function closeRecord() {
  if (!detail.classList.contains("is-open")) return;

  detail.classList.remove("is-open");
  detail.setAttribute("aria-hidden", "true");

  document.body.classList.remove("tw-record-detail-open");

  lastFocus?.focus?.();
}

/* =========================================================
   TEMA OSCURO / CLARO
   ========================================================= */

function applyTheme(theme) {
  activeTheme = theme === "light" ? "light" : "dark";

  document.documentElement.dataset.recordsTheme = activeTheme;
  document.body.dataset.recordsTheme = activeTheme;

  const dark = activeTheme === "dark";

  $$("[data-records-theme-icon]").forEach(element => {
    element.textContent = dark ? "☼" : "☾";
  });

  $$("[data-records-theme-label]").forEach(element => {
    element.textContent = dark ? "CLARO" : "OSCURO";
  });

  const meta = $("meta[name=theme-color]");

  if (meta) {
    meta.content = dark ? "#090909" : "#ededed";
  }

  try {
    localStorage.setItem("tw-records-theme", activeTheme);
  } catch (_) {}
}

function initTheme() {
  let theme = "dark";

  try {
    theme = localStorage.getItem("tw-records-theme") || "dark";
  } catch (_) {}

  applyTheme(theme);

  $("[data-records-theme-toggle]")?.addEventListener("click", () => {
    applyTheme(activeTheme === "dark" ? "light" : "dark");
  });
}

/* =========================================================
   RÉCORDS DESTACADOS
   ========================================================= */

function highlights() {
  const best = key =>
    [...wrestlerRecords]
      .filter(record => num(record[key]) > 0)
      .sort((a, b) => num(b[key]) - num(a[key]))[0];

  const rateBest = [...wrestlerRecords]
    .filter(record =>
      record.winrate !== null && record.matches > 0
    )
    .sort((a, b) =>
      num(b.winrate) - num(a.winrate) ||
      b.matches - a.matches
    )[0];

  const map = {
    wins: best("wins"),
    matches: best("matches"),
    titles: best("titles"),
    winrate: rateBest
  };

  Object.entries(map).forEach(([key, record]) => {
    const box = $(`[data-highlight="${key}"]`);

    if (!box) return;

    const strong = $("strong", box);
    const span = $("span", box);

    if (!record) {
      strong.textContent = "—";
      span.textContent = "SIN DATOS";
      return;
    }

    strong.textContent = key === "winrate"
      ? `${record.winrate}%`
      : record.name;

    span.textContent =
      key === "wins"
        ? `${record.wins} VICTORIAS`
        : key === "matches"
          ? `${record.matches} COMBATES`
          : key === "titles"
            ? `${record.titles} COMBATES TITULARES`
            : `${record.wins} VICTORIAS`;
  });
}

/* =========================================================
   CONTADORES GENERALES
   ========================================================= */

function overview() {
  text("[data-total-wrestlers]", wrestlerRecords.length);
  text("[data-total-players]", playerRecords.length);
  text("[data-total-teams]", teamRecords.length);
  text("[data-total-championships]", championshipRecords.length);
  text("[data-total-matches]", totalMatches);

  const totals = {
    wrestlers: wrestlerRecords.length,
    players: playerRecords.length,
    teams: teamRecords.length,
    championships: championshipRecords.length
  };

  Object.entries(totals).forEach(([key, value]) => {
    text(
      `[data-category-count="${key}"]`,
      `${value} REGISTROS`
    );
  });
}

/* =========================================================
   EVENTOS E INTERACCIONES
   ========================================================= */

function bind() {
  $$("[data-record-category]").forEach(button => {
    button.addEventListener("click", () => {
      changeCategory(button.dataset.recordCategory);
    });
  });

  const search = $("[data-record-search]");

  search.addEventListener("input", () => {
    state.search = search.value;
    update();
  });

  $("[data-record-search-clear]").addEventListener("click", () => {
    search.value = "";
    state.search = "";
    update();
    search.focus();
  });

  $("[data-record-sort]").addEventListener("change", event => {
    state.sort = event.target.value;
    update();
  });

  root.addEventListener("click", event => {
    const filter = event.target.closest("[data-filter-key]");

    if (filter) {
      state[filter.dataset.filterKey] = filter.dataset.filterValue;

      $$(`[data-filter-key="${filter.dataset.filterKey}"]`)
        .forEach(button => {
          const active = button === filter;

          button.classList.toggle("is-active", active);
          button.setAttribute("aria-pressed", String(active));
        });

      update();
      return;
    }

    const letter = event.target.closest("[data-record-letter]");

    if (letter) {
      state.letter = letter.dataset.recordLetter;
      alphabet();
      update();
      return;
    }

    const cardButton = event.target.closest("[data-record-index]");

    if (cardButton) {
      openRecord(Number(cardButton.dataset.recordIndex));
      return;
    }

    if (event.target.closest("[data-record-reset]")) {
      reset();
      return;
    }

    if (event.target.closest("[data-record-prev]")) {
      state.page = Math.max(1, state.page - 1);
      renderCards();
      return;
    }

    if (event.target.closest("[data-record-next]")) {
      state.page = Math.min(
        Math.ceil(state.filtered.length / PAGE_SIZE),
        state.page + 1
      );

      renderCards();
    }
  });

  $$("[data-record-detail-close]").forEach(button => {
    button.addEventListener("click", closeRecord);
  });

  document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      closeRecord();
    }
  });

  document.addEventListener(
    "gesturestart",
    event => event.preventDefault(),
    { passive: false }
  );

  document.addEventListener(
    "gesturechange",
    event => event.preventDefault(),
    { passive: false }
  );
}

/* =========================================================
   INICIALIZACIÓN
   ========================================================= */

async function init() {
  try {
    await Promise.all([
      loadEvents(),
      loadChampionships()
    ]);

    const stats = buildMatchHistory();

    buildReigns();

    wrestlerRecords = makeWrestlers(stats);
    playerRecords = makePlayers(stats);
    teamRecords = makeTeams();
    championshipRecords = makeChampionshipRecords();

    overview();
    highlights();
    initTheme();
    bind();
    changeCategory("wrestlers");

    console.info("[Trivias Wrestling] Records listo", {
      wrestlers: wrestlerRecords.length,
      players: playerRecords.length,
      teams: teamRecords.length,
      championships: championshipRecords.length,
      events: events.length,
      matches: totalMatches
    });

  } catch (error) {
    console.error("[Records]", error);

    const grid = $("[data-record-grid]");

    grid.innerHTML = `
      <div class="tw-records-loading">
        <strong>ERROR AL CARGAR EL ARCHIVO</strong>
        <small>${esc(error.message || "REVISÁ LOS DATOS.")}</small>
      </div>
    `;

    grid.setAttribute("aria-busy", "false");
  }
}

init();

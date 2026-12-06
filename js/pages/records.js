
/* =========================================================================
   TRIVIAS WRESTLING — RECORDS ARCHIVE
   Catálogo general + estadísticas + fichas integradas.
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
  throw new Error("[Records] No se encontró la estructura principal.");
}

const PAGE_SIZE = 24;
const FALLBACK_IMAGE = "images/renders/Vacante.webp";

const DATA_FILES = [
  "data/weekly/raw.json",
  "data/weekly/smackdown.json",
  "data/weekly/nxt.json",
  "data/weekly/speed.json",
  "data/weekly/AAA.json",
  "data/events/PLE.json",
  "data/events/lives.json",
  "data/events/speciales.json",
  "data/events/takeovers.json"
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

let lastFocusedElement = null;
let activeTheme = "dark";

/* =========================================================================
   UTILIDADES
   ========================================================================= */

const normalize = value =>
  String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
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

const number = value =>
  Number.isFinite(Number(value)) ? Number(value) : 0;

function setText(selector, value, scope = root) {
  const element = $(selector, scope);
  if (element) element.textContent = value ?? "";
}

function setHidden(selector, hidden, scope = root) {
  const element = $(selector, scope);
  if (element) element.hidden = hidden;
}

function unique(values) {
  return [...new Set(values.filter(Boolean))];
}

function datePeriod(from, to) {
  const start = from || "FECHA NO INDICADA";
  const end = to == null ? "ACTUALIDAD" : (to || "FECHA NO INDICADA");
  return `${start} — ${end}`;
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
   REFERENCIAS DE LUCHADORES
   ========================================================================= */

function findWrestler(value) {
  const key = normalize(value);

  return wrestlers.find(wrestler => {
    if (normalize(wrestler.id) === key) return true;
    if (normalize(wrestler.name) === key) return true;

    return (wrestler.alteregos || []).some(alias =>
      normalize(alias.name) === key && key
    );
  }) || null;
}

const wrestlerAliases = new Map();

wrestlers.forEach(wrestler => {
  [wrestler.id, wrestler.name].forEach(value => {
    if (value) wrestlerAliases.set(normalize(value), wrestler.id);
  });

  (wrestler.alteregos || []).forEach(alias => {
    if (alias.name) {
      wrestlerAliases.set(normalize(alias.name), wrestler.id);
    }
  });
});

function canonicalWrestler(value) {
  return wrestlerAliases.get(normalize(value)) || null;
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

function teamIds(team) {
  return Array.isArray(team?.id) ? team.id.filter(Boolean).map(String) : [];
}

function teamTypeLabel(type) {
  const value = normalize(type);

  if (["tag", "team", "tag team", "pareja"].includes(value)) {
    return "TAG TEAM";
  }

  if (["trio", "trios", "trio", "trío"].includes(value)) {
    return "TRÍO";
  }

  return "STABLE";
}

/* =========================================================================
   CARGA DE HISTORIAL DE COMBATES
   ========================================================================= */

async function loadJSON(path) {
  try {
    const response = await fetch(path);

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

function extractShows(data) {
  if (!data || typeof data !== "object") return [];

  const source = data.shows && typeof data.shows === "object"
    ? data.shows
    : data;

  return Object.entries(source)
    .filter(([, show]) =>
      show &&
      typeof show === "object" &&
      Array.isArray(show.matches)
    )
    .map(([id, show]) => ({
      id,
      name: show.name || id,
      date: show.date || "",
      matches: show.matches
    }));
}

function extractSides(match) {
  const sides = [];

  for (const [key, value] of Object.entries(match || {})) {
    if (/^side[A-Z]$/i.test(key) && Array.isArray(value)) {
      sides.push(value);
    }
  }

  if (!sides.length && Array.isArray(match?.participants)) {
    const participants = match.participants.map(item =>
      typeof item === "string" ? item : item?.name || item?.id || ""
    ).filter(Boolean);

    if (participants.length) sides.push(participants);
  }

  return sides;
}

function extractParticipants(match) {
  const names = extractSides(match).flat();

  return unique(names.map(canonicalWrestler));
}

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

function matchResults(match, sides) {
  const results = new Map();

  const scores = Array.isArray(match?.scores)
    ? match.scores.map(Number)
    : [];

  if (scores.length && sides.length) {
    const valid = scores.filter(Number.isFinite);

    if (valid.length === scores.length) {
      const highest = Math.max(...scores);
      const lowest = Math.min(...scores);
      const draw = scores.every(score => score === highest);

      sides.forEach((side, index) => {
        const score = scores[index];

        const result = draw ? "draw" :
          score === highest ? "win" :
          score === lowest ? "loss" : "unknown";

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

    if (entries.some(item =>
      item && typeof item === "object" &&
      Number.isFinite(Number(item.score))
    )) {
      const values = entries.map(item => Number(item.score));
      const highest = Math.max(...values);
      const lowest = Math.min(...values);
      const draw = values.every(value => value === highest);

      entries.forEach((item, index) => {
        const id = canonicalWrestler(
          typeof item === "string" ? item : item?.name || item?.id
        );

        if (!id) return;

        results.set(id, draw ? "draw" :
          values[index] === highest ? "win" :
          values[index] === lowest ? "loss" : "unknown");
      });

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

function registerMatch(match, statsMap) {
  const sides = extractSides(match);
  const participants = extractParticipants(match);

  if (!participants.length) return;

  const results = matchResults(match, sides);
  const isTitleMatch = Boolean(match.championship);

  participants.forEach(id => {
    if (!statsMap.has(id)) {
      statsMap.set(id, createStats());
    }

    const stats = statsMap.get(id);

    stats.matches++;
    stats.appearances++;

    if (isTitleMatch) stats.titleMatches++;

    const result = results.get(id);

    if (result === "win") stats.wins++;
    if (result === "loss") stats.losses++;
    if (result === "draw") stats.draws++;
  });
}

async function loadMatchHistory() {
  const files = await Promise.all(DATA_FILES.map(loadJSON));

  const statsMap = new Map();
  let totalMatches = 0;

  files.forEach(data => {
    extractShows(data).forEach(show => {
      show.matches.forEach(match => {
        registerMatch(match, statsMap);
        totalMatches++;
      });
    });
  });

  return { statsMap, totalMatches };
}

/* =========================================================================
   CREACIÓN DE REGISTROS
   ========================================================================= */

function statsFor(id, statsMap) {
  return {
    ...createStats(),
    ...(statsMap.get(id) || {})
  };
}

function winRate(stats) {
  const decided = stats.wins + stats.losses + stats.draws;
  if (!decided) return null;

  return Math.round(stats.wins / decided * 100);
}

function makeWrestlerRecords(statsMap) {
  return wrestlers.map(wrestler => {
    const stats = statsFor(wrestler.id, statsMap);

    return {
      kind: "wrestler",
      id: wrestler.id,
      name: wrestler.name || wrestler.id,
      image: wrestlerImage(wrestler),
      brand: wrestler.brand || "",
      status: normalize(wrestler.brand) === "alumni"
        ? "Alumni" : "Roster",
      type: "Superstar",
      nickname: wrestler.nickname || "",
      stats,
      wins: stats.wins,
      losses: stats.losses,
      matches: stats.matches,
      titles: stats.titleMatches,
      winrate: winRate(stats),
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

    linked.forEach(item => {
      if (!item.wrestler) return;

      const stats = statsFor(item.wrestler.id, statsMap);

      Object.keys(combined).forEach(key => {
        combined[key] += stats[key];
      });
    });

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
      matches: combined.matches,
      titles: combined.titleMatches,
      winrate: winRate(combined),
      source: player,
      linked
    };
  });
}

function makeTeamRecords() {
  return teams.map(team => {
    const ids = teamIds(team);
    const members = ids.map(findWrestler).filter(Boolean);

    return {
      kind: "team",
      id: ids.join("|"),
      name: team.name || "Equipo sin nombre",
      image: team.image || "",
      status: team.status || "",
      brand: "",
      type: team.type || "stable",
      members: ids.length,
      memberNames: members.map(member => member.name),
      wins: null,
      losses: null,
      matches: null,
      titles: null,
      winrate: null,
      source: team
    };
  });
}

/* =========================================================================
   CONFIGURACIÓN DE CATEGORÍAS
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

/* =========================================================================
   FILTROS
   ========================================================================= */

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
    ...(record.linked || []).map(item => item.wrestler?.name || item.id)
  ].join(" "));

  if (query && !haystack.includes(query)) return false;

  if (state.type !== "all" &&
      getFilterValue(record, "type") !== state.type) return false;

  if (state.status !== "all" &&
      getFilterValue(record, "status") !== state.status) return false;

  if (state.brand !== "all" &&
      getFilterValue(record, "brand") !== state.brand) return false;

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

function updateFilteredRecords() {
  state.filtered = sortRecords(
    getCategoryRecords().filter(matchesFilters)
  );

  state.page = 1;
  renderCards();
}

/* =========================================================================
   TARJETAS DEL CATÁLOGO
   ========================================================================= */

function cardMarkup(record, index) {
  const image = record.image || FALLBACK_IMAGE;

  let details = "";
  let metrics = "";

  if (record.kind === "wrestler") {
    details = `
      <span>${safe(record.brand || "MARCA NO INDICADA")}</span>
      <span>${safe(record.status)}</span>
    `;

    metrics = `
      <span><strong>${record.wins}</strong><small>VICTORIAS</small></span>
      <span><strong>${record.matches}</strong><small>COMBATES</small></span>
    `;
  } else if (record.kind === "player") {
    details = `
      <span>${safe(record.country || "PAÍS NO INDICADO")}</span>
      <span>${record.linkedCount} PERSONAJES</span>
    `;

    metrics = `
      <span><strong>${record.linkedCount}</strong><small>PERSONAJES</small></span>
      <span><strong>${record.matches}</strong><small>COMBATES</small></span>
    `;
  } else {
    details = `
      <span>${safe(teamTypeLabel(record.type))}</span>
      <span>${record.members} INTEGRANTES</span>
    `;

    metrics = `
      <span><strong>${record.members}</strong><small>INTEGRANTES</small></span>
      <span><strong>${safe(record.status || "—")}</strong><small>ESTADO</small></span>
    `;
  }

  return `
    <button
      class="tw-record-card"
      type="button"
      data-record-index="${index}"
      aria-label="Abrir ficha de ${safe(record.name)}">

      <span class="tw-record-card__visual">
        <img
          src="${safe(image)}"
          alt="${safe(record.name)}"
          loading="lazy">

        <span class="tw-record-card__index">
          ${safe(record.kind === "team"
            ? teamTypeLabel(record.type)
            : record.kind.toUpperCase())}
        </span>

        <span class="tw-record-card__arrow" aria-hidden="true">↗</span>
      </span>

      <span class="tw-record-card__content">
        <strong class="tw-record-card__name">
          ${safe(record.name)}
        </strong>

        <span class="tw-record-card__details">
          ${details}
        </span>

        <span class="tw-record-card__stats">
          ${metrics}
        </span>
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

function renderOverview(totalMatches) {
  setText("[data-total-wrestlers]", wrestlers.length);
  setText("[data-total-players]", players.length);
  setText("[data-total-teams]", teams.length);
  setText("[data-total-matches]", totalMatches);

  setText("[data-category-count='wrestlers']",
    `${wrestlers.length} REGISTROS`);
  setText("[data-category-count='players']",
    `${players.length} REGISTROS`);
  setText("[data-category-count='teams']",
    `${teams.length} REGISTROS`);
}

/* =========================================================================
   CAMBIO DE CATEGORÍA E ÍNDICE
   ========================================================================= */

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

function renderAlphabet() {
  $$("[data-record-letter]", root).forEach(button => {
    const active = normalize(button.dataset.recordLetter) ===
      normalize(state.letter);

    button.classList.toggle("is-active", active);
    button.setAttribute("aria-pressed", String(active));
  });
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
   FICHA — ELEMENTOS COMUNES
   ========================================================================= */

function setSectionVisible(name, visible) {
  setHidden(`[data-detail-${name}-section]`, !visible, detail);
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
  if (value == null || value === "") return "";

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

  const values = [
    ["COMBATES", stats.matches],
    ["VICTORIAS", stats.wins],
    ["DERROTAS", stats.losses],
    ["EMPATES", stats.draws],
    ["COMBATES TITULARES", stats.titleMatches],
    ["VICTORIAS %", winRate(stats) == null ? "—" : `${winRate(stats)}%`]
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
    ["POWER", "PODER"],
    ["CHARISMA", "CARISMA"],
    ["MICRO", "MICRÓFONO"]
  ];

  const values = definitions
    .map(([key, label]) => ({
      label,
      value: attributes?.[key.toLowerCase()]
    }))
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
   FICHA — TRAYECTORIA Y ALTER EGOS
   ========================================================================= */

function renderTimeline(entries, emptyMessage = "No hay etapas registradas.") {
  const container = $("[data-detail-timeline]", detail);
  if (!container) return;

  const valid = (entries || []).filter(Boolean);

  if (!valid.length) {
    container.innerHTML = `
      <p class="tw-record-empty-note">${safe(emptyMessage)}</p>
    `;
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
            ${entry.description
              ? `<p>${safe(entry.description)}</p>` : ""}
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

function renderCharacters(player) {
  const container = $("[data-detail-characters]", detail);
  if (!container) return;

  const linked = player.linked || [];

  if (!linked.length) {
    container.innerHTML = `
      <p class="tw-record-empty-note">No hay personajes vinculados.</p>
    `;
    setSectionVisible("characters", true);
    return;
  }

  container.innerHTML = linked.map(item => {
    const wrestler = item.wrestler;
    const name = wrestler?.name || item.id;
    const image = wrestlerImage(wrestler);

    return `
      <article class="tw-record-character">
        <div class="tw-record-character__visual">
          <img src="${safe(image)}" alt="${safe(name)}" loading="lazy">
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
   FICHA — EQUIPOS Y STABLES
   ========================================================================= */

function teamMemberPeriods(team, wrestlerId) {
  const periods = [];

  (team.timeline || []).forEach(stage => {
    (stage.members || []).forEach(member => {
      if (normalize(member.id) === normalize(wrestlerId)) {
        periods.push({
          from: member.from || stage.from,
          to: member.to ?? stage.to
        });
      }
    });
  });

  if (!periods.length && (team.from || team.to)) {
    periods.push({ from: team.from, to: team.to });
  }

  return periods;
}

function teamMemberIds(team) {
  const collected = [];

  (team.timeline || []).forEach(stage => {
    (stage.members || []).forEach(member => {
      const id = member.id || member.name;
      if (id && !collected.some(item => normalize(item) === normalize(id))) {
        collected.push(id);
      }
    });
  });

  return collected.length ? collected : teamIds(team);
}

function renderTeamMembers(team) {
  const container = $("[data-detail-members]", detail);
  if (!container) return;

  const ids = teamMemberIds(team);

  if (!ids.length) {
    container.innerHTML = `
      <p class="tw-record-empty-note">No hay integrantes registrados.</p>
    `;
    setSectionVisible("members", true);
    return;
  }

  container.innerHTML = ids.map(id => {
    const wrestler = findWrestler(id);
    const name = wrestler?.name || id;
    const image = wrestlerImage(wrestler);
    const periods = teamMemberPeriods(team, id);

    return `
      <article class="tw-record-member">
        <div class="tw-record-member__visual">
          <img src="${safe(image)}" alt="${safe(name)}" loading="lazy">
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
   FICHA — HISTORIAL Y LOGROS
   ========================================================================= */

function renderMatches(source) {
  const container = $("[data-detail-matches]", detail);
  if (!container) return;

  const matches = Array.isArray(source.matches) ? source.matches : [];

  if (!matches.length) {
    container.innerHTML = `
      <p class="tw-record-empty-note">
        El historial individual de combates todavía no está disponible
        en esta ficha.
      </p>
    `;
    setSectionVisible("matches", true);
    return;
  }

  container.innerHTML = `
    <div class="tw-record-match-list">
      ${matches.map((match, index) => {
        const values = Array.isArray(match)
          ? {
              date: match[0],
              event: match[1],
              description: match[2],
              result: match[3]
            }
          : {
              date: match.date,
              event: match.event || match.name,
              description: match.match || match.opponent || match.description,
              result: match.result
            };

        return `
          <article class="tw-record-match">
            <span>${String(index + 1).padStart(2, "0")}</span>
            <div>
              <time>${safe(values.date || "FECHA NO INDICADA")}</time>
              <strong>${safe(values.event || "COMBATE")}</strong>
              <p>${safe(values.description || "")}</p>
              ${values.result
                ? `<small>${safe(values.result)}</small>` : ""}
            </div>
          </article>
        `;
      }).join("")}
    </div>
  `;

  setSectionVisible("matches", true);
}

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
   APERTURA DE FICHAS POR CATEGORÍA
   ========================================================================= */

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
  renderMatches(wrestler);
  renderAchievements(wrestler);
}

function openPlayer(record) {
  const player = record.source;

  setProfileIdentity({
    image: record.image,
    name: record.name,
    kicker: "PLAYER PROFILE",
    nickname: "",
    type: "PLAYER",
    status: record.status,
    brand: "",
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
}

function openTeam(record) {
  const team = record.source;

  setProfileIdentity({
    image: record.image,
    name: record.name,
    kicker: "TEAM & FACTION PROFILE",
    nickname: "",
    type: teamTypeLabel(team.type),
    status: team.status,
    brand: "",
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
  renderMatches(team);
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

  if (lastFocusedElement?.focus) {
    lastFocusedElement.focus();
  }
}

/* =========================================================================
   TEMA
   ========================================================================= */

function applyTheme(theme) {
  activeTheme = theme === "light" ? "light" : "dark";

  document.documentElement.dataset.recordsTheme = activeTheme;
  document.body.dataset.recordsTheme = activeTheme;

  const isDark = activeTheme === "dark";

  $$("[data-records-theme-icon]", root).forEach(element => {
    element.textContent = isDark ? "☼" : "☾";
  });

  $$("[data-records-theme-label]", root).forEach(element => {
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
   EVENTOS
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
    const filter = event.target.closest("[data-filter-key]");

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

    const letter = event.target.closest("[data-record-letter]");

    if (letter) {
      state.letter = letter.dataset.recordLetter || "all";
      renderAlphabet();
      updateFilteredRecords();
      return;
    }

    const card = event.target.closest("[data-record-index]");

    if (card) {
      openRecord(Number(card.dataset.recordIndex));
      return;
    }

    if (event.target.closest("[data-record-reset]")) {
      resetFilters();
      return;
    }

    if (event.target.closest("[data-record-prev]")) {
      state.page = Math.max(1, state.page - 1);
      renderCards();
      return;
    }

    if (event.target.closest("[data-record-next]")) {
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
    const { statsMap, totalMatches } = await loadMatchHistory();

    wrestlerRecords = makeWrestlerRecords(statsMap);
    playerRecords = makePlayerRecords(statsMap);
    teamRecords = makeTeamRecords();

    renderOverview(totalMatches);
    renderHighlights();

    initTheme();
    bindEvents();
    changeCategory("wrestlers");

    console.info("[Trivias Wrestling] Records Archive listo.", {
      wrestlers: wrestlerRecords.length,
      players: playerRecords.length,
      teams: teamRecords.length,
      matches: totalMatches
    });

  } catch (error) {
    console.error("[Records]", error);

    const grid = $("[data-record-grid]", root);

    if (grid) {
      grid.innerHTML = `
        <div class="tw-records-loading">
          <strong>ERROR AL CARGAR EL ARCHIVO</strong>
          <span>REVISÁ LOS DATOS Y VOLVÉ A INTENTAR.</span>
        </div>
      `;

      grid.setAttribute("aria-busy", "false");
    }
  }
}

init();

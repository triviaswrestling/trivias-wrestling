
/* =========================================================================
   TRIVIAS WRESTLING — RECORDS ARCHIVE
   Catálogo general + estadísticas calculadas desde los registros reales.
   ========================================================================= */

import { wrestlers } from "../luchadores.js";
import { players } from "../../data/jugadores.js";
import { teams } from "../equipos.js";

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

const root = $("[data-records-root]");
if (!root) throw new Error("[Records] No se encontró data-records-root.");

const PAGE_SIZE = 24;
const FALLBACK_IMAGE = "images/renders/Vacante.webp";

const state = {
  category: "wrestlers",
  search: "",
  type: "all",
  status: "all",
  brand: "all",
  letter: "all",
  sort: "name",
  page: 1,
  records: [],
  filtered: []
};

const DATA_FILES = [
  ["data/weekly/raw.json", "RAW"],
  ["data/weekly/smackdown.json", "SMACKDOWN"],
  ["data/weekly/nxt.json", "NXT"],
  ["data/weekly/speed.json", "SPEED"],
  ["data/weekly/AAA.json", "AAA"],
  ["data/events/PLE.json", "PLE"],
  ["data/events/lives.json", "LIVE"],
  ["data/events/speciales.json", "SPECIAL"],
  ["data/events/takeovers.json", "TAKEOVER"]
];

const normalize = value =>
  String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLocaleLowerCase("es");

const escapeHTML = value =>
  String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);

const number = value =>
  Number.isFinite(Number(value)) ? Number(value) : 0;

function setText(selector, value) {
  const element = $(selector, root);
  if (element) element.textContent = value;
}

function currentImage(wrestler) {
  const timeline = Array.isArray(wrestler?.timeline)
    ? wrestler.timeline : [];

  const alteregos = Array.isArray(wrestler?.alteregos)
    ? wrestler.alteregos : [];

  const currentTimeline = [...timeline].reverse().find(item =>
    item?.to == null && item.image
  );

  const currentAlterego = [...alteregos].reverse().find(item =>
    item?.to == null && item.image
  );

  const image =
    currentTimeline?.image ||
    currentAlterego?.image ||
    [...timeline].reverse().find(item => item?.image)?.image ||
    [...alteregos].reverse().find(item => item?.image)?.image;

  return image || FALLBACK_IMAGE;
}

function findWrestler(value) {
  const key = normalize(value);

  return wrestlers.find(wrestler =>
    normalize(wrestler.id) === key ||
    normalize(wrestler.name) === key ||
    (wrestler.alteregos || []).some(alias =>
      normalize(alias.name) === key && alias.name
    )
  );
}

function buildWrestlerAliases() {
  const aliases = new Map();

  wrestlers.forEach(wrestler => {
    [wrestler.id, wrestler.name].forEach(value => {
      if (value) aliases.set(normalize(value), wrestler.id);
    });

    (wrestler.alteregos || []).forEach(alias => {
      if (alias.name) aliases.set(normalize(alias.name), wrestler.id);
    });
  });

  return aliases;
}

const wrestlerAliases = buildWrestlerAliases();

function canonicalWrestler(value) {
  const key = normalize(value);
  return wrestlerAliases.get(key) || null;
}

/* =========================================================================
   CARGA DE HISTORIAL
   ========================================================================= */

async function loadJSON(path) {
  try {
    const response = await fetch(path);

    if (!response.ok) {
      throw new Error(`${response.status} ${path}`);
    }

    const text = await response.text();
    if (!text.trim()) return {};

    return JSON.parse(text);
  } catch (error) {
    console.warn("[Records] Archivo omitido:", path, error);
    return {};
  }
}

function extractShows(data) {
  if (!data || typeof data !== "object") return [];

  const shows = data.shows && typeof data.shows === "object"
    ? data.shows
    : data;

  return Object.entries(shows)
    .filter(([, show]) =>
      show && typeof show === "object" &&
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
    const participants = match.participants.map(item => {
      if (typeof item === "string") return item;
      return item?.name || item?.id || "";
    }).filter(Boolean);

    if (participants.length) sides.push(participants);
  }

  return sides;
}

function extractParticipants(match) {
  const sides = extractSides(match);
  const names = sides.flat().filter(Boolean);

  return [...new Set(names.map(canonicalWrestler).filter(Boolean))];
}

function getMatchResults(match, sides) {
  const results = new Map();

  const scores = Array.isArray(match.scores)
    ? match.scores.map(number)
    : [];

  if (scores.length && sides.length) {
    const highest = Math.max(...scores);
    const lowest = Math.min(...scores);
    const draw = scores.length === 2 && highest === lowest;

    sides.forEach((side, index) => {
      const score = scores[index];

      let result = "unknown";

      if (Number.isFinite(score)) {
        if (draw) result = "draw";
        else if (score === highest) result = "win";
        else if (score === lowest) result = "loss";
      }

      side.forEach(name => {
        const id = canonicalWrestler(name);
        if (id) results.set(id, result);
      });
    });

    return results;
  }

  if (Array.isArray(match.participants)) {
    const entries = match.participants;

    if (entries.some(item =>
      item && typeof item === "object" &&
      Number.isFinite(Number(item.score))
    )) {
      const scoresByParticipant = entries.map(item =>
        number(item?.score)
      );

      const highest = Math.max(...scoresByParticipant);
      const lowest = Math.min(...scoresByParticipant);
      const draw = scoresByParticipant.length === 2 &&
        highest === lowest;

      entries.forEach((item, index) => {
        const id = canonicalWrestler(
          typeof item === "string" ? item : item?.name || item?.id
        );

        if (!id) return;

        const score = scoresByParticipant[index];
        results.set(id, draw ? "draw" :
          score === highest ? "win" :
          score === lowest ? "loss" : "unknown");
      });

      return results;
    }
  }

  const winner = match.winner;

  if (winner) {
    const winners = new Set(
      (Array.isArray(winner) ? winner : [winner])
        .map(canonicalWrestler)
        .filter(Boolean)
    );

    sides.flat().forEach(name => {
      const id = canonicalWrestler(name);
      if (!id) return;
      results.set(id, winners.has(id) ? "win" : "loss");
    });
  }

  return results;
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

function registerMatch(match, show, statsMap) {
  const sides = extractSides(match);
  const participants = extractParticipants(match);

  if (!participants.length) return;

  const results = getMatchResults(match, sides);
  const isTitleMatch = Boolean(match.championship);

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
  });
}

async function loadMatchHistory() {
  const loaded = await Promise.all(
    DATA_FILES.map(([path, brand]) =>
      loadJSON(path).then(data => ({ data, brand }))
    )
  );

  const statsMap = new Map();
  let totalMatches = 0;

  loaded.forEach(({ data, brand }) => {
    extractShows(data).forEach(show => {
      show.matches.forEach(match => {
        registerMatch(match, { ...show, brand }, statsMap);
        totalMatches++;
      });
    });
  });

  return { statsMap, totalMatches };
}

/* =========================================================================
   ESTADÍSTICAS DE LUCHADORES Y JUGADORES
   ========================================================================= */

function statsFor(id, statsMap) {
  return { ...createStats(), ...(statsMap.get(id) || {}) };
}

function winRate(stats) {
  const decided = stats.wins + stats.losses + stats.draws;
  if (!decided) return null;

  return Math.round((stats.wins / decided) * 100);
}

function makeWrestlerRecords(statsMap) {
  return wrestlers.map(wrestler => {
    const stats = statsFor(wrestler.id, statsMap);

    return {
      id: wrestler.id,
      name: wrestler.name || wrestler.id,
      image: currentImage(wrestler),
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
      url: `superstar.html?id=${encodeURIComponent(wrestler.id)}`
    };
  });
}

function makePlayerRecords(statsMap) {
  return players.map(player => {
    const linkedIds = (player.wrestlers || [])
      .map(item => canonicalWrestler(item.id))
      .filter(Boolean);

    const combined = createStats();

    linkedIds.forEach(id => {
      const stats = statsFor(id, statsMap);

      Object.keys(combined).forEach(key => {
        combined[key] += stats[key];
      });
    });

    const firstWrestler = findWrestler(
      player.wrestlers?.[0]?.id
    );

    return {
      id: player.id,
      name: player.name || player.id,
      image: firstWrestler ? currentImage(firstWrestler) : FALLBACK_IMAGE,
      country: player.country || "",
      status: player.status || "",
      brand: "",
      type: "Player",
      linkedCount: linkedIds.length,
      stats: combined,
      wins: combined.wins,
      losses: combined.losses,
      matches: combined.matches,
      titles: combined.titleMatches,
      winrate: winRate(combined),
      url: `persona.html?id=${encodeURIComponent(player.id)}`
    };
  });
}

function makeTeamRecords() {
  return teams.map(team => {
    const ids = Array.isArray(team.id) ? team.id : [];

    const members = ids
      .map(id => findWrestler(id))
      .filter(Boolean);

    return {
      id: ids.join("|"),
      name: team.name || "Equipo sin nombre",
      image: team.image || "",
      status: team.status || "",
      brand: "",
      type: team.type || "stable",
      members: ids.length,
      memberNames: members.map(item => item.name),
      wins: null,
      losses: null,
      matches: null,
      titles: null,
      winrate: null,
      url: "teams.html"
    };
  });
}

/* =========================================================================
   CATEGORÍAS Y FILTROS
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
    description: "Intérpretes y sus trayectorias dentro del universo.",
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
    if (state.category === "teams") {
      const value = normalize(record.type);
      if (value === "tag") return "Tag Team";
      if (value === "trio") return "Trío";
      return "Stable";
    }

    return record.type || "";
  }

  if (key === "status") return record.status || "";
  if (key === "brand") return record.brand || "";

  return "";
}

function renderFilterOptions() {
  ["type", "status", "brand"].forEach(key => {
    const container = $(`[data-filter-options="${key}"]`, root);
    const wrapper = $(`[data-filter-container="${key}"]`, root);
    if (!container) return;

    const records = getCategoryRecords();

    const values = [...new Set(
      records.map(record => getFilterValue(record, key))
        .filter(Boolean)
    )].sort((a, b) => a.localeCompare(b, "es"));

    if (!values.length) {
      container.innerHTML = "";
      if (wrapper) wrapper.hidden = true;
      state[key] = "all";
      return;
    }

    if (wrapper) wrapper.hidden = false;

    const buttons = [
      { value: "all", label: "TODOS" },
      ...values.map(value => ({ value, label: value }))
    ];

    container.innerHTML = buttons.map(item => `
      <button
        class="tw-record-filter-button ${state[key] === item.value ? "is-active" : ""}"
        type="button"
        data-filter-key="${key}"
        data-filter-value="${escapeHTML(item.value)}"
        aria-pressed="${state[key] === item.value}">
        ${escapeHTML(item.label)}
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
    ...(record.memberNames || [])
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
  const key = state.sort;

  return [...records].sort((a, b) => {
    if (key === "name") {
      return a.name.localeCompare(b.name, "es");
    }

    if (key === "winrate") {
      return number(b.winrate) - number(a.winrate) ||
        number(b.matches) - number(a.matches);
    }

    return number(b[key]) - number(a[key]) ||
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
   TARJETAS
   ========================================================================= */

function statValue(value) {
  return value == null ? "—" : String(value);
}

function cardMarkup(record) {
  const image = record.image || FALLBACK_IMAGE;
  const stats = record.stats;

  let detail = "";

  if (state.category === "wrestlers") {
    detail = `
      <span>${escapeHTML(record.brand || "MARCA NO INDICADA")}</span>
      <span>${escapeHTML(record.status)}</span>
    `;
  } else if (state.category === "players") {
    detail = `
      <span>${escapeHTML(record.country || "PAÍS NO INDICADO")}</span>
      <span>${record.linkedCount || 0} PERSONAJES</span>
    `;
  } else {
    detail = `
      <span>${escapeHTML(record.typeLabel || (
        normalize(record.type) === "tag" ? "TAG TEAM" :
        normalize(record.type) === "trio" ? "TRÍO" : "STABLE"
      ))}</span>
      <span>${record.members} INTEGRANTES</span>
    `;
  }

  const statMarkup = state.category === "teams"
    ? `<span class="tw-record-card__metric">
         <strong>${record.members}</strong>
         <small>INTEGRANTES</small>
       </span>`
    : `
      <span class="tw-record-card__metric">
        <strong>${statValue(record.wins)}</strong>
        <small>VICTORIAS</small>
      </span>
      <span class="tw-record-card__metric">
        <strong>${statValue(record.matches)}</strong>
        <small>COMBATES</small>
      </span>
    `;

  const destination = state.category === "teams"
    ? "teams.html"
    : record.url;

  return `
    <a class="tw-record-card" href="${escapeHTML(destination)}"
      aria-label="Abrir ${escapeHTML(record.name)}">

      <span class="tw-record-card__visual">
        <img src="${escapeHTML(image)}"
          alt="${escapeHTML(record.name)}"
          loading="lazy"
          onerror="this.onerror=null;this.src='${FALLBACK_IMAGE}'">

        <span class="tw-record-card__index">
          ${escapeHTML(record.type || "RECORD")}
        </span>

        <span class="tw-record-card__arrow" aria-hidden="true">↗</span>
      </span>

      <span class="tw-record-card__content">
        <strong class="tw-record-card__name">
          ${escapeHTML(record.name)}
        </strong>

        <span class="tw-record-card__details">${detail}</span>

        <span class="tw-record-card__stats">${statMarkup}</span>
      </span>
    </a>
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

  grid.innerHTML = visible.map(cardMarkup).join("");
  grid.setAttribute("aria-busy", "false");

  if (empty) empty.hidden = total !== 0;
  if (pagination) pagination.hidden = total <= PAGE_SIZE;

  setText("[data-results-visible]", String(total));
  setText("[data-directory-counter]", String(total).padStart(2, "0"));
  setText("[data-record-page]", `${state.page} / ${pages}`);

  const previous = $("[data-record-prev]", root);
  const next = $("[data-record-next]", root);

  if (previous) previous.disabled = state.page <= 1;
  if (next) next.disabled = state.page >= pages;

  setText("[data-results-title]",
    categoryConfig[state.category].resultTitle);
}

/* =========================================================================
   DESTACADOS Y CONTADORES
   ========================================================================= */

function bestRecord(records, key) {
  return [...records]
    .filter(record => Number.isFinite(Number(record[key])) &&
      Number(record[key]) > 0)
    .sort((a, b) => number(b[key]) - number(a[key]))[0] || null;
}

function renderHighlights() {
  const records = wrestlerRecords;

  const highlights = {
    wins: bestRecord(records, "wins"),
    matches: bestRecord(records, "matches"),
    titles: bestRecord(records, "titles"),
    winrate: [...records]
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

  setText("[data-category-count='wrestlers']", `${wrestlers.length} REGISTROS`);
  setText("[data-category-count='players']", `${players.length} REGISTROS`);
  setText("[data-category-count='teams']", `${teams.length} REGISTROS`);
}

/* =========================================================================
   INTERFAZ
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

function bindEvents() {
  $$("[data-record-category]", root).forEach(button => {
    button.addEventListener("click", () =>
      changeCategory(button.dataset.recordCategory)
    );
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
      const pages = Math.max(1,
        Math.ceil(state.filtered.length / PAGE_SIZE)
      );

      state.page = Math.min(pages, state.page + 1);
      renderCards();
    }
  });

  $("[data-record-sort]", root)?.addEventListener("change", event => {
    state.sort = event.target.value || "name";
    updateFilteredRecords();
  });

  const themeButton = $("[data-records-theme-toggle]", root);

  themeButton?.addEventListener("click", () => {
    const current = document.documentElement.dataset.recordsTheme ||
      document.body.dataset.recordsTheme || "dark";

    const next = current === "dark" ? "light" : "dark";

    document.documentElement.dataset.recordsTheme = next;
    document.body.dataset.recordsTheme = next;

    const icon = $("[data-records-theme-icon]", root);
    const label = $("[data-records-theme-label]", root);
    const meta = $("meta[name='theme-color']");

    if (icon) icon.textContent = next === "dark" ? "☼" : "☾";
    if (label) label.textContent = next === "dark" ? "CLARO" : "OSCURO";
    if (meta) meta.content = next === "dark" ? "#090909" : "#f4f4f4";

    try {
      localStorage.setItem("tw-records-theme", next);
    } catch (_) {}
  });

  let savedTheme = "dark";

  try {
    savedTheme = localStorage.getItem("tw-records-theme") || "dark";
  } catch (_) {}

  document.documentElement.dataset.recordsTheme = savedTheme;
  document.body.dataset.recordsTheme = savedTheme;

  const icon = $("[data-records-theme-icon]", root);
  const label = $("[data-records-theme-label]", root);

  if (icon) icon.textContent = savedTheme === "dark" ? "☼" : "☾";
  if (label) label.textContent = savedTheme === "dark" ? "CLARO" : "OSCURO";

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

let wrestlerRecords = [];
let playerRecords = [];
let teamRecords = [];

async function init() {
  try {
    const { statsMap, totalMatches } = await loadMatchHistory();

    wrestlerRecords = makeWrestlerRecords(statsMap);
    playerRecords = makePlayerRecords(statsMap);
    teamRecords = makeTeamRecords();

    renderOverview(totalMatches);
    renderHighlights();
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
          <small>REVISÁ LOS DATOS Y VOLVÉ A INTENTAR.</small>
        </div>
      `;

      grid.setAttribute("aria-busy", "false");
    }
  }
}

init();

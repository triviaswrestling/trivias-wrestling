
import { renderMatchCard } from "../components/match-card.js";

const root = document.querySelector(".tw-events-page");
if (!root) throw new Error("Events: no se encontró el contenedor.");

const $ = (s, p = root) => p.querySelector(s);

const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;"
}[c]));

const norm = v => String(v ?? "")
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .toLowerCase()
  .trim();

const SOURCES = [
  {path:"data/events/PLE.json",key:"ple",brand:"WWE",type:"PLE"},
  {path:"data/events/lives.json",key:"live",brand:"WWE",type:"LIVE EVENT"},
  {path:"data/events/speciales.json",key:"specials",brand:"WWE",type:"ESPECIAL"},
  {path:"data/events/takeovers.json",key:"takeovers",brand:"NXT",type:"TAKEOVER"},
  {path:"data/weekly/raw.json",key:"weekly",brand:"RAW",type:"WEEKLY SHOW"},
  {path:"data/weekly/smackdown.json",key:"weekly",brand:"SMACKDOWN",type:"WEEKLY SHOW"},
  {path:"data/weekly/nxt.json",key:"nxt",brand:"NXT",type:"WEEKLY SHOW"},
  {path:"data/weekly/AAA.json",key:"aaa",brand:"AAA",type:"WEEKLY SHOW"},
  {path:"data/weekly/speed.json",key:"speed",brand:"SPEED",type:"WEEKLY SHOW"},
  {path:"data/outsiders/AEW.json",key:"aew",brand:"AEW",type:"EVENT"},
  {path:"data/outsiders/TNA.json",key:"tna",brand:"TNA",type:"EVENT"}
];

const TITLES = {
  ple:"PLE",
  weekly:"RAW / SMACKDOWN",
  nxt:"NXT",
  specials:"ESPECIALES",
  live:"LIVE EVENTS",
  aaa:"AAA",
  aew:"AEW",
  speed:"SPEED",
  takeovers:"NXT TAKEOVERS",
  tna:"TNA"
};

const WEEKLY_PAGE_SIZE = 20;

const catalog = $("[data-catalog-view]");
const searchPanel = $("[data-search-panel]");
const detailPanel = $("[data-detail-panel]");
const results = $("[data-events-content]");
const detail = $("[data-event-detail-content]");
const search = $("[data-event-search]");
const year = $("[data-event-year]");
const saga = $("[data-event-saga]");

let events = [];
let category = "ple";
let currentTheme = "dark";
let weeklyPage = 0;

/* ==========================================================
   FECHAS
   ========================================================== */

function parseDate(value) {
  if (!value) return null;

  const raw = String(value).trim();
  let d, m, y;

  if (/^\d{2}\/\d{2}\/\d{4}$/.test(raw)) {
    [d, m, y] = raw.split("/").map(Number);
  } else if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    [y, m, d] = raw.split("-").map(Number);
  } else {
    const date = new Date(raw);
    return isNaN(date) ? null : date;
  }

  const date = new Date(Date.UTC(y, m - 1, d));

  return date.getUTCFullYear() === y &&
    date.getUTCMonth() === m - 1 &&
    date.getUTCDate() === d
      ? date
      : null;
}

function dateNumber(v) {
  return parseDate(v)?.getTime() || 0;
}

function getYear(e) {
  return parseDate(e.date)?.getUTCFullYear().toString() || "";
}

function dateLabel(v) {
  const d = parseDate(v);

  return d
    ? new Intl.DateTimeFormat("es-AR", {
        day:"2-digit",
        month:"long",
        year:"numeric",
        timeZone:"UTC"
      }).format(d).toUpperCase()
    : v || "FECHA PENDIENTE";
}

/* ==========================================================
   CARGA DE DATOS
   ========================================================== */

function recordsFrom(data, source) {
  if (!data || typeof data !== "object") return [];

  if (data.shows && typeof data.shows === "object") {
    return Object.entries(data.shows).map(([id, item]) => ({
      ...item,
      id: item.id || id
    }));
  }

  if (Array.isArray(data.events)) {
    return data.events.map((item, i) => ({
      ...item,
      id: item.id || `${source.key}-${i + 1}`
    }));
  }

  if (Array.isArray(data)) {
    return data.map((item, i) => ({
      ...item,
      id: item.id || `${source.key}-${i + 1}`
    }));
  }

  return Object.entries(data)
    .filter(([key, item]) =>
      !["year","season","metadata","config"].includes(key) &&
      item &&
      typeof item === "object" &&
      !Array.isArray(item)
    )
    .map(([id, item]) => ({
      ...item,
      id: item.id || id
    }));
}

async function loadSource(source) {
  try {
    const response = await fetch(source.path, {
      headers: { Accept:"application/json" }
    });

    if (!response.ok) {
      throw new Error(`${source.path}: HTTP ${response.status}`);
    }

    const data = await response.json();

    return recordsFrom(data, source).map(item => ({
      ...item,
      id: String(item.id || ""),
      name: item.name || item.title || item.id || "EVENTO SIN NOMBRE",
      date: item.date || item.startDate || "",
      image: item.image || item.logo || "",
      brand: item.brand || item.promotion || source.brand,
      type: item.type || source.type,
      category: source.key,
      source: source.path,
      road: item.road || "",
      saga: item.saga || item.series || item.road || "",
      matches: Array.isArray(item.matches) ? item.matches : []
    }));
  } catch (error) {
    console.warn("[Events]", error);
    return [];
  }
}

async function loadEvents() {
  const loaded = await Promise.all(SOURCES.map(loadSource));
  const unique = new Map();

  loaded.flat().forEach(e => {
    if (e.id) unique.set(`${e.source}:${e.id}`, e);
  });

  events = [...unique.values()].sort(
    (a, b) => dateNumber(b.date) - dateNumber(a.date)
  );
}
function updateCatalogFilters() {
  const filters = [...root.querySelectorAll("[data-event-filter]")];

  filters.forEach(button => {
    const category = button.dataset.eventFilter;
    const hasEvents = events.some(event => event.category === category);

    button.hidden = ["aew", "tna"].includes(category) && !hasEvents;
  });

  let number = 0;

  filters.forEach(button => {
    if (button.hidden) return;

    number++;
    const label = button.querySelector("span");
    if (label) label.textContent = String(number).padStart(2, "0");
  });

  const heading = $(".tw-events-catalog-heading > span");
  if (heading) {
    heading.textContent = `01 / ${String(number).padStart(2, "0")}`;
  }
}
/* ==========================================================
   FILTROS
   ========================================================== */

function categoryEvents() {
  return events.filter(e => {
    if (category === "weekly") {
      return ["RAW", "SMACKDOWN"].includes(
        String(e.brand).toUpperCase().replace(/\s+/g, "")
      );
    }

    return e.category === category;
  });
}

function populateFilters() {
  const list = categoryEvents();

  const years = [...new Set(
    list.map(getYear).filter(Boolean)
  )].sort((a, b) => Number(b) - Number(a));

  const sagas = [...new Set(
    list.map(e => e.saga).filter(Boolean)
  )].sort((a, b) => a.localeCompare(b, "es"));

  year.innerHTML =
    '<option value="all">TODOS</option>' +
    years.map(v =>
      `<option value="${esc(v)}">${esc(v)}</option>`
    ).join("");

  saga.innerHTML =
    '<option value="all">TODAS</option>' +
    sagas.map(v =>
      `<option value="${esc(v)}">${esc(v)}</option>`
    ).join("");

  search.value = "";
  weeklyPage = 0;
}

function filteredEvents() {
  const q = norm(search.value);

  return categoryEvents().filter(e => {
    const text = norm([
      e.name,
      e.brand,
      e.road,
      e.saga,
      e.type,
      e.date,
      e.id
    ].join(" "));

    return (
      (!q || text.includes(q)) &&
      (year.value === "all" || getYear(e) === year.value) &&
      (saga.value === "all" || e.saga === saga.value)
    );
  });
}

/* ==========================================================
   TARJETAS DE EVENTOS
   ========================================================== */

function eventCard(e) {
  const image = e.image
    ? `<img src="${esc(e.image)}" alt="${esc(e.name)}" loading="lazy" onerror="this.remove()">`
    : "";

  return `
    <button class="tw-event-result-card"
      type="button"
      data-open-event="${esc(e.id)}"
      data-source="${esc(e.source)}">

      <span class="tw-result-image">
        ${image}
        <span>${esc(e.brand)}</span>
      </span>

      <span class="tw-result-info">
        <small>${esc(e.brand)} · ${esc(e.type)}</small>
        <strong>${esc(e.name)}</strong>
        <time>${esc(dateLabel(e.date))}</time>
      </span>

      <span class="tw-result-meta">
        <small>${e.matches.length} COMBATES</small>
        <b>↗</b>
      </span>
    </button>`;
}

/* ==========================================================
   NAVEGADOR MOBILE RAW / SMACKDOWN
   ========================================================== */

function weeklyColumnMarkup(name, items) {
  return `
    <section class="tw-weekly-column">
      <h3 class="tw-weekly-column-title">${name}</h3>

      <div class="tw-weekly-column-list">
        ${items.length
          ? items.map(eventCard).join("")
          : '<div class="tw-weekly-empty">SIN EVENTOS</div>'
        }
      </div>
    </section>`;
}

function renderWeeklyMobile(list) {
  const raw = list.filter(e =>
    String(e.brand).toUpperCase().replace(/\s+/g, "") === "RAW"
  );

  const smackdown = list.filter(e =>
    String(e.brand).toUpperCase().replace(/\s+/g, "") === "SMACKDOWN"
  );

  const totalPages = Math.max(
    1,
    Math.ceil(Math.max(raw.length, smackdown.length) / WEEKLY_PAGE_SIZE)
  );

  weeklyPage = Math.min(
    Math.max(0, weeklyPage),
    totalPages - 1
  );

  const start = weeklyPage * WEEKLY_PAGE_SIZE;
  const end = start + WEEKLY_PAGE_SIZE;

  const rawPage = raw.slice(start, end);
  const smackdownPage = smackdown.slice(start, end);

  results.innerHTML = `
    <div class="tw-weekly-browser">

      <nav class="tw-weekly-navigation">
        <button
          type="button"
          data-weekly-page="${weeklyPage - 1}"
          ${weeklyPage === 0 ? "disabled" : ""}
          aria-label="Bloque anterior">‹</button>

        <span>
          RAW / SMACKDOWN
          <small>BLOQUE ${weeklyPage + 1} / ${totalPages}</small>
        </span>

        <button
          type="button"
          data-weekly-page="${weeklyPage + 1}"
          ${weeklyPage >= totalPages - 1 ? "disabled" : ""}
          aria-label="Bloque siguiente">›</button>
      </nav>

      <div class="tw-weekly-columns">
        ${weeklyColumnMarkup("RAW", rawPage)}
        ${weeklyColumnMarkup("SMACKDOWN", smackdownPage)}
      </div>

    </div>`;
}

/* ==========================================================
   RENDER DE RESULTADOS
   ========================================================== */

function renderResults() {
  const list = filteredEvents();

  $("[data-events-total]").textContent = `${list.length} EVENTOS`;

  const isMobile = window.matchMedia("(max-width: 650px)").matches;

  if (category === "weekly" && isMobile) {
    renderWeeklyMobile(list);
    return;
  }

  results.innerHTML = list.length
    ? list.map(eventCard).join("")
    : '<div class="tw-no-results">NO SE ENCONTRARON EVENTOS.</div>';
}

/* ==========================================================
   ABRIR BÚSQUEDA
   ========================================================== */

function openSearch(next) {
  category = next;
  weeklyPage = 0;

  $("[data-search-title]").textContent =
    TITLES[next] || next.toUpperCase();

  populateFilters();
  renderResults();

  catalog.classList.add("is-hidden");
  searchPanel.classList.add("is-active");
  searchPanel.setAttribute("aria-hidden", "false");

  detailPanel.classList.remove("is-active");

  window.scrollTo(0, 0);

  setTimeout(() => search.focus({ preventScroll:true }), 420);
}

function backCatalog() {
  searchPanel.classList.remove("is-active");
  detailPanel.classList.remove("is-active");
  catalog.classList.remove("is-hidden");

  searchPanel.setAttribute("aria-hidden", "true");
  detailPanel.setAttribute("aria-hidden", "true");

  window.scrollTo(0, 0);
}

/* ==========================================================
   ABRIR EVENTO
   ========================================================== */

function openEvent(e) {
  const image = e.image
    ? `<img src="${esc(e.image)}" alt="${esc(e.name)}" onerror="this.remove()">`
    : "";

  const cards = e.matches.length
    ? e.matches.map((m, i) =>
        renderMatchCard(m, {
          ...e,
          name: e.name,
          date: m.date || e.date,
          position: m.position || `COMBATE ${i + 1}`
        })
      ).join("")
    : '<div class="tw-no-results">CARTELERA PENDIENTE</div>';

  detail.innerHTML = `
    <section class="tw-event-hero">
      <div class="tw-hero-image">
        ${image}
        <span>${esc(e.brand)}</span>
      </div>

      <div class="tw-hero-copy">
        <p class="tw-events-overline">
          ${esc(e.brand)} · ${esc(e.type)} ${e.road ? "· " + esc(e.road) : ""}
        </p>

        <h1>${esc(e.name)}</h1>
        <time>${esc(dateLabel(e.date))}</time>
        <p>${e.matches.length} COMBATES</p>
      </div>
    </section>

    <section class="tw-event-information">
      <div><small>EVENTO</small><strong>${esc(e.name)}</strong></div>
      <div><small>FECHA</small><strong>${esc(dateLabel(e.date))}</strong></div>
      <div><small>MARCA</small><strong>${esc(e.brand)}</strong></div>
      <div><small>ROAD / SAGA</small><strong>${esc(e.road || e.saga || "—")}</strong></div>
    </section>

    <section class="tw-event-match-section">
      <header>
        <div>
          <small>CARD ARCHIVE</small>
          <h2>MATCH CARD</h2>
        </div>
        <span>${e.matches.length} COMBATES</span>
      </header>

      <div class="tw-event-matches">${cards}</div>
      <p class="tw-scroll-hint">← DESLIZÁ PARA VER TODOS LOS COMBATES →</p>
    </section>

    <section class="tw-event-timelines">
      <small>EVENT HISTORY</small>
      <h2>CRONOLOGÍAS</h2>
      <div class="tw-timeline-content">
        La conexión de los linajes se incorporará usando los registros reales de campeonatos y luchadores.
      </div>
    </section>`;

  $("[data-detail-counter]").textContent =
    `${String(categoryEvents().indexOf(e) + 1).padStart(2, "0")} / EVENT`;

  searchPanel.classList.remove("is-active");
  detailPanel.classList.add("is-active");

  detailPanel.setAttribute("aria-hidden", "false");
  searchPanel.setAttribute("aria-hidden", "true");

  window.scrollTo(0, 0);
}

/* ==========================================================
   ABRIR EVENTO SOLICITADO POR URL
   ========================================================== */

function openRequestedEvent() {
  const params = new URLSearchParams(location.search);
  const id = params.get("event");
  const source = params.get("source");
  const matchIndex = Number(params.get("match"));

  if (!id) return;

  const event = events.find(e =>
    e.id === id && (!source || e.source === source)
  );

  if (!event) return;

  category = event.category;

  populateFilters();
  renderResults();
  openEvent(event);

  if (params.has("match")) {
    requestAnimationFrame(() => {
      const cards = detail.querySelectorAll(".tw-match-card");
      const target = cards[matchIndex];

      if (target) {
        target.scrollIntoView({
          behavior:"smooth",
          block:"center",
          inline:"center"
        });

        target.classList.add("is-requested");
      }
    });
  }
}

/* ==========================================================
   TEMA
   ========================================================== */

function applyTheme(theme) {
  currentTheme = theme === "light" ? "light" : "dark";

  document.documentElement.dataset.eventsTheme = currentTheme;

  try {
    localStorage.setItem("tw-events-theme", currentTheme);
  } catch (_) {}

  const dark = currentTheme === "dark";

  $("[data-events-theme-icon]").textContent = dark ? "☼" : "☾";
  $("[data-events-theme-label]").textContent = dark ? "CLARO" : "OSCURO";
}

/* ==========================================================
   EVENTOS Y NAVEGACIÓN
   ========================================================== */

root.addEventListener("click", event => {
  const filter = event.target.closest("[data-event-filter]");

  if (filter) {
    openSearch(filter.dataset.eventFilter);
    return;
  }

  const weeklyNavigation = event.target.closest("[data-weekly-page]");

  if (weeklyNavigation) {
    weeklyPage = Number(weeklyNavigation.dataset.weeklyPage);
    renderResults();
    return;
  }

  if (event.target.closest("[data-back-catalog]")) {
    backCatalog();
    return;
  }

  if (event.target.closest("[data-back-search]")) {
    detailPanel.classList.remove("is-active");
    searchPanel.classList.add("is-active");

    detailPanel.setAttribute("aria-hidden", "true");
    searchPanel.setAttribute("aria-hidden", "false");
    return;
  }

  const button = event.target.closest("[data-open-event]");

  if (button) {
    const found = events.find(e =>
      e.id === button.dataset.openEvent &&
      e.source === button.dataset.source
    );

    if (found) openEvent(found);
    return;
  }

  if (event.target.closest("[data-events-theme-toggle]")) {
    applyTheme(currentTheme === "dark" ? "light" : "dark");
  }
});

/* ==========================================================
   FILTROS Y BUSCADOR
   ========================================================== */

search.addEventListener("input", () => {
  weeklyPage = 0;
  renderResults();
});

year.addEventListener("change", () => {
  weeklyPage = 0;
  renderResults();
});

saga.addEventListener("change", () => {
  weeklyPage = 0;
  renderResults();
});

/* ==========================================================
   ACTUALIZAR PRESENTACIÓN AL CAMBIAR DE TAMAÑO
   ========================================================== */

const mobileBreakpoint = window.matchMedia("(max-width: 650px)");

mobileBreakpoint.addEventListener("change", () => {
  if (searchPanel.classList.contains("is-active")) {
    renderResults();
  }
});

/* ==========================================================
   INICIO
   ========================================================== */

try {
  applyTheme(localStorage.getItem("tw-events-theme") || "dark");
} catch (_) {
  applyTheme("dark");
}

results.innerHTML =
  '<div class="tw-no-results">CARGANDO ARCHIVO...</div>';

loadEvents().then(() => {
  console.info(`[Events] ${events.length} eventos cargados.`);
  updateCatalogFilters();
  renderResults();
  openRequestedEvent();
});

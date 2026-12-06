
import { renderMatchCard } from "../components/match-card.js";

const root = document.querySelector(".tw-events-page");
if (!root) throw new Error("Events: no se encontró el contenedor.");

const $ = (s, p = root) => p.querySelector(s);
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({
  "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
}[c]));
const norm = v => String(v ?? "").normalize("NFD")
  .replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();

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
  ple:"PLE",weekly:"RAW / SMACKDOWN",nxt:"NXT",
  specials:"ESPECIALES",live:"LIVE EVENTS",aaa:"AAA",
  aew:"AEW",speed:"SPEED",takeovers:"NXT TAKEOVERS",tna:"TNA"
};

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

function parseDate(value) {
  if (!value) return null;
  const raw = String(value).trim();
  let d,m,y;

  if (/^\d{2}\/\d{2}\/\d{4}$/.test(raw))
    [d,m,y] = raw.split("/").map(Number);
  else if (/^\d{4}-\d{2}-\d{2}$/.test(raw))
    [y,m,d] = raw.split("-").map(Number);
  else {
    const date = new Date(raw);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  const date = new Date(Date.UTC(y,m-1,d));
  return date.getUTCFullYear()===y &&
    date.getUTCMonth()===m-1 &&
    date.getUTCDate()===d ? date : null;
}

const dateNumber = value => parseDate(value)?.getTime() || 0;
const getYear = e => parseDate(e.date)?.getUTCFullYear().toString() || "";

function dateLabel(value) {
  const d = parseDate(value);
  return d
    ? new Intl.DateTimeFormat("es-AR", {
        day:"2-digit",month:"long",year:"numeric",timeZone:"UTC"
      }).format(d).toUpperCase()
    : value || "FECHA PENDIENTE";
}

function recordsFrom(data, source) {
  if (!data || typeof data !== "object") return [];

  if (data.shows && typeof data.shows === "object")
    return Object.entries(data.shows).map(([id,item]) => ({
      ...item,id:item.id || id
    }));

  if (Array.isArray(data.events))
    return data.events.map((item,i) => ({
      ...item,id:item.id || `${source.key}-${i+1}`
    }));

  if (Array.isArray(data))
    return data.map((item,i) => ({
      ...item,id:item.id || `${source.key}-${i+1}`
    }));

  return Object.entries(data)
    .filter(([key,item]) =>
      !["year","season","metadata","config"].includes(key) &&
      item && typeof item === "object" && !Array.isArray(item)
    )
    .map(([id,item]) => ({...item,id:item.id || id}));
}

async function loadSource(source) {
  try {
    const response = await fetch(source.path, {
      headers:{Accept:"application/json"}
    });
    if (!response.ok) throw new Error(`${source.path}: HTTP ${response.status}`);

    const data = await response.json();

    return recordsFrom(data,source).map(item => ({
      ...item,
      id:String(item.id || ""),
      name:item.name || item.title || item.id || "EVENTO SIN NOMBRE",
      date:item.date || item.startDate || "",
      image:item.image || item.logo || "",
      brand:item.brand || item.promotion || source.brand,
      type:item.type || source.type,
      category:source.key,
      source:source.path,
      road:item.road || "",
      saga:item.saga || item.series || item.road || "",
      matches:Array.isArray(item.matches) ? item.matches : []
    }));
  } catch (error) {
    console.warn("[Events]",error);
    return [];
  }
}

async function loadEvents() {
  const loaded = await Promise.all(SOURCES.map(loadSource));
  const unique = new Map();

  loaded.flat().forEach(event => {
    if (event.id) unique.set(`${event.source}:${event.id}`,event);
  });

  events = [...unique.values()]
    .sort((a,b) => dateNumber(b.date)-dateNumber(a.date));
}

function categoryEvents() {
  return events.filter(e => {
    if (category === "weekly")
      return ["RAW","SMACKDOWN"].includes(String(e.brand).toUpperCase());
    return e.category === category;
  });
}

function populateFilters() {
  const list = categoryEvents();
  const years = [...new Set(list.map(getYear).filter(Boolean))]
    .sort((a,b) => Number(b)-Number(a));
  const sagas = [...new Set(list.map(e => e.saga).filter(Boolean))]
    .sort((a,b) => a.localeCompare(b,"es"));

  year.innerHTML = '<option value="all">TODOS</option>' +
    years.map(v => `<option value="${esc(v)}">${esc(v)}</option>`).join("");

  saga.innerHTML = '<option value="all">TODAS</option>' +
    sagas.map(v => `<option value="${esc(v)}">${esc(v)}</option>`).join("");

  search.value = "";
}

function filteredEvents() {
  const q = norm(search.value);

  return categoryEvents().filter(e => {
    const text = norm([
      e.name,e.brand,e.road,e.saga,e.type,e.date,e.id
    ].join(" "));

    return (!q || text.includes(q)) &&
      (year.value === "all" || getYear(e) === year.value) &&
      (saga.value === "all" || e.saga === saga.value);
  });
}

function eventCard(e) {
  const image = e.image
    ? `<img src="${esc(e.image)}" alt="${esc(e.name)}" loading="lazy" onerror="this.remove()">`
    : "";

  return `
    <button class="tw-event-result-card" type="button"
      data-open-event="${esc(e.id)}" data-source="${esc(e.source)}">
      <span class="tw-result-image">${image}<span>${esc(e.brand)}</span></span>
      <span class="tw-result-info">
        <small>${esc(e.brand)} · ${esc(e.type)}</small>
        <strong>${esc(e.name)}</strong>
        <time>${esc(dateLabel(e.date))}</time>
      </span>
      <span class="tw-result-meta">
        <small>${e.matches.length} COMBATES</small><b>↗</b>
      </span>
    </button>`;
}

function renderResults() {
  const list = filteredEvents();
  $("[data-events-total]").textContent = `${list.length} EVENTOS`;
  results.innerHTML = list.length
    ? list.map(eventCard).join("")
    : '<div class="tw-no-results">NO SE ENCONTRARON EVENTOS.</div>';
}

function openSearch(next) {
  category = next;
  $("[data-search-title]").textContent = TITLES[next] || next.toUpperCase();
  populateFilters();
  renderResults();

  catalog.classList.add("is-hidden");
  searchPanel.classList.add("is-active");
  searchPanel.setAttribute("aria-hidden","false");
  detailPanel.classList.remove("is-active");
  window.scrollTo(0,0);

  setTimeout(() => search.focus({preventScroll:true}),420);
}

function backCatalog() {
  searchPanel.classList.remove("is-active");
  detailPanel.classList.remove("is-active");
  catalog.classList.remove("is-hidden");
  searchPanel.setAttribute("aria-hidden","true");
  detailPanel.setAttribute("aria-hidden","true");
  window.scrollTo(0,0);
}

function openEvent(e, focusMatch = -1) {
  if (!e) return;

  const image = e.image
    ? `<img src="${esc(e.image)}" alt="${esc(e.name)}" onerror="this.remove()">`
    : "";

  const cards = e.matches.length
    ? e.matches.map((m,i) => `
        <div class="tw-event-match-anchor" data-match-index="${i}">
          ${renderMatchCard(m,{
            ...e,
            name:e.name,
            date:m.date || e.date,
            position:m.position || `COMBATE ${i+1}`
          })}
        </div>
      `).join("")
    : '<div class="tw-no-results">CARTELERA PENDIENTE</div>';

  detail.innerHTML = `
    <section class="tw-event-hero">
      <div class="tw-hero-image">${image}<span>${esc(e.brand)}</span></div>
      <div class="tw-hero-copy">
        <p class="tw-events-overline">
          ${esc(e.brand)} · ${esc(e.type)} ${e.road ? "· "+esc(e.road) : ""}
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
        <div><small>CARD ARCHIVE</small><h2>MATCH CARD</h2></div>
        <span>${e.matches.length} COMBATES</span>
      </header>
      <div class="tw-event-matches">${cards}</div>
      <p class="tw-scroll-hint">← DESLIZÁ PARA VER TODOS LOS COMBATES →</p>
    </section>

    <section class="tw-event-timelines">
      <small>EVENT HISTORY</small><h2>CRONOLOGÍAS</h2>
      <div class="tw-timeline-content">
        La conexión de los linajes se incorporará usando los registros reales.
      </div>
    </section>`;

  const position = categoryEvents().indexOf(e);
  $("[data-detail-counter]").textContent =
    `${String(position+1).padStart(2,"0")} / EVENT`;

  searchPanel.classList.remove("is-active");
  detailPanel.classList.add("is-active");
  detailPanel.setAttribute("aria-hidden","false");
  searchPanel.setAttribute("aria-hidden","true");

  window.scrollTo(0,0);

  if (Number.isInteger(focusMatch) && focusMatch >= 0) {
    requestAnimationFrame(() => {
      const target = detail.querySelector(
        `[data-match-index="${focusMatch}"]`
      );

      if (target) {
        target.scrollIntoView({behavior:"smooth",block:"center"});
        target.classList.add("tw-records-match-focus");
      }
    });
  }
}

function applyTheme(theme) {
  currentTheme = theme === "light" ? "light" : "dark";
  document.documentElement.dataset.eventsTheme = currentTheme;

  try {
    localStorage.setItem("tw-events-theme",currentTheme);
  } catch (_) {}

  const dark = currentTheme === "dark";
  $("[data-events-theme-icon]").textContent = dark ? "☼" : "☾";
  $("[data-events-theme-label]").textContent = dark ? "CLARO" : "OSCURO";
}

/* Navegación desde Records */

function openRequestedEvent() {
  const params = new URLSearchParams(location.search);
  const eventId = params.get("event");
  const source = params.get("source");
  const matchIndex = Number(params.get("match"));

  if (!eventId || !source) return false;

  const found = events.find(e =>
    String(e.id) === eventId && e.source === source
  );

  if (!found) {
    console.warn("[Events] No se encontró el evento solicitado:",eventId,source);
    return false;
  }

  category = found.category;
  openEvent(found,Number.isInteger(matchIndex) ? matchIndex : -1);
  return true;
}

root.addEventListener("click",event => {
  const filter = event.target.closest("[data-event-filter]");
  if (filter) {
    openSearch(filter.dataset.eventFilter);
    return;
  }

  if (event.target.closest("[data-back-catalog]")) {
    backCatalog();
    return;
  }

  if (event.target.closest("[data-back-search]")) {
    detailPanel.classList.remove("is-active");
    searchPanel.classList.add("is-active");
    detailPanel.setAttribute("aria-hidden","true");
    searchPanel.setAttribute("aria-hidden","false");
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

  if (event.target.closest("[data-events-theme-toggle]"))
    applyTheme(currentTheme === "dark" ? "light" : "dark");
});

search.addEventListener("input",renderResults);
year.addEventListener("change",renderResults);
saga.addEventListener("change",renderResults);

try {
  applyTheme(localStorage.getItem("tw-events-theme") || "dark");
} catch (_) {
  applyTheme("dark");
}

results.innerHTML = '<div class="tw-no-results">CARGANDO ARCHIVO...</div>';

loadEvents().then(() => {
  console.info(`[Events] ${events.length} eventos cargados.`);
  renderResults();
  openRequestedEvent();
});

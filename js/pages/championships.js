/* =========================================================================
   TRIVIAS WRESTLING — CHAMPIONSHIPS
   Catálogo, filtros, ficha, diseños y reinados.
   ========================================================================= */

import { wrestlers } from "../luchadores.js";
import { players } from "../../data/jugadores.js";

const DATA_PATH = "data/campeonatos/";
const THEME_KEY = "tw-teams-theme";

/* Agregá acá el nombre de cada JSON nuevo. No hace falta ningún index.json. */
const CHAMPIONSHIP_FILES = [
  "undisputed-wwe.json"
  // "intercontinental.json",
  // "world-heavyweight.json",
  // "united-states.json"
];

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

const state = {
  championships: [],
  search: "",
  status: "all",
  category: "all",
  theme: "dark",
  lastFocus: null
};

const CATEGORY_LABELS = {
  world: "CAMPEONATO MUNDIAL",
  midcard: "CAMPEONATO MIDCARD",
  tag: "CAMPEONATO DE PAREJAS",
  other: "CAMPEONATO ESPECIAL"
};

const allWrestlers = Array.isArray(wrestlers) ? wrestlers : [];
const allPlayers = Array.isArray(players) ? players : [];

function safe(value = "") {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

function normalize(value = "") {
  return String(value).normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ").trim().toLowerCase();
}

function hasContent(value) {
  return value !== null && value !== undefined && String(value).trim() !== "";
}

function parseDate(value) {
  if (!value) return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  const text = String(value).trim();
  let match = text.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (match) {
    const date = new Date(+match[3], +match[2] - 1, +match[1]);
    return date.getDate() === +match[1] && date.getMonth() === +match[2] - 1 &&
      date.getFullYear() === +match[3] ? date : null;
  }
  match = text.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (match) {
    const date = new Date(+match[1], +match[2] - 1, +match[3]);
    return date.getDate() === +match[3] && date.getMonth() === +match[2] - 1 &&
      date.getFullYear() === +match[1] ? date : null;
  }
  return null;
}

function formatDate(value) {
  const date = parseDate(value);
  if (!date) return value ? String(value) : "FECHA NO INDICADA";
  return new Intl.DateTimeFormat("es-AR", {
    day: "2-digit", month: "short", year: "numeric"
  }).format(date);
}

function daysBetween(start, end) {
  const first = parseDate(start);
  const last = end ? parseDate(end) : new Date();
  if (!first) return null;
  const a = Date.UTC(first.getFullYear(), first.getMonth(), first.getDate());
  const b = Date.UTC(last.getFullYear(), last.getMonth(), last.getDate());
  return Math.max(1, Math.floor((b - a) / 86400000) + 1);
}

function categoryOf(data) {
  const explicit = normalize(data.category || data.type || "");
  if (["world", "mundial", "world title"].includes(explicit)) return "world";
  if (["midcard", "secundario", "secondary"].includes(explicit)) return "midcard";
  if (["tag", "parejas", "tag team", "teams"].includes(explicit)) return "tag";
  if (["other", "especial"].includes(explicit)) return "other";

  const name = normalize(data.name || "");
  if (name.includes("tag team") || name.includes("tag championship") ||
      name.includes("tag title") || name.includes("tag team championship")) return "tag";
  if (["intercontinental", "united states", "north american", "speed championship",
       "television championship", "cruiserweight"].some(term => name.includes(term))) return "midcard";
  if (["world championship", "world heavyweight", "wwe championship",
       "universal championship", "megacampeonato"].some(term => name.includes(term))) return "world";
  return "other";
}

function normalizeChampionship(data) {
  if (!data || typeof data !== "object" || Array.isArray(data)) return null;
  const id = String(data.id || "").trim();
  const name = String(data.name || "").trim();
  if (!id || !name) return null;

  const reigns = (Array.isArray(data.reigns) ? data.reigns : []).filter(reign =>
    reign && typeof reign === "object" &&
    [reign.champion, reign.startDate, reign.endDate, reign.event, reign.image,
     reign.description, reign.notes].some(hasContent)
  );

  const timeline = (Array.isArray(data.timeline) ? data.timeline : []).filter(design =>
    design && typeof design === "object" &&
    [design.name, design.from, design.to, design.image].some(hasContent)
  );

  return {
    ...data, id, name,
    status: String(data.status || ""),
    category: categoryOf(data),
    promotion: String(data.promotion || data.brand || ""),
    reigns, timeline
  };
}

async function readJSON(file) {
  const response = await fetch(`${DATA_PATH}${file}`, { cache: "no-cache" });
  if (!response.ok) throw new Error(`${file}: HTTP ${response.status}`);
  return response.json();
}

async function loadChampionships() {
  const files = CHAMPIONSHIP_FILES.filter(file =>
    typeof file === "string" && file.trim() && !file.includes("..") && !file.includes("/")
  );
  const results = await Promise.allSettled(files.map(readJSON));
  const loaded = [];

  results.forEach((result, index) => {
    if (result.status !== "fulfilled") {
      console.warn(`[Championships] Se omitió ${files[index]}.`, result.reason);
      return;
    }
    const item = normalizeChampionship(result.value);
    if (!item) {
      console.warn(`[Championships] JSON sin ID o nombre: ${files[index]}`);
      return;
    }
    loaded.push(item);
  });

  state.championships = loaded.sort((a, b) => a.name.localeCompare(b.name, "es"));
}

function findWrestler(identifier) {
  const key = normalize(identifier);
  if (!key) return null;
  return allWrestlers.find(w => [w.id, w.name].some(value => normalize(value) === key)) || null;
}

function wrestlerImage(identifier, dateValue) {
  const wrestler = findWrestler(identifier);
  if (!wrestler) return "";
  const timeline = Array.isArray(wrestler.timeline) ? wrestler.timeline : [];
  const target = parseDate(dateValue);

  if (target) {
    const match = timeline.find(item => {
      const from = parseDate(item.from);
      const to = parseDate(item.to);
      return item.image && from && from <= target && (!to || to >= target);
    });
    if (match) return match.image;
  }

  const current = [...timeline].reverse().find(item => item && item.to == null && item.image);
  return current?.image || [...timeline].reverse().find(item => item && item.image)?.image || "";
}

function interpreterFor(identifier, dateValue) {
  const key = normalize(identifier);
  if (!key) return "";
  const target = parseDate(dateValue);

  for (const player of allPlayers) {
    const assignment = (Array.isArray(player.wrestlers) ? player.wrestlers : []).find(item => {
      if (normalize(item.id) !== key) return false;
      if (!target) return true;
      const from = parseDate(item.from);
      const to = parseDate(item.to);
      return (!from || from <= target) && (!to || to >= target);
    });
    if (assignment) return [player.name || player.id, player.country].filter(Boolean).join(" ");
  }
  return "";
}

function championName(reign) {
  if (!reign) return "";
  if (typeof reign.champion === "object" && reign.champion) {
    return String(reign.champion.name || "").trim();
  }
  return String(reign.champion || "").trim();
}

function isVacant(reign) {
  return normalize(championName(reign)) === "vacante";
}

function isCurrentReign(reign) {
  return Boolean(championName(reign) && !reign.endDate && !isVacant(reign));
}

function getReigns(championship) {
  return [...championship.reigns].sort((a, b) => {
    const numberA = Number(a.reignNumber);
    const numberB = Number(b.reignNumber);
    if (Number.isFinite(numberA) && Number.isFinite(numberB) && numberA !== numberB) {
      return numberB - numberA;
    }
    return (parseDate(b.startDate)?.getTime() || 0) - (parseDate(a.startDate)?.getTime() || 0);
  });
}

function currentReign(championship) {
  return getReigns(championship).find(isCurrentReign) || null;
}

function imageForReign(reign) {
  return String(reign.image || "").trim() || wrestlerImage(championName(reign), reign.startDate);
}

function designImage(championship) {
  const designs = championship.timeline;
  const current = [...designs].reverse().find(item => item.to == null && item.image);
  return current?.image || [...designs].reverse().find(item => item.image)?.image || "";
}

function statusLabel(championship) {
  const status = normalize(championship.status);
  return ["inactivo", "inactive"].includes(status) ? "INACTIVO" : "ACTIVO";
}

function filteredChampionships() {
  return state.championships.filter(item => {
    const text = normalize([
      item.name, item.id, item.promotion,
      ...item.reigns.map(championName)
    ].join(" "));
    const searchOK = text.includes(normalize(state.search));
    const status = normalize(item.status);
    const statusOK = state.status === "all" ||
      (state.status === "Activo" && ["activo", "active"].includes(status)) ||
      (state.status === "Inactivo" && ["inactivo", "inactive"].includes(status));
    return searchOK && statusOK &&
      (state.category === "all" || item.category === state.category);
  });
}

function imageMarkup(src, alt, className = "") {
  if (!src) return "";
  return `<img class="${className}" src="${safe(src)}" alt="${safe(alt)}" loading="lazy">`;
}

function cardMarkup(championship, featured = false) {
  const reign = currentReign(championship);
  const first = getReigns(championship)[0];
  const currentName = reign ? championName(reign) : (first && isVacant(first) ? "VACANTE" : "SIN REGISTRAR");
  const image = designImage(championship);
  const count = championship.reigns.length;

  return `
    <button class="tw-champ-card ${featured ? "tw-champ-card--featured" : ""}"
      type="button" data-open-champ="${safe(championship.id)}"
      aria-label="Abrir ${safe(championship.name)}">
      <span class="tw-champ-card__visual">
        ${image ? imageMarkup(image, championship.name, "tw-champ-card__image") :
          `<span class="tw-champ-card__fallback">${safe(championship.name)}</span>`}
      </span>
      <span class="tw-champ-card__footer">
        <span class="tw-champ-card__caption">
          <span class="tw-champ-card__name">${safe(championship.name)}</span>
          <span class="tw-champ-card__meta">${safe(statusLabel(championship))} · ${count} REINADOS · ${safe(currentName)}</span>
        </span>
        <span class="tw-champ-card__arrow" aria-hidden="true">›</span>
      </span>
    </button>`;
}

function bindImageFallback(root) {
  $$("img", root).forEach(img => img.addEventListener("error", () => {
    img.classList.add("is-broken");
    img.alt = "Imagen no disponible";
  }, { once: true }));
}

function renderCatalog() {
  const results = filteredChampionships();
  const featured = results.slice(0, 2);
  const regular = results.slice(2);
  const featuredRoot = $("[data-champ-featured]");
  const grid = $("[data-champ-grid]");
  const count = $("[data-champ-count]");
  const empty = $("[data-champ-empty]");

  featuredRoot.innerHTML = featured.map(item => cardMarkup(item, true)).join("");
  grid.innerHTML = regular.map(item => cardMarkup(item)).join("");
  if (count) count.textContent = `${results.length} CAMPEONATO${results.length === 1 ? "" : "S"} · ${state.championships.length} EN ARCHIVO`;
  if (empty) empty.hidden = results.length !== 0;
  if (!results.length) {
    featuredRoot.innerHTML = "";
    grid.innerHTML = "";
  }
  bindImageFallback(featuredRoot);
  bindImageFallback(grid);
}

function renderCurrent(championship) {
  const root = $("[data-detail-current]");
  const section = $("[data-current-section]");
  const reign = currentReign(championship);
  if (!reign) {
    section.hidden = true;
    root.innerHTML = "";
    return;
  }
  section.hidden = false;
  const name = championName(reign);
  const image = imageForReign(reign);
  const interpreter = interpreterFor(name, reign.startDate);
  root.innerHTML = `
    ${imageMarkup(image, name)}
    <div class="tw-current-champion-info">
      <span>CAMPEÓN ACTUAL</span>
      <strong>${safe(name)}</strong>
      ${interpreter ? `<span>INTÉRPRETE: ${safe(interpreter)}</span>` : ""}
      ${reign.startDate ? `<span>DESDE ${safe(formatDate(reign.startDate))}</span>` : ""}
    </div>`;
  bindImageFallback(root);
}

function renderDesigns(championship) {
  const root = $("[data-detail-designs]");
  const section = $("[data-design-section]");
  const designs = [...championship.timeline].sort((a, b) =>
    (parseDate(a.from)?.getTime() || 0) - (parseDate(b.from)?.getTime() || 0)
  );
  if (!designs.length) {
    section.hidden = true;
    root.innerHTML = "";
    return;
  }
  section.hidden = false;
  root.innerHTML = designs.map((design, index) => `
    <article class="tw-champ-design-item">
      <div class="tw-champ-design-image">
        ${imageMarkup(design.image, design.name || `Diseño ${index + 1}`)}
      </div>
      <div class="tw-champ-design-info">
        <strong>${safe(design.name || `DISEÑO ${index + 1}`)}</strong>
        <span>${design.from ? safe(formatDate(design.from)) : "FECHA NO INDICADA"} — ${design.to ? safe(formatDate(design.to)) : "ACTUALIDAD"}</span>
      </div>
    </article>`).join("");
  bindImageFallback(root);
}

function reignMarkup(reign) {
  const name = championName(reign) || "SIN REGISTRAR";
  const image = imageForReign(reign);
  const interpreter = interpreterFor(name, reign.startDate);
  const days = daysBetween(reign.startDate, reign.endDate);
  const current = isCurrentReign(reign);
  const details = [
    reign.startDate ? ["WON DATE", formatDate(reign.startDate)] : null,
    reign.endDate ? ["END DATE", formatDate(reign.endDate)] : (current ? ["ESTADO", "REINADO ACTUAL"] : null),
    hasContent(reign.event) ? ["EVENT", reign.event] : null,
    hasContent(reign.description) ? ["DESCRIPCIÓN", reign.description] : null,
    hasContent(reign.notes) ? ["NOTAS", reign.notes] : null,
    isVacant(reign) ? ["ESTADO", "VACANTE"] : null
  ].filter(Boolean);

  return `
    <article class="tw-reign-ticket">
      <div class="tw-reign-ticket__image">
        ${image ? imageMarkup(image, name) : `<span class="tw-reign-ticket__no-image">${safe(name)}</span>`}
      </div>
      <div class="tw-reign-ticket__content">
        <div class="tw-reign-ticket__top">
          <span class="tw-reign-number">REINADO #${safe(reign.reignNumber ?? "—")}</span>
          <span class="tw-reign-days">${days !== null ? `${days} DÍAS` : "DURACIÓN NO REGISTRADA"}${current ? " · EN CURSO" : ""}</span>
        </div>
        <h4 class="tw-reign-champion">${safe(name)}</h4>
        ${interpreter ? `<p class="tw-reign-interpreter">INTÉRPRETE: ${safe(interpreter)}</p>` : ""}
        <div class="tw-reign-details">
          ${details.map(([label, value]) => `<div class="tw-reign-detail"><span>${safe(label)}</span><strong>${safe(value)}</strong></div>`).join("")}
        </div>
        <button class="tw-reign-expand" type="button" aria-expanded="false">
          <span>VER DETALLES DEL REINADO</span><span aria-hidden="true">⌄</span>
        </button>
      </div>
    </article>`;
}

function renderReigns(championship) {
  const root = $("[data-detail-reigns]");
  const section = $("[data-reigns-section]");
  const empty = $("[data-detail-reigns-empty]");
  const reigns = getReigns(championship);
  root.innerHTML = reigns.map(reignMarkup).join("");
  section.hidden = false;
  empty.hidden = reigns.length !== 0;
  $("[data-detail-total]").textContent = `${reigns.length} REINADO${reigns.length === 1 ? "" : "S"}`;
  bindImageFallback(root);
}

function openDetail(id) {
  const championship = state.championships.find(item => item.id === id);
  if (!championship) return;
  const detail = $("[data-champ-detail]");
  const panel = $(".tw-champ-detail-panel", detail);
  state.lastFocus = document.activeElement;

  $("[data-detail-title]").textContent = championship.name;
  $("[data-detail-category]").textContent = CATEGORY_LABELS[championship.category];
  $("[data-detail-status]").textContent = statusLabel(championship);
  $("[data-detail-brand]").textContent = championship.promotion;
  $("[data-detail-reign-count]").textContent = `${championship.reigns.length} REINADOS`;

  const belt = $("[data-detail-belt]");
  const beltImage = designImage(championship);
  belt.innerHTML = beltImage ? imageMarkup(beltImage, championship.name) : "";
  renderCurrent(championship);
  renderDesigns(championship);
  renderReigns(championship);

  detail.classList.add("is-open");
  detail.setAttribute("aria-hidden", "false");
  detail.inert = false;
  document.body.classList.add("tw-champ-detail-open");
  $("[data-detail-scroll]").scrollTop = 0;
  bindImageFallback(belt);
  window.setTimeout(() => panel.focus({ preventScroll: true }), 380);
}

function closeDetail() {
  const detail = $("[data-champ-detail]");
  if (!detail.classList.contains("is-open")) return;
  detail.classList.remove("is-open");
  detail.setAttribute("aria-hidden", "true");
  detail.inert = true;
  document.body.classList.remove("tw-champ-detail-open");
  if (state.lastFocus?.isConnected) state.lastFocus.focus();
}

function applyTheme(theme) {
  state.theme = theme === "light" ? "light" : "dark";
  const dark = state.theme === "dark";
  document.documentElement.dataset.championshipsTheme = state.theme;
  try { localStorage.setItem(THEME_KEY, state.theme); } catch (_) {}

  const main = $("[data-theme-toggle]");
  const detail = $("[data-detail-theme]");
  if (main) {
    main.setAttribute("aria-label", dark ? "Cambiar a modo claro" : "Cambiar a modo oscuro");
    $("[data-theme-icon]", main).textContent = dark ? "☼" : "☾";
    $("[data-theme-label]", main).textContent = dark ? "CLARO" : "OSCURO";
  }
  if (detail) {
    detail.textContent = dark ? "☼" : "☾";
    detail.setAttribute("aria-label", dark ? "Cambiar a modo claro" : "Cambiar a modo oscuro");
  }
  const meta = $("meta[name='theme-color']");
  if (meta) meta.content = dark ? "#090909" : "#f4f4f4";
}

function initTheme() {
  let saved = "dark";
  try { saved = localStorage.getItem(THEME_KEY) || "dark"; } catch (_) {}
  applyTheme(saved);
  const toggle = () => applyTheme(state.theme === "dark" ? "light" : "dark");
  $("[data-theme-toggle]").addEventListener("click", toggle);
  $("[data-detail-theme]").addEventListener("click", toggle);
}

function bindFilters() {
  $("[data-champ-search]").addEventListener("input", event => {
    state.search = event.target.value;
    renderCatalog();
  });

  $$("[data-status-filter]").forEach(button => button.addEventListener("click", () => {
    state.status = button.dataset.statusFilter;
    $$("[data-status-filter]").forEach(item => {
      const active = item === button;
      item.classList.toggle("is-active", active);
      item.setAttribute("aria-pressed", String(active));
    });
    renderCatalog();
  }));

  $$("[data-category-filter]").forEach(button => button.addEventListener("click", () => {
    state.category = button.dataset.categoryFilter;
    $$("[data-category-filter]").forEach(item => {
      const active = item === button;
      item.classList.toggle("is-active", active);
      item.setAttribute("aria-pressed", String(active));
    });
    renderCatalog();
  }));
}

function bindDetailEvents() {
  document.addEventListener("click", event => {
    const card = event.target.closest("[data-open-champ]");
    if (card) {
      openDetail(card.dataset.openChamp);
      return;
    }

    const expand = event.target.closest(".tw-reign-expand");
    if (expand) {
      const ticket = expand.closest(".tw-reign-ticket");
      const expanded = ticket.classList.toggle("is-expanded");
      expand.setAttribute("aria-expanded", String(expanded));
      $("span:first-child", expand).textContent = expanded ? "OCULTAR DETALLES" : "VER DETALLES DEL REINADO";
      return;
    }
  });

  $("[data-detail-back]").addEventListener("click", closeDetail);
  document.addEventListener("keydown", event => {
    if (event.key === "Escape") closeDetail();
  });
  $("[data-champ-detail]").addEventListener("click", event => {
    if (event.target === $("[data-champ-detail]")) closeDetail();
  });
}

async function init() {
  if (document.body.dataset.page !== "championships") return;
  initTheme();
  bindFilters();
  bindDetailEvents();

  try {
    await loadChampionships();
    renderCatalog();
    console.info(`[Trivias Wrestling] ${state.championships.length} campeonatos cargados.`);
  } catch (error) {
    console.error("[Championships]", error);
    $("[data-champ-grid]").innerHTML = `<p class="tw-championships-loading">NO SE PUDIERON CARGAR LOS CAMPEONATOS. REVISÁ LOS ARCHIVOS JSON.</p>`;
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init, { once: true });
} else {
  init();
}

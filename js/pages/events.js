
/* ==========================================================
   TRIVIAS WRESTLING — EVENTS
   Lector universal de eventos y shows
   Fuentes: weekly / events / outsiders
   ========================================================== */

import { renderMatchCard } from "../components/match-card.js";

const root = document.querySelector(".tw-events-page");
const content = document.querySelector("[data-events-content]");

if (root && content) {
  const $ = (selector, parent = root) => parent.querySelector(selector);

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

  const sources = [
    { path: "data/events/PLE.json", key: "ple", brand: "WWE", type: "PLE" },
    { path: "data/events/lives.json", key: "live", brand: "WWE", type: "LIVE EVENT" },
    { path: "data/events/speciales.json", key: "specials", brand: "WWE", type: "ESPECIAL" },
    { path: "data/events/takeovers.json", key: "takeovers", brand: "NXT", type: "TAKEOVER" },

    { path: "data/weekly/raw.json", key: "weekly", brand: "RAW", type: "WEEKLY SHOW" },
    { path: "data/weekly/smackdown.json", key: "weekly", brand: "SMACKDOWN", type: "WEEKLY SHOW" },
    { path: "data/weekly/nxt.json", key: "nxt", brand: "NXT", type: "WEEKLY SHOW" },
    { path: "data/weekly/AAA.json", key: "aaa", brand: "AAA", type: "WEEKLY SHOW" },
    { path: "data/weekly/speed.json", key: "speed", brand: "SPEED", type: "WEEKLY SHOW" },

    { path: "data/outsiders/AEW.json", key: "aew", brand: "AEW", type: "EVENT" },
    { path: "data/outsiders/TNA.json", key: "tna", brand: "TNA", type: "EVENT" }
  ];

  let events = [];
  let activeFilter = "ple";

  /* --------------------------------------------------------
     FECHAS DD/MM/YYYY
     -------------------------------------------------------- */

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

  function dateLabel(value) {
    const date = parseDate(value);

    if (!date) return value || "FECHA PENDIENTE";

    return new Intl.DateTimeFormat("es-AR", {
      day: "2-digit",
      month: "long",
      year: "numeric",
      timeZone: "UTC"
    }).format(date).toUpperCase();
  }

  function dateNumber(value) {
    return parseDate(value)?.getTime() || 0;
  }

  /* --------------------------------------------------------
     LECTURA DE JSON
     -------------------------------------------------------- */

  async function fetchJSON(path) {
    const response = await fetch(path, {
      headers: { Accept: "application/json" }
    });

    if (!response.ok) {
      throw new Error(`${path}: HTTP ${response.status}`);
    }

    const text = await response.text();

    // Un archivo vacío se considera una fuente sin registros.
    if (!text.trim()) return {};

    try {
      return JSON.parse(text);
    } catch (error) {
      console.warn(`[Events] JSON inválido: ${path}`, error);
      return {};
    }
  }

  function recordsFrom(data, source) {
    if (!data || typeof data !== "object") return [];

    // Formato de shows semanales:
    // { "shows": { "raw-13": {...} } }
    if (data.shows && typeof data.shows === "object") {
      return Object.entries(data.shows).map(([id, item]) => ({
        ...item,
        id
      }));
    }

    // Formato alternativo con array de eventos.
    if (Array.isArray(data.events)) {
      return data.events.map((item, index) => ({
        ...item,
        id: item.id || `${source.key}-${index + 1}`
      }));
    }

    // Formato PLE:
    // { "clash-in-italy-2026": {...} }
    if (!Array.isArray(data)) {
      const reserved = ["year", "season", "metadata", "config"];

      return Object.entries(data)
        .filter(([key, item]) =>
          !reserved.includes(key) &&
          item &&
          typeof item === "object" &&
          !Array.isArray(item)
        )
        .map(([id, item]) => ({
          ...item,
          id: item.id || id
        }));
    }

    return data.map((item, index) => ({
      ...item,
      id: item.id || `${source.key}-${index + 1}`
    }));
  }

  /* --------------------------------------------------------
     NORMALIZACIÓN DE EVENTOS
     -------------------------------------------------------- */

  function normalizeEvent(item, source) {
    const isWeekly = ["RAW", "SMACKDOWN", "NXT", "AAA", "SPEED"]
      .includes(source.brand);

    return {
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
      matches: Array.isArray(item.matches) ? item.matches : [],
      isWeekly
    };
  }

  /* --------------------------------------------------------
     CARGAR TODAS LAS FUENTES
     -------------------------------------------------------- */

  async function loadEvents() {
    const results = await Promise.all(
      sources.map(async source => {
        try {
          const data = await fetchJSON(source.path);

          return recordsFrom(data, source)
            .map(item => normalizeEvent(item, source));
        } catch (error) {
          console.warn(`[Events] No se pudo cargar ${source.path}`, error);
          return [];
        }
      })
    );

    const unique = new Map();

    results.flat().forEach(event => {
      if (!event.id) return;

      // Evita duplicar un mismo registro.
      const key = `${event.source}:${event.id}`;
      unique.set(key, event);
    });

    events = [...unique.values()].sort((a, b) =>
      dateNumber(b.date) - dateNumber(a.date)
    );
  }

  /* --------------------------------------------------------
     FILTROS
     -------------------------------------------------------- */

  function matchesFilter(event, filter) {
    switch (filter) {
      case "weekly":
        return ["RAW", "SMACKDOWN"].includes(event.brand);

      case "specials":
        return event.category === "specials";

      case "live":
        return event.category === "live";

      default:
        return event.category === filter;
    }
  }

  function filteredEvents() {
    return events.filter(event =>
      matchesFilter(event, activeFilter)
    );
  }

  function filterTitle(filter) {
    const titles = {
      ple: "PLE",
      weekly: "RAW / SMACKDOWN",
      nxt: "NXT",
      specials: "ESPECIALES",
      live: "LIVE EVENTS",
      aaa: "AAA",
      aew: "AEW",
      tna: "TNA",
      speed: "SPEED",
      takeovers: "NXT TAKEOVERS"
    };

    return titles[filter] || filter.toUpperCase();
  }

  function filterKicker(filter) {
    if (filter === "ple") return "WWE / PREMIUM LIVE EVENTS";
    if (filter === "weekly") return "WWE / WEEKLY SHOWS";
    if (filter === "aew" || filter === "tna") return "OUTSIDER PROMOTIONS";
    if (filter === "aaa") return "LUCHA LIBRE";
    return "TRIVIAS WRESTLING / EVENT ARCHIVE";
  }

  /* --------------------------------------------------------
     TARJETA DE EVENTO
     -------------------------------------------------------- */

  function eventMarkup(event) {
    const matches = event.matches || [];

    const image = event.image
      ? `<img src="${esc(event.image)}" alt="${esc(event.name)}" loading="lazy" onerror="this.hidden=true">`
      : "";

    const matchMarkup = matches.length
      ? matches.map(match => renderMatchCard(match, event)).join("")
      : `
        <div class="tw-events-empty-matches">
          <strong>CARTELERA PENDIENTE</strong>
          <p>Este evento todavía no tiene combates registrados.</p>
        </div>
      `;

    return `
      <details class="tw-event-entry" data-event-id="${esc(event.id)}">
        <summary class="tw-event-entry__summary">
          <span class="tw-event-entry__image">
            ${image || `<span class="tw-event-entry__placeholder">${esc(event.name)}</span>`}
          </span>

          <span class="tw-event-entry__identity">
            <span class="tw-event-entry__eyebrow">
              ${esc(event.brand)} · ${esc(event.type)}
              ${event.road ? ` · ${esc(event.road)}` : ""}
            </span>

            <strong>${esc(event.name)}</strong>

            <span class="tw-event-entry__date">
              ${esc(dateLabel(event.date))}
            </span>
          </span>

          <span class="tw-event-entry__meta">
            <span>${matches.length} COMBATES</span>
            <span class="tw-event-entry__arrow">⌄</span>
          </span>
        </summary>

        <div class="tw-event-entry__content">
          <div class="tw-event-entry__information">
            <div>
              <span>EVENTO</span>
              <strong>${esc(event.name)}</strong>
            </div>

            <div>
              <span>FECHA</span>
              <strong>${esc(dateLabel(event.date))}</strong>
            </div>

            <div>
              <span>MARCA</span>
              <strong>${esc(event.brand)}</strong>
            </div>

            <div>
              <span>ROAD</span>
              <strong>${esc(event.road || "—")}</strong>
            </div>
          </div>

          <section class="tw-event-matches">
            <header class="tw-event-matches__heading">
              <div>
                <span>CARD ARCHIVE</span>
                <h3>MATCH CARD</h3>
              </div>
              <span>${matches.length} COMBATES</span>
            </header>

            ${matchMarkup}
          </section>
        </div>
      </details>
    `;
  }

  /* --------------------------------------------------------
     RENDER DEL CATÁLOGO
     -------------------------------------------------------- */

  function render() {
    const selected = filteredEvents();

    const kicker = $("[data-events-category-kicker]");
    const title = $("[data-events-category-title]");
    const total = $("[data-events-total]");
    const empty = $("[data-events-empty]");

    if (kicker) kicker.textContent = filterKicker(activeFilter);
    if (title) title.textContent = filterTitle(activeFilter);
    if (total) total.textContent = selected.length;

    if (empty) empty.hidden = selected.length > 0;

    content.innerHTML = selected.length
      ? `<div class="tw-events-list">${selected.map(eventMarkup).join("")}</div>`
      : "";

    root.querySelectorAll("[data-event-filter]").forEach(button => {
      const active = button.dataset.eventFilter === activeFilter;

      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    });
  }

  /* --------------------------------------------------------
     TEMA
     -------------------------------------------------------- */

  function applyTheme(theme) {
    const next = theme === "light" ? "light" : "dark";

    document.documentElement.dataset.eventsTheme = next;

    try {
      localStorage.setItem("tw-events-theme", next);
    } catch (_) {}

    const dark = next === "dark";
    const icon = $("[data-events-theme-icon]");
    const label = $("[data-events-theme-label]");

    if (icon) icon.textContent = dark ? "☼" : "☾";
    if (label) label.textContent = dark ? "CLARO" : "OSCURO";

    const button = $("[data-events-theme-toggle]");

    if (button) {
      button.setAttribute(
        "aria-label",
        dark ? "Cambiar a modo claro" : "Cambiar a modo oscuro"
      );
    }
  }

  function initTheme() {
    let saved = "dark";

    try {
      saved = localStorage.getItem("tw-events-theme") || "dark";
    } catch (_) {}

    applyTheme(saved);
  }

  /* --------------------------------------------------------
     INTERACCIONES
     -------------------------------------------------------- */

  root.addEventListener("click", event => {
    const filterButton = event.target.closest("[data-event-filter]");

    if (filterButton) {
      activeFilter = filterButton.dataset.eventFilter;
      render();
      return;
    }

    if (event.target.closest("[data-events-theme-toggle]")) {
      const current = document.documentElement.dataset.eventsTheme;
      applyTheme(current === "dark" ? "light" : "dark");
    }
  });

  /* --------------------------------------------------------
     INICIO
     -------------------------------------------------------- */

  async function init() {
    initTheme();

    content.innerHTML = `
      <div class="tw-events-loading">
        <span class="tw-loading-mark"></span>
        <p>CARGANDO ARCHIVO DE EVENTOS...</p>
      </div>
    `;

    try {
      await loadEvents();

      console.info(
        `[Trivias Wrestling] ${events.length} eventos cargados desde ${sources.length} JSON.`
      );

      render();
    } catch (error) {
      console.error("[Events]", error);

      content.innerHTML = `
        <div class="tw-events-error">
          <strong>NO SE PUDO CARGAR EVENTS</strong>
          <p>${esc(error.message || error)}</p>
        </div>
      `;
    }
  }

  init();
}

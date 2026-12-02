
/* ==========================================================
   TRIVIAS WRESTLING — EVENTS
   Catálogo · temporadas · eventos · Match Cards
   ========================================================== */

import { renderMatchCard } from "../components/match-card.js";

const root = document.querySelector("[data-events-root]");

if (root) {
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

  const array = value => Array.isArray(value) ? value : [];

  const fetchJSON = async path => {
    const response = await fetch(path);

    if (!response.ok) {
      throw new Error(`No se pudo cargar ${path}: HTTP ${response.status}`);
    }

    return response.json();
  };

  const dateLabel = value => {
    if (!value) return "FECHA PENDIENTE";

    const date = new Date(`${value}T00:00:00Z`);

    if (Number.isNaN(date.getTime())) {
      return String(value);
    }

    return new Intl.DateTimeFormat("es-AR", {
      day: "2-digit",
      month: "long",
      year: "numeric",
      timeZone: "UTC"
    }).format(date).toUpperCase();
  };

  const yearOf = event =>
    Number(event.year || String(event.date || "").slice(0, 4)) || 0;

  const eventName = event =>
    event.title || event.name || event.id || "EVENTO SIN NOMBRE";

  const brandName = value => {
    const key = normalize(value);

    const names = {
      raw: "RAW",
      smackdown: "SMACKDOWN",
      nxt: "NXT",
      speed: "SPEED",
      aaa: "AAA",
      aew: "AEW",
      ple: "PLE",
      tna: "TNA",
      specials: "ESPECIALES",
      weekly: "WEEKLY"
    };

    return names[key] || String(value || "EVENTO").toUpperCase();
  };

  const themeOf = value => {
    const key = normalize(value);

    const themes = {
      raw: "raw",
      smackdown: "smackdown",
      nxt: "nxt",
      speed: "speed",
      aaa: "aaa",
      aew: "aew",
      ple: "ple",
      tna: "tna",
      weekly: "weekly",
      specials: "specials"
    };

    return themes[key] || "neutral";
  };

  const stateFromURL = () => {
    const params = new URLSearchParams(location.search);

    return {
      category: params.get("category") || "",
      year: params.get("year") || "all",
      show: params.get("show") || "all",
      search: ""
    };
  };

  let state = stateFromURL();
  let catalog = null;
  let categories = [];
  let events = [];
  let matches = [];
  let seasonErrors = [];

  /* --------------------------------------------------------
     CARGA DE BASES DE DATOS
     -------------------------------------------------------- */

  async function loadDatabase() {
    const [catalogData, matchesData] = await Promise.all([
      fetchJSON("data/events/catalog.json"),
      fetchJSON("data/matches/matches.json")
    ]);

    if (!Array.isArray(catalogData.categories)) {
      throw new Error("El catálogo de eventos no contiene categorías válidas.");
    }

    catalog = catalogData;
    matches = array(matchesData);

    const loadedEvents = [];
    const knownIds = new Set();

    const seasons = catalog.categories.flatMap(category =>
      array(category.seasons).map(season => ({
        ...season,
        categoryId: category.id,
        categoryName: category.name
      }))
    );

    const results = await Promise.allSettled(
      seasons.map(async season => {
        const file = await fetchJSON(season.path);
        const seasonEvents = array(file.events);

        return seasonEvents.map(event => ({
          ...event,
          id: String(event.id),
          categoryId: event.categoryId || season.categoryId,
          categoryName: event.categoryName || season.categoryName,
          year: event.year || file.year || season.year,
          seasonId: event.seasonId || season.id,
          seasonName: event.seasonName || season.name
        }));
      })
    );

    results.forEach((result, index) => {
      if (result.status === "rejected") {
        seasonErrors.push({
          path: seasons[index].path,
          reason: result.reason
        });
        return;
      }

      result.value.forEach(event => {
        if (!event.id || knownIds.has(event.id)) return;

        knownIds.add(event.id);
        loadedEvents.push(event);
      });
    });

    /*
      Archivo histórico complementario.
      Solo añade eventos que no estén ya en las temporadas.
    */

    try {
      const legacyEvents = await fetchJSON("data/events/events.json");

      array(legacyEvents).forEach(event => {
        if (!event?.id) return;

        const id = String(event.id);
        if (knownIds.has(id)) return;

        knownIds.add(id);
        loadedEvents.push({
          ...event,
          id
        });
      });
    } catch (error) {
      console.info("[Events] Archivo complementario no disponible.");
    }

    events = loadedEvents;

    categories = catalog.categories
      .filter(category => {
        if (category.show !== false) return true;

        return category.showWhenDataPresent === true &&
          events.some(event =>
            normalize(event.categoryId) === normalize(category.id)
          );
      })
      .sort((a, b) =>
        (Number(a.order) || 99) - (Number(b.order) || 99)
      );
  }

  /* --------------------------------------------------------
     RELACIONES
     -------------------------------------------------------- */

  function eventsForCategory(category) {
    return events.filter(event => {
      if (normalize(category.id) === "weekly") {
        return normalize(event.categoryId) === "weekly" ||
          ["raw", "smackdown"].includes(normalize(event.brand));
      }

      return normalize(event.categoryId) === normalize(category.id) ||
        normalize(event.brand) === normalize(category.id) ||
        normalize(event.promotion) === normalize(category.id);
    });
  }

  function matchesForEvent(event) {
    const ids = array(event.matchIds).map(String);

    if (ids.length) {
      const byId = new Map(matches.map(match => [
        String(match.id),
        match
      ]));

      return ids
        .map(id => byId.get(id))
        .filter(Boolean)
        .sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0));
    }

    return matches
      .filter(match => String(match.eventId) === String(event.id))
      .sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0));
  }

  function matchesShow(event, show) {
    if (show === "all") return true;

    return normalize(event.brand) === normalize(show) ||
      normalize(event.show) === normalize(show) ||
      normalize(event.showId) === normalize(show);
  }

  function filteredEvents(category) {
    let result = eventsForCategory(category);

    if (state.year !== "all") {
      result = result.filter(event =>
        String(yearOf(event)) === state.year
      );
    }

    if (normalize(category.id) === "weekly") {
      result = result.filter(event =>
        matchesShow(event, state.show)
      );
    }

    if (state.search) {
      const query = normalize(state.search);

      result = result.filter(event => normalize([
        event.title,
        event.name,
        event.brand,
        event.type,
        event.date,
        event.categoryName
      ].join(" ")).includes(query));
    }

    return result.sort((a, b) =>
      String(b.date || "").localeCompare(String(a.date || ""))
    );
  }

  /* --------------------------------------------------------
     ESTRUCTURA GENERAL
     -------------------------------------------------------- */

  function renderShell() {
    root.innerHTML = `
      <header class="tw-events-header">
        <div class="tw-events-heading">
          <p class="tw-events-kicker">
            TRIVIAS WRESTLING <span>/</span> EVENT ARCHIVE
          </p>

          <h1>EVENTS <span>&amp; SHOWS</span></h1>

          <p class="tw-events-subtitle">
            ARCHIVO DE EVENTOS, SHOWS Y CARTELERAS
          </p>
        </div>

        <button
          class="tw-events-theme"
          type="button"
          data-events-theme-toggle
          aria-label="Cambiar modo de color"
        >
          <span data-events-theme-icon>☼</span>
          <span data-events-theme-label>CLARO</span>
        </button>
      </header>

      <section class="tw-events-tools">
        <label class="tw-events-search">
          <span aria-hidden="true">⌕</span>
          <input
            type="search"
            data-events-search
            placeholder="BUSCAR EVENTO, SHOW O AÑO..."
            autocomplete="off"
          >
        </label>

        <div class="tw-events-tools-info">
          <span data-events-total></span>
          <span>EVENT DATABASE</span>
        </div>
      </section>

      <section
        class="tw-events-content"
        data-events-content
        aria-live="polite"
      >
        <p class="tw-events-loading">CARGANDO ARCHIVO...</p>
      </section>
    `;

    initTheme();
  }

  /* --------------------------------------------------------
     TEMA CLARO / OSCURO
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
    const button = $("[data-events-theme-toggle]");

    if (icon) icon.textContent = dark ? "☼" : "☾";
    if (label) label.textContent = dark ? "CLARO" : "OSCURO";

    if (button) {
      button.setAttribute(
        "aria-label",
        dark ? "Cambiar a modo claro" : "Cambiar a modo oscuro"
      );
    }

    const meta = document.querySelector('meta[name="theme-color"]');

    if (meta) {
      meta.content = dark ? "#090909" : "#f4f4f4";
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
     TARJETAS DE CATEGORÍA
     -------------------------------------------------------- */

  function categoryCard(category) {
    const categoryEvents = eventsForCategory(category);
    const years = new Set(
      categoryEvents.map(yearOf).filter(Boolean)
    );

    return `
      <a
        class="tw-event-category theme-${esc(themeOf(category.theme || category.id))}"
        href="events.html?category=${encodeURIComponent(category.id)}"
        data-category-link="${esc(category.id)}"
      >
        <span class="tw-event-category__eyebrow">
          ${esc(category.subtitle || "EVENT ARCHIVE")}
        </span>

        <strong class="tw-event-category__title">
          ${esc(category.name)}
        </strong>

        <span class="tw-event-category__description">
          ${esc(category.description || "")}
        </span>

        <span class="tw-event-category__footer">
          <span>${years.size} TEMPORADAS</span>
          <span>${categoryEvents.length} EVENTOS <b>↗</b></span>
        </span>
      </a>
    `;
  }

  /* --------------------------------------------------------
     FILTROS DE CATEGORÍA
     -------------------------------------------------------- */

  function yearFilters(category, categoryEvents) {
    const years = [...new Set(
      categoryEvents.map(yearOf).filter(Boolean)
    )].sort((a, b) => b - a);

    return `
      <nav class="tw-events-years" aria-label="Filtrar por año">
        <button
          type="button"
          data-year-filter="all"
          class="${state.year === "all" ? "is-active" : ""}"
        >TODOS</button>

        ${years.map(year => `
          <button
            type="button"
            data-year-filter="${year}"
            class="${state.year === String(year) ? "is-active" : ""}"
          >${year}</button>
        `).join("")}
      </nav>
    `;
  }

  function showFilters() {
    if (normalize(state.category) !== "weekly") return "";

    return `
      <nav class="tw-events-shows" aria-label="Filtrar por show">
        <button
          type="button"
          data-show-filter="all"
          class="${state.show === "all" ? "is-active" : ""}"
        >RAW + SMACKDOWN</button>

        <button
          type="button"
          data-show-filter="raw"
          class="${state.show === "raw" ? "is-active" : ""}"
        >RAW</button>

        <button
          type="button"
          data-show-filter="smackdown"
          class="${state.show === "smackdown" ? "is-active" : ""}"
        >SMACKDOWN</button>
      </nav>
    `;
  }

  /* --------------------------------------------------------
     DESPLEGABLE DE EVENTO + MATCH CARDS
     -------------------------------------------------------- */

  function eventMarkup(event) {
    const eventMatches = matchesForEvent(event);
    const image = event.image || "";
    const theme = themeOf(event.brand || event.categoryId);

    const imageMarkup = image
      ? `<img src="${esc(image)}" alt="${esc(eventName(event))}" loading="lazy">`
      : `<span class="tw-event-entry__placeholder">${esc(eventName(event))}</span>`;

    return `
      <details
        class="tw-event-entry theme-${esc(theme)}"
        data-event-id="${esc(event.id)}"
      >
        <summary class="tw-event-entry__summary">
          <span class="tw-event-entry__image">
            ${imageMarkup}
          </span>

          <span class="tw-event-entry__identity">
            <span class="tw-event-entry__eyebrow">
              ${esc(brandName(event.brand || event.categoryName))}
              · ${esc(event.type || "EVENTO")}
            </span>

            <strong>${esc(eventName(event))}</strong>

            <span class="tw-event-entry__date">
              ${esc(dateLabel(event.date))}
            </span>
          </span>

          <span class="tw-event-entry__meta">
            <span>${eventMatches.length} COMBATES</span>
            <span class="tw-event-entry__arrow">⌄</span>
          </span>
        </summary>

        <div class="tw-event-entry__content">
          <div class="tw-event-entry__information">
            <div>
              <span>EVENTO</span>
              <strong>${esc(eventName(event))}</strong>
            </div>

            <div>
              <span>FECHA</span>
              <strong>${esc(dateLabel(event.date))}</strong>
            </div>

            <div>
              <span>MARCA</span>
              <strong>${esc(brandName(event.brand || event.categoryName))}</strong>
            </div>

            <div>
              <span>MODALIDAD</span>
              <strong>${esc(event.mode || "NO INDICADA")}</strong>
            </div>
          </div>

          <section class="tw-event-matches">
            <header class="tw-event-matches__heading">
              <div>
                <span>CARD ARCHIVE</span>
                <h3>MATCH CARD</h3>
              </div>

              <span>${eventMatches.length} COMBATES</span>
            </header>

            ${eventMatches.length
              ? eventMatches.map(match =>
                  renderMatchCard(match, event)
                ).join("")
              : `
                <div class="tw-events-empty-matches">
                  <strong>CARTELERA PENDIENTE</strong>
                  <p>
                    Este evento todavía no tiene combates vinculados
                    en la base de datos.
                  </p>
                </div>
              `
            }
          </section>
        </div>
      </details>
    `;
  }

  /* --------------------------------------------------------
     VISTAS
     -------------------------------------------------------- */

  function renderCategories() {
    const content = $("[data-events-content]");

    const visibleCategories = categories.filter(category => {
      if (!state.search) return true;

      return normalize([
        category.name,
        category.subtitle,
        category.description
      ].join(" ")).includes(normalize(state.search));
    });

    content.innerHTML = `
      <header class="tw-events-section-heading">
        <div>
          <span>EXPLORE THE DATABASE</span>
          <h2>CATÁLOGO DE EVENTOS</h2>
        </div>

        <span>${visibleCategories.length} CATEGORÍAS</span>
      </header>

      <section class="tw-events-category-grid">
        ${visibleCategories.map(categoryCard).join("")}
      </section>

      ${visibleCategories.length ? "" : `
        <div class="tw-events-empty">
          <strong>SIN RESULTADOS</strong>
          <p>No encontramos categorías con esa búsqueda.</p>
        </div>
      `}
    `;
  }

  function renderCategory() {
    const content = $("[data-events-content]");

    const selected = categories.find(category =>
      normalize(category.id) === normalize(state.category)
    );

    if (!selected) {
      state.category = "";
      renderCategories();
      return;
    }

    const allCategoryEvents = eventsForCategory(selected);
    const filtered = filteredEvents(selected);

    const title = normalize(selected.id) === "weekly"
      ? "WEEKLY SHOWS"
      : selected.name;

    content.innerHTML = `
      <div class="tw-events-back-row">
        <button type="button" data-back-catalog>
          <span>‹</span> VOLVER AL CATÁLOGO
        </button>

        <span>${esc(selected.subtitle || "EVENT ARCHIVE")}</span>
      </div>

      <header class="tw-events-section-heading tw-events-section-heading--category">
        <div>
          <span>${esc(selected.name)} / EVENT DATABASE</span>
          <h2>${esc(title)}</h2>
          <p>${esc(selected.description || "")}</p>
        </div>

        <span>${filtered.length} EVENTOS</span>
      </header>

      ${yearFilters(selected, allCategoryEvents)}
      ${showFilters()}

      <section class="tw-events-list">
        ${filtered.map(eventMarkup).join("")}
      </section>

      ${filtered.length ? "" : `
        <div class="tw-events-empty">
          <strong>NO HAY EVENTOS PARA MOSTRAR</strong>
          <p>Probá con otro año, show o búsqueda.</p>
        </div>
      `}
    `;
  }

  function renderContent() {
    if (state.category) {
      renderCategory();
    } else {
      renderCategories();
    }

    const total = $("[data-events-total]");

    if (total) {
      total.textContent = `${events.length} EVENTOS REGISTRADOS`;
    }

    const search = $("[data-events-search]");

    if (search && search.value !== state.search) {
      search.value = state.search;
    }
  }

  /* --------------------------------------------------------
     NAVEGACIÓN
     -------------------------------------------------------- */

  function navigate(params = {}) {
    const url = new URL(location.href);

    ["category", "year", "show"].forEach(key => {
      if (params[key] && params[key] !== "all") {
        url.searchParams.set(key, params[key]);
      } else {
        url.searchParams.delete(key);
      }
    });

    history.pushState({}, "", url.pathname + url.search);
    state = stateFromURL();
    renderContent();

    window.scrollTo({
      top: 0,
      behavior: "smooth"
    });
  }

  /* --------------------------------------------------------
     EVENTOS DE INTERFAZ
     -------------------------------------------------------- */

  root.addEventListener("click", event => {
    const themeButton = event.target.closest("[data-events-theme-toggle]");

    if (themeButton) {
      const current = document.documentElement.dataset.eventsTheme;
      applyTheme(current === "dark" ? "light" : "dark");
      return;
    }

    const categoryLink = event.target.closest("[data-category-link]");

    if (categoryLink) {
      event.preventDefault();

      navigate({
        category: categoryLink.dataset.categoryLink,
        year: "all",
        show: "all"
      });

      return;
    }

    if (event.target.closest("[data-back-catalog]")) {
      navigate({
        category: "",
        year: "all",
        show: "all"
      });
      return;
    }

    const yearButton = event.target.closest("[data-year-filter]");

    if (yearButton) {
      navigate({
        category: state.category,
        year: yearButton.dataset.yearFilter,
        show: state.show
      });
      return;
    }

    const showButton = event.target.closest("[data-show-filter]");

    if (showButton) {
      navigate({
        category: state.category,
        year: state.year,
        show: showButton.dataset.showFilter
      });
    }
  });

  root.addEventListener("input", event => {
    if (!event.target.matches("[data-events-search]")) return;

    state.search = event.target.value.trim();
    renderContent();

    const input = $("[data-events-search]");

    if (input) {
      input.focus();
      input.setSelectionRange(
        state.search.length,
        state.search.length
      );
    }
  });

  window.addEventListener("popstate", () => {
    state = stateFromURL();
    renderContent();
  });

  /* --------------------------------------------------------
     INICIO
     -------------------------------------------------------- */

  async function init() {
    renderShell();

    try {
      await loadDatabase();

      console.info(
        `[Trivias Wrestling] ${events.length} eventos y ${matches.length} combates cargados.`
      );

      if (seasonErrors.length) {
        console.warn(
          "[Events] Temporadas que no pudieron cargarse:",
          seasonErrors
        );
      }

      renderContent();
    } catch (error) {
      console.error("[Events] Error:", error);

      const content = $("[data-events-content]");

      if (content) {
        content.innerHTML = `
          <div class="tw-events-error">
            <strong>NO SE PUDO CARGAR EVENTS</strong>
            <p>${esc(error.message || error)}</p>
            <button type="button" onclick="location.reload()">
              VOLVER A INTENTAR
            </button>
          </div>
        `;
      }
    }
  }

  init();
}


/* =========================================================================
   TRIVIAS WRESTLING — CHAMPIONSHIPS
   Catálogo, fichas, diseños históricos y reinados.
   ========================================================================= */

import { wrestlers } from "../luchadores.js";
import { players } from "../../data/jugadores.js";


/* =========================================================================
   1. CONFIGURACIÓN
   ========================================================================= */

const DATA_PATH = "data/campeonatos/";
const INDEX_PATH = `${DATA_PATH}index.json`;
const THEME_KEY = "tw-teams-theme";

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

const state = {
  championships: [],
  search: "",
  status: "all",
  category: "all",
  current: null,
  lastFocus: null,
  theme: "dark"
};

const categoryLabels = {
  world: "CAMPEONATO MUNDIAL",
  midcard: "CAMPEONATO MIDCARD",
  tag: "CAMPEONATO DE PAREJAS",
  other: "CAMPEONATO ESPECIAL"
};


/* =========================================================================
   2. UTILIDADES
   ========================================================================= */

function safe(value = "") {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function normalize(value = "") {
  return String(value)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .toLowerCase();
}

function parseDate(value) {
  if (!value) return null;

  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }

  const text = String(value).trim();
  let match;

  // DD/MM/YYYY
  match = text.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);

  if (match) {
    const date = new Date(
      Number(match[3]),
      Number(match[2]) - 1,
      Number(match[1])
    );

    if (
      date.getDate() !== Number(match[1]) ||
      date.getMonth() !== Number(match[2]) - 1 ||
      date.getFullYear() !== Number(match[3])
    ) return null;

    return date;
  }

  // YYYY-MM-DD
  match = text.match(/^(\d{4})-(\d{2})-(\d{2})$/);

  if (match) {
    const date = new Date(
      Number(match[1]),
      Number(match[2]) - 1,
      Number(match[3])
    );

    if (
      date.getDate() !== Number(match[3]) ||
      date.getMonth() !== Number(match[2]) - 1 ||
      date.getFullYear() !== Number(match[1])
    ) return null;

    return date;
  }

  return null;
}

function formatDate(value) {
  const date = parseDate(value);
  if (!date) return value ? String(value) : "";

  return new Intl.DateTimeFormat("es-AR", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  }).format(date);
}

function daysBetween(start, end = null) {
  const first = parseDate(start);
  const last = end ? parseDate(end) : new Date();

  if (!first || !last) return null;

  const a = Date.UTC(
    first.getFullYear(),
    first.getMonth(),
    first.getDate()
  );

  const b = Date.UTC(
    last.getFullYear(),
    last.getMonth(),
    last.getDate()
  );

  return Math.max(1, Math.floor((b - a) / 86400000) + 1);
}

function hasContent(value) {
  return value !== null &&
    value !== undefined &&
    String(value).trim() !== "";
}

function imagePath(value) {
  return typeof value === "string" ? value.trim() : "";
}


/* =========================================================================
   3. CATEGORÍAS
   ========================================================================= */

function getCategory(championship) {
  const explicit = normalize(
    championship.category || championship.type || ""
  );

  if (["world", "mundial", "world title"].includes(explicit)) {
    return "world";
  }

  if (["midcard", "secundario", "secondary"].includes(explicit)) {
    return "midcard";
  }

  if (["tag", "parejas", "tag team", "teams"].includes(explicit)) {
    return "tag";
  }

  if (explicit === "other" || explicit === "especial") {
    return "other";
  }

  // Inferencia cuando el JSON no tiene categoría.
  const name = normalize(championship.name);

  if (
    name.includes("tag team") ||
    name.includes("tag championship") ||
    name.includes("tag title")
  ) return "tag";

  if (
    name.includes("intercontinental") ||
    name.includes("united states") ||
    name.includes("north american") ||
    name.includes("speed championship") ||
    name.includes("television championship") ||
    name.includes("cruiserweight")
  ) return "midcard";

  if (
    name.includes("world championship") ||
    name.includes("world heavyweight") ||
    name.includes("wwe championship") ||
    name.includes("universal championship") ||
    name.includes("megacampeonato")
  ) return "world";

  return "other";
}


/* =========================================================================
   4. CARGA DE JSON
   ========================================================================= */

async function readJSON(path) {
  const response = await fetch(path, {
    cache: "no-cache"
  });

  if (!response.ok) {
    throw new Error(`${path}: ${response.status}`);
  }

  return response.json();
}

function normalizeChampionship(data) {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return null;
  }

  const name = String(data.name || "").trim();
  const id = String(data.id || "").trim();

  if (!name || !id) return null;

  // Omite reinados que todavía son solamente plantillas vacías.
  const reigns = Array.isArray(data.reigns)
    ? data.reigns.filter(reign => {
        if (!reign || typeof reign !== "object") return false;

        return [
          reign.champion,
          reign.startDate,
          reign.endDate,
          reign.event,
          reign.image,
          reign.description,
          reign.notes
        ].some(hasContent);
      })
    : [];

  // Omite diseños sin información.
  const timeline = Array.isArray(data.timeline)
    ? data.timeline.filter(design => {
        if (!design || typeof design !== "object") return false;

        return [
          design.name,
          design.from,
          design.to,
          design.image
        ].some(hasContent);
      })
    : [];

  return {
    ...data,
    id,
    name,
    status: data.status || "",
    category: getCategory(data),
    timeline,
    reigns
  };
}

async function loadChampionships() {
  let files = [];

  try {
    const index = await readJSON(INDEX_PATH);

    files = Array.isArray(index)
      ? index
      : Array.isArray(index.files)
        ? index.files
        : [];

  } catch (error) {
    // Permite que el proyecto funcione mientras se crea el índice.
    console.warn(
      "[Championships] No se encontró index.json. Se carga el campeonato inicial.",
      error
    );

    files = ["undisputed-wwe.json"];
  }

  const validFiles = files.filter(file =>
    typeof file === "string" &&
    file.trim() &&
    !file.includes("..") &&
    !file.includes("/")
  );

  const results = await Promise.allSettled(
    validFiles.map(file => readJSON(`${DATA_PATH}${file}`))
  );

  const loaded = [];

  results.forEach((result, index) => {
    if (result.status === "rejected") {
      console.warn(
        `[Championships] Se omitió ${validFiles[index]}.`,
        result.reason
      );
      return;
    }

    const championship = normalizeChampionship(result.value);

    if (!championship) {
      console.warn(
        `[Championships] Se omitió un archivo sin ID o nombre: ${validFiles[index]}`
      );
      return;
    }

    loaded.push(championship);
  });

  state.championships = loaded.sort((a, b) =>
    a.name.localeCompare(b.name, "es")
  );
}


/* =========================================================================
   5. LUCHADORES E INTÉRPRETES
   ========================================================================= */

function findWrestler(identifier) {
  const key = normalize(identifier);

  if (!key) return null;

  return wrestlers.find(wrestler =>
    normalize(wrestler.id) === key ||
    normalize(wrestler.name) === key
  ) || null;
}

function periodContains(date, from, to) {
  const current = parseDate(date);
  const start = parseDate(from);
  const end = to ? parseDate(to) : null;

  if (!current) return false;
  if (start && current < start) return false;
  if (end && current > end) return false;

  return true;
}

function getInterpreter(champion, date) {
  const wrestler = findWrestler(champion);

  if (!wrestler || !date) return "";

  const matches = players.filter(player =>
    (player.wrestlers || []).some(period =>
      normalize(period.id) === normalize(wrestler.id) &&
      periodContains(date, period.from, period.to)
    )
  );

  return matches.map(player => player.name).filter(Boolean).join(" / ");
}

function getWrestlerImage(identifier, date = null) {
  const wrestler = findWrestler(identifier);

  if (!wrestler) return "";

  const timeline = Array.isArray(wrestler.timeline)
    ? wrestler.timeline.filter(item => item && item.image)
    : [];

  if (date) {
    const matching = [...timeline].reverse().find(item =>
      periodContains(date, item.from, item.to)
    );

    if (matching) return matching.image;

    const dated = timeline
      .filter(item => parseDate(item.from))
      .sort((a, b) =>
        (parseDate(b.from)?.getTime() || 0) -
        (parseDate(a.from)?.getTime() || 0)
      );

    const previous = dated.find(item => {
      const from = parseDate(item.from);
      const target = parseDate(date);
      return from && target && from <= target;
    });

    if (previous) return previous.image;
  }

  const current = [...timeline].reverse().find(item => item.to == null);
  if (current) return current.image;

  if (timeline.length) return timeline[timeline.length - 1].image;

  const alteregos = Array.isArray(wrestler.alteregos)
    ? wrestler.alteregos.filter(item => item && item.image)
    : [];

  const alterego = [...alteregos].reverse().find(item => item.to == null)
    || alteregos[alteregos.length - 1];

  return alterego?.image || "";
}


/* =========================================================================
   6. REINADOS Y DISEÑOS
   ========================================================================= */

function getReigns(championship) {
  return [...championship.reigns].sort((a, b) => {
    const numberA = Number(a.reignNumber);
    const numberB = Number(b.reignNumber);

    if (
      Number.isFinite(numberA) &&
      Number.isFinite(numberB) &&
      numberA !== numberB
    ) return numberB - numberA;

    const dateA = parseDate(a.startDate)?.getTime() || 0;
    const dateB = parseDate(b.startDate)?.getTime() || 0;

    return dateB - dateA;
  });
}

function championName(reign) {
  if (!reign) return "";

  if (typeof reign.champion === "object") {
    return reign.champion.name || "";
  }

  return String(reign.champion || "").trim();
}

function isVacant(reign) {
  return normalize(championName(reign)) === "vacante";
}

function isCurrentReign(reign) {
  return Boolean(
    championName(reign) &&
    !reign.endDate &&
    !isVacant(reign)
  );
}

function getCurrentReign(championship) {
  return getReigns(championship).find(isCurrentReign) || null;
}

function reignImage(reign) {
  return imagePath(reign.image) ||
    getWrestlerImage(championName(reign), reign.startDate);
}

function designImage(championship) {
  const designs = championship.timeline;

  const current = [...designs].reverse().find(item =>
    item.to == null && item.image
  );

  if (current) return current.image;

  const last = [...designs].reverse().find(item => item.image);
  return last?.image || "";
}


/* =========================================================================
   7. FILTROS
   ========================================================================= */

function filteredChampionships() {
  return state.championships.filter(championship => {
    const searchText = normalize([
      championship.name,
      championship.id,
      championship.promotion,
      ...championship.reigns.map(reign => championName(reign))
    ].join(" "));

    const searchMatch = searchText.includes(normalize(state.search));

    const status = normalize(championship.status);

    const statusMatch =
      state.status === "all" ||
      (state.status === "Activo" &&
        ["activo", "active"].includes(status)) ||
      (state.status === "Inactivo" &&
        ["inactivo", "inactive"].includes(status));

    const categoryMatch =
      state.category === "all" ||
      championship.category === state.category;

    return searchMatch && statusMatch && categoryMatch;
  });
}


/* =========================================================================
   8. CATÁLOGO
   ========================================================================= */

function renderCard(championship) {
  const current = getCurrentReign(championship);
  const currentName = current
    ? championName(current)
    : isVacant(getReigns(championship)[0] || {})
      ? "VACANTE"
      : "SIN REGISTRAR";

  const image = designImage(championship);
  const status = normalize(championship.status);

  const statusLabel =
    ["inactivo", "inactive"].includes(status)
      ? "INACTIVO"
      : current
        ? "ACTUAL"
        : currentName === "VACANTE"
          ? "VACANTE"
          : "ARCHIVO";

  return `
    <button
      class="tw-champ-card"
      type="button"
      data-open-champ="${safe(championship.id)}"
      aria-label="Abrir ${safe(championship.name)}"
    >

      <span class="tw-champ-card-top">
        <span class="tw-champ-card-category">
          ${safe(categoryLabels[championship.category])}
        </span>

        <span class="tw-champ-card-status">
          ${statusLabel}
        </span>
      </span>

      ${image ? `
        <span class="tw-champ-card-image">
          <img
            src="${safe(image)}"
            alt="${safe(championship.name)}"
            loading="lazy"
          >
        </span>
      ` : ""}

      <span class="tw-champ-card-title">
        ${safe(championship.name)}
      </span>

      <span class="tw-champ-card-champion">
        CAMPEÓN ACTUAL
        <strong>${safe(currentName)}</strong>
      </span>

      <span class="tw-champ-card-bottom">
        <span class="tw-champ-card-reigns">
          ${championship.reigns.length} REINADOS
        </span>

        <span class="tw-champ-card-arrow" aria-hidden="true">↗</span>
      </span>

    </button>
  `;
}

function renderCatalog() {
  const grid = $("[data-champ-grid]");
  const count = $("[data-champ-count]");
  const empty = $("[data-champ-empty]");
  const featured = $("[data-champ-featured]");

  if (!grid) return;

  const results = filteredChampionships();

  // Los destacados quedan disponibles, pero no se fuerzan.
  if (featured) featured.innerHTML = "";

  grid.innerHTML = results.map(renderCard).join("");

  if (count) {
    count.textContent =
      `${results.length} CAMPEONATO${results.length === 1 ? "" : "S"} · ${state.championships.length} EN ARCHIVO`;
  }

  if (empty) empty.hidden = results.length !== 0;

  bindImageFallback(grid);
}

function bindImageFallback(root) {
  $$("img", root).forEach(img => {
    img.addEventListener("error", () => {
      img.remove();
    }, { once: true });
  });
}


/* =========================================================================
   9. CAMPEÓN ACTUAL
   ========================================================================= */

function renderCurrentChampion(championship) {
  const root = $("[data-detail-current]");
  const section = root?.closest(".tw-champ-detail-section");

  if (!root || !section) return;

  const reign = getCurrentReign(championship);

  if (!reign) {
    section.hidden = true;
    root.innerHTML = "";
    return;
  }

  section.hidden = false;

  const name = championName(reign);
  const interpreter = getInterpreter(name, reign.startDate);
  const image = reignImage(reign);

  root.innerHTML = `
    ${image ? `
      <img
        src="${safe(image)}"
        alt="${safe(name)}"
      >
    ` : ""}

    <div class="tw-current-champion-info">
      <span>CAMPEÓN ACTUAL</span>
      <strong>${safe(name)}</strong>

      ${interpreter ? `
        <span>INTÉRPRETE: ${safe(interpreter)}</span>
      ` : ""}

      ${reign.startDate ? `
        <span>DESDE ${safe(formatDate(reign.startDate))}</span>
      ` : ""}
    </div>
  `;

  bindImageFallback(root);
}


/* =========================================================================
   10. DISEÑOS HISTÓRICOS
   ========================================================================= */

function renderDesigns(championship) {
  const root = $("[data-detail-designs]");
  const section = root?.closest(".tw-champ-detail-section");

  if (!root || !section) return;

  const designs = [...championship.timeline].sort((a, b) => {
    const dateA = parseDate(a.from)?.getTime() || 0;
    const dateB = parseDate(b.from)?.getTime() || 0;
    return dateA - dateB;
  });

  if (!designs.length) {
    section.hidden = true;
    root.innerHTML = "";
    return;
  }

  section.hidden = false;

  root.innerHTML = designs.map((design, index) => `
    <article class="tw-champ-design-item">

      ${design.image ? `
        <div class="tw-champ-design-image">
          <img
            src="${safe(design.image)}"
            alt="${safe(design.name || `Diseño ${index + 1}`)}"
            loading="lazy"
          >
        </div>
      ` : ""}

      <div class="tw-champ-design-info">

        ${design.name ? `
          <strong>${safe(design.name)}</strong>
        ` : ""}

        <span>
          ${design.from ? safe(formatDate(design.from)) : ""}
          ${design.to ? ` — ${safe(formatDate(design.to))}` : " — ACTUALIDAD"}
        </span>

      </div>

    </article>
  `).join("");

  bindImageFallback(root);
}


/* =========================================================================
   11. TARJETAS DE REINADOS
   ========================================================================= */

function renderReign(reign) {
  const name = championName(reign) || "SIN REGISTRAR";
  const interpreter = getInterpreter(name, reign.startDate);
  const image = reignImage(reign);
  const current = isCurrentReign(reign);
  const vacant = isVacant(reign);
  const days = daysBetween(reign.startDate, reign.endDate);

  return `
    <article class="tw-reign-ticket">

      ${image ? `
        <div class="tw-reign-ticket-image">
          <img
            src="${safe(image)}"
            alt="${safe(name)}"
            loading="lazy"
          >
        </div>
      ` : ""}

      <div class="tw-reign-ticket-content">

        <div class="tw-reign-ticket-top">

          <span class="tw-reign-number">
            REINADO #${safe(reign.reignNumber ?? "—")}
          </span>

          <span class="tw-reign-days">
            ${days !== null ? `${days} DÍAS` : "DURACIÓN NO REGISTRADA"}
            ${current ? " · EN CURSO" : ""}
          </span>

        </div>

        <h3 class="tw-reign-champion">
          ${safe(name)}
        </h3>

        ${interpreter ? `
          <p class="tw-reign-interpreter">
            INTÉRPRETE: ${safe(interpreter)}
          </p>
        ` : ""}

        <div class="tw-reign-details">

          ${reign.startDate ? `
            <div class="tw-reign-detail">
              <span>WON DATE</span>
              <strong>${safe(formatDate(reign.startDate))}</strong>
            </div>
          ` : ""}

          ${reign.endDate ? `
            <div class="tw-reign-detail">
              <span>END DATE</span>
              <strong>${safe(formatDate(reign.endDate))}</strong>
            </div>
          ` : current ? `
            <div class="tw-reign-detail">
              <span>ESTADO</span>
              <strong>REINADO ACTUAL</strong>
            </div>
          ` : ""}

          ${hasContent(reign.event) ? `
            <div class="tw-reign-detail">
              <span>EVENT</span>
              <strong>${safe(reign.event)}</strong>
            </div>
          ` : ""}

          ${hasContent(reign.description) ? `
            <div class="tw-reign-detail">
              <span>DESCRIPCIÓN</span>
              <strong>${safe(reign.description)}</strong>
            </div>
          ` : ""}

          ${hasContent(reign.notes) ? `
            <div class="tw-reign-detail">
              <span>NOTAS</span>
              <strong>${safe(reign.notes)}</strong>
            </div>
          ` : ""}

          ${vacant ? `
            <div class="tw-reign-detail">
              <span>ESTADO</span>
              <strong>VACANTE</strong>
            </div>
          ` : ""}

        </div>

        <button
          class="tw-reign-expand"
          type="button"
          aria-expanded="false"
        >
          <span>VER DETALLES DEL REINADO</span>
          <span aria-hidden="true">⌄</span>
        </button>

      </div>

    </article>
  `;
}


/* =========================================================================
   12. HISTORIAL DE REINADOS
   ========================================================================= */

function renderReigns(championship) {
  const root = $("[data-detail-reigns]");
  const section = root?.closest(".tw-champ-detail-section");
  const total = $("[data-detail-total]");

  if (!root || !section) return;

  const reigns = getReigns(championship);

  if (!reigns.length) {
    section.hidden = true;
    root.innerHTML = "";
    return;
  }

  section.hidden = false;

  root.innerHTML = reigns.map(renderReign).join("");

  if (total) {
    total.textContent =
      `${reigns.length} REINADO${reigns.length === 1 ? "" : "S"}`;
  }

  bindImageFallback(root);
}


/* =========================================================================
   13. ABRIR FICHA
   ========================================================================= */

function openDetail(id) {
  const championship = state.championships.find(item =>
    String(item.id) === String(id)
  );

  if (!championship) return;

  const detail = $("[data-champ-detail]");
  const panel = $(".tw-champ-detail-panel", detail);

  if (!detail || !panel) return;

  state.lastFocus = document.activeElement;
  state.current = championship;

  $("[data-detail-title]").textContent = championship.name;
  $("[data-detail-category]").textContent =
    categoryLabels[championship.category] || "CAMPEONATO";

  $("[data-detail-status]").textContent =
    championship.status || "";

  $("[data-detail-brand]").textContent =
    championship.promotion || "";

  const reigns = getReigns(championship);
  const count = $("[data-detail-reign-count]");

  if (count) {
    count.textContent = `${reigns.length} REINADOS`;
  }

  const belt = $("[data-detail-belt]");
  const image = designImage(championship);

  belt.innerHTML = image
    ? `<img src="${safe(image)}" alt="${safe(championship.name)}">`
    : "";

  renderCurrentChampion(championship);
  renderDesigns(championship);
  renderReigns(championship);

  detail.classList.add("is-open");
  detail.setAttribute("aria-hidden", "false");
  detail.inert = false;

  document.body.style.overflow = "hidden";

  const scroll = $("[data-detail-scroll]");
  if (scroll) scroll.scrollTop = 0;

  bindImageFallback(belt);

  window.setTimeout(() => {
    panel.focus({ preventScroll: true });
  }, 350);
}


/* =========================================================================
   14. CERRAR FICHA
   ========================================================================= */

function closeDetail() {
  const detail = $("[data-champ-detail]");

  if (!detail || !detail.classList.contains("is-open")) return;

  detail.classList.remove("is-open");
  detail.setAttribute("aria-hidden", "true");
  detail.inert = true;

  document.body.style.overflow = "";

  state.current = null;

  if (state.lastFocus?.isConnected) {
    state.lastFocus.focus();
  }
}


/* =========================================================================
   15. MODO CLARO / OSCURO
   MISMA PREFERENCIA Y COMPORTAMIENTO QUE TEAMS
   ========================================================================= */

function applyTheme(theme) {
  const next = theme === "light" ? "light" : "dark";
  const dark = next === "dark";

  state.theme = next;

  document.documentElement.dataset.championshipsTheme = next;

  try {
    localStorage.setItem(THEME_KEY, next);
  } catch (_) {}

  const mainButton = $("[data-theme-toggle]");
  const detailButton = $("[data-detail-theme]");

  if (mainButton) {
    mainButton.setAttribute(
      "aria-label",
      dark ? "Cambiar a modo claro" : "Cambiar a modo oscuro"
    );

    const icon = $("[data-theme-icon]", mainButton);
    const label = $("[data-theme-label]", mainButton);

    if (icon) icon.textContent = dark ? "☼" : "☾";
    if (label) label.textContent = dark ? "CLARO" : "OSCURO";
  }

  if (detailButton) {
    detailButton.textContent = dark ? "☼" : "☾";

    detailButton.setAttribute(
      "aria-label",
      dark ? "Cambiar a modo claro" : "Cambiar a modo oscuro"
    );
  }

  const meta = $("meta[name='theme-color']");

  if (meta) {
    meta.content = dark ? "#090909" : "#f4f4f4";
  }
}

function initTheme() {
  let saved = "dark";

  try {
    saved = localStorage.getItem(THEME_KEY) || "dark";
  } catch (_) {}

  applyTheme(saved);

  const toggle = () => {
    applyTheme(state.theme === "dark" ? "light" : "dark");
  };

  $("[data-theme-toggle]")?.addEventListener("click", toggle);
  $("[data-detail-theme]")?.addEventListener("click", toggle);
}


/* =========================================================================
   16. EVENTOS
   ========================================================================= */

function bindEvents() {

  // Buscador
  $("[data-champ-search]")?.addEventListener("input", event => {
    state.search = event.target.value;
    renderCatalog();
  });


  // Estado
  $$("[data-status-filter]").forEach(button => {
    button.addEventListener("click", () => {
      state.status = button.dataset.statusFilter || "all";

      $$("[data-status-filter]").forEach(item => {
        const active = item === button;

        item.classList.toggle("is-active", active);
        item.setAttribute("aria-pressed", String(active));
      });

      renderCatalog();
    });
  });


  // Categoría
  $$("[data-category-filter]").forEach(button => {
    button.addEventListener("click", () => {
      state.category = button.dataset.categoryFilter || "all";

      $$("[data-category-filter]").forEach(item => {
        const active = item === button;

        item.classList.toggle("is-active", active);
        item.setAttribute("aria-pressed", String(active));
      });

      renderCatalog();
    });
  });


  // Abrir campeonato
  $("[data-champ-grid]")?.addEventListener("click", event => {
    const card = event.target.closest("[data-open-champ]");
    if (card) openDetail(card.dataset.openChamp);
  });


  // Cerrar ficha
  $("[data-detail-back]")?.addEventListener("click", closeDetail);

  $("[data-champ-detail]")?.addEventListener("click", event => {
    if (event.target === $("[data-champ-detail]")) {
      closeDetail();
    }
  });


  // Escape
  document.addEventListener("keydown", event => {
    if (event.key === "Escape") closeDetail();
  });


  // Desplegar reinados en móvil
  $("[data-detail-reigns]")?.addEventListener("click", event => {
    const button = event.target.closest(".tw-reign-expand");
    if (!button) return;

    const ticket = button.closest(".tw-reign-ticket");
    if (!ticket) return;

    const expanded = ticket.classList.toggle("is-expanded");

    button.setAttribute("aria-expanded", String(expanded));

    const label = $("span:first-child", button);

    if (label) {
      label.textContent = expanded
        ? "OCULTAR DETALLES"
        : "VER DETALLES DEL REINADO";
    }
  });
}


/* =========================================================================
   17. INICIO
   ========================================================================= */

async function init() {
  if (document.body.dataset.page !== "championships") return;

  initTheme();
  bindEvents();

  try {
    await loadChampionships();
    renderCatalog();

    console.info(
      `[Trivias Wrestling] ${state.championships.length} campeonatos cargados.`
    );

  } catch (error) {
    console.error("[Championships]", error);

    const grid = $("[data-champ-grid]");

    if (grid) {
      grid.innerHTML = `
        <p class="tw-champ-empty">
          NO SE PUDIERON CARGAR LOS CAMPEONATOS.
          REVISÁ LOS ARCHIVOS JSON.
        </p>
      `;
    }
  }
}

init();

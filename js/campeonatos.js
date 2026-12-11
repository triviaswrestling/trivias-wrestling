/* =========================================================================
   TRIVIAS WRESTLING — CHAMPIONSHIPS.JS
   Catálogo, jerarquía, carrusel de diseños, campeón vigente e historial.
   Mantiene el esquema JSON: id, name, status, brand, category, timeline,
   reigns; timeline: image, from, to, name; reigns: champion, reignNumber,
   startDate, endDate, event, image, description, notes.
   ========================================================================= */

/* 1. CONFIGURACIÓN */
const CHAMPIONSHIP_FILES = [
  "undisputed-wwe.json"
  // Agregar los demás archivos JSON cuando existan:
  // "world-heavyweight.json",
  // "world-tag-team.json",
  // "united-states.json"
];

const DATA_PATH = new URL("../../data/campeonatos/", import.meta.url);
const REDUCED_MOTION = window.matchMedia("(prefers-reduced-motion: reduce)");

/* 2. ELEMENTOS */
const catalogView = document.querySelector("[data-champ-catalog]");
const detailView = document.querySelector("[data-champ-detail]");
const detailPanel = detailView?.querySelector(".tw-champ-detail-panel");
const detailScroll = document.querySelector("[data-detail-scroll]");
const featuredGrid = document.querySelector("[data-champ-featured]");
const championshipGrid = document.querySelector("[data-champ-grid]");
const searchInput = document.querySelector("[data-champ-search]");
const countLabel = document.querySelector("[data-champ-count]");
const emptyCatalog = document.querySelector("[data-champ-empty]");
const backButton = document.querySelector("[data-detail-back]");
const currentChampionContainer = document.querySelector("[data-detail-current]");
const reignsContainer = document.querySelector("[data-detail-reigns]");
const reignsEmpty = document.querySelector("[data-detail-reigns-empty]");
const designContainer = document.querySelector("[data-detail-belt]");
const statusButtons = [...document.querySelectorAll("[data-status-filter]")];
const categoryButtons = [...document.querySelectorAll("[data-category-filter]")];

const detailFields = {
  name: document.querySelector("[data-detail-title]"),
  category: document.querySelector("[data-detail-category]"),
  status: document.querySelector("[data-detail-status]"),
  brand: document.querySelector("[data-detail-brand]"),
  reignCount: document.querySelector("[data-detail-reign-count]"),
  total: document.querySelector("[data-detail-total]")
};

/* 3. ESTADO */
let championships = [];
let selectedChampionship = null;
let selectedStatus = "all";
let selectedCategory = "all";
let selectedDesignIndex = 0;
let animationObserver = null;
let loadError = null;

/* 4. UTILIDADES */
function createElement(tag, className = "", text = "") {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== "") element.textContent = text;
  return element;
}

function safeText(value, fallback = "") {
  return typeof value === "string" && value.trim() ? value.trim() : fallback;
}

function parseDate(value) {
  if (!value || typeof value !== "string") return null;
  const parts = value.split("/").map(Number);
  if (parts.length !== 3) return null;
  const [day, month, year] = parts;
  if (!day || !month || !year) return null;
  const date = new Date(year, month - 1, day);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) return null;
  return date;
}

function dateToUTC(date) {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
}

function getDaysBetween(startValue, endValue = null) {
  const start = parseDate(startValue);
  const end = endValue ? parseDate(endValue) : new Date();
  if (!start || !end) return 0;
  return Math.max(0, Math.floor((dateToUTC(end) - dateToUTC(start)) / 86400000));
}

function getReignDays(reign) {
  return reign?.startDate ? getDaysBetween(reign.startDate, reign.endDate || null) : 0;
}

function formatEventName(event) {
  if (!event) return "No especificado";
  return String(event)
    .replace(/[-_]/g, " ")
    .replace(/\b\w/g, letter => letter.toUpperCase());
}

function getCurrentReign(championship) {
  return (championship.reigns || []).find(reign =>
    reign.champion && (reign.endDate === null || reign.endDate === undefined || reign.endDate === "")
  ) || null;
}

function getValidReigns(championship) {
  return (championship.reigns || [])
    .filter(reign =>
      reign.champion || reign.startDate || reign.image ||
      reign.description || reign.notes
    )
    .sort((a, b) => Number(b.reignNumber || 0) - Number(a.reignNumber || 0));
}

function getTimeline(championship) {
  return Array.isArray(championship.timeline)
    ? championship.timeline.filter(item => item && item.image)
    : [];
}

function getCurrentDesignIndex(championship) {
  const timeline = getTimeline(championship);
  if (!timeline.length) return -1;
  const today = new Date();
  const currentIndex = timeline.findIndex(design => {
    const from = parseDate(design.from);
    const to = design.to ? parseDate(design.to) : null;
    return from && today >= from && (!to || today <= to);
  });
  return currentIndex >= 0 ? currentIndex : timeline.length - 1;
}

function getCategory(championship) {
  const explicit = safeText(championship.category).toLowerCase();
  if (["world", "midcard", "tag", "other"].includes(explicit)) return explicit;

  const name = safeText(championship.name).toLowerCase();
  if (/tag|team|pareja|duplas/.test(name)) return "tag";
  if (/world|undisputed|universal|heavyweight|wwe championship/.test(name)) return "world";
  if (/intercontinental|united states|north american|speed|cruiserweight|crown jewel/.test(name)) return "midcard";
  return "other";
}

function getChampionshipPriority(championship) {
  const name = safeText(championship.name).toLowerCase();
  const priorities = [
    [/world heavyweight/, 10],
    [/undisputed wwe/, 20],
    [/world tag team/, 30],
    [/united states/, 40],
    [/intercontinental/, 50],
    [/crown jewel/, 60],
    [/\bnxt\b/, 70],
    [/\bspeed\b/, 80]
  ];
  const match = priorities.find(([pattern]) => pattern.test(name));
  if (match) return match[1];

  const categoryOrder = { world: 100, midcard: 200, tag: 300, other: 400 };
  return (categoryOrder[getCategory(championship)] || 500) + name.charCodeAt(0) / 1000;
}

function sortChampionships(items) {
  return [...items].sort((a, b) =>
    getChampionshipPriority(a) - getChampionshipPriority(b) ||
    safeText(a.name).localeCompare(safeText(b.name), "es")
  );
}

function setTheme(theme) {
  const value = theme === "light" ? "light" : "dark";
  document.documentElement.setAttribute("data-championships-theme", value);
  document.body.setAttribute("data-championships-theme", value);
  const label = document.querySelector("[data-theme-label]");
  const icon = document.querySelector("[data-theme-icon]");
  if (label) label.textContent = value === "dark" ? "CLARO" : "OSCURO";
  if (icon) icon.textContent = value === "dark" ? "☼" : "☾";
}

function toggleTheme() {
  const current = document.documentElement.getAttribute("data-championships-theme") || "dark";
  setTheme(current === "dark" ? "light" : "dark");
}

function setButtonGroup(buttons, selectedValue, attribute) {
  buttons.forEach(button => {
    const active = button.getAttribute(attribute) === selectedValue;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-pressed", String(active));
  });
}

/* 5. CARGA DE JSON */
async function loadChampionships() {
  const results = await Promise.all(CHAMPIONSHIP_FILES.map(async file => {
    const url = new URL(file, DATA_PATH);
    const response = await fetch(url);
    if (!response.ok) throw new Error(`No se pudo cargar ${file}: ${response.status}`);
    const data = await response.json();
    return Array.isArray(data) ? data : [data];
  }));

  championships = results.flat().filter(item =>
    item && typeof item === "object" && item.id && item.name
  );
  return championships;
}

/* 6. CATÁLOGO */
function createCatalogCard(championship, index) {
  const card = createElement("button", "tw-champ-card");
  card.type = "button";
  card.setAttribute("aria-label", `Abrir ${championship.name}`);
  card.style.setProperty("--card-delay", `${Math.min(index * 35, 280)}ms`);

  const designIndex = getCurrentDesignIndex(championship);
  const design = designIndex >= 0 ? getTimeline(championship)[designIndex] : null;
  const currentReign = getCurrentReign(championship);

  const visual = createElement("div", "tw-champ-card__visual");
  if (design?.image) {
    const image = createElement("img", "tw-champ-card__image");
    image.src = design.image;
    image.alt = `${championship.name} — diseño actual`;
    image.loading = "lazy";
    image.decoding = "async";
    visual.appendChild(image);
  } else {
    visual.appendChild(createElement("span", "tw-champ-card__placeholder", "SIN DISEÑO"));
  }

  const footer = createElement("div", "tw-champ-card__footer");
  const info = createElement("div", "tw-champ-card__info");
  info.append(
    createElement("span", "tw-champ-card__eyebrow", safeText(championship.brand, "CHAMPIONSHIP")),
    createElement("h3", "tw-champ-card__name", championship.name),
    createElement("span", "tw-champ-card__champion", currentReign?.champion || "VACANTE")
  );
  const status = createElement("span", "tw-champ-card__status", safeText(championship.status, ""));
  const arrow = createElement("span", "tw-champ-card__arrow", "↗");
  footer.append(info, status, arrow);
  card.append(visual, footer);
  card.addEventListener("click", () => openChampionship(championship.id));
  return card;
}

function renderCatalog() {
  if (!championshipGrid) return;

  const search = searchInput?.value.trim().toLocaleLowerCase("es") || "";
  const filtered = sortChampionships(championships.filter(championship => {
    const name = safeText(championship.name).toLocaleLowerCase("es");
    const brand = safeText(championship.brand).toLocaleLowerCase("es");
    const matchesSearch = !search || name.includes(search) || brand.includes(search);
    const matchesStatus = selectedStatus === "all" || championship.status === selectedStatus;
    const matchesCategory = selectedCategory === "all" || getCategory(championship) === selectedCategory;
    return matchesSearch && matchesStatus && matchesCategory;
  }));

  championshipGrid.replaceChildren();
  if (featuredGrid) featuredGrid.replaceChildren();

  // Los tres primeros lugares del orden jerárquico forman la primera fila.
  const featured = filtered.slice(0, 3);
  const remaining = filtered.slice(3);

  if (featuredGrid && featured.length) {
    featuredGrid.hidden = false;
    featured.forEach((item, index) => featuredGrid.appendChild(createCatalogCard(item, index)));
  } else if (featuredGrid) {
    featuredGrid.hidden = true;
  }

  remaining.forEach((item, index) => {
    championshipGrid.appendChild(createCatalogCard(item, index + featured.length));
  });


  if (countLabel) {
    countLabel.textContent = `${filtered.length} ${filtered.length === 1 ? "CAMPEONATO" : "CAMPEONATOS"} EN ARCHIVO`;
  }
  if (emptyCatalog) emptyCatalog.hidden = filtered.length > 0;
}

/* 7. APERTURA Y CIERRE */
function openChampionship(id) {
  const championship = championships.find(item => String(item.id) === String(id));
  if (!championship || !catalogView || !detailView) return;

  selectedChampionship = championship;
  selectedDesignIndex = getCurrentDesignIndex(championship);
  renderChampionshipDetail(championship);

  catalogView.inert = true;
  catalogView.setAttribute("aria-hidden", "true");
  detailView.inert = false;
  detailView.setAttribute("aria-hidden", "false");
  detailView.classList.add("is-active");
  document.body.classList.add("tw-champ-detail-open");

  if (detailScroll) detailScroll.scrollTop = 0;
  window.scrollTo({ top: 0, behavior: REDUCED_MOTION.matches ? "auto" : "instant" });
  requestAnimationFrame(() => detailPanel?.focus({ preventScroll: true }));
  observeReignCards();
}

function closeChampionship() {
  if (!selectedChampionship || !detailView || !catalogView) return;
  detailView.classList.remove("is-active");
  detailView.setAttribute("aria-hidden", "true");
  detailView.inert = true;
  catalogView.inert = false;
  catalogView.setAttribute("aria-hidden", "false");
  document.body.classList.remove("tw-champ-detail-open");
  selectedChampionship = null;
  if (animationObserver) animationObserver.disconnect();
  window.scrollTo({ top: 0, behavior: REDUCED_MOTION.matches ? "auto" : "instant" });
  backButton?.blur();
}

/* 8. PANEL DEL CAMPEONATO */
function renderChampionshipDetail(championship) {
  const reigns = getValidReigns(championship);
  const current = getCurrentReign(championship);

  if (detailFields.name) detailFields.name.textContent = championship.name;
  if (detailFields.category) detailFields.category.textContent = getCategoryLabel(getCategory(championship));
  if (detailFields.status) detailFields.status.textContent = safeText(championship.status, "SIN ESTADO");
  if (detailFields.brand) detailFields.brand.textContent = safeText(championship.brand, "TRIVIAS WRESTLING");
  if (detailFields.reignCount) detailFields.reignCount.textContent = `${reigns.length} REINADOS`;
  if (detailFields.total) detailFields.total.textContent = `${reigns.length} ${reigns.length === 1 ? "REINADO" : "REINADOS"}`;

  renderDesignCarousel(championship);
  renderCurrentChampion(championship, current);
  renderReigns(reigns);

  const currentSection = document.querySelector("[data-current-section]");
  if (currentSection) currentSection.hidden = !current;
  if (reignsEmpty) reignsEmpty.hidden = reigns.length > 0;
}

function getCategoryLabel(category) {
  return ({
    world: "CAMPEONATO MUNDIAL",
    midcard: "CAMPEONATO MIDCARD",
    tag: "CAMPEONATO POR PAREJAS",
    other: "CAMPEONATO ESPECIAL"
  })[category] || "CAMPEONATO";
}

/* 9. CARRUSEL DE DISEÑOS INTEGRADO */
function renderDesignCarousel(championship) {
  if (!designContainer) return;
  designContainer.replaceChildren();

  const timeline = getTimeline(championship);
  if (!timeline.length) {
    designContainer.appendChild(createElement("div", "tw-belt-empty", "DISEÑO NO DISPONIBLE"));
    return;
  }

  if (selectedDesignIndex < 0 || selectedDesignIndex >= timeline.length) {
    selectedDesignIndex = timeline.length - 1;
  }

  const stage = createElement("div", "tw-belt-stage");
  const image = createElement("img", "tw-belt-image");
  image.src = timeline[selectedDesignIndex].image;
  image.alt = `${championship.name} — ${getDesignName(timeline[selectedDesignIndex], selectedDesignIndex)}`;
  image.loading = "eager";
  image.decoding = "async";
  stage.appendChild(image);

  if (timeline.length > 1) {
    const previous = createElement("button", "tw-belt-arrow tw-belt-arrow--prev", "‹");
    previous.type = "button";
    previous.setAttribute("aria-label", "Diseño anterior");
    previous.addEventListener("click", () => changeDesign(-1));
    const next = createElement("button", "tw-belt-arrow tw-belt-arrow--next", "›");
    next.type = "button";
    next.setAttribute("aria-label", "Diseño siguiente");
    next.addEventListener("click", () => changeDesign(1));
    stage.append(previous, next);
  }

  const counter = createElement("span", "tw-belt-counter", `${selectedDesignIndex + 1} / ${timeline.length}`);
  stage.appendChild(counter);

  const details = createElement("details", "tw-design-details");
  const summary = createElement("summary", "tw-design-details__summary");
  const selected = timeline[selectedDesignIndex];
  summary.append(
    createElement("span", "tw-design-details__label", "DISEÑO SELECCIONADO"),
    createElement("strong", "tw-design-details__name", getDesignName(selected, selectedDesignIndex)),
    createElement("span", "tw-design-details__toggle", "＋")
  );

  const dateLine = createElement("div", "tw-design-details__dates");
  dateLine.append(
    createElement("span", "", `DESDE ${safeText(selected.from, "FECHA NO REGISTRADA")}`),
    createElement("span", "", `HASTA ${selected.to ? selected.to : "VIGENTE"}`)
  );
  details.append(summary, dateLine);

  const dots = createElement("div", "tw-belt-dots");
  dots.setAttribute("aria-label", "Seleccionar diseño");
  timeline.forEach((design, index) => {
    const dot = createElement("button", `tw-belt-dot${index === selectedDesignIndex ? " is-active" : ""}`);
    dot.type = "button";
    dot.setAttribute("aria-label", `Ver ${getDesignName(design, index)}`);
    dot.setAttribute("aria-pressed", String(index === selectedDesignIndex));
    dot.addEventListener("click", () => {
      selectedDesignIndex = index;
      renderDesignCarousel(championship);
    });
    dots.appendChild(dot);
  });

  designContainer.append(stage, details, dots);
}

function getDesignName(design, index) {
  return safeText(design.name || design.title || design.label, `DISEÑO ${index + 1}`);
}

function changeDesign(direction) {
  if (!selectedChampionship) return;
  const timeline = getTimeline(selectedChampionship);
  if (timeline.length < 2) return;
  selectedDesignIndex = (selectedDesignIndex + direction + timeline.length) % timeline.length;
  renderDesignCarousel(selectedChampionship);
}

/* 10. CAMPEÓN ACTUAL */
function renderCurrentChampion(championship, reign) {
  if (!currentChampionContainer) return;
  currentChampionContainer.replaceChildren();
  if (!reign) return;

  const wrapper = createElement("article", "tw-current-card");
  const visual = createElement("div", "tw-current-card__visual");
  if (reign.image) {
    const image = createElement("img", "tw-current-card__image");
    image.src = reign.image;
    image.alt = reign.champion || "Campeón actual";
    image.loading = "lazy";
    image.decoding = "async";
    visual.appendChild(image);
  } else {
    visual.appendChild(createElement("span", "tw-current-card__placeholder", "SIN RENDER"));
  }

  const info = createElement("div", "tw-current-card__info");
  info.append(
    createElement("span", "tw-current-card__eyebrow", "CURRENT TITLE HOLDER"),
    createElement("h4", "tw-current-card__name", reign.champion),
    createElement("p", "tw-current-card__meta", `REINADO #${reign.reignNumber || "—"} · ${getReignDays(reign)} DÍAS`)
  );
  wrapper.append(visual, info);
  currentChampionContainer.appendChild(wrapper);
}

/* 11. TARJETAS DE HISTORIAL */
function createReignCard(reign, index) {
  const card = createElement("article", "tw-reign-card");
  card.style.setProperty("--reign-delay", `${Math.min(index * 35, 280)}ms`);

  const visual = createElement("div", "tw-reign-card__visual");
  if (reign.image) {
    const image = createElement("img", "tw-reign-card__image");
    image.src = reign.image;
    image.alt = reign.champion || "Campeón";
    image.loading = "lazy";
    image.decoding = "async";
    visual.appendChild(image);
  } else {
    visual.appendChild(createElement("span", "tw-reign-card__placeholder", "SIN RENDER"));
  }

  const body = createElement("div", "tw-reign-card__body");
  const top = createElement("div", "tw-reign-card__top");
  top.append(
    createElement("span", "tw-reign-card__number", `REINADO Nº ${reign.reignNumber ?? "—"}`),
    createElement("h4", "tw-reign-card__champion", safeText(reign.champion, "Campeón sin especificar"))
  );

  const facts = createElement("div", "tw-reign-card__facts");
  [
    ["INICIO", reign.startDate || "—"],
    ["FINAL", reign.endDate || "VIGENTE"],
    ["EVENTO", formatEventName(reign.event)],
    ["DURACIÓN", reign.startDate ? `${getReignDays(reign)} DÍAS` : "—"]
  ].forEach(([label, value]) => {
    const fact = createElement("div", "tw-reign-card__fact");
    fact.append(
      createElement("span", "tw-reign-card__fact-label", label),
      createElement("span", "tw-reign-card__fact-value", value)
    );
    facts.appendChild(fact);
  });

  const expandable = createElement("details", "tw-reign-card__details");
  const summary = createElement("summary", "tw-reign-card__details-toggle");
  summary.append(
    createElement("span", "", "DETALLES DEL REINADO"),
    createElement("span", "tw-reign-card__details-icon", "＋")
  );
  expandable.appendChild(summary);
  expandable.appendChild(facts);

  if (reign.description) {
    const description = createElement("div", "tw-reign-card__extra");
    description.append(
      createElement("span", "tw-reign-card__fact-label", "DESCRIPCIÓN"),
      createElement("p", "", reign.description)
    );
    expandable.appendChild(description);
  }
  if (reign.notes) {
    const notes = createElement("div", "tw-reign-card__extra");
    notes.append(
      createElement("span", "tw-reign-card__fact-label", "NOTAS"),
      createElement("p", "", reign.notes)
    );
    expandable.appendChild(notes);
  }

  body.append(top, expandable);
  card.append(visual, body);
  return card;
}

function renderReigns(reigns) {
  if (!reignsContainer) return;
  reignsContainer.replaceChildren();
  reigns.forEach((reign, index) => reignsContainer.appendChild(createReignCard(reign, index)));
}

/* 12. ANIMACIÓN PROGRESIVA */
function observeReignCards() {
  if (animationObserver) animationObserver.disconnect();
  if (!reignsContainer) return;

  const cards = reignsContainer.querySelectorAll(".tw-reign-card");
  if (!("IntersectionObserver" in window) || REDUCED_MOTION.matches) {
    cards.forEach(card => card.classList.add("is-visible"));
    return;
  }

  animationObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add("is-visible");
        animationObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.06, rootMargin: "0px 0px 70px 0px" });

  cards.forEach(card => animationObserver.observe(card));
}

/* 13. EVENTOS Y FILTROS */
searchInput?.addEventListener("input", renderCatalog);

statusButtons.forEach(button => {
  button.addEventListener("click", () => {
    selectedStatus = button.getAttribute("data-status-filter") || "all";
    setButtonGroup(statusButtons, selectedStatus, "data-status-filter");
    renderCatalog();
  });
});

categoryButtons.forEach(button => {
  button.addEventListener("click", () => {
    selectedCategory = button.getAttribute("data-category-filter") || "all";
    setButtonGroup(categoryButtons, selectedCategory, "data-category-filter");
    renderCatalog();
  });
});

backButton?.addEventListener("click", closeChampionship);
document.querySelector("[data-champ-theme-toggle]")?.addEventListener("click", toggleTheme);
document.querySelector("[data-detail-theme]")?.addEventListener("click", toggleTheme);

document.addEventListener("keydown", event => {
  if (event.key === "Escape" && selectedChampionship) closeChampionship();
  if (selectedChampionship && (event.key === "ArrowLeft" || event.key === "ArrowRight")) {
    const timeline = getTimeline(selectedChampionship);
    if (timeline.length > 1 && !["INPUT", "TEXTAREA"].includes(document.activeElement?.tagName)) {
      changeDesign(event.key === "ArrowLeft" ? -1 : 1);
    }
  }
});

/* 14. INICIALIZACIÓN */
async function initChampionships() {
  try {
    await loadChampionships();
    renderCatalog();
    console.info(`[Trivias Wrestling] ${championships.length} campeonatos cargados.`);
  } catch (error) {
    console.error("[Trivias Wrestling] Error al cargar campeonatos:", error);
    loadError = error;
    if (featuredGrid) featuredGrid.hidden = true;
    championshipGrid?.replaceChildren(
      createElement("p", "tw-championships-error", "NO SE PUDIERON CARGAR LOS CAMPEONATOS. REVISÁ LA RUTA Y LOS ARCHIVOS JSON.")
    );
    if (countLabel) countLabel.textContent = "ERROR DE CARGA";
  }
}

setTheme(document.documentElement.getAttribute("data-championships-theme") || "dark");
initChampionships();

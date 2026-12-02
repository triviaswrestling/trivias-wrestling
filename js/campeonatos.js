
/* =========================================================================
   TRIVIAS WRESTLING — CAMPEONATOS.JS

   Catálogo de campeonatos.
   Paneles de historial.
   Reinado por reinado.
   Animaciones de entrada.
   ========================================================================= */


/* =========================================================================
   1. CONFIGURACIÓN
   ========================================================================= */

const CHAMPIONSHIP_FILES = [
  "undisputed-wwe.json"

  // Agregar aquí los demás JSON:
  // "wwe-championship.json",
  // "world-heavyweight.json"
];

const DATA_PATH = new URL(
  "../data/campeonatos/",
  import.meta.url
);


/* =========================================================================
   2. ELEMENTOS
   ========================================================================= */

const catalogView = document.querySelector(
  "#championship-catalog-view"
);

const detailView = document.querySelector(
  "#championship-detail-view"
);

const championshipGrid = document.querySelector(
  "#championship-grid"
);

const searchInput = document.querySelector(
  "#championship-search"
);

const statusFilter = document.querySelector(
  "#championship-status"
);

const backButton = document.querySelector(
  "#championship-back"
);

const currentChampionContainer = document.querySelector(
  "#detail-current-champion"
);

const reignsContainer = document.querySelector(
  "#championship-reigns"
);


/* =========================================================================
   3. ESTADO
   ========================================================================= */

let championships = [];
let selectedChampionship = null;
let animationObserver = null;


/* =========================================================================
   4. UTILIDADES
   ========================================================================= */

function createElement(tag, className = "", text = "") {
  const element = document.createElement(tag);

  if (className) {
    element.className = className;
  }

  if (text !== "") {
    element.textContent = text;
  }

  return element;
}


function parseDate(value) {
  if (!value || typeof value !== "string") {
    return null;
  }

  const parts = value.split("/").map(Number);

  if (parts.length !== 3) {
    return null;
  }

  const [day, month, year] = parts;

  if (!day || !month || !year) {
    return null;
  }

  const date = new Date(year, month - 1, day);

  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }

  return date;
}


function getDaysBetween(startValue, endValue = null) {
  const start = parseDate(startValue);

  if (!start) {
    return 0;
  }

  const end = endValue
    ? parseDate(endValue)
    : new Date();

  if (!end) {
    return 0;
  }

  const startUTC = Date.UTC(
    start.getFullYear(),
    start.getMonth(),
    start.getDate()
  );

  const endUTC = Date.UTC(
    end.getFullYear(),
    end.getMonth(),
    end.getDate()
  );

  return Math.max(
    0,
    Math.floor((endUTC - startUTC) / 86400000)
  );
}


function getReignDays(reign) {
  if (!reign?.startDate) {
    return 0;
  }

  return getDaysBetween(
    reign.startDate,
    reign.endDate
  );
}


function formatEventName(event) {
  if (!event) {
    return "No especificado";
  }

  return event
    .replace(/-/g, " ")
    .replace(/\b\w/g, letter => letter.toUpperCase());
}


function getCurrentReign(championship) {
  return championship.reigns?.find(
    reign =>
      reign.champion &&
      reign.endDate === null
  ) || null;
}


function getCurrentDesign(championship) {
  const today = new Date();

  return championship.timeline?.find(design => {
    const from = parseDate(design.from);

    const to = design.to
      ? parseDate(design.to)
      : null;

    if (!from) {
      return false;
    }

    return (
      today >= from &&
      (!to || today <= to)
    );
  }) || championship.timeline?.[0] || null;
}


function getValidReigns(championship) {
  return (championship.reigns || [])
    .filter(reign =>
      reign.champion ||
      reign.startDate ||
      reign.image ||
      reign.description ||
      reign.notes
    )
    .sort((a, b) =>
      Number(b.reignNumber) - Number(a.reignNumber)
    );
}


/* =========================================================================
   5. CARGA DE JSON
   ========================================================================= */

async function loadChampionships() {
  const results = await Promise.all(
    CHAMPIONSHIP_FILES.map(async file => {
      const url = new URL(file, DATA_PATH);

      const response = await fetch(url);

      if (!response.ok) {
        throw new Error(
          `No se pudo cargar ${file}: ${response.status}`
        );
      }

      return response.json();
    })
  );

  championships = results;

  return championships;
}


/* =========================================================================
   6. CATÁLOGO
   ========================================================================= */

function createCatalogCard(championship, index) {
  const card = createElement(
    "button",
    "championship-card"
  );

  card.type = "button";

  card.style.setProperty(
    "--card-delay",
    `${Math.min(index * 45, 450)}ms`
  );

  const design = getCurrentDesign(championship);
  const currentReign = getCurrentReign(championship);

  const imageContainer = createElement(
    "div",
    "championship-card-image"
  );

  if (design?.image) {
    const image = createElement(
      "img",
      "championship-belt"
    );

    image.src = design.image;
    image.alt = championship.name;
    image.loading = "lazy";

    imageContainer.appendChild(image);
  }

  const information = createElement(
    "div",
    "championship-card-info"
  );

  const name = createElement(
    "h3",
    "championship-card-name",
    championship.name
  );

  const championLabel = createElement(
    "span",
    "championship-card-label",
    "CAMPEÓN ACTUAL"
  );

  const championName = createElement(
    "p",
    "championship-card-champion",
    currentReign?.champion || "Vacante"
  );

  const status = createElement(
    "span",
    "championship-card-status",
    championship.status || ""
  );

  information.append(
    name,
    championLabel,
    championName,
    status
  );

  const arrow = createElement(
    "span",
    "championship-card-arrow",
    "→"
  );

  card.append(
    imageContainer,
    information,
    arrow
  );

  card.addEventListener("click", () => {
    openChampionship(championship.id);
  });

  return card;
}


function renderCatalog() {
  if (!championshipGrid) {
    return;
  }

  const search = searchInput?.value
    .trim()
    .toLowerCase() || "";

  const selectedStatus = statusFilter?.value || "all";

  const filtered = championships.filter(championship => {
    const matchesName = championship.name
      .toLowerCase()
      .includes(search);

    const matchesStatus =
      selectedStatus === "all" ||
      championship.status === selectedStatus;

    return matchesName && matchesStatus;
  });

  championshipGrid.replaceChildren();

  filtered.forEach((championship, index) => {
    championshipGrid.appendChild(
      createCatalogCard(championship, index)
    );
  });

  const empty = document.querySelector(
    "#championship-empty"
  );

  if (empty) {
    empty.hidden = filtered.length > 0;
  }

  const total = document.querySelector(
    "#championship-total"
  );

  const active = document.querySelector(
    "#championship-active"
  );

  if (total) {
    total.textContent = championships.length;
  }

  if (active) {
    active.textContent = championships.filter(
      championship => championship.status === "Activo"
    ).length;
  }
}


/* =========================================================================
   7. PANEL DEL CAMPEONATO
   ========================================================================= */

function openChampionship(id) {
  const championship = championships.find(
    item => item.id === id
  );

  if (!championship) {
    return;
  }

  selectedChampionship = championship;

  renderChampionshipDetail(championship);

  catalogView.classList.remove("is-active");
  detailView.classList.add("is-active");

  catalogView.setAttribute("aria-hidden", "true");
  catalogView.inert = true;

  detailView.setAttribute("aria-hidden", "false");
  detailView.inert = false;

  window.scrollTo({
    top: 0,
    behavior: "instant"
  });

  observeReignCards();
}


function closeChampionship() {
  if (!selectedChampionship) {
    return;
  }

  detailView.classList.remove("is-active");
  catalogView.classList.add("is-active");

  detailView.setAttribute("aria-hidden", "true");
  detailView.inert = true;

  catalogView.setAttribute("aria-hidden", "false");
  catalogView.inert = false;

  selectedChampionship = null;

  window.scrollTo({
    top: 0,
    behavior: "instant"
  });
}


/* =========================================================================
   8. ENCABEZADO DEL PANEL
   ========================================================================= */

function renderChampionshipDetail(championship) {
  const name = document.querySelector(
    "#detail-championship-name"
  );

  const status = document.querySelector(
    "#detail-championship-status"
  );

  const total = document.querySelector(
    "#detail-reign-total"
  );

  const empty = document.querySelector(
    "#championship-reigns-empty"
  );

  const reigns = getValidReigns(championship);

  name.textContent = championship.name;
  status.textContent = championship.status || "";

  total.textContent = `${reigns.length} REINADOS`;

  renderCurrentChampion(championship);
  renderReigns(reigns);

  empty.hidden = reigns.length > 0;
}


/* =========================================================================
   9. CAMPEÓN VIGENTE
   ========================================================================= */

function renderCurrentChampion(championship) {
  currentChampionContainer.replaceChildren();

  const reign = getCurrentReign(championship);

  if (!reign) {
    currentChampionContainer.hidden = true;
    return;
  }

  currentChampionContainer.hidden = false;

  const wrapper = createElement(
    "div",
    "current-champion-content"
  );

  if (reign.image) {
    const image = createElement(
      "img",
      "current-champion-image"
    );

    image.src = reign.image;
    image.alt = reign.champion;
    image.loading = "lazy";

    wrapper.appendChild(image);
  }

  const information = createElement(
    "div",
    "current-champion-information"
  );

  information.append(
    createElement(
      "span",
      "current-champion-label",
      "CAMPEÓN ACTUAL"
    ),
    createElement(
      "h3",
      "current-champion-name",
      reign.champion
    ),
    createElement(
      "p",
      "current-champion-days",
      `Reinado #${reign.reignNumber} · ${getReignDays(reign)} días`
    )
  );

  wrapper.appendChild(information);

  currentChampionContainer.appendChild(wrapper);
}


/* =========================================================================
   10. BOLETOS DE REINADOS
   ========================================================================= */

function createReignCard(reign, index) {
  const card = createElement(
    "article",
    "reign-card"
  );

  card.style.setProperty(
    "--brick-delay",
    `${Math.min(index * 65, 650)}ms`
  );

  const details = createElement(
    "details",
    "reign-ticket-details"
  );

  // En PC los datos quedan abiertos.
  // En móvil se cierran para usar el desplegable.

  details.open = window.matchMedia(
    "(min-width: 768px)"
  ).matches;

  const imageSection = createElement(
    "div",
    "reign-ticket-image"
  );

  if (reign.image) {
    const image = createElement(
      "img",
      "reign-wrestler-image"
    );

    image.src = reign.image;
    image.alt = reign.champion || "Campeón";
    image.loading = "lazy";

    imageSection.appendChild(image);
  } else {
    imageSection.appendChild(
      createElement(
        "div",
        "reign-image-placeholder",
        "SIN RENDER"
      )
    );
  }

  const summary = createElement(
    "summary",
    "reign-ticket-summary"
  );

  const summaryInfo = createElement(
    "div",
    "reign-summary-info"
  );

  summaryInfo.append(
    createElement(
      "span",
      "reign-summary-number",
      `REINADO #${reign.reignNumber}`
    ),
    createElement(
      "span",
      "reign-summary-champion",
      reign.champion || "Campeón sin especificar"
    )
  );

  const arrow = createElement(
    "span",
    "reign-dropdown-arrow",
    "⌄"
  );

  summary.append(summaryInfo, arrow);

  const content = createElement(
    "div",
    "reign-ticket-content"
  );

  const top = createElement(
    "div",
    "reign-ticket-top"
  );

  top.append(
    createElement(
      "span",
      "reign-ticket-number",
      `REINADO Nº ${reign.reignNumber}`
    ),
    createElement(
      "h3",
      "reign-ticket-champion",
      reign.champion || "Sin campeón"
    )
  );

  const data = createElement(
    "div",
    "reign-ticket-data"
  );

  const fields = [
    ["INICIO", reign.startDate || "—"],
    ["FINALIZACIÓN", reign.endDate || "Vigente"],
    ["EVENTO", formatEventName(reign.event)],
    ["DURACIÓN", reign.startDate
      ? `${getReignDays(reign)} días`
      : "—"]
  ];

  fields.forEach(([label, value]) => {
    const field = createElement(
      "div",
      "reign-ticket-field"
    );

    field.append(
      createElement(
        "span",
        "reign-field-label",
        label
      ),
      createElement(
        "span",
        "reign-field-value",
        value
      )
    );

    data.appendChild(field);
  });

  content.append(top, data);

  if (reign.description) {
    const description = createElement(
      "div",
      "reign-ticket-description"
    );

    description.append(
      createElement(
        "span",
        "reign-field-label",
        "DESCRIPCIÓN"
      ),
      createElement(
        "p",
        "",
        reign.description
      )
    );

    content.appendChild(description);
  }

  if (reign.notes) {
    const notes = createElement(
      "div",
      "reign-ticket-notes"
    );

    notes.append(
      createElement(
        "span",
        "reign-field-label",
        "NOTAS"
      ),
      createElement(
        "p",
        "",
        reign.notes
      )
    );

    content.appendChild(notes);
  }

  details.append(
    imageSection,
    summary,
    content
  );

  card.appendChild(details);

  return card;
}


function renderReigns(reigns) {
  reignsContainer.replaceChildren();

  reigns.forEach((reign, index) => {
    reignsContainer.appendChild(
      createReignCard(reign, index)
    );
  });
}


/* =========================================================================
   11. ANIMACIÓN PROGRESIVA
   ========================================================================= */

function observeReignCards() {
  if (animationObserver) {
    animationObserver.disconnect();
  }

  const cards = reignsContainer.querySelectorAll(
    ".reign-card"
  );

  if (!("IntersectionObserver" in window)) {
    cards.forEach(card => {
      card.classList.add("is-visible");
    });

    return;
  }

  animationObserver = new IntersectionObserver(
    entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");

          animationObserver.unobserve(entry.target);
        }
      });
    },
    {
      threshold: 0.08,
      rootMargin: "0px 0px 80px 0px"
    }
  );

  cards.forEach(card => {
    animationObserver.observe(card);
  });
}


/* =========================================================================
   12. EVENTOS
   ========================================================================= */

searchInput?.addEventListener(
  "input",
  renderCatalog
);

statusFilter?.addEventListener(
  "change",
  renderCatalog
);

backButton?.addEventListener(
  "click",
  closeChampionship
);

document.addEventListener("keydown", event => {
  if (
    event.key === "Escape" &&
    selectedChampionship
  ) {
    closeChampionship();
  }
});


/* =========================================================================
   13. RESPONSIVE — ACORDEÓN MÓVIL
   ========================================================================= */

const desktopQuery = window.matchMedia(
  "(min-width: 768px)"
);

function updateReignAccordions() {
  const details = reignsContainer.querySelectorAll(
    ".reign-ticket-details"
  );

  details.forEach(item => {
    item.open = desktopQuery.matches;
  });
}

desktopQuery.addEventListener(
  "change",
  updateReignAccordions
);


/* =========================================================================
   14. INICIALIZACIÓN
   ========================================================================= */

async function initChampionships() {
  try {
    await loadChampionships();

    renderCatalog();

    console.info(
      `[Trivias Wrestling] ${championships.length} campeonatos cargados.`
    );

  } catch (error) {
    console.error(
      "[Trivias Wrestling] Error:",
      error
    );

    championshipGrid.replaceChildren(
      createElement(
        "p",
        "championship-error",
        "No se pudieron cargar los campeonatos."
      )
    );
  }
}

initChampionships();



/* ==========================================================================
   TRIVIAS WRESTLING — LEGACY
   Navegación interna, Slammy Awards y colecciones históricas.
   ========================================================================== */

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

const THEME_KEY = "tw-legacy-theme";

const state = {
  theme: "dark",
  currentSection: null,
  lastFocus: null,
  history: []
};

/* ==========================================================================
   SLAMMY AWARDS — DATOS DOCUMENTADOS
   Fuente: Slammys.pdf, página 1.
   ========================================================================== */

const SLAMMYS = {
  2023: {
    year: 2023,
    categories: [
      {
        name: "Superstar of the Year",
        label: "SUPERSTAR DEL AÑO",
        entries: [
          ["Daniel Bryan"],
          ["Bret Hart"],
          ["Jeff Jarrett"],
          ["Daniel Bryan"]
        ]
      },
      {
        name: "Tag Team of the Year",
        label: "EQUIPO DEL AÑO",
        entries: [
          ["Blackpool Combat Club", "Daniel Bryan & Dean Ambrose"],
          ["The Nexus", "Tommaso Ciampa & Bron Breakker"],
          ["The Undisputed Era", "Jey Uso & AJ Styles"],
          ["The Banger Bros", "Sheamus & Drew McIntyre"]
        ]
      },
      {
        name: "Match of the Year",
        label: "COMBATE DEL AÑO",
        entries: [
          ["WarGames Match: Blackpool Combat Club & The Bar vs The Bloodline", "Survivor Series: WarGames"],
          ["Cody Rhodes (c) vs Bret Hart", "Backlash"],
          ["Jeff Jarrett (c) vs Cody Rhodes", "Bash in Berlin"],
          ["Undisputed Era (c) vs Nexus", "Backlash"]
        ]
      },
      {
        name: "Rivalry of the Year",
        label: "RIVALIDAD DEL AÑO",
        entries: [
          ["Daniel Bryan vs Jeff Jarrett"],
          ["Bron Breakker vs Tommaso Ciampa"],
          ["Jeff Jarrett vs Pete Dunne"],
          ["MJF vs Adam Cole"]
        ]
      },
      {
        name: "Rookie of the Year",
        label: "REVELACIÓN DEL AÑO",
        entries: [
          ["Bret Hart"],
          ["Tama Tonga"],
          ["Edge"],
          ["Tommaso Ciampa"]
        ]
      },
      {
        name: "OMG! Moment of the Year",
        label: "MOMENTO OMG! DEL AÑO",
        entries: [
          ["Roman Reigns being added to the main event of WrestleMania I"],
          ["R-Truth winning the Royal Rumble match"],
          ["Bret Hart joining The Undisputed Era"],
          ["Axiom revealed as Jey Uso"]
        ]
      },
      {
        name: "Faction of the Year",
        label: "FACCIÓN DEL AÑO",
        entries: [
          ["Blackpool Combat Club", "Daniel Bryan, Dean Ambrose, Cody Rhodes & Finn Bálor"]
        ]
      },
      {
        name: "NXT Superstar of the Year",
        label: "SUPERSTAR NXT DEL AÑO",
        entries: [
          ["Bret Hart", "11 wins"]
        ]
      },
      {
        name: "Most Matches of the Year",
        label: "MÁS COMBATES DEL AÑO",
        entries: [
          ["Daniel Bryan", "71"],
          ["Daniel Bryan", "59"],
          ["Bret Hart", "58"],
          ["Adam Cole", "57"]
        ]
      }
    ]
  },

  2024: {
    year: 2024,
    categories: [
      {
        name: "Superstar of the Year",
        label: "SUPERSTAR DEL AÑO",
        entries: [
          ["Cody Rhodes"],
          ["Bret Hart"],
          ["Jeff Jarrett"],
          ["Daniel Bryan"]
        ]
      },
      {
        name: "Tag Team of the Year",
        label: "EQUIPO DEL AÑO",
        entries: [
          ["Blackpool Combat Club", "Daniel Bryan & Dean Ambrose"],
          ["Blackpool Combat Club", "Daniel Bryan & Dean Ambrose"],
          ["The Undisputed Era", "Adam Cole, Bret Hart, Kyle O'Reilly & Roderick Strong"]
        ]
      },
      {
        name: "Match of the Year",
        label: "COMBATE DEL AÑO",
        entries: [
          ["Tables, Ladders & Chairs Match: Jeff Jarrett (c) vs Daniel Bryan", "TLC"],
          ["Cody Rhodes (c) vs Bret Hart", "Backlash"],
          ["Jeff Jarrett (c) vs Cody Rhodes", "Bash in Berlin"],
          ["Undisputed Era (c) vs Nexus", "Backlash"]
        ]
      },
      {
        name: "Rivalry of the Year",
        label: "RIVALIDAD DEL AÑO",
        entries: [
          ["Bret Breakker vs Tommaso Ciampa"],
          ["Jeff Jarrett vs Pete Dunne"],
          ["Roman Reigns vs Jey Uso"],
          ["MJF vs Adam Cole"]
        ]
      },
      {
        name: "Rookie of the Year",
        label: "REVELACIÓN DEL AÑO",
        entries: [
          ["Kyle O'Reilly"],
          ["Tama Tonga"],
          ["Edge"],
          ["Tommaso Ciampa"]
        ]
      },
      {
        name: "OMG! Moment of the Year",
        label: "MOMENTO OMG! DEL AÑO",
        entries: [
          ["R-Truth winning the Royal Rumble match"],
          ["Bret Hart joining The Undisputed Era"],
          ["Bron Breakker having four matches in NXT TakeOver VI"],
          ["Axiom revealed as Jey Uso"]
        ]
      },
      {
        name: "Faction of the Year",
        label: "FACCIÓN DEL AÑO",
        entries: [
          ["The Undisputed Era", "Adam Cole, Bret Hart, Kyle O'Reilly & Roderick Strong"]
        ]
      },
      {
        name: "NXT Superstar of the Year",
        label: "SUPERSTAR NXT DEL AÑO",
        entries: [
          ["Dean Ambrose", "18 wins"]
        ]
      },
      {
        name: "Most Matches of the Year",
        label: "MÁS COMBATES DEL AÑO",
        entries: [
          ["Bron Breakker", "60"],
          ["Daniel Bryan", "59"],
          ["Bret Hart", "58"],
          ["Tommaso Ciampa", "58"]
        ]
      }
    ]
  },

  2025: {
    year: 2025,
    categories: [
      {
        name: "Superstar of the Year",
        label: "SUPERSTAR DEL AÑO",
        entries: [
          ["Cody Rhodes"],
          ["Randy Orton"],
          ["Bret Hart"],
          ["Pete Dunne"]
        ]
      },
      {
        name: "Tag Team of the Year",
        label: "EQUIPO DEL AÑO",
        entries: [
          ["The Vision", "Seth Rollins & Bron Breakker"],
          ["Blackpool Combat Club", "Dean Ambrose & Cody Rhodes"],
          ["Edge & Christian"],
          ["The Undisputed Era", "Bret Hart & Kyle O'Reilly"]
        ]
      },
      {
        name: "Match of the Year",
        label: "COMBATE DEL AÑO",
        entries: [
          ["Sin City Deathmatch: Cody Rhodes vs Jeff Jarrett", "WrestleMania III Sunday"],
          ["Steel Cage Match: Randy Orton vs Christian", "Royal Rumble"],
          ["Cody Rhodes vs Bret Hart", "Clash in Paris"],
          ["Tables, Ladders & Chairs Match: Jeff Jarrett vs Bret Hart", "TLC"]
        ]
      },
      {
        name: "Rivalry of the Year",
        label: "RIVALIDAD DEL AÑO",
        entries: [
          ["The Hart Foundation vs The Vision"],
          ["Christian vs Randy Orton"],
          ["Cody Rhodes vs Jeff Jarrett"],
          ["Trick Williams vs Jacob Fatu"]
        ]
      },
      {
        name: "Rookie of the Year",
        label: "REVELACIÓN DEL AÑO",
        entries: [
          ["Trick Williams"],
          ["Seth Rollins"],
          ["Rey Fenix"],
          ["Shinsuke Nakamura"]
        ]
      },
      {
        name: "OMG! Moment of the Year",
        label: "MOMENTO OMG! DEL AÑO",
        entries: [
          ["Swerve Strickland winning the Royal Rumble match"],
          ["Shawn Michaels returns to face The Hart Foundation at WarGames"],
          ["Chris Benoit reveals himself as The Riddler after murdering Tommaso Ciampa"],
          ["Trick Williams finally defeats Jacob Fatu for the Speed Championship in their fifth consecutive title match"]
        ]
      },
      {
        name: "Faction of the Year",
        label: "FACCIÓN DEL AÑO",
        entries: [
          ["The Hart Re-Foundation"]
        ]
      },
      {
        name: "NXT Superstar of the Year",
        label: "SUPERSTAR NXT DEL AÑO",
        entries: [
          ["Bron Breakker", "17 wins"],
          ["Trick Williams", "16 wins"],
          ["Rey Mysterio", "16 wins"],
          ["Seth Rollins", "14 wins"]
        ]
      },
      {
        name: "Most Matches of the Year",
        label: "MÁS COMBATES DEL AÑO",
        entries: [
          ["Trick Williams", "73"],
          ["Jacob Fatu", "66"],
          ["Cody Rhodes", "61"],
          ["Christian", "59"]
        ]
      }
    ]
  },

  2026: {
    year: 2026,
    categories: [
      {
        name: "Superstar of the Year",
        label: "SUPERSTAR DEL AÑO",
        entries: [
          ["Cody Rhodes"],
          ["Christian"],
          ["Bret Hart"],
          ["Randy Orton"]
        ]
      },
      {
        name: "Tag Team of the Year",
        label: "EQUIPO DEL AÑO",
        entries: [
          ["Blackpool Combat Club", "Daniel Bryan & Dean Ambrose"],
          ["The Vision", "Seth Rollins & Bron Breakker"],
          ["The Hart Re-Foundation", "Christian & Shawn Spears"],
          ["The Legacy", "Cody Rhodes & Randy Orton"]
        ]
      },
      {
        name: "Match of the Year",
        label: "COMBATE DEL AÑO",
        entries: [
          ["Inaugural AAA Mega Ladder Match", "NXT TakeOver XXII"],
          ["WarGames Match", "Survivor Series: WarGames 2026"],
          ["Cody Rhodes vs Seth Rollins", "Royal Rumble 2026"],
          ["Kyle O'Reilly vs Daniel Bryan", "Clash in Italy 2026"]
        ]
      },
      {
        name: "Rivalry of the Year",
        label: "RIVALIDAD DEL AÑO",
        entries: [
          ["Seth Rollins vs Christian"],
          ["Bret Hart vs Jacob Fatu"],
          ["LA Knight vs Finn Bálor"],
          ["Kyle O'Reilly vs Randy Orton"]
        ]
      },
      {
        name: "Rookie of the Year",
        label: "REVELACIÓN DEL AÑO",
        entries: [
          ["Bravo Americano"],
          ["Charlie Dempsey"],
          ["Buddy Murphy"],
          ["Carmelo Hayes"]
        ]
      },
      {
        name: "OMG! Moment of the Year",
        label: "MOMENTO OMG! DEL AÑO",
        entries: [
          ["The return of Daniel Bryan at Royal Rumble"],
          ["LA Knight winning the Intercontinental Championship at Randy Orton's IC Open Challenge on SmackDown"],
          ["The re-death of Chris Benoit"],
          ["Swerve Strickland winning the back-to-back Royal Rumble match"]
        ]
      },
      {
        name: "Faction of the Year",
        label: "FACCIÓN DEL AÑO",
        entries: [
          ["The Hart Re-Foundation"]
        ]
      },
      {
        name: "NXT Superstar of the Year",
        label: "SUPERSTAR NXT DEL AÑO",
        entries: [
          ["Karrion Kross", "19 wins"],
          ["Bo Dallas", "11 wins"],
          ["Charlie Dempsey", "10 wins"],
          ["Axiom", "10 wins"]
        ]
      },
      {
        name: "Most Matches of the Year",
        label: "MÁS COMBATES DEL AÑO",
        entries: [
          ["Jacob Fatu", "60"],
          ["Seth Rollins", "57"],
          ["Cody Rhodes", "57"],
          ["Randy Orton", "56"]
        ]
      }
    ]
  }
};

/* ==========================================================================
   CONFIGURACIÓN DE COLECCIONES
   ========================================================================== */

const COLLECTIONS = {
  slammys: {
    eyebrow: "THE ANNUAL AWARDS",
    title: "SLAMMY AWARDS",
    description: "Las estrellas, rivalidades, combates y momentos destacados de cada edición.",
    type: "slammys"
  },
  awards: {
    eyebrow: "SPECIAL RECOGNITION",
    title: "GALARDONES",
    description: "Distinciones especiales y reconocimientos de la historia de Trivias Wrestling.",
    type: "empty",
    message: "Los galardones especiales se incorporarán a esta colección cuando sus registros estén definidos."
  },
  "hall-of-fame": {
    eyebrow: "IMMORTALIZED",
    title: "HALL OF FAME",
    description: "Las figuras y agrupaciones que recibieron un lugar permanente en la historia.",
    type: "empty",
    message: "El registro de ingresos al Hall of Fame todavía está pendiente de incorporar."
  },
  tournaments: {
    eyebrow: "TOURNAMENT HISTORY",
    title: "TORNEOS",
    description: "El historial de ganadores de las grandes competencias.",
    type: "empty",
    message: "Esta colección se conectará con los archivos oficiales de torneos."
  },
  records: {
    eyebrow: "ALL-TIME RECORDS",
    title: "RÉCORDS HISTÓRICOS",
    description: "Las marcas y estadísticas que definieron distintas épocas.",
    type: "empty",
    message: "Los récords se mostrarán cuando estén conectados con sus registros de origen."
  },
  moments: {
    eyebrow: "UNFORGETTABLE",
    title: "MOMENTOS HISTÓRICOS",
    description: "Acontecimientos que cambiaron carreras y dejaron huella.",
    type: "empty",
    message: "La colección de momentos históricos está pendiente de catalogación."
  }
};

/* ==========================================================================
   UTILIDADES
   ========================================================================== */

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function getDetail() {
  return $("[data-legacy-detail]");
}

function setText(selector, value, root = document) {
  const element = $(selector, root);
  if (element) element.textContent = value;
}

function getSectionName(key) {
  return COLLECTIONS[key]?.title || "LEGACY";
}

/* ==========================================================================
   TEMA
   ========================================================================== */

function applyTheme(theme) {
  state.theme = theme === "light" ? "light" : "dark";
  const dark = state.theme === "dark";

  document.documentElement.dataset.recapsTheme = state.theme;

  try {
    localStorage.setItem(THEME_KEY, state.theme);
  } catch (_) {}

  const mainToggle = $("[data-theme-toggle]");
  const detailToggle = $("[data-detail-theme]");

  if (mainToggle) {
    const icon = $("[data-theme-icon]", mainToggle);
    const label = $("[data-theme-label]", mainToggle);

    if (icon) icon.textContent = dark ? "☼" : "☾";
    if (label) label.textContent = dark ? "CLARO" : "OSCURO";

    mainToggle.setAttribute(
      "aria-label",
      dark ? "Cambiar a modo claro" : "Cambiar a modo oscuro"
    );
  }

  if (detailToggle) {
    detailToggle.textContent = dark ? "☼" : "☾";
    detailToggle.setAttribute(
      "aria-label",
      dark ? "Cambiar a modo claro" : "Cambiar a modo oscuro"
    );
  }

  const meta = $("meta[name='theme-color']");
  if (meta) meta.content = dark ? "#080705" : "#eee6d7";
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

/* ==========================================================================
   PANEL PRINCIPAL
   ========================================================================== */

function openSection(key) {
  const collection = COLLECTIONS[key];
  const detail = getDetail();

  if (!collection || !detail) return;

  state.lastFocus = document.activeElement;
  state.currentSection = key;
  state.history = [];

  renderSection(key);

  detail.classList.add("is-open");
  detail.setAttribute("aria-hidden", "false");
  detail.inert = false;

  document.body.classList.add("tw-legacy-detail-open");

  const scroll = $("[data-legacy-detail-scroll]");
  if (scroll) scroll.scrollTop = 0;

  requestAnimationFrame(() => {
    $(".tw-legacy-detail__panel", detail)?.focus({ preventScroll: true });
  });
}

function closeSection() {
  const detail = getDetail();
  if (!detail?.classList.contains("is-open")) return;

  detail.classList.remove("is-open");
  detail.setAttribute("aria-hidden", "true");
  detail.inert = true;

  document.body.classList.remove("tw-legacy-detail-open");

  state.currentSection = null;
  state.history = [];

  if (state.lastFocus?.isConnected) {
    state.lastFocus.focus({ preventScroll: true });
  }
}

/* ==========================================================================
   RENDER DE COLECCIONES
   ========================================================================== */

function renderSection(key) {
  const collection = COLLECTIONS[key];
  if (!collection) return;

  setText("[data-legacy-detail-eyebrow]", collection.eyebrow);
  setText("[data-legacy-detail-title]", collection.title);
  setText("[data-legacy-detail-description]", collection.description);

  const content = $("[data-legacy-detail-content]");
  if (!content) return;

  if (collection.type === "slammys") {
    renderSlammyYears(content);
    return;
  }

  content.innerHTML = `
    <section class="tw-legacy-empty">
      <span class="tw-legacy-empty__mark" aria-hidden="true">✦</span>
      <p class="tw-legacy-empty__eyebrow">ARCHIVE IN PROGRESS</p>
      <h3>ESTA COLECCIÓN ESTÁ EN PREPARACIÓN</h3>
      <p>${escapeHTML(collection.message)}</p>
    </section>`;
}

/* ==========================================================================
   SLAMMYS — SELECTOR DE EDICIONES
   ========================================================================== */

function renderSlammyYears(root) {
  const years = Object.keys(SLAMMYS).sort((a, b) => Number(b) - Number(a));

  root.innerHTML = `
    <section class="tw-legacy-subsection">
      <div class="tw-legacy-subsection__heading">
        <div>
          <p class="tw-legacy-section-kicker">THE AWARDS ARCHIVE</p>
          <h3>SELECCIONÁ UNA EDICIÓN</h3>
        </div>
        <span class="tw-legacy-subsection__count">${years.length} EDICIONES</span>
      </div>

      <div class="tw-slammy-years">
        ${years.map((year, index) => `
          <button
            class="tw-slammy-year ${index === 0 ? "is-current" : ""}"
            type="button"
            data-slammy-year="${year}"
          >
            <span class="tw-slammy-year__eyebrow">SLAMMY AWARDS</span>
            <strong>${year}</strong>
            <span class="tw-slammy-year__action">VER EDICIÓN <b>↗</b></span>
          </button>
        `).join("")}
      </div>

      <div class="tw-slammy-year-content" data-slammy-year-content>
        ${renderSlammyYearMarkup(years[0])}
      </div>
    </section>`;

  $$("[data-slammy-year]", root).forEach(button => {
    button.addEventListener("click", () => {
      $$("[data-slammy-year]", root).forEach(item => {
        item.classList.toggle("is-current", item === button);
      });

      const yearContent = $("[data-slammy-year-content]", root);
      if (yearContent) {
        yearContent.innerHTML = renderSlammyYearMarkup(button.dataset.slammyYear);
        bindSlammyCategories(yearContent);
      }
    });
  });

  bindSlammyCategories(root);
}

function renderSlammyYearMarkup(year) {
  const edition = SLAMMYS[year];
  if (!edition) return "";

  return `
    <div class="tw-slammy-edition">
      <div class="tw-slammy-edition__heading">
        <div>
          <p>THE ${year} COLLECTION</p>
          <h3>SLAMMY AWARDS <span>${year}</span></h3>
        </div>
        <span class="tw-slammy-edition__total">${edition.categories.length} CATEGORÍAS</span>
      </div>

      <div class="tw-slammy-category-grid">
        ${edition.categories.map((category, index) => `
          <button
            class="tw-slammy-category"
            type="button"
            data-slammy-category="${index}"
            data-slammy-category-year="${year}"
          >
            <span class="tw-slammy-category__number">${String(index + 1).padStart(2, "0")}</span>
            <span class="tw-slammy-category__text">
              <strong>${escapeHTML(category.label)}</strong>
              <small>${category.entries.length} POSICIONES REGISTRADAS</small>
            </span>
            <span class="tw-slammy-category__arrow" aria-hidden="true">›</span>
          </button>
        `).join("")}
      </div>
    </div>`;
}

function bindSlammyCategories(root) {
  $$("[data-slammy-category]", root).forEach(button => {
    button.addEventListener("click", () => {
      const year = button.dataset.slammyCategoryYear;
      const index = Number(button.dataset.slammyCategory);
      const category = SLAMMYS[year]?.categories[index];

      if (!category) return;

      const yearContent = $("[data-slammy-year-content]", root);
      if (!yearContent) return;

      state.history.push(yearContent.innerHTML);

      yearContent.innerHTML = renderSlammyCategoryMarkup(year, category);

      $("[data-slammy-category-back]", yearContent)?.addEventListener("click", () => {
        yearContent.innerHTML = state.history.pop() || renderSlammyYearMarkup(year);
        bindSlammyCategories(yearContent);
      });

      yearContent.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  });
}

function renderSlammyCategoryMarkup(year, category) {
  return `
    <section class="tw-slammy-category-detail">
      <button class="tw-slammy-category-detail__back" type="button" data-slammy-category-back>
        <span aria-hidden="true">‹</span> VOLVER A ${year}
      </button>

      <div class="tw-slammy-category-detail__heading">
        <p>SLAMMY AWARDS · ${year}</p>
        <h3>${escapeHTML(category.label)}</h3>
        <span>${escapeHTML(category.name)}</span>
      </div>

      <div class="tw-slammy-ranking">
        ${category.entries.map((entry, index) => `
          <article class="tw-slammy-rank ${index === 0 ? "tw-slammy-rank--winner" : ""}">
            <span class="tw-slammy-rank__position">${index + 1}</span>
            <div class="tw-slammy-rank__info">
              <span class="tw-slammy-rank__label">${index === 0 ? "GANADOR" : `POSICIÓN ${index + 1}`}</span>
              <strong>${escapeHTML(entry[0])}</strong>
              ${entry[1] ? `<small>${escapeHTML(entry[1])}</small>` : ""}
            </div>
            ${index === 0 ? `<span class="tw-slammy-rank__crown" aria-label="Primer puesto">✦</span>` : ""}
          </article>
        `).join("")}
      </div>

      <p class="tw-slammy-note">
        POSICIONES SEGÚN EL REGISTRO HISTÓRICO DE LA EDICIÓN.
      </p>
    </section>`;
}

/* ==========================================================================
   ESTADÍSTICAS DE PORTADA
   ========================================================================== */

function renderOverview() {
  setText('[data-legacy-stat="slammys"]', `${Object.keys(SLAMMYS).length}`);
  setText('[data-legacy-stat="awards"]', "—");
  setText('[data-legacy-stat="hall-of-fame"]', "—");
  setText('[data-legacy-stat="tournaments"]', "—");
}

/* ==========================================================================
   EVENTOS
   ========================================================================== */

function bindEvents() {
  $$("[data-legacy-open]").forEach(button => {
    button.addEventListener("click", () => {
      openSection(button.dataset.legacyOpen);
    });
  });

  $("[data-legacy-back]")?.addEventListener("click", closeSection);

  getDetail()?.addEventListener("click", event => {
    if (event.target === getDetail()) closeSection();
  });

  document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      closeSection();
    }
  });
}

/* ==========================================================================
   INICIO
   ========================================================================== */

function init() {
  if (document.body.dataset.page !== "recaps") return;

  initTheme();
  renderOverview();
  bindEvents();

  console.info("[Trivias Wrestling] Legacy inicializado.");
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init, { once: true });
} else {
  init();
}

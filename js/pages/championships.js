/* =========================================================================
   TRIVIAS WRESTLING — CHAMPIONSHIPS
   Catálogo, filtros, ficha, diseños y reinados.
   Soporte para campeonatos individuales, parejas y tríos.
   ========================================================================= */

import { wrestlers } from "../luchadores.js";
import { players } from "../../data/jugadores.js";

const DATA_PATH = "data/campeonatos/";
const THEME_KEY = "tw-teams-theme";

/* =========================================================================
   ORDEN Y ARCHIVOS
   ========================================================================= */

const CHAMPIONSHIP_ORDER = [
  { id: "undisputed-wwe-championship", group: "world", order: 1 },
  { id: "WHC", group: "world", order: 2 },
  { id: "CROWN-JEWEL-ID", group: "world", order: 3 },
  { id: "WTT-championship", group: "tag", order: 4 },
  { id: "intercontinental-championship", group: "midcard", order: 5 },
  { id: "USA-championship", group: "midcard", order: 6 },
  { id: "NXT-championship", group: "other", order: 7 },
  { id: "AAA-ID", group: "other", order: 8 },
  { id: "SPEED-ID", group: "other", order: 9 }
];

const CHAMPIONSHIP_FILES = [
  "NXT-championship.json",
  "USA-championship.json",
  "World-tag-championship.json",
  "intercontinental.json",
  "undisputed-wwe.json",
  "world-heavyweight.json",
  "AAA-megacampeonato.json",
  "speed.json"
];

/*
   MISMAS FUENTES QUE js/pages/events.js.
   Es importante conservar las rutas exactas porque events.html
   utiliza source para identificar correctamente cada evento.
*/

const EVENT_SOURCES = [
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

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

/* =========================================================================
   ESTADO
   ========================================================================= */

const state = {
  championships: [],
  events: [],
  eventsById: new Map(),
  eventsByName: new Map(),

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

/* =========================================================================
   UTILIDADES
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

function hasContent(value) {
  if (Array.isArray(value)) return value.some(hasContent);

  if (value && typeof value === "object") {
    return Object.values(value).some(hasContent);
  }

  return value !== null &&
    value !== undefined &&
    String(value).trim() !== "";
}

function parseDate(value) {
  if (!value) return null;

  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }

  const text = String(value).trim();

  let match = text.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);

  if (match) {
    const date = new Date(+match[3], +match[2] - 1, +match[1]);

    return date.getDate() === +match[1] &&
      date.getMonth() === +match[2] - 1 &&
      date.getFullYear() === +match[3] ? date : null;
  }

  match = text.match(/^(\d{4})-(\d{2})-(\d{2})$/);

  if (match) {
    const date = new Date(+match[1], +match[2] - 1, +match[3]);

    return date.getDate() === +match[3] &&
      date.getMonth() === +match[2] - 1 &&
      date.getFullYear() === +match[1] ? date : null;
  }

  return null;
}

function formatDate(value) {
  const date = parseDate(value);

  if (!date) {
    return value ? String(value) : "FECHA NO INDICADA";
  }

  return new Intl.DateTimeFormat("es-AR", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  }).format(date);
}

function daysBetween(start, end) {
  const first = parseDate(start);
  const last = end ? parseDate(end) : new Date();

  if (!first || (end && !last)) return null;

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

function dateStart(item) {
  return item?.startDate ?? item?.startdate ?? "";
}

function dateEnd(item) {
  return item?.endDate ?? item?.enddate ?? null;
}

function previousDay(value) {
  const date = parseDate(value);

  if (!date) return null;

  date.setDate(date.getDate() - 1);

  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");

  return `${day}/${month}/${date.getFullYear()}`;
}

/* =========================================================================
   CATEGORÍAS
   ========================================================================= */

function categoryOf(data) {
  const configured = CHAMPIONSHIP_ORDER.find(
    item => item.id === data.id
  );

  if (configured) return configured.group;

  const explicit = normalize(data.category || data.type || "");

  if (["world", "mundial", "world title"].includes(explicit)) {
    return "world";
  }

  if (["midcard", "secundario", "secondary"].includes(explicit)) {
    return "midcard";
  }

  if (["tag", "parejas", "tag team", "teams"].includes(explicit)) {
    return "tag";
  }

  if (["other", "especial"].includes(explicit)) {
    return "other";
  }

  const name = normalize(data.name || "");

  if (
    name.includes("tag team") ||
    name.includes("tag championship") ||
    name.includes("tag title")
  ) {
    return "tag";
  }

  if ([
    "intercontinental",
    "united states",
    "north american",
    "speed championship",
    "television championship",
    "cruiserweight"
  ].some(term => name.includes(term))) {
    return "midcard";
  }

  if ([
    "world championship",
    "world heavyweight",
    "wwe championship",
    "universal championship",
    "megacampeonato"
  ].some(term => name.includes(term))) {
    return "world";
  }

  return "other";
}

/* =========================================================================
   NORMALIZACIÓN DE REINADOS
   ========================================================================= */

function normalizeReigns(reigns) {
  const result = (Array.isArray(reigns) ? reigns : [])
    .filter(reign =>
      reign &&
      typeof reign === "object" &&
      [
        reign.champion,
        reign.champions,
        reign.team,
        reign.startDate,
        reign.startdate,
        reign.endDate,
        reign.enddate,
        reign.event,
        reign.image,
        reign.images,
        reign.description,
        reign.notes
      ].some(hasContent)
    )
    .map(reign => ({
      ...reign,
      startDate: dateStart(reign),
      endDate: dateEnd(reign)
    }));

  const chronological = [...result].sort((a, b) =>
    (parseDate(a.startDate)?.getTime() || 0) -
    (parseDate(b.startDate)?.getTime() || 0)
  );

  chronological.forEach((reign, index) => {
    const explicitlyHasEnd =
      Object.prototype.hasOwnProperty.call(reign, "endDate") &&
      reign.endDate !== undefined;

    if (explicitlyHasEnd) return;

    const next = chronological[index + 1];

    if (next?.startDate) {
      reign.endDate = previousDay(next.startDate);
    }
  });

  return result;
}

function normalizeChampionship(data) {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return null;
  }

  const id = String(data.id || "").trim();
  const name = String(data.name || "").trim();

  if (!id || !name) return null;

  const timeline = (
    Array.isArray(data.timeline) ? data.timeline : []
  ).filter(design =>
    design &&
    typeof design === "object" &&
    [
      design.name,
      design.from,
      design.to,
      design.image
    ].some(hasContent)
  );

  return {
    ...data,
    id,
    name,
    status: String(data.status || ""),
    category: categoryOf(data),
    promotion: String(data.promotion || data.brand || ""),
    reigns: normalizeReigns(data.reigns),
    timeline
  };
}

function findChampionship(identifier) {
  const key = normalize(identifier);

  if (!key) return null;

  return state.championships.find(item =>
    [
      item.id,
      item.name,
      ...(item.timeline || []).map(design => design.name)
    ].some(name => normalize(name) === key)
  ) || null;
}

/* =========================================================================
   CARGA DE DATOS
   ========================================================================= */

async function readJSON(path) {
  const response = await fetch(path, {
    cache: "no-cache"
  });

  if (!response.ok) {
    throw new Error(`${path}: HTTP ${response.status}`);
  }

  return response.json();
}

async function loadChampionships() {
  const results = await Promise.allSettled(
    CHAMPIONSHIP_FILES.map(file =>
      readJSON(`${DATA_PATH}${file}`)
    )
  );

  const loaded = [];

  results.forEach((result, index) => {
    if (result.status !== "fulfilled") {
      console.warn(
        `[Championships] Se omitió ${CHAMPIONSHIP_FILES[index]}.`,
        result.reason
      );

      return;
    }

    const item = normalizeChampionship(result.value);

    if (!item) {
      console.warn(
        `[Championships] JSON sin ID o nombre: ${CHAMPIONSHIP_FILES[index]}`
      );

      return;
    }

    loaded.push(item);
  });

  state.championships = loaded.sort((a, b) => {
    const orderA = CHAMPIONSHIP_ORDER.find(
      item => item.id === a.id
    )?.order ?? Infinity;

    const orderB = CHAMPIONSHIP_ORDER.find(
      item => item.id === b.id
    )?.order ?? Infinity;

    if (orderA !== orderB) return orderA - orderB;

    return a.name.localeCompare(b.name, "es");
  });
}

/* =========================================================================
   EVENTOS
   ========================================================================= */

/*
   Replica la lectura de eventos de events.js.

   Cada evento conserva:
   - id
   - name
   - date
   - brand
   - category
   - source

   source es fundamental para abrir el evento correcto.
*/

function recordsFromEventData(data, source) {
  if (!data || typeof data !== "object") return [];

  if (data.shows && typeof data.shows === "object") {
    return Object.entries(data.shows).map(([id, item]) => ({
      ...item,
      id: item.id || id
    }));
  }

  if (Array.isArray(data.events)) {
    return data.events.map((item, index) => ({
      ...item,
      id: item.id || `${source.key}-${index + 1}`
    }));
  }

  if (Array.isArray(data)) {
    return data.map((item, index) => ({
      ...item,
      id: item.id || `${source.key}-${index + 1}`
    }));
  }

  return Object.entries(data)
    .filter(([key, item]) =>
      !["year", "season", "metadata", "config"].includes(key) &&
      item &&
      typeof item === "object" &&
      !Array.isArray(item)
    )
    .map(([id, item]) => ({
      ...item,
      id: item.id || id
    }));
}

async function loadEventSource(source) {
  try {
    const data = await readJSON(source.path);

    return recordsFromEventData(data, source).map(item => ({
      ...item,

      id: String(item.id || ""),

      name: item.name ||
        item.title ||
        item.id ||
        "EVENTO SIN NOMBRE",

      date: item.date || item.startDate || "",

      image: item.image || item.logo || "",

      brand: item.brand || item.promotion || source.brand,

      type: item.type || source.type,

      category: source.key,

      source: source.path,

      road: item.road || "",

      saga: item.saga || item.series || item.road || "",

      matches: Array.isArray(item.matches)
        ? item.matches
        : []
    }));
  } catch (error) {
    console.warn(
      `[Championships] No se pudo cargar ${source.path}.`,
      error
    );

    return [];
  }
}

async function loadEvents() {
  const loaded = await Promise.all(
    EVENT_SOURCES.map(loadEventSource)
  );

  const unique = new Map();

  loaded.flat().forEach(event => {
    if (!event.id) return;

    unique.set(
      `${event.source}:${event.id}`,
      event
    );
  });

  state.events = [...unique.values()];

  state.eventsById.clear();
  state.eventsByName.clear();

  state.events.forEach(event => {
    const id = String(event.id);

    if (!state.eventsById.has(id)) {
      state.eventsById.set(id, []);
    }

    state.eventsById.get(id).push(event);

    const names = [
      event.name,
      event.title,
      event.id
    ].filter(Boolean);

    names.forEach(name => {
      const key = normalize(name);

      if (!key) return;

      if (!state.eventsByName.has(key)) {
        state.eventsByName.set(key, []);
      }

      state.eventsByName.get(key).push(event);
    });
  });

  console.info(
    `[Championships] ${state.events.length} eventos disponibles para los reinados.`
  );
}

/*
   Encuentra el evento asociado al reinado.

   Admite:
   event: "WrestleMania 39"

   event: "identificador-del-evento"

   event: {
     id: "identificador-del-evento",
     source: "data/events/PLE.json"
   }
*/

function eventForReign(reign) {
  const value = reign?.event;

  if (!hasContent(value)) return null;

  if (typeof value === "object" && value) {
    const id = value.id ? String(value.id) : "";

    const source = value.source ||
      value.path ||
      value.file ||
      "";

    if (id) {
      const matches = state.eventsById.get(id) || [];

      if (source) {
        const exact = matches.find(
          event => event.source === source
        );

        if (exact) return exact;
      }

      if (matches.length === 1) {
        return matches[0];
      }
    }

    const name = value.title || value.name;

    if (name) {
      const matches = state.eventsByName.get(normalize(name)) || [];

      if (source) {
        return matches.find(
          event => event.source === source
        ) || null;
      }

      return matches.length === 1 ? matches[0] : null;
    }

    return null;
  }

  const key = String(value).trim();

  if (!key) return null;

  const byId = state.eventsById.get(key) || [];

  if (byId.length === 1) {
    return byId[0];
  }

  const byName = state.eventsByName.get(normalize(key)) || [];

  if (byName.length === 1) {
    return byName[0];
  }

  return null;
}

function eventNameForReign(reign) {
  const event = eventForReign(reign);

  if (event) {
    return String(
      event.name ||
      event.title ||
      event.id ||
      ""
    );
  }

  if (typeof reign?.event === "object" && reign.event) {
    return String(
      reign.event.title ||
      reign.event.name ||
      reign.event.id ||
      ""
    );
  }

  return String(reign?.event || "").trim();
}

function eventAccent(event) {
  const name = normalize(event?.name || event?.title || "");
  const brand = normalize(event?.brand || event?.category || "");

  if (name.includes("wrestlemania")) return "#d8b65d";
  if (name.includes("royal rumble")) return "#d8b65d";
  if (name.includes("money in the bank")) return "#d8b65d";
  if (name.includes("crown jewel")) return "#d8b65d";

  if (name.includes("summer slam") || name.includes("summerslam")) {
    return "#d69b55";
  }

  if (name.includes("survivor series")) return "#b94b4b";
  if (name.includes("elimination chamber")) return "#9ba9bb";
  if (name.includes("backlash")) return "#d47743";
  if (name.includes("night of champions")) return "#c5a75b";
  if (name.includes("clash")) return "#9ba9bb";

  if (brand.includes("raw")) return "#c94b4b";
  if (brand.includes("smackdown")) return "#638fc7";
  if (brand.includes("nxt")) return "#a9a9a9";
  if (brand.includes("aaa")) return "#d2b45e";

  return "#b9a36a";
}

/*
   NAVEGACIÓN REAL A EVENTS.HTML

   events.js recibe:
   ?event=ID&source=RUTA

   No se utiliza event.html ni un ID aislado.
*/

function eventMarkup(reign) {
  const label = eventNameForReign(reign);

  if (!label) return "";

  const event = eventForReign(reign);

  if (!event?.id || !event?.source) {
    return `
      <div class="tw-reign-event-link is-unavailable">
        <span class="tw-reign-event-link__eyebrow">EVENTO</span>
        <span class="tw-reign-event-link__name">${safe(label)}</span>
      </div>`;
  }

  const accent = eventAccent(event);

  const params = new URLSearchParams({
    event: event.id,
    source: event.source
  });

  const href = `events.html?${params.toString()}`;

  return `
    <a
      class="tw-reign-event-link"
      href="${safe(href)}"
      style="--reign-event-accent:${safe(accent)}"
      aria-label="Ver evento ${safe(label)}"
    >
      <span class="tw-reign-event-link__eyebrow">GANADO EN</span>

      <span class="tw-reign-event-link__name">
        ${safe(label)}
      </span>

      <span class="tw-reign-event-link__arrow" aria-hidden="true">↗</span>
    </a>`;
}

/* =========================================================================
   LUCHADORES E INTÉRPRETES
   ========================================================================= */

function findWrestler(identifier) {
  const key = normalize(identifier);

  if (!key) return null;

  return allWrestlers.find(w =>
    [w.id, w.name].some(value => normalize(value) === key)
  ) || null;
}

function wrestlerImage(identifier, dateValue) {
  const wrestler = findWrestler(identifier);

  if (!wrestler) return "";

  const timeline = Array.isArray(wrestler.timeline)
    ? wrestler.timeline
    : [];

  const target = parseDate(dateValue);

  if (target) {
    const match = timeline.find(item => {
      const from = parseDate(item.from);
      const to = parseDate(item.to);

      return item.image &&
        from &&
        from <= target &&
        (!to || to >= target);
    });

    if (match) return match.image;
  }

  const current = [...timeline]
    .reverse()
    .find(item => item && item.to == null && item.image);

  return current?.image ||
    [...timeline].reverse().find(item => item?.image)?.image ||
    "";
}

/*
   Busca el intérprete mediante el ID real del luchador.

   Comprueba también la vigencia histórica de la relación.
*/

function interpreterFor(identifier, dateValue) {
  const wrestler = findWrestler(identifier);

  const key = normalize(wrestler?.id || identifier);

  if (!key) return null;

  const target = parseDate(dateValue);

  for (const player of allPlayers) {
    const assignments = Array.isArray(player.wrestlers)
      ? player.wrestlers
      : [];

    const assignment = assignments.find(item => {
      if (typeof item === "string") {
        return normalize(item) === key;
      }

      if (!item || typeof item !== "object") return false;

      const matches = [
        item.id,
        item.name
      ].some(value => normalize(value) === key);

      if (!matches) return false;

      if (!target) return true;

      const from = parseDate(item.from);
      const to = parseDate(item.to);

      return (!from || from <= target) &&
        (!to || to >= target);
    });

    if (assignment) {
      return {
        name: String(player.name || player.id || ""),
        country: String(player.country || "")
      };
    }
  }

  return null;
}

/* =========================================================================
   CAMPEONES Y REINADOS
   ========================================================================= */

/*
   champion:
   - "Jon Moxley"
   - ["Bryan Danielson", "Jon Moxley"]
   - [{ id: "id-luchador" }]

   team:
   - Nombre del equipo o agrupación.

   images:
   - Una imagen por integrante.
   - El índice coincide con champion[index].

   image:
   - Compatibilidad con reinados individuales anteriores.
*/

function championNames(reign) {
  if (!reign) return [];

  const value = reign.champion ?? reign.champions ?? "";

  if (Array.isArray(value)) {
    return value.map(item => {
      if (item && typeof item === "object") {
        return String(item.name || item.id || "").trim();
      }

      return String(item || "").trim();
    }).filter(Boolean);
  }

  if (value && typeof value === "object") {
    const name = String(value.name || value.id || "").trim();

    return name ? [name] : [];
  }

  return String(value)
    .split(/\s*&\s*|\s*,\s*|\s*\+\s*/)
    .map(name => name.trim())
    .filter(Boolean);
}

function championName(reign) {
  return championNames(reign).join(" & ");
}

function teamName(reign) {
  const team = reign?.team;

  if (typeof team === "object" && team) {
    return String(team.name || team.id || "").trim();
  }

  return String(team || "").trim();
}

function isVacant(reign) {
  const names = championNames(reign);

  return names.length === 1 &&
    normalize(names[0]) === "vacante";
}

function isCurrentReign(reign) {
  return Boolean(
    championNames(reign).length &&
    reign.endDate == null &&
    !isVacant(reign)
  );
}

function getReigns(championship) {
  return [...championship.reigns].sort((a, b) => {
    const numberA = Number(a.reignNumber);
    const numberB = Number(b.reignNumber);

    if (
      Number.isFinite(numberA) &&
      Number.isFinite(numberB) &&
      numberA !== numberB
    ) {
      return numberB - numberA;
    }

    return (
      (parseDate(b.startDate)?.getTime() || 0) -
      (parseDate(a.startDate)?.getTime() || 0)
    );
  });
}

function currentReign(championship) {
  return getReigns(championship).find(isCurrentReign) || null;
}

/* =========================================================================
   IMÁGENES DE LOS REINADOS
   ========================================================================= */

function imagesForReign(reign) {
  const names = championNames(reign);

  const explicitImages = Array.isArray(reign.images)
    ? reign.images
    : [];

  return names.map((name, index) => {
    const explicit = String(explicitImages[index] || "").trim();

    if (explicit) return explicit;

    if (names.length === 1 && reign.image) {
      return String(reign.image).trim();
    }

    return wrestlerImage(name, reign.startDate);
  });
}

function imageForReign(reign) {
  return imagesForReign(reign)[0] || "";
}

function designImage(championship) {
  const designs = championship.timeline;

  const current = [...designs]
    .reverse()
    .find(item => item.to == null && item.image);

  return current?.image ||
    [...designs].reverse().find(item => item.image)?.image ||
    "";
}

function statusLabel(championship) {
  const status = normalize(championship.status);

  return ["inactivo", "inactive"].includes(status)
    ? "INACTIVO"
    : "ACTIVO";
}

/* =========================================================================
   IMÁGENES HTML
   ========================================================================= */

function imageMarkup(src, alt, className = "") {
  if (!src) return "";

  return `
    <img
      class="${safe(className)}"
      src="${safe(src)}"
      alt="${safe(alt)}"
      loading="lazy"
    >`;
}

function bindImageFallback(root) {
  $$("img", root).forEach(img => {
    img.addEventListener("error", () => {
      img.classList.add("is-broken");
      img.alt = "Imagen no disponible";
    }, { once: true });
  });
}

/* =========================================================================
   RENDERS DE CAMPEONES
   ========================================================================= */

/*
   Cada integrante tiene:
   - Su propio render.
   - Su propio nombre.
   - Su propio intérprete.
   - Su propia imagen histórica.
*/

function championPortraitsMarkup(reign, className = "") {
  const names = championNames(reign);
  const images = imagesForReign(reign);

  if (!names.length) return "";

  return `
    <div class="tw-champion-portraits ${safe(className)}">

      ${names.map((name, index) => {
        const image = images[index] || "";
        const interpreter = interpreterFor(name, reign.startDate);

        return `
          <div class="tw-champion-portrait">

            <div class="tw-champion-portrait__image">
              ${
                image
                  ? imageMarkup(image, name)
                  : `<span class="tw-champion-portrait__fallback">${safe(name)}</span>`
              }
            </div>

            <div class="tw-champion-portrait__info">

              <strong>${safe(name)}</strong>

              ${
                interpreter
                  ? `<span>INTÉRPRETE: ${safe(interpreter.name)}${
                      interpreter.country
                        ? ` · ${safe(interpreter.country)}`
                        : ""
                    }</span>`
                  : ""
              }

            </div>
          </div>`;
      }).join("")}

    </div>`;
}

/*
   INTÉRPRETES DEL REINADO.

   Esta es la línea que se había perdido del diseño anterior.

   Se coloca inmediatamente debajo del nombre del campeón
   y antes del enlace al evento.

   En parejas y tríos muestra la relación de cada integrante.
*/

function reignInterpretersMarkup(reign) {
  const names = championNames(reign);

  if (!names.length || isVacant(reign)) return "";

  const interpreters = names
    .map(name => ({
      wrestler: name,
      interpreter: interpreterFor(name, reign.startDate)
    }))
    .filter(item => item.interpreter);

  if (!interpreters.length) return "";

  const content = interpreters.map(item => {
    const name = item.interpreter.name;
    const country = item.interpreter.country;

    return `
      <span class="tw-reign-interpreter__item">
        ${safe(item.wrestler)}:
        <strong>${safe(name)}</strong>
        ${
          country
            ? `<span> · ${safe(country)}</span>`
            : ""
        }
      </span>`;
  }).join('<span class="tw-reign-interpreter__separator"> / </span>');

  return `
    <div class="tw-reign-interpreter">
      ${content}
    </div>`;
}

/* =========================================================================
   CATÁLOGO Y FILTROS
   ========================================================================= */

function filteredChampionships() {
  return state.championships.filter(item => {
    const text = normalize([
      item.name,
      item.id,
      item.promotion,

      ...item.reigns.flatMap(reign => [
        ...championNames(reign),
        teamName(reign)
      ])
    ].join(" "));

    const searchOK = text.includes(normalize(state.search));

    const status = normalize(item.status);

    const statusOK = state.status === "all" ||
      (
        state.status === "Activo" &&
        ["activo", "active"].includes(status)
      ) ||
      (
        state.status === "Inactivo" &&
        ["inactivo", "inactive"].includes(status)
      );

    return searchOK &&
      statusOK &&
      (state.category === "all" || item.category === state.category);
  });
}

function cardMarkup(championship, featured = false) {
  const reign = currentReign(championship);
  const first = getReigns(championship)[0];

  const currentName = reign
    ? (teamName(reign) || championName(reign))
    : (first && isVacant(first) ? "VACANTE" : "SIN REGISTRAR");

  const image = designImage(championship);
  const count = championship.reigns.length;

  return `
    <button
      class="tw-champ-card ${featured ? "tw-champ-card--featured" : ""}"
      type="button"
      data-open-champ="${safe(championship.id)}"
      aria-label="Abrir ${safe(championship.name)}"
    >

      <span class="tw-champ-card__visual">
        ${
          image
            ? imageMarkup(image, championship.name, "tw-champ-card__image")
            : `<span class="tw-champ-card__fallback">${safe(championship.name)}</span>`
        }
      </span>

      <span class="tw-champ-card__footer">

        <span class="tw-champ-card__caption">

          <span class="tw-champ-card__name">
            ${safe(championship.name)}
          </span>

          <span class="tw-champ-card__meta">
            ${safe(statusLabel(championship))} ·
            ${count} REINADOS ·
            ${safe(currentName)}
          </span>

        </span>

        <span class="tw-champ-card__arrow" aria-hidden="true">›</span>

      </span>
    </button>`;
}

function renderCatalog() {
  const params = new URLSearchParams(location.search);

  const requested = params.get("id") || params.get("name");

  if (requested) {
    const championship = findChampionship(requested);

    if (championship) {
      openDetail(championship.id);
    }
  }

  const results = filteredChampionships();

  const featuredRoot = $("[data-champ-featured]");
  const grid = $("[data-champ-grid]");
  const count = $("[data-champ-count]");
  const empty = $("[data-champ-empty]");

  if (featuredRoot) {
    featuredRoot.innerHTML = "";
  }

  if (grid) {
    grid.innerHTML = results
      .map(item => cardMarkup(item))
      .join("");

    bindImageFallback(grid);
  }

  if (count) {
    count.textContent =
      `${results.length} CAMPEONATO${results.length === 1 ? "" : "S"} · ` +
      `${state.championships.length} EN ARCHIVO`;
  }

  if (empty) {
    empty.hidden = results.length !== 0;
  }
}

/* =========================================================================
   FICHA — CAMPEÓN ACTUAL
   ========================================================================= */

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

  const names = championNames(reign);
  const team = teamName(reign);

  root.innerHTML = `
    ${championPortraitsMarkup(
      reign,
      "tw-champion-portraits--current"
    )}

    <div class="tw-current-champion-info">

      ${
        team
          ? `<strong>${safe(team)}</strong>`
          : ""
      }

      <span>
        ${
          names.length > 1
            ? "CAMPEONES ACTUALES"
            : "CAMPEÓN ACTUAL"
        }
      </span>

      ${
        reign.startDate
          ? `<span>DESDE ${safe(formatDate(reign.startDate))}</span>`
          : ""
      }

    </div>`;

  bindImageFallback(root);
}

/* =========================================================================
   FICHA — DISEÑOS DEL CAMPEONATO
   ========================================================================= */

function renderDesigns(championship) {
  const root = $("[data-detail-designs]");
  const section = $("[data-design-section]");

  const designs = [...championship.timeline].sort((a, b) =>
    (parseDate(a.from)?.getTime() || 0) -
    (parseDate(b.from)?.getTime() || 0)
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
        ${imageMarkup(
          design.image,
          design.name || `Diseño ${index + 1}`
        )}
      </div>

      <div class="tw-champ-design-info">

        <strong>
          ${safe(design.name || `DISEÑO ${index + 1}`)}
        </strong>

        <span>
          ${
            design.from
              ? safe(formatDate(design.from))
              : "FECHA NO INDICADA"
          }
          —
          ${
            design.to
              ? safe(formatDate(design.to))
              : "ACTUALIDAD"
          }
        </span>

      </div>

    </article>
  `).join("");

  bindImageFallback(root);
}

/* =========================================================================
   FICHA — REINADOS
   ========================================================================= */

function reignMarkup(reign) {
  const names = championNames(reign);
  const team = teamName(reign);

  const name = names.join(" & ") || "SIN REGISTRAR";

  const days = daysBetween(
    reign.startDate,
    reign.endDate
  );

  const current = isCurrentReign(reign);
  const vacant = isVacant(reign);

  const details = [
    reign.startDate
      ? ["WON DATE", formatDate(reign.startDate)]
      : null,

    reign.endDate
      ? ["END DATE", formatDate(reign.endDate)]
      : (current ? ["ESTADO", "REINADO ACTUAL"] : null),

    hasContent(reign.description)
      ? ["DESCRIPCIÓN", reign.description]
      : null,

    hasContent(reign.notes)
      ? ["NOTAS", reign.notes]
      : null,

    vacant
      ? ["ESTADO", "VACANTE"]
      : null

  ].filter(Boolean);

  return `
    <article class="tw-reign-ticket">

      <div class="tw-reign-ticket__image">

        ${championPortraitsMarkup(
          reign,
          "tw-champion-portraits--ticket"
        )}

      </div>

      <div class="tw-reign-ticket__content">

        <div class="tw-reign-ticket__top">

          <span class="tw-reign-number">
            REINADO #${safe(reign.reignNumber ?? "—")}
          </span>

          <span class="tw-reign-days">
            ${
              days !== null
                ? `${days} DÍAS`
                : "DURACIÓN NO REGISTRADA"
            }
            ${current ? " · EN CURSO" : ""}
          </span>

        </div>

        ${
          team
            ? `
              <h4 class="tw-reign-champion">
                ${safe(team)}
              </h4>

              <span class="tw-reign-team-members">
                ${safe(name)}
              </span>
            `
            : `
              <h4 class="tw-reign-champion">
                ${safe(name)}
              </h4>
            `
        }

        <!-- INTÉRPRETE RESTAURADO -->
        ${reignInterpretersMarkup(reign)}

        <!-- EVENTO CONECTADO A EVENTS.HTML -->
        ${eventMarkup(reign)}

        <div class="tw-reign-details">

          ${details.map(([label, value]) => `
            <div class="tw-reign-detail">

              <span>${safe(label)}</span>

              <strong>${safe(value)}</strong>

            </div>
          `).join("")}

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

    </article>`;
}

function renderReigns(championship) {
  const root = $("[data-detail-reigns]");
  const section = $("[data-reigns-section]");
  const empty = $("[data-detail-reigns-empty]");

  const reigns = getReigns(championship);

  root.innerHTML = reigns
    .map(reignMarkup)
    .join("");

  section.hidden = false;

  if (empty) {
    empty.hidden = reigns.length !== 0;
  }

  const total = $("[data-detail-total]");

  if (total) {
    total.textContent =
      `${reigns.length} REINADO${reigns.length === 1 ? "" : "S"}`;
  }

  bindImageFallback(root);
}

/* =========================================================================
   ABRIR Y CERRAR FICHA
   ========================================================================= */

function openDetail(identifier) {
  const championship = findChampionship(identifier);

  if (!championship) return;

  const detail = $("[data-champ-detail]");
  const panel = $(".tw-champ-detail-panel", detail);

  state.lastFocus = document.activeElement;

  $("[data-detail-title]").textContent = championship.name;

  $("[data-detail-category]").textContent =
    CATEGORY_LABELS[championship.category] || "CAMPEONATO";

  $("[data-detail-status]").textContent =
    statusLabel(championship);

  $("[data-detail-brand]").textContent =
    championship.promotion;

  $("[data-detail-reign-count]").textContent =
    `${championship.reigns.length} REINADOS`;

  const belt = $("[data-detail-belt]");
  const beltImage = designImage(championship);

  belt.innerHTML = beltImage
    ? imageMarkup(beltImage, championship.name)
    : "";

  renderCurrent(championship);
  renderDesigns(championship);
  renderReigns(championship);

  detail.classList.add("is-open");

  detail.setAttribute("aria-hidden", "false");

  detail.inert = false;

  document.body.classList.add("tw-champ-detail-open");

  $("[data-detail-scroll]").scrollTop = 0;

  bindImageFallback(belt);

  window.setTimeout(() => {
    panel.focus({ preventScroll: true });
  }, 380);
}

function closeDetail() {
  const detail = $("[data-champ-detail]");

  if (!detail.classList.contains("is-open")) return;

  detail.classList.remove("is-open");

  detail.setAttribute("aria-hidden", "true");

  detail.inert = true;

  document.body.classList.remove("tw-champ-detail-open");

  if (state.lastFocus?.isConnected) {
    state.lastFocus.focus();
  }
}

/* =========================================================================
   TEMA CLARO / OSCURO
   ========================================================================= */

function applyTheme(theme) {
  state.theme = theme === "light" ? "light" : "dark";

  const dark = state.theme === "dark";

  document.documentElement.dataset.championshipsTheme =
    state.theme;

  try {
    localStorage.setItem(THEME_KEY, state.theme);
  } catch (_) {}

  const main = $("[data-theme-toggle]");
  const detail = $("[data-detail-theme]");

  if (main) {
    main.setAttribute(
      "aria-label",
      dark ? "Cambiar a modo claro" : "Cambiar a modo oscuro"
    );

    $("[data-theme-icon]", main).textContent =
      dark ? "☼" : "☾";

    $("[data-theme-label]", main).textContent =
      dark ? "CLARO" : "OSCURO";
  }

  if (detail) {
    detail.textContent = dark ? "☼" : "☾";

    detail.setAttribute(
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
    applyTheme(
      state.theme === "dark" ? "light" : "dark"
    );
  };

  const main = $("[data-theme-toggle]");
  const detail = $("[data-detail-theme]");

  if (main) main.addEventListener("click", toggle);
  if (detail) detail.addEventListener("click", toggle);
}

/* =========================================================================
   FILTROS
   ========================================================================= */

function bindFilters() {
  const search = $("[data-champ-search]");

  if (search) {
    search.addEventListener("input", event => {
      state.search = event.target.value;

      renderCatalog();
    });
  }

  $$("[data-status-filter]").forEach(button => {
    button.addEventListener("click", () => {
      state.status = button.dataset.statusFilter;

      $$("[data-status-filter]").forEach(item => {
        const active = item === button;

        item.classList.toggle("is-active", active);

        item.setAttribute(
          "aria-pressed",
          String(active)
        );
      });

      renderCatalog();
    });
  });

  $$("[data-category-filter]").forEach(button => {
    button.addEventListener("click", () => {
      state.category = button.dataset.categoryFilter;

      $$("[data-category-filter]").forEach(item => {
        const active = item === button;

        item.classList.toggle("is-active", active);

        item.setAttribute(
          "aria-pressed",
          String(active)
        );
      });

      renderCatalog();
    });
  });
}

/* =========================================================================
   EVENTOS DE INTERACCIÓN
   ========================================================================= */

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

      if (!ticket) return;

      const expanded = ticket.classList.toggle("is-expanded");

      expand.setAttribute(
        "aria-expanded",
        String(expanded)
      );

      $("span:first-child", expand).textContent =
        expanded
          ? "OCULTAR DETALLES"
          : "VER DETALLES DEL REINADO";

      return;
    }
  });

  const back = $("[data-detail-back]");

  if (back) {
    back.addEventListener("click", closeDetail);
  }

  document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      closeDetail();
    }
  });

  const detail = $("[data-champ-detail]");

  if (detail) {
    detail.addEventListener("click", event => {
      if (event.target === detail) {
        closeDetail();
      }
    });
  }
}

/* =========================================================================
   INICIO
   ========================================================================= */

async function init() {
  if (document.body.dataset.page !== "championships") {
    return;
  }

  initTheme();

  bindFilters();

  bindDetailEvents();

  try {
    await Promise.all([
      loadChampionships(),
      loadEvents()
    ]);

    renderCatalog();

    console.info(
      `[Trivias Wrestling] ${state.championships.length} campeonatos cargados.`
    );

  } catch (error) {
    console.error("[Championships]", error);

    const grid = $("[data-champ-grid]");

    if (grid) {
      grid.innerHTML = `
        <p class="tw-championships-loading">
          NO SE PUDIERON CARGAR LOS CAMPEONATOS.
          REVISÁ LOS ARCHIVOS JSON.
        </p>`;
    }
  }
}

if (document.readyState === "loading") {
  document.addEventListener(
    "DOMContentLoaded",
    init,
    { once: true }
  );
} else {
  init();
}

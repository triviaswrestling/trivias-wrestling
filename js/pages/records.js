
import { wrestlers } from "../luchadores.js";
import { teams } from "../equipos.js";
import { players } from "../../data/jugadores.js";

const $ = (s, p = document) => p.querySelector(s);
const $$ = (s, p = document) => [...p.querySelectorAll(s)];

const root = $("[data-records-root]");
const detail = $("[data-record-detail]");

if (!root || !detail) {
  throw new Error("[Records] No se encontró la estructura HTML necesaria.");
}

const FALLBACK = "images/renders/Vacante.webp";
const PAGE_SIZE = 24;

const EVENT_SOURCES = [
  { path: "data/events/PLE.json", brand: "WWE", type: "PLE" },
  { path: "data/events/lives.json", brand: "WWE", type: "LIVE EVENT" },
  { path: "data/events/speciales.json", brand: "WWE", type: "ESPECIAL" },
  { path: "data/events/takeovers.json", brand: "NXT", type: "TAKEOVER" },
  { path: "data/weekly/raw.json", brand: "RAW", type: "WEEKLY SHOW" },
  { path: "data/weekly/smackdown.json", brand: "SMACKDOWN", type: "WEEKLY SHOW" },
  { path: "data/weekly/nxt.json", brand: "NXT", type: "WEEKLY SHOW" },
  { path: "data/weekly/AAA.json", brand: "AAA", type: "WEEKLY SHOW" },
  { path: "data/weekly/speed.json", brand: "SPEED", type: "WEEKLY SHOW" },
  { path: "data/outsiders/AEW.json", brand: "AEW", type: "EVENT" },
  { path: "data/outsiders/TNA.json", brand: "TNA", type: "EVENT" }
];

const TITLE_FILES = [
  "data/campeonatos/NXT-championship.json",
  "data/campeonatos/USA-championship.json",
  "data/campeonatos/World-tag-championship.json",
  "data/campeonatos/intercontinental.json",
  "data/campeonatos/undisputed-wwe.json",
  "data/campeonatos/world-heavyweight.json"
];

const norm = value => String(value ?? "")
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .toLowerCase()
  .replace(/[^a-z0-9]/g, "");

const esc = value => String(value ?? "").replace(/[&<>"']/g, char => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;"
}[char]));

const state = {
  category: "wrestlers",
  search: "",
  status: "all",
  brand: "all",
  type: "all",
  sort: "name",
  page: 1,
  filtered: [],
  current: null,
  imageIndex: 0,
  imageTimer: null,
  phase: "profile"
};

const records = {
  wrestlers: [],
  players: [],
  teams: [],
  championships: []
};

let events = [];
let championships = [];
let historyMap = new Map();
let reignMap = new Map();
let lastFocus = null;

/* =========================================================
   FECHAS
========================================================= */

function parseDate(value) {
  if (!value) return null;

  const raw = String(value).trim();
  let day, month, year;

  if (/^\d{2}\/\d{2}\/\d{4}$/.test(raw)) {
    [day, month, year] = raw.split("/").map(Number);
  } else if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    [year, month, day] = raw.split("-").map(Number);
  } else {
    const date = new Date(raw);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  const date = new Date(Date.UTC(year, month - 1, day));

  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) return null;

  return date;
}

const stamp = value => parseDate(value)?.getTime() ?? 0;

function dateLabel(value) {
  const date = parseDate(value);

  return date
    ? new Intl.DateTimeFormat("es-AR", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        timeZone: "UTC"
      }).format(date)
    : "—";
}

function inPeriod(date, from, to) {
  const value = stamp(date);
  if (!value) return false;

  const start = from ? stamp(from) : 0;
  const end = to ? stamp(to) : Infinity;

  return value >= start && value <= end;
}

function safeImage(value) {
  return typeof value === "string" && value.trim()
    ? value.trim()
    : FALLBACK;
}

/* =========================================================
   CARGA DE DATOS
========================================================= */

async function loadJSON(path) {
  try {
    const response = await fetch(path, {
      headers: { Accept: "application/json" }
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    return await response.json();
  } catch (error) {
    console.warn(`[Records] No se pudo cargar ${path}`, error);
    return null;
  }
}

function eventList(data, source) {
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
      id: item.id || `${source.path}-${index + 1}`
    }));
  }

  if (Array.isArray(data)) {
    return data.map((item, index) => ({
      ...item,
      id: item.id || `${source.path}-${index + 1}`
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

async function loadDatabase() {
  const [eventResults, titleResults] = await Promise.all([
    Promise.all(EVENT_SOURCES.map(async source => ({
      source,
      data: await loadJSON(source.path)
    }))),
    Promise.all(TITLE_FILES.map(async path => ({
      path,
      data: await loadJSON(path)
    })))
  ]);

  const seen = new Set();

  events = eventResults.flatMap(({ source, data }) =>
    eventList(data, source).map(item => ({
      ...item,
      id: String(item.id || ""),
      name: item.name || item.title || item.id || "EVENTO",
      date: item.date || item.startDate || "",
      image: item.image || item.logo || "",
      brand: item.brand || item.promotion || source.brand,
      type: item.type || source.type,
      road: item.road || "",
      sourcePath: source.path,
      matches: Array.isArray(item.matches) ? item.matches : []
    }))
  ).filter(event => {
    if (!event.id) return false;

    const key = `${event.sourcePath}:${event.id}`;
    if (seen.has(key)) return false;

    seen.add(key);
    return true;
  }).sort((a, b) => stamp(b.date) - stamp(a.date));

  championships = titleResults
    .filter(item => item.data && typeof item.data === "object")
    .map(({ path, data }) => ({
      ...data,
      id: data.id || path.split("/").pop().replace(".json", ""),
      sourcePath: path,
      reigns: Array.isArray(data.reigns) ? data.reigns : [],
      timeline: Array.isArray(data.timeline) ? data.timeline : []
    }));

  console.info(
    `[Records] ${events.length} eventos, ` +
    `${events.reduce((total, event) => total + event.matches.length, 0)} combates, ` +
    `${championships.length} campeonatos cargados.`
  );
}

/* =========================================================
   BUSCADOR DE LUCHADORES
========================================================= */

const wrestlerMap = new Map();
const aliasMap = new Map();

wrestlers.forEach(wrestler => {
  if (!wrestler?.id) return;

  wrestlerMap.set(norm(wrestler.id), wrestler);

  const aliases = [
    wrestler.id,
    wrestler.name,
    wrestler.nickname,
    ...(wrestler.timeline || []).map(item => item.name),
    ...(wrestler.alteregos || []).map(item => item.name)
  ];

  aliases.filter(Boolean).forEach(alias => {
    const key = norm(alias);
    if (key && !aliasMap.has(key)) {
      aliasMap.set(key, wrestler.id);
    }
  });
});

function getWrestler(value) {
  if (value && typeof value === "object") {
    value =
      value.id ??
      value.name ??
      value.wrestler ??
      value.wrestlerId ??
      value.player;
  }

  const key = norm(value);
  if (!key) return null;

  return wrestlerMap.get(key) ||
    wrestlerMap.get(norm(aliasMap.get(key))) ||
    null;
}

const canonical = value => getWrestler(value)?.id || null;

function wrestlerName(value) {
  return getWrestler(value)?.name ||
    String(value || "—");
}

/* =========================================================
   IMÁGENES Y ALTER EGOS
========================================================= */

function allImages(wrestler) {
  if (!wrestler) return [];

  const source = [
    ...(Array.isArray(wrestler.timeline) ? wrestler.timeline : [])
      .map(item => ({ ...item, kind: "timeline" })),

    ...(Array.isArray(wrestler.alteregos) ? wrestler.alteregos : [])
      .map(item => ({ ...item, kind: "alterego" }))
  ];

  const seen = new Set();

  return source
    .filter(item => item?.image && item.image.trim())
    .sort((a, b) => stamp(a.from) - stamp(b.from))
    .filter(item => {
      const key = [
        item.name,
        item.from,
        item.to,
        item.image
      ].join("|");

      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

function currentImageIndex(list) {
  if (!list.length) return 0;

  const now = Date.now();

  let index = list.findIndex(item =>
    (!item.from || stamp(item.from) <= now) &&
    (!item.to || stamp(item.to) >= now)
  );

  if (index < 0) {
    index = list.findIndex(item => item.to === null);
  }

  return index >= 0 ? index : list.length - 1;
}

function currentRender(wrestler) {
  const list = allImages(wrestler);
  return safeImage(list[currentImageIndex(list)]?.image);
}

/* =========================================================
   ESTRUCTURA DE COMBATES
========================================================= */

function readParticipant(item) {
  if (item == null) return null;

  if (typeof item === "string" || typeof item === "number") {
    return String(item);
  }

  return (
    item.id ??
    item.name ??
    item.wrestler ??
    item.wrestlerId ??
    item.player ??
    null
  );
}

function readSide(side) {
  if (!Array.isArray(side)) return [];

  return side
    .map(readParticipant)
    .filter(Boolean);
}

function sidesOf(match) {
  if (!match || typeof match !== "object") return [];

  const keys = Object.keys(match)
    .filter(key =>
      /^side[A-Z]$/i.test(key) &&
      Array.isArray(match[key])
    )
    .sort((a, b) => a.localeCompare(b));

  if (keys.length) {
    return keys
      .map(key => readSide(match[key]))
      .filter(side => side.length);
  }

  if (Array.isArray(match.sides)) {
    return match.sides
      .map(side => readSide(
        Array.isArray(side)
          ? side
          : side.members || side.participants || side.wrestlers || []
      ))
      .filter(side => side.length);
  }

  if (Array.isArray(match.team1) || Array.isArray(match.team2)) {
    return [
      readSide(match.team1 || []),
      readSide(match.team2 || [])
    ].filter(side => side.length);
  }

  if (Array.isArray(match.participants)) {
    const grouped = match.participants.some(item =>
      item &&
      typeof item === "object" &&
      (item.side != null || item.teamId != null)
    );

    if (grouped) {
      const groups = new Map();

      match.participants.forEach(item => {
        const key = String(item.side ?? item.teamId);

        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(readParticipant(item));
      });

      return [...groups.values()]
        .map(side => side.filter(Boolean))
        .filter(side => side.length);
    }

    return match.participants
      .map(item => {
        const value = readParticipant(item);
        return value ? [value] : [];
      })
      .filter(side => side.length);
  }

  if (Array.isArray(match.wrestlers)) {
    return match.wrestlers
      .map(item => {
        const value = readParticipant(item);
        return value ? [value] : [];
      })
      .filter(side => side.length);
  }

  return [];
}

/* =========================================================
   RESULTADOS
========================================================= */

function matchResults(match, sides) {
  const results = new Map();

  if (!sides.length) return results;

  const parseScores = values => {
    if (!Array.isArray(values) || values.length !== sides.length) {
      return null;
    }

    const parsed = values.map(Number);

    return parsed.every(Number.isFinite) ? parsed : null;
  };

  let scores =
    parseScores(match.scores) ||
    parseScores(match.sideScores);

  if (
    !scores &&
    Array.isArray(match.participants) &&
    match.participants.length === sides.length &&
    match.participants.every(item =>
      item && typeof item === "object" && item.score !== undefined
    )
  ) {
    scores = parseScores(
      match.participants.map(item => item.score)
    );
  }

  if (scores) {
    const highest = Math.max(...scores);
    const tied = scores.filter(score => score === highest).length;

    sides.forEach((side, index) => {
      const result = scores[index] === highest
        ? tied > 1 ? "draw" : "win"
        : "loss";

      side.forEach(name => {
        const id = canonical(name);
        if (id) results.set(id, result);
      });
    });

    return results;
  }

  if (
    match.winner !== undefined &&
    match.winner !== null &&
    match.winner !== ""
  ) {
    const winners = new Set(
      (Array.isArray(match.winner) ? match.winner : [match.winner])
        .map(canonical)
        .filter(Boolean)
    );

    sides.flat().forEach(name => {
      const id = canonical(name);
      if (id) {
        results.set(id, winners.has(id) ? "win" : "loss");
      }
    });
  }

  return results;
}

/* =========================================================
   HISTORIAL GENERAL
========================================================= */

function buildHistory() {
  historyMap = new Map();

  events.forEach(event => {
    event.matches.forEach((match, index) => {
      const sides = sidesOf(match);
      const ids = [
        ...new Set(sides.flat().map(canonical).filter(Boolean))
      ];

      if (!ids.length) return;

      const item = {
        eventId: event.id,
        eventName: event.name,
        eventDate: event.date,
        eventSource: event.sourcePath,
        index,
        brand: event.brand || event.road || "",
        type: match.type || "MATCH",
        stipulation: match.match || match.stipulation || "",
        championship: match.championship || "",
        position: match.position || "",
        sides: sides.map(side =>
          side.map(canonical).filter(Boolean)
        ),
        ids,
        scores: Array.isArray(match.scores) ? match.scores : [],
        results: matchResults(match, sides),
        rawMatch: match
      };

      ids.forEach(id => {
        if (!historyMap.has(id)) historyMap.set(id, []);
        historyMap.get(id).push(item);
      });
    });
  });

  historyMap.forEach(list => {
    list.sort((a, b) =>
      stamp(b.eventDate) - stamp(a.eventDate)
    );
  });
}

/* =========================================================
   CAMPEONATOS Y REINADOS
========================================================= */

function championNames(reign) {
  const value =
    reign.champion ??
    reign.champions ??
    reign.wrestlers ??
    "";

  if (Array.isArray(value)) {
    return value.map(readParticipant).filter(Boolean);
  }

  return String(value)
    .split(/\s*&\s*|\s*,\s*|\s*\+\s*/)
    .map(name => name.trim())
    .filter(Boolean);
}

function titleAliases(title) {
  return [
    title.id,
    title.name,
    ...(title.timeline || []).map(item => item.name)
  ].filter(Boolean);
}

/*
 * REGLA DE CAMPEÓN ACTUAL:
 * Únicamente un endDate estrictamente null.
 * No se consideran activos los valores "", undefined o fechas.
 */
function isCurrentReign(reign) {
  return reign.endDate === null &&
    championNames(reign).length > 0;
}

function buildReigns() {
  reignMap = new Map();

  championships.forEach(title => {
    title.reigns.forEach(reign => {
      championNames(reign).forEach(name => {
        const id = canonical(name);
        if (!id) return;

        if (!reignMap.has(id)) {
          reignMap.set(id, []);
        }

        reignMap.get(id).push({
          ...reign,
          titleId: title.id,
          titleName: title.name || title.id,
          titleAliases: titleAliases(title),
          titleImage: title.timeline?.find(item =>
            inPeriod(reign.startDate, item.from, item.to)
          )?.image || ""
        });
      });
    });
  });

  reignMap.forEach(list => {
    list.sort((a, b) =>
      stamp(b.startDate) - stamp(a.startDate)
    );
  });
}

function buildCurrentChampions() {
  const holders = new Map();

  championships.forEach(title => {
    title.reigns
      .filter(isCurrentReign)
      .forEach(reign => {
        championNames(reign).forEach(name => {
          const wrestler = getWrestler(name);
          if (!wrestler) return;

          if (!holders.has(wrestler.id)) {
            holders.set(wrestler.id, {
              kind: "champion",
              id: wrestler.id,
              name: wrestler.name,
              image: currentRender(wrestler),
              status: "CHAMPION",
              brand: wrestler.brand || "",
              type: "CURRENT CHAMPION",
              source: wrestler,
              titles: []
            });
          }

          holders.get(wrestler.id).titles.push({
            name: title.name || title.id,
            image: reign.image || reign.titleImage || "",
            startDate: reign.startDate,
            endDate: reign.endDate,
            reignNumber: reign.reignNumber
          });
        });
      });
  });

  records.championships = [...holders.values()];
}

/* =========================================================
   ESTADÍSTICAS
========================================================= */

function statsFor(list, id) {
  const stats = {
    matches: list.length,
    wins: 0,
    losses: 0,
    draws: 0,
    titleMatches: 0
  };

  list.forEach(match => {
    const result =
      match.results?.get(id) ??
      match.recordResult ??
      null;

    if (result === "win") stats.wins++;
    if (result === "loss") stats.losses++;
    if (result === "draw") stats.draws++;

    if (match.championship) stats.titleMatches++;
  });

  const decided = stats.wins + stats.losses + stats.draws;

  stats.rate = decided
    ? Math.round(stats.wins / decided * 100)
    : 0;

  return stats;
}

function uniqueHistory(lists) {
  const map = new Map();

  lists.flat().filter(Boolean).forEach(item => {
    const key =
      `${item.eventSource}:${item.eventId}:${item.index}`;

    if (!map.has(key)) map.set(key, item);
  });

  return [...map.values()].sort((a, b) =>
    stamp(b.eventDate) - stamp(a.eventDate)
  );
}

function sideResult(match, memberIds) {
  if (!memberIds.length) return null;

  const expected = new Set(memberIds);

  const side = match.sides.find(group =>
    group.length === expected.size &&
    group.every(id => expected.has(id))
  );

  if (!side) return null;

  return match.results.get(side[0]) || null;
}

/* =========================================================
   CONSTRUCCIÓN DE FICHAS
========================================================= */

function buildRecords() {
  records.wrestlers = wrestlers.map(wrestler => {
    const history = historyMap.get(wrestler.id) || [];

    return {
      kind: "wrestler",
      id: wrestler.id,
      name: wrestler.name || wrestler.id,
      image: currentRender(wrestler),
      status: norm(wrestler.brand) === "alumni" ? "ALUMNI" : "ROSTER",
      brand: wrestler.brand || "",
      type: "SUPERSTAR",
      stats: statsFor(history, wrestler.id),
      history,
      source: wrestler
    };
  });

  records.players = players.map(player => {
    const linked = (player.wrestlers || [])
      .map(item => ({
        ...item,
        wrestler: getWrestler(item.id)
      }))
      .filter(item => item.wrestler);

    const history = uniqueHistory(
      linked.map(item =>
        (historyMap.get(item.wrestler.id) || [])
          .filter(match =>
            inPeriod(match.eventDate, item.from, item.to)
          )
          .map(match => ({
            ...match,
            recordResult:
              match.results.get(item.wrestler.id) || null
          }))
      )
    );

    const imageWrestler =
      [...linked].reverse().find(item => item.to === null)?.wrestler ||
      linked.at(-1)?.wrestler ||
      linked[0]?.wrestler;

    return {
      kind: "player",
      id: player.id,
      name: player.name || player.id,
      image: currentRender(imageWrestler),
      status: player.status || "",
      brand: "",
      type: "PLAYER",
      linked,
      history,
      stats: statsFor(history, player.id),
      source: player
    };
  });

  records.teams = teams.map(team => {
    const ids = (Array.isArray(team.id) ? team.id : [])
      .map(canonical)
      .filter(Boolean);

    const members = ids
      .map(id => wrestlers.find(wrestler => wrestler.id === id))
      .filter(Boolean);

    const history = uniqueHistory(
      members.flatMap(member =>
        (historyMap.get(member.id) || []).map(match => {
          const stage = (team.timeline || []).find(item =>
            inPeriod(match.eventDate, item.from, item.to)
          );

          const activeIds = stage?.members
            ? stage.members
                .filter(item =>
                  inPeriod(match.eventDate, item.from, item.to)
                )
                .map(item => canonical(item.id || item.name))
                .filter(Boolean)
            : ids;

          if (!activeIds.length) return null;

          const result = sideResult(match, activeIds);
          if (!result) return null;

          return {
            ...match,
            recordResult: result,
            teamSide: activeIds
          };
        })
      )
    );

    return {
      kind: "team",
      id: team.name,
      name: team.name,
      image: safeImage(team.image || currentRender(members[0])),
      status: team.status || "",
      brand: "",
      type: team.type || "stable",
      members,
      history,
      stats: statsFor(history, team.name),
      source: team
    };
  });

  buildCurrentChampions();
}

/* =========================================================
   FILTROS Y CATÁLOGO
========================================================= */

function categoryList() {
  return records[state.category] || [];
}

function filterRecords() {
  const query = norm(state.search);

  return categoryList()
    .filter(record => {
      const text = [
        record.name,
        record.id,
        record.status,
        record.brand,
        record.type,
        record.source?.nickname,
        record.source?.country,
        ...(record.linked || []).map(item => item.id),
        ...(record.linked || []).map(item => item.wrestler?.name),
        ...(record.members || []).map(item => item.name),
        ...(record.titles || []).map(item => item.name)
      ].join(" ");

      return (
        (!query || norm(text).includes(query)) &&
        (state.status === "all" || record.status === state.status) &&
        (state.brand === "all" || record.brand === state.brand) &&
        (state.type === "all" || norm(record.type) === norm(state.type))
      );
    })
    .sort((a, b) => {
      if (state.sort === "name") {
        return a.name.localeCompare(b.name, "es");
      }

      const av = Number(a.stats?.[state.sort] || 0);
      const bv = Number(b.stats?.[state.sort] || 0);

      return bv - av || a.name.localeCompare(b.name, "es");
    });
}

function card(record, index) {
  let subtitle = "";

  if (record.kind === "wrestler") {
    subtitle = `${record.brand || "—"} · ${record.stats.matches} COMBATES`;
  }

  if (record.kind === "player") {
    subtitle = `${record.source.country || "—"} · ${record.linked.length} PERSONAJES`;
  }

  if (record.kind === "team") {
    subtitle = `${String(record.type).toUpperCase()} · ${record.members.length} MIEMBROS`;
  }

  if (record.kind === "champion") {
    subtitle = `${record.titles.length} CAMPEONATOS`;
  }

  return `
    <button class="rec-card" type="button" data-card="${index}">
      <span class="rec-card__image">
        <img src="${esc(record.image)}"
             alt="${esc(record.name)}"
             loading="lazy">
        <i>↗</i>
        <small>${esc(record.kind.toUpperCase())}</small>
      </span>
      <span class="rec-card__foot">
        <b>${esc(record.name)}</b>
        <small>${esc(subtitle)}</small>
      </span>
    </button>
  `;
}

function bindImageFallback(parent) {
  $$("img", parent).forEach(img => {
    img.addEventListener("error", () => {
      img.onerror = null;
      img.src = FALLBACK;
    }, { once: true });
  });
}

function renderCatalog() {
  const list = filterRecords();
  state.filtered = list;

  const pages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));

  state.page = Math.max(1, Math.min(state.page, pages));

  const start = (state.page - 1) * PAGE_SIZE;
  const grid = $("[data-record-grid]");

  grid.innerHTML = list
    .slice(start, start + PAGE_SIZE)
    .map((record, index) => card(record, start + index))
    .join("");

  $("[data-record-count]").textContent = list.length;

  $("[data-category-heading]").textContent = ({
    wrestlers: "SUPERSTARS",
    players: "PLAYERS",
    teams: "TEAMS",
    championships: "CHAMPIONS"
  })[state.category];

  $("[data-record-empty]").hidden = list.length > 0;
  $("[data-record-page]").textContent = `${state.page} / ${pages}`;

  $("[data-prev]").disabled = state.page === 1;
  $("[data-next]").disabled = state.page === pages;

  $("[data-record-pagination]").hidden = list.length <= PAGE_SIZE;

  grid.setAttribute("aria-busy", "false");
  bindImageFallback(grid);
}

function renderFilters() {
  const list = categoryList();

  const values = {
    status: [...new Set(list.map(item => item.status).filter(Boolean))].sort(),
    brand: [...new Set(list.map(item => item.brand).filter(Boolean))].sort(),
    type: [...new Set(list.map(item => item.type).filter(Boolean))].sort()
  };

  Object.entries(values).forEach(([key, items]) => {
    const box = $(`[data-filter="${key}"]`);

    box.innerHTML = ["all", ...items].map(value => `
      <button type="button"
        data-filter-key="${key}"
        data-filter-value="${esc(value)}"
        class="${state[key] === value ? "is-active" : ""}">
        ${value === "all" ? "ALL" : esc(value)}
      </button>
    `).join("");

    box.hidden = !items.length;
  });

  const allowed = [
    "name", "matches", "wins", "losses", "draws", "rate"
  ];

  $$("[data-sort] option").forEach(option => {
    option.hidden = !allowed.includes(option.value);
  });

  if (!allowed.includes(state.sort)) state.sort = "name";

  $("[data-sort]").value = state.sort;
}

/* =========================================================
   GALERÍA DE IMÁGENES
========================================================= */

function renderImageStage(wrestler, index, animate = true) {
  const list = allImages(wrestler);

  if (!list.length) {
    list.push({
      name: wrestler.name || wrestler.id,
      image: FALLBACK,
      from: "",
      to: null
    });
  }

  state.imageIndex = Math.max(
    0,
    Math.min(index, list.length - 1)
  );

  const item = list[state.imageIndex];
  const frame = $("[data-image-frame]");
  const img = $("[data-profile-image]");

  clearTimeout(state.imageTimer);

  const update = () => {
    if (state.current?.source !== wrestler) return;

    img.onerror = () => {
      img.onerror = null;
      img.src = FALLBACK;
    };

    img.src = safeImage(item.image);
    img.alt = item.name || wrestler.name || wrestler.id;

    $("[data-image-name]").textContent =
      item.name || wrestler.name || wrestler.id;

    $("[data-image-period]").textContent =
      `${item.from || "—"} / ${item.to === null ? "ACTUAL" : item.to || "—"}`;

    $("[data-image-count]").textContent =
      `${state.imageIndex + 1} / ${list.length}`;

    $("[data-profile-badge]").hidden = item.to !== null;

    frame.classList.remove("is-changing");

    $$("[data-image-dot]").forEach((dot, dotIndex) => {
      dot.classList.toggle("is-active", dotIndex === state.imageIndex);
    });
  };

  if (animate) {
    frame.classList.add("is-changing");
    state.imageTimer = setTimeout(update, 120);
  } else {
    update();
  }

  $("[data-image-prev]").disabled = state.imageIndex === 0;
  $("[data-image-next]").disabled = state.imageIndex === list.length - 1;

  $("[data-image-dots]").innerHTML = list.map((_, dotIndex) => `
    <button type="button"
      data-image-dot="${dotIndex}"
      class="${dotIndex === state.imageIndex ? "is-active" : ""}"
      aria-label="Imagen ${dotIndex + 1}">
    </button>
  `).join("");
}

/* =========================================================
   PERFIL DE SUPERSTAR
========================================================= */

function renderProfile(record) {
  const wrestler = record.source;

  $("[data-profile-name]").textContent = record.name;
  $("[data-profile-kicker]").textContent = "SUPERSTAR";
  $("[data-profile-subtitle]").textContent =
    [wrestler.nickname, wrestler.stable].filter(Boolean).join(" · ");

  $("[data-profile-status]").textContent = record.status;
  $("[data-profile-brand]").textContent = wrestler.brand || "—";

  renderImageStage(
    wrestler,
    currentImageIndex(allImages(wrestler)),
    false
  );

  const stats = record.stats;

  $("[data-profile-stats]").innerHTML = [
    ["MATCHES", stats.matches],
    ["W", stats.wins],
    ["L", stats.losses],
    ["D", stats.draws],
    ["WIN %", `${stats.rate}%`],
    ["TITLES", stats.titleMatches]
  ].map(([label, value]) => `
    <article>
      <small>${label}</small>
      <strong>${value}</strong>
    </article>
  `).join("");

  $("[data-profile-finisher]").textContent =
    wrestler.finisher || "—";

  const attributes = wrestler.attributes || {};

  $("[data-profile-attributes]").innerHTML =
    ["power", "charisma", "micro"].map(key => {
      const value = Math.max(
        0,
        Math.min(100, Number(attributes[key] || 0))
      );

      return `
        <div>
          <span>${key.toUpperCase()}</span>
          <b>${value}</b>
          <i><em style="width:${value}%"></em></i>
        </div>
      `;
    }).join("");
}

/* =========================================================
   HISTORIAL Y ENLACES
========================================================= */

function eventLink(match) {
  const params = new URLSearchParams({
    event: match.eventId,
    source: match.eventSource,
    match: String(match.index)
  });

  return `events.html?${params.toString()}`;
}

function resultLabel(match, id) {
  const result =
    match.results?.get(id) ??
    match.recordResult ??
    null;

  return ({
    win: "W",
    loss: "L",
    draw: "D"
  })[result] || "—";
}

function matchMarkup(match, recordId) {
  const sides = match.sides
    .map(side => side.map(wrestlerName).join(" & "))
    .join(" VS ");

  return `
    <a class="rec-match" href="${esc(eventLink(match))}">
      <span class="rec-match__date">${esc(dateLabel(match.eventDate))}</span>
      <b>${esc(match.eventName)}</b>
      <span>${esc(sides)}</span>
      <small>
        ${esc(match.position || match.type)}
        ${match.championship ? ` · ${esc(match.championship)}` : ""}
        · ${esc(resultLabel(match, recordId))}
      </small>
      <i>↗</i>
    </a>
  `;
}

function renderHistory(record) {
  const list = record.history || [];

  $("[data-phase-history]").innerHTML = list.length
    ? list.map(match => matchMarkup(match, record.id)).join("")
    : `<p class="rec-empty">NO HAY COMBATES REGISTRADOS.</p>`;
}

/* =========================================================
   CRONOLOGÍA
========================================================= */

function renderAlteregos(wrestler) {
  const list = allImages(wrestler);
  const current = currentImageIndex(list);

  $("[data-phase-alteregos]").innerHTML = list.length
    ? list.map((item, index) => `
      <button class="rec-era" type="button" data-era="${index}">
        <img src="${esc(safeImage(item.image))}"
             alt=""
             loading="lazy">
        <span>
          <b>${esc(item.name || wrestler.name)}</b>
          <small>
            ${esc(item.from || "—")} /
            ${esc(item.to === null ? "ACTUAL" : item.to || "—")}
          </small>
        </span>
        ${index === current ? "<em>●</em>" : ""}
      </button>
    `).join("")
    : `<p class="rec-empty">SIN CRONOLOGÍA DISPONIBLE.</p>`;

  bindImageFallback($("[data-phase-alteregos]"));
}

/* =========================================================
   REINADOS Y DEFENSAS
========================================================= */

function reignMatches(reign) {
  const start = reign.startDate ? stamp(reign.startDate) : 0;
  const end = reign.endDate === null
    ? Infinity
    : stamp(reign.endDate);

  const aliases = (reign.titleAliases || [reign.titleName]).map(norm);
  const champions = championNames(reign).map(canonical).filter(Boolean);

  return events
    .flatMap(event =>
      event.matches.map((match, index) => ({
        event,
        match,
        index
      }))
    )
    .filter(({ event, match }) => {
      const date = stamp(event.date);

      const titleMatch = aliases.includes(norm(match.championship));

      const correctEvent =
        reign.event &&
        String(reign.event) === String(event.id);

      const correctChampion =
        !champions.length ||
        sidesOf(match).flat().some(name =>
          champions.includes(canonical(name))
        );

      return (
        date &&
        date >= start &&
        date <= end &&
        (titleMatch || correctEvent) &&
        correctChampion
      );
    })
    .sort((a, b) =>
      stamp(b.event.date) - stamp(a.event.date)
    );
}

function renderReigns(wrestler) {
  const list = reignMap.get(wrestler.id) || [];

  $("[data-phase-titles]").innerHTML = list.length ? `
    <div class="rec-reign-list">
      ${list.map((reign, index) => `
        <button type="button"
          class="rec-reign"
          data-reign="${index}">
          <img src="${esc(safeImage(reign.image || reign.titleImage))}"
               alt=""
               loading="lazy">
          <span>
            <b>${esc(reign.titleName)}</b>
            <small>
              #${esc(reign.reignNumber || "—")} ·
              ${esc(dateLabel(reign.startDate))}
            </small>
            <small>${esc(championNames(reign).join(" & "))}</small>
            <small>
              ${reign.endDate === null
                ? "REINADO ACTIVO"
                : esc(dateLabel(reign.endDate))}
            </small>
          </span>
          <i>›</i>
        </button>
      `).join("")}
    </div>
    <div class="rec-reign-detail" data-reign-detail>
      <p>SELECCIONÁ UN REINADO PARA VER SUS DEFENSAS.</p>
    </div>
  ` : `<p class="rec-empty">SIN REINADOS REGISTRADOS.</p>`;

  bindImageFallback($("[data-phase-titles]"));
}

function showReign(reign) {
  if (!reign) return;

  const bouts = reignMatches(reign);
  const target = $("[data-reign-detail]");

  if (!target) return;

  target.innerHTML = `
    <div class="rec-reign-hero">
      <img src="${esc(safeImage(reign.image || reign.titleImage))}"
           alt="">
      <div>
        <small>REIGN #${esc(reign.reignNumber || "—")}</small>
        <h3>${esc(reign.titleName)}</h3>
        <b>${esc(championNames(reign).join(" & "))}</b>
        <p>
          ${esc(dateLabel(reign.startDate))} —
          ${reign.endDate === null
            ? "ACTUAL"
            : esc(dateLabel(reign.endDate))}
        </p>
        ${reign.description ? `<p>${esc(reign.description)}</p>` : ""}
        ${reign.notes ? `<p>${esc(reign.notes)}</p>` : ""}
      </div>
    </div>

    <div class="rec-reign-metrics">
      <span><b>${bouts.length}</b><small>MATCHES</small></span>
      <span>
        <b>${reign.endDate === null ? "LIVE" : esc(dateLabel(reign.endDate))}</b>
        <small>END</small>
      </span>
    </div>

    <h4>DEFENSES</h4>

    ${bouts.length
      ? bouts.map(({ event, match, index }) => {
          const sides = sidesOf(match)
            .map(side => side.map(wrestlerName).join(" & "))
            .join(" VS ");

          return `
            <a class="rec-match"
              href="${esc(eventLink({
                eventId: event.id,
                eventSource: event.sourcePath,
                index
              }))}">
              <span class="rec-match__date">${esc(dateLabel(event.date))}</span>
              <b>${esc(event.name)}</b>
              <span>${esc(sides)}</span>
              <small>
                ${esc(match.type || "MATCH")} ·
                ${esc(match.match || match.stipulation || "—")}
              </small>
              <i>↗</i>
            </a>
          `;
        }).join("")
      : `<p class="rec-empty">NO SE ENCONTRARON DEFENSAS EN EL ARCHIVO.</p>`
    }
  `;

  bindImageFallback(target);
}

/* =========================================================
   LOGROS
========================================================= */

function renderAchievements(record) {
  const reigns = reignMap.get(record.id) || [];

  const wins = (historyMap.get(record.id) || [])
    .filter(match => match.results.get(record.id) === "win");

  const active = reigns.filter(reign => reign.endDate === null).length;

  $("[data-phase-achievements]").innerHTML = `
    <div class="rec-achievement-grid">
      <article><b>${reigns.length}</b><small>REINADOS</small></article>
      <article><b>${wins.length}</b><small>VICTORIAS</small></article>
      <article><b>${active}</b><small>ACTIVOS</small></article>
    </div>
  `;
}

/* =========================================================
   FICHAS GENERALES
========================================================= */

function renderGeneric(record) {
  const kind = record.kind;

  $("[data-generic-kicker]").textContent = kind.toUpperCase();
  $("[data-generic-name]").textContent = record.name;
  $("[data-generic-subtitle]").textContent =
    record.status || record.type || "";

  let description = "";
  let stats = [];

  if (kind === "player") {
    description = (record.linked || []).map(item => `
      <div class="rec-linked-item">
        <b>${esc(item.wrestler.name)}</b>
        <small>
          ${esc(item.from || "—")} /
          ${esc(item.to === null ? "ACTUAL" : item.to || "—")}
        </small>
      </div>
    `).join("");

    stats = [
      ["PERSONAJES", record.linked.length],
      ["COMBATES", record.history.length],
      ["VICTORIAS", record.stats.wins]
    ];
  }

  if (kind === "team") {
    description = (record.members || []).map(member => `
      <div class="rec-linked-item">
        <b>${esc(member.name)}</b>
        <small>${esc(member.brand || "—")}</small>
      </div>
    `).join("");

    stats = [
      ["MIEMBROS", record.members.length],
      ["COMBATES", record.history.length],
      ["VICTORIAS", record.stats.wins]
    ];
  }

  if (kind === "champion") {
    description = (record.titles || []).map(title => `
      <div class="rec-linked-item">
        <b>${esc(title.name)}</b>
        <small>
          ${esc(dateLabel(title.startDate))} ·
          #${esc(title.reignNumber || "—")}
        </small>
      </div>
    `).join("");

    stats = [
      ["TÍTULOS", record.titles.length],
      ["COMBATES", (historyMap.get(record.id) || []).length],
      ["MARCA", record.brand || "—"]
    ];
  }

  $("[data-generic-description]").innerHTML =
    description || `<p class="rec-empty">SIN INFORMACIÓN ADICIONAL.</p>`;

  $("[data-generic-stats]").innerHTML = stats.map(([label, value]) => `
    <article>
      <small>${esc(label)}</small>
      <b>${esc(value)}</b>
    </article>
  `).join("");

  const img = $("[data-profile-image]");

  img.src = safeImage(record.image);
  img.alt = record.name;

  img.onerror = () => {
    img.onerror = null;
    img.src = FALLBACK;
  };

  $("[data-profile-badge]").hidden = true;
  $("[data-image-name]").textContent = record.name;
  $("[data-image-period]").textContent = kind.toUpperCase();
  $("[data-image-count]").textContent = "—";

  $("[data-image-prev]").hidden = true;
  $("[data-image-next]").hidden = true;
  $("[data-image-dots]").innerHTML = "";
}

/* =========================================================
   NAVEGACIÓN DEL PANEL
========================================================= */

function renderPhase(phase) {
  state.phase = phase;

  $$(".rec-tab").forEach(button => {
    button.classList.toggle(
      "is-active",
      button.dataset.phase === phase
    );
  });

  $$("[data-phase-panel]").forEach(panel => {
    panel.hidden = panel.dataset.phasePanel !== phase;
  });

  const record = state.current;
  if (!record) return;

  if (phase === "history") {
    renderHistory(record);
  }

  if (phase === "alteregos") {
    if (record.kind === "wrestler") {
      renderAlteregos(record.source);
    } else {
      $("[data-phase-alteregos]").innerHTML =
        `<p class="rec-empty">NO DISPONIBLE PARA ESTA CATEGORÍA.</p>`;
    }
  }

  if (phase === "titles") {
    if (record.kind === "wrestler") {
      renderReigns(record.source);
    } else if (record.kind === "champion") {
      $("[data-phase-titles]").innerHTML =
        (record.titles || []).map(title => `
          <div class="rec-linked-item">
            <b>${esc(title.name)}</b>
            <small>
              ${esc(dateLabel(title.startDate))} ·
              #${esc(title.reignNumber || "—")}
            </small>
          </div>
        `).join("") || `<p class="rec-empty">—</p>`;
    } else {
      $("[data-phase-titles]").innerHTML =
        `<p class="rec-empty">NO HAY CAMPEONATOS REGISTRADOS.</p>`;
    }
  }

  if (phase === "achievements") {
    if (record.kind === "wrestler") {
      renderAchievements(record);
    } else {
      $("[data-phase-achievements]").innerHTML = `
        <div class="rec-achievement-grid">
          <article><b>${record.stats?.matches || 0}</b><small>COMBATES</small></article>
          <article><b>${record.stats?.wins || 0}</b><small>VICTORIAS</small></article>
          <article><b>${record.stats?.rate || 0}%</b><small>WIN RATE</small></article>
        </div>
      `;
    }
  }
}

function openRecord(index) {
  const record = state.filtered[index];
  if (!record) return;

  state.current = record;
  lastFocus = document.activeElement;

  detail.classList.add("is-open");
  detail.setAttribute("aria-hidden", "false");

  document.body.classList.add("rec-detail-open");

  $("[data-detail-scroll]").scrollTop = 0;

  const isWrestler = record.kind === "wrestler";

  $$("[data-profile-panel]").forEach(panel => {
    panel.hidden = !isWrestler;
  });

  $("[data-generic-panel]").hidden = isWrestler;

  $("[data-image-prev]").hidden = !isWrestler;
  $("[data-image-next]").hidden = !isWrestler;

  if (isWrestler) {
    renderProfile(record);
  } else {
    renderGeneric(record);
  }

  renderPhase("profile");

  window.setTimeout(() => {
    $("[data-detail-panel]").focus({ preventScroll: true });
  }, 180);
}

function closeRecord() {
  if (!detail.classList.contains("is-open")) return;

  clearTimeout(state.imageTimer);

  detail.classList.remove("is-open");
  detail.setAttribute("aria-hidden", "true");

  document.body.classList.remove("rec-detail-open");

  state.current = null;

  if (lastFocus?.focus) lastFocus.focus();
}

/* =========================================================
   TEMA
========================================================= */

function setTheme(theme) {
  const value = theme === "light" ? "light" : "dark";

  document.documentElement.dataset.recordsTheme = value;

  $$("[data-theme-toggle]").forEach(button => {
    button.setAttribute(
      "aria-label",
      value === "light" ? "Modo oscuro" : "Modo claro"
    );
  });

  $$("[data-theme-icon]").forEach(icon => {
    icon.textContent = value === "light" ? "☾" : "☼";
  });

  const meta = $("meta[name='theme-color']");

  if (meta) {
    meta.content = value === "light" ? "#f0f0ed" : "#090909";
  }

  try {
    localStorage.setItem("tw-records-theme", value);
  } catch (_) {}
}

/* =========================================================
   EVENTOS DEL CATÁLOGO
========================================================= */

root.addEventListener("click", event => {
  const category = event.target.closest("[data-category]");

  if (category) {
    const next = category.dataset.category;

    state.category = next === "champions"
      ? "championships"
      : next;

    state.page = 1;
    state.status = "all";
    state.brand = "all";
    state.type = "all";
    state.sort = "name";
    state.search = "";

    $$("[data-category]").forEach(button => {
      button.classList.toggle("is-active", button === category);
    });

    $("[data-search]").value = "";

    renderFilters();
    renderCatalog();
    return;
  }

  const filter = event.target.closest("[data-filter-key]");

  if (filter) {
    state[filter.dataset.filterKey] = filter.dataset.filterValue;
    state.page = 1;

    renderFilters();
    renderCatalog();
    return;
  }

  const cardButton = event.target.closest("[data-card]");

  if (cardButton) {
    openRecord(Number(cardButton.dataset.card));
    return;
  }
});

/* =========================================================
   EVENTOS DEL PANEL DE DETALLE
========================================================= */

detail.addEventListener("click", event => {
  if (event.target.closest("[data-detail-close]")) {
    closeRecord();
    return;
  }

  const tab = event.target.closest("[data-phase]");

  if (tab) {
    renderPhase(tab.dataset.phase);
    return;
  }

  const era = event.target.closest("[data-era]");

  if (era && state.current?.kind === "wrestler") {
    renderImageStage(
      state.current.source,
      Number(era.dataset.era)
    );
    return;
  }

  const reign = event.target.closest("[data-reign]");

  if (reign && state.current?.kind === "wrestler") {
    showReign(
      (reignMap.get(state.current.id) || [])[
        Number(reign.dataset.reign)
      ]
    );
    return;
  }

  if (
    event.target.closest("[data-image-prev]") &&
    state.current?.kind === "wrestler"
  ) {
    renderImageStage(
      state.current.source,
      state.imageIndex - 1
    );
    return;
  }

  if (
    event.target.closest("[data-image-next]") &&
    state.current?.kind === "wrestler"
  ) {
    renderImageStage(
      state.current.source,
      state.imageIndex + 1
    );
    return;
  }

  const dot = event.target.closest("[data-image-dot]");

  if (dot && state.current?.kind === "wrestler") {
    renderImageStage(
      state.current.source,
      Number(dot.dataset.imageDot)
    );
  }
});

/* =========================================================
   BÚSQUEDA, ORDEN Y PAGINACIÓN
========================================================= */

$("[data-search]").addEventListener("input", event => {
  state.search = event.target.value;
  state.page = 1;
  renderCatalog();
});

$("[data-search-clear]").addEventListener("click", () => {
  state.search = "";
  $("[data-search]").value = "";
  state.page = 1;

  renderCatalog();
  $("[data-search]").focus();
});

$("[data-sort]").addEventListener("change", event => {
  state.sort = event.target.value;
  state.page = 1;
  renderCatalog();
});

$("[data-prev]").addEventListener("click", () => {
  state.page = Math.max(1, state.page - 1);
  renderCatalog();
});

$("[data-next]").addEventListener("click", () => {
  state.page++;
  renderCatalog();
});

$$("[data-theme-toggle]").forEach(button => {
  button.addEventListener("click", () => {
    const current =
      document.documentElement.dataset.recordsTheme || "dark";

    setTheme(current === "dark" ? "light" : "dark");
  });
});

/* =========================================================
   TECLADO Y ACCESIBILIDAD
========================================================= */

document.addEventListener("keydown", event => {
  if (event.key === "Escape") {
    closeRecord();
  }

  if (
    detail.classList.contains("is-open") &&
    state.current?.kind === "wrestler"
  ) {
    if (event.key === "ArrowLeft") {
      renderImageStage(
        state.current.source,
        state.imageIndex - 1
      );
    }

    if (event.key === "ArrowRight") {
      renderImageStage(
        state.current.source,
        state.imageIndex + 1
      );
    }
  }
});

/* =========================================================
   INICIALIZACIÓN
========================================================= */

async function init() {
  try {
    let savedTheme = "dark";

    try {
      savedTheme = localStorage.getItem("tw-records-theme") || "dark";
    } catch (_) {}

    setTheme(savedTheme);

    $("[data-record-grid]").innerHTML =
      `<p class="rec-loading">CARGANDO ARCHIVO...</p>`;

    await loadDatabase();

    buildHistory();
    buildReigns();
    buildRecords();

    $("[data-total-records]").textContent =
      records.wrestlers.length +
      records.players.length +
      records.teams.length +
      records.championships.length;

    $("[data-total-events]").textContent = events.length;

    $("[data-total-matches]").textContent =
      events.reduce(
        (total, event) => total + event.matches.length,
        0
      );

    renderFilters();
    renderCatalog();

    console.info("[Records] Base de datos inicializada.");
  } catch (error) {
    console.error("[Records] Error de inicialización:", error);

    $("[data-record-grid]").innerHTML = `
      <p class="rec-empty">
        NO SE PUDO CARGAR LA BASE DE DATOS.
        REVISÁ LA CONSOLA PARA VER EL ERROR.
      </p>
    `;
  }
}

init();

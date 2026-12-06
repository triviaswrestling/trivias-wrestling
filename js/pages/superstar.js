
import { wrestlers } from "../luchadores.js";
import { players } from "../../data/jugadores.js";

const root = document.querySelector("[data-profile-root]");
if (!root) throw new Error("No existe data-profile-root");

const SOURCES = [
  ["data/events/PLE.json", "PLE"],
  ["data/events/lives.json", "LIVE"],
  ["data/events/speciales.json", "SPECIAL"],
  ["data/events/takeovers.json", "TAKEOVER"],
  ["data/weekly/raw.json", "RAW"],
  ["data/weekly/smackdown.json", "SMACKDOWN"],
  ["data/weekly/nxt.json", "NXT"],
  ["data/weekly/speed.json", "SPEED"],
  ["data/weekly/AAA.json", "AAA"]
];

const CHAMPIONSHIP_FILES = ["undisputed-wwe.json"];
const $ = (s, p = document) => p.querySelector(s);
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[c]));
const norm = v => String(v ?? "").normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .replace(/[^\p{L}\p{N}]+/gu, "")
  .toLowerCase();

const dateObj = value => {
  const s = String(value ?? "");
  let m = s.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (m) return new Date(+m[3], +m[2] - 1, +m[1]);
  m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
};
const dateLabel = value => {
  const d = dateObj(value);
  return d && !Number.isNaN(d.getTime())
    ? new Intl.DateTimeFormat("es-AR", { day: "2-digit", month: "short", year: "numeric" }).format(d)
    : value || "FECHA NO INDICADA";
};
const period = (from, to) => `${dateLabel(from)} — ${to ? dateLabel(to) : "ACTUALIDAD"}`;

const aliases = new Map();

function buildAliases() {
  for (const w of wrestlers) {
    for (const name of [
      w.id, w.name,
      ...(w.timeline || []).map(x => x.name),
      ...(w.alteregos || []).map(x => x.name)
    ].filter(Boolean)) aliases.set(norm(name), w);
  }

  const extra = {
    "Daniel Bryan": "Bryan Danielson",
    "Daniel Bryan": "Bryan Danielson",
    "Rob Van Dam": "RVD",
    "Kofi Kingston": "Kofi",
    "Christian Cage": "Christian"
  };

  for (const [alias, canonical] of Object.entries(extra)) {
    const found = wrestlers.find(w =>
      norm(w.id) === norm(canonical) || norm(w.name) === norm(canonical)
    );
    if (found) aliases.set(norm(alias), found);
  }
}

function findWrestler(value) {
  return aliases.get(norm(value)) || null;
}

function records(data, source) {
  if (Array.isArray(data)) {
    return data.map((x, i) => ({ ...x, id: x.id || `${source}-${i + 1}` }));
  }

  const collection = data?.shows && typeof data.shows === "object"
    ? data.shows
    : data;

  return Object.entries(collection || {})
    .filter(([, value]) => value && typeof value === "object" && !Array.isArray(value))
    .map(([id, value]) => ({ ...value, id: value.id || id }));
}

async function readJSON(path) {
  const response = await fetch(path, { cache: "no-cache" });
  if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
  return response.json();
}

async function loadEvents() {
  const batches = await Promise.all(SOURCES.map(async ([path, source]) => {
    try {
      const data = await readJSON(path);
      return records(data, source).map(event => ({
        ...event,
        source,
        name: event.name || event.title || weeklyName(event.id, source),
        date: event.date || "",
        matches: Array.isArray(event.matches) ? event.matches : []
      }));
    } catch (error) {
      console.warn(`[Superstar] No se pudo cargar ${path}`, error);
      return [];
    }
  }));

  return batches.flat().flatMap(event =>
    event.matches.map((match, index) => ({ event, match, index }))
  );
}

function weeklyName(id, source) {
  const number = String(id || "").match(/(\d+)$/)?.[1];
  return number ? `${source} #${number}` : source;
}

async function loadTitles() {
  const results = await Promise.all(CHAMPIONSHIP_FILES.map(async file => {
    try {
      return await readJSON(`data/campeonatos/${file}`);
    } catch (error) {
      console.warn(`[Superstar] No se pudo cargar ${file}`, error);
      return null;
    }
  }));

  return results.filter(Boolean);
}

function participantName(item) {
  return typeof item === "object"
    ? item.name || item.wrestlerId || item.id || ""
    : item;
}

function getSides(match) {
  const keys = Object.keys(match || {})
    .filter(key => /^side[A-H]$/i.test(key))
    .sort();

  if (keys.length) {
    return keys.map(key => {
      const values = Array.isArray(match[key]) ? match[key] : [match[key]];
      return values.map(participantName).filter(Boolean);
    });
  }

  if (Array.isArray(match?.participants)) {
    return match.participants.map(item => [participantName(item)]).filter(side => side[0]);
  }

  return [];
}

function namesOf(match) {
  return [...new Set(getSides(match).flat().map(String).filter(Boolean))];
}

function belongs(match, wrestler) {
  return namesOf(match).some(name => findWrestler(name)?.id === wrestler.id);
}

function sideIndex(match, wrestler) {
  return getSides(match).findIndex(side =>
    side.some(name => findWrestler(name)?.id === wrestler.id)
  );
}

function outcome(match, wrestler) {
  if (!belongs(match, wrestler)) return "none";

  const winner = match.winner;
  if (winner) {
    return findWrestler(winner)?.id === wrestler.id ||
      norm(winner) === norm(wrestler.id) ? "win" : "loss";
  }

  const sides = getSides(match);
  const index = sideIndex(match, wrestler);
  const scores = Array.isArray(match.scores) ? match.scores.map(Number) : [];

  if (Array.isArray(match.participants)) {
    const participant = match.participants.find(item =>
      findWrestler(participantName(item))?.id === wrestler.id
    );

    if (participant && participant.score !== undefined && participant.score !== null) {
      const values = match.participants
        .map(item => Number(item.score))
        .filter(Number.isFinite);
      const mine = Number(participant.score);
      const max = Math.max(...values);
      return mine === max
        ? values.filter(value => value === max).length > 1 ? "draw" : "win"
        : "loss";
    }
  }

  if (index >= 0 && scores.length >= sides.length && scores.length > 0) {
    const mine = scores[index];
    const max = Math.max(...scores);
    return mine === max
      ? scores.filter(value => value === max).length > 1 ? "draw" : "win"
      : "loss";
  }

  return "unknown";
}

function matchRecord(list, wrestler) {
  const result = { wins: 0, losses: 0, draws: 0, appearances: list.length };

  for (const item of list) {
    const value = outcome(item.match, wrestler);
    if (value === "win") result.wins++;
    if (value === "loss") result.losses++;
    if (value === "draw") result.draws++;
  }

  const decided = result.wins + result.losses + result.draws;
  result.rate = decided ? Math.round(result.wins / decided * 100) : 0;
  return result;
}

function currentImage(wrestler) {
  const now = new Date();
  const active = item => {
    const from = dateObj(item.from);
    const to = dateObj(item.to);
    return (!from || from <= now) && (!to || to >= now);
  };

  const stages = [
    ...(wrestler.timeline || []),
    ...(wrestler.alteregos || [])
  ];

  return stages.find(item => item.image && active(item))?.image ||
    [...stages].reverse().find(item => item.image)?.image ||
    "images/renders/Vacante.webp";
}

function peopleFor(wrestler) {
  return players.flatMap(person =>
    (person.wrestlers || [])
      .filter(item => findWrestler(item.id)?.id === wrestler.id)
      .map(item => ({ person, assignment: item }))
  ).sort((a, b) =>
    (dateObj(b.assignment.from)?.getTime() || 0) -
    (dateObj(a.assignment.from)?.getTime() || 0)
  );
}

function reignsFor(wrestler, titles) {
  return titles.flatMap(championship =>
    (championship.reigns || [])
      .filter(reign =>
        reign.champion && findWrestler(reign.champion)?.id === wrestler.id
      )
      .map(reign => ({ championship, reign }))
  ).sort((a, b) =>
    (dateObj(b.reign.startDate)?.getTime() || 0) -
    (dateObj(a.reign.startDate)?.getTime() || 0)
  );
}

function rivalsFor(list, wrestler) {
  const map = new Map();

  for (const item of list) {
    const result = outcome(item.match, wrestler);

    for (const name of namesOf(item.match)) {
      const rival = findWrestler(name);
      if (!rival || rival.id === wrestler.id) continue;

      const entry = map.get(rival.id) || {
        wrestler: rival, matches: 0, wins: 0, losses: 0, draws: 0
      };

      entry.matches++;
      if (result === "win") entry.wins++;
      if (result === "loss") entry.losses++;
      if (result === "draw") entry.draws++;
      map.set(rival.id, entry);
    }
  }

  return [...map.values()].sort((a, b) => b.matches - a.matches);
}

function titleSummary(list, reigns) {
  const map = new Map();

  for (const item of list) {
    const name = item.match.championship || item.match.championshipName;
    if (!name) continue;
    const key = norm(name);
    const entry = map.get(key) || { name, matches: 0, reigns: 0 };
    entry.matches++;
    map.set(key, entry);
  }

  for (const item of reigns) {
    const name = item.championship.name;
    const key = norm(name);
    const entry = map.get(key) || { name, matches: 0, reigns: 0 };
    entry.reigns++;
    map.set(key, entry);
  }

  return [...map.values()].sort((a, b) =>
    b.reigns - a.reigns || b.matches - a.matches
  );
}

function section(id, title, meta, content) {
  return `<section class="tw-profile-section" id="${id}">
    <header class="tw-profile-heading"><h2>${title}</h2><span>${esc(meta || "")}</span></header>
    ${content || '<p class="tw-profile-empty">Todavía no hay información cargada.</p>'}
  </section>`;
}

function statsHTML(record) {
  const items = [
    ["VICTORIAS", record.wins],
    ["DERROTAS", record.losses],
    ["EMPATES", record.draws],
    ["COMBATES", record.appearances],
    ["WIN RATE", `${record.rate}%`]
  ];

  return `<div class="tw-profile-stats">${items.map(([label, value]) =>
    `<article class="tw-profile-stat"><strong>${value}</strong><span>${label}</span></article>`
  ).join("")}</div>`;
}

function timelineHTML(wrestler) {
  const items = [
    ...(wrestler.timeline || []).map(item => ({ ...item, label: item.name || "Etapa de presentación", kind: "ETAPA" })),
    ...(wrestler.alteregos || []).filter(item => item.name).map(item => ({ ...item, label: item.name, kind: "ALTER EGO" }))
  ].sort((a, b) =>
    (dateObj(a.from)?.getTime() || 0) - (dateObj(b.from)?.getTime() || 0)
  );

  return items.length ? `<div class="tw-profile-timeline">${items.map(item =>
    `<article class="tw-profile-period"><strong>${esc(item.kind)} · ${esc(item.label)}</strong><small>${esc(period(item.from, item.to))}</small></article>`
  ).join("")}</div>` : "";
}

function matchesHTML(list, wrestler) {
  return list.slice().sort((a, b) =>
    (dateObj(b.event.date)?.getTime() || 0) -
    (dateObj(a.event.date)?.getTime() || 0)
  ).map(item => {
    const match = item.match;
    const names = namesOf(match).map(name => findWrestler(name)?.name || name);
    const result = outcome(match, wrestler);
    const label = {
      win: "VICTORIA", loss: "DERROTA", draw: "EMPATE",
      unknown: "SIN RESULTADO"
    }[result] || "COMBATE";

    return `<article class="tw-profile-match">
      <div>
        <strong>${esc(match.championship ? `${match.championship} · ` : "")}${esc(match.match || match.stipulation || match.type || "COMBATE")}</strong>
        <small>${esc(item.event.name || item.event.id)} · ${esc(dateLabel(item.event.date))}<br>${esc(names.join(" · "))}</small>
      </div>
      <span class="tw-profile-result">${label}</span>
    </article>`;
  }).join("");
}

function render(wrestler, allMatches, titles) {
  const own = allMatches.filter(item => belongs(item.match, wrestler));
  const record = matchRecord(own, wrestler);
  const people = peopleFor(wrestler);
  const reigns = reignsFor(wrestler, titles);
  const rivals = rivalsFor(own, wrestler);
  const titleStats = titleSummary(own, reigns);

  const peopleHTML = people.map(({ person, assignment }) =>
    `<article class="tw-profile-item">
      <div class="tw-profile-item-title"><a href="persona.html?id=${encodeURIComponent(person.id)}">${esc(person.name)}</a><b>${esc(person.status || "")}</b></div>
      <small>${esc(period(assignment.from, assignment.to))}</small>
    </article>`
  ).join("");

  const rivalHTML = rivals.map(item =>
    `<article class="tw-profile-item">
      <div class="tw-profile-item-title"><a href="superstar.html?id=${encodeURIComponent(item.wrestler.id)}">${esc(item.wrestler.name)}</a><b>${item.matches} combates</b></div>
      <small>${item.wins} victorias · ${item.losses} derrotas · ${item.draws} empates</small>
    </article>`
  ).join("");

  const reignHTML = reigns.map(({ championship, reign }) =>
    `<article class="tw-profile-period">
      <strong><a href="championships.html">${esc(championship.name)}</a> · REINADO #${esc(reign.reignNumber || "—")}</strong>
      <small>${esc(period(reign.startDate, reign.endDate))} · ${esc(reign.event || "Evento no indicado")}</small>
      ${reign.description ? `<small>${esc(reign.description)}</small>` : ""}
    </article>`
  ).join("");

  const titleHTML = titleStats.map(item =>
    `<article class="tw-profile-title-card">
      <div><strong>${esc(item.name)}</strong><small>${item.reigns} reinados registrados · ${item.matches} combates titulares</small></div>
      <span class="tw-profile-title-count">${item.reigns}</span>
    </article>`
  ).join("");

  const image = currentImage(wrestler);
  const identityCount = (wrestler.timeline || []).length + (wrestler.alteregos || []).length;

  root.innerHTML = `
    <div class="tw-profile-top">
      <a class="tw-profile-back" href="roster.html">← ROSTER</a>
      <button class="tw-profile-theme" type="button" data-profile-theme-toggle>☼ TEMA</button>
    </div>

    <header class="tw-profile-hero">
      <img class="tw-profile-portrait" src="${esc(image)}" alt="${esc(wrestler.name)}">
      <div>
        <p class="tw-profile-kicker">TRIVIAS WRESTLING / SUPERSTAR PROFILE</p>
        <h1 class="tw-profile-title">${esc(wrestler.name)}</h1>
        ${wrestler.nickname ? `<p class="tw-profile-nickname">${esc(wrestler.nickname)}</p>` : ""}
        <div class="tw-profile-meta">
          <span>${esc(wrestler.brand || "MARCA NO INDICADA")}</span>
          <span>${esc(wrestler.stable || "SIN STABLE")}</span>
          <span>ID ${esc(wrestler.id)}</span>
        </div>
        <div class="tw-profile-actions">
          <a href="records.html?wrestler=${encodeURIComponent(wrestler.id)}">VER RÉCORD ↗</a>
          <a href="teams.html">EQUIPOS Y STABLES ↗</a>
        </div>
      </div>
    </header>

    ${statsHTML(record)}

    <nav class="tw-profile-nav">
      ${[["overview","RESUMEN"],["identities","TRAYECTORIA"],["titles","CAMPEONATOS"],["players","JUGADORES"],["rivalries","RIVALIDADES"],["matches","COMBATES"]]
        .map(([id, label]) => `<a href="#${id}">${label}</a>`).join("")}
    </nav>

    ${section("overview", "Resumen de carrera", `${own.length} APARICIONES`,
      `<div class="tw-profile-grid">
        <article class="tw-profile-item"><strong>${esc(wrestler.finisher || "Sin registrar")}</strong><small>FINISHER</small></article>
        <article class="tw-profile-item"><strong>${esc(wrestler.stable || "Sin stable")}</strong><small>AGRUPACIÓN ACTUAL</small></article>
      </div>`)}

    ${section("identities", "Trayectoria e identidades", `${identityCount} ETAPAS`, timelineHTML(wrestler))}

    ${section("titles", "Campeonatos y reinados", `${reigns.length} REINADOS`,
      `${reignHTML || '<p class="tw-profile-empty">No hay reinados completos vinculados a esta superestrella.</p>'}
      ${titleHTML ? `<h3>Participaciones en combates titulares</h3><div class="tw-profile-grid">${titleHTML}</div>` : ""}`)}

    ${section("players", "Jugadores que lo manejaron", `${people.length} PERÍODOS`,
      `<div class="tw-profile-grid">${peopleHTML}</div>`)}

    ${section("rivalries", "Rivalidades y enfrentamientos", `${rivals.length} RIVALES`,
      `<div class="tw-profile-grid">${rivalHTML}</div>`)}

    ${section("matches", "Historial completo de combates", `${own.length} COMBATES`,
      matchesHTML(own, wrestler))}
  `;

  const portrait = $(".tw-profile-portrait");
  portrait?.addEventListener("error", () => {
    portrait.src = "images/renders/Vacante.webp";
  }, { once: true });

  $("[data-profile-theme-toggle]")?.addEventListener("click", () => {
    const next = document.documentElement.dataset.profileTheme === "dark" ? "light" : "dark";
    document.documentElement.dataset.profileTheme = next;
    try { localStorage.setItem("tw-profile-theme", next); } catch {}
  });

  document.title = `${wrestler.name} | Trivias Wrestling`;
}

async function start() {
  try {
    buildAliases();

    const id = new URLSearchParams(location.search).get("id");
    if (!id) throw new Error("Falta el ID. Abrí la ficha desde Roster o Alumni.");

    const wrestler = wrestlers.find(item => String(item.id) === String(id));
    if (!wrestler) throw new Error(`No existe la superestrella ${id}.`);

    const [matches, titles] = await Promise.all([loadEvents(), loadTitles()]);
    render(wrestler, matches, titles);

    let theme = "dark";
    try { theme = localStorage.getItem("tw-profile-theme") || "dark"; } catch {}
    document.documentElement.dataset.profileTheme = theme;
  } catch (error) {
    root.innerHTML = `<div class="tw-profile-empty">
      <strong>No se pudo cargar la ficha</strong><br>
      ${esc(error.message)}<br><a href="roster.html">VOLVER AL ROSTER</a>
    </div>`;
  }
}

start();

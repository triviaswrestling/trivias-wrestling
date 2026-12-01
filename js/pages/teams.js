/* =========================================================================
   TRIVIAS WRESTLING — TEAMS
   Catálogo + ficha integrada. La base de equipos y luchadores sigue separada
   en sus archivos de datos; aquí vive toda la lógica de esta página.
   ========================================================================= */

import { teams } from "../equipos.js";
import { wrestlers } from "../luchadores.js";

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

const featuredRoot = $("[data-team-featured]");
const gridRoot = $("[data-team-grid]");
const searchInput = $("[data-team-search]");
const countLabel = $("[data-team-count]");
const emptyLabel = $("[data-team-empty]");
const detail = $("[data-team-detail]");
const detailPanel = $(".tw-team-detail-panel", detail);
const detailScroll = $("[data-detail-scroll]");
const themeButton = $("[data-theme-toggle]");
const detailThemeButton = $("[data-detail-theme]");

const allTeams = Array.isArray(teams) ? teams : [];
const allWrestlers = Array.isArray(wrestlers) ? wrestlers : [];
let activeType = "all";
let activeStatus = "all";
let searchTerm = "";
let lastFocusedElement = null;
let currentTeam = null;

function safe(value = "") {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

function typeLabel(type) {
  const value = String(type || "").toLowerCase();
  if (["tag", "team", "tag team", "pareja"].includes(value)) return "TAG TEAM";
  if (["trio", "trios", "trío", "tríos"].includes(value)) return "TRÍO";
  return "STABLE";
}

function normalType(type) {
  const value = String(type || "").toLowerCase();
  if (["tag", "team", "tag team", "pareja"].includes(value)) return "tag";
  if (["trio", "trios", "trío", "tríos"].includes(value)) return "trio";
  return "stable";
}

function teamImage(team) {
  return typeof team.image === "string" ? team.image.trim() : "";
}

function teamIds(team) {
  if (Array.isArray(team.id)) return team.id.filter(Boolean).map(String);
  return [];
}

function findWrestler(id) {
  const key = String(id || "").trim().toLocaleLowerCase("es");
  return allWrestlers.find(w => [w.id, w.name].some(value =>
    String(value || "").trim().toLocaleLowerCase("es") === key
  ));
}

function currentRender(wrestler) {
  if (!wrestler) return "";
  const timeline = Array.isArray(wrestler.timeline) ? wrestler.timeline : [];
  const current = [...timeline].reverse().find(item => item && item.to == null && item.image);
  if (current) return current.image;
  const withImage = [...timeline].reverse().find(item => item && item.image);
  if (withImage) return withImage.image;
  const alteregos = Array.isArray(wrestler.alteregos) ? wrestler.alteregos : [];
  const alterego = [...alteregos].reverse().find(item => item && item.to == null && item.image)
    || [...alteregos].reverse().find(item => item && item.image);
  return alterego?.image || "";
}

function datePeriod(from, to) {
  const start = from || "FECHA NO INDICADA";
  const end = to == null ? "ACTUALIDAD" : (to || "FECHA NO INDICADA");
  return `${start} — ${end}`;
}

function cardMarkup(team, index, featured = false) {
  const name = safe(team.name || "Equipo sin nombre");
  const image = teamImage(team);
  const imageMarkup = image
    ? `<img class="tw-team-card__image" src="${safe(image)}" alt="Logo de ${name}" loading="lazy">`
    : `<span class="tw-team-card__fallback">${name}</span>`;
  return `
    <button class="tw-team-card ${featured ? "tw-team-card--featured" : ""}" type="button"
      data-team-index="${index}" aria-label="Abrir ${name}">
      <span class="tw-team-card__visual">${imageMarkup}</span>
      <span class="tw-team-card__footer">
        <span class="tw-team-card__name">${name}</span>
        <span class="tw-team-card__arrow" aria-hidden="true">›</span>
      </span>
    </button>`;
}

function filteredTeams() {
  return allTeams.map((team, index) => ({ team, index })).filter(({ team }) => {
    const matchesType = activeType === "all" || normalType(team.type) === activeType;
    const matchesStatus = activeStatus === "all"
      || String(team.status || "").toLowerCase() === activeStatus.toLowerCase();
    const haystack = [team.name, typeLabel(team.type), team.status, ...teamIds(team)]
      .join(" ").toLocaleLowerCase("es");
    return matchesType && matchesStatus && haystack.includes(searchTerm);
  });
}

function bindImageFallback(root) {
  $$("img", root).forEach(img => img.addEventListener("error", () => {
    img.classList.add("is-broken");
    img.alt = "Imagen no disponible";
  }, { once: true }));
}

function renderCatalog() {
  const results = filteredTeams();
  const featured = results.slice(0, 2);
  const regular = results.slice(2);

  featuredRoot.innerHTML = featured.map(({ team, index }) => cardMarkup(team, index, true)).join("");
  gridRoot.innerHTML = regular.map(({ team, index }) => cardMarkup(team, index)).join("");
  bindImageFallback(featuredRoot);
  bindImageFallback(gridRoot);

  countLabel.textContent = `${results.length} ${results.length === 1 ? "AGRUPACIÓN" : "AGRUPACIONES"}`;
  emptyLabel.hidden = results.length !== 0;
  if (!results.length) {
    featuredRoot.innerHTML = "";
    gridRoot.innerHTML = "";
  }
}

function memberPeriods(team, wrestlerId) {
  const periods = [];
  (Array.isArray(team.timeline) ? team.timeline : []).forEach(stage => {
    (Array.isArray(stage.members) ? stage.members : []).forEach(member => {
      if (String(member.id || "").toLowerCase() === String(wrestlerId).toLowerCase()) {
        periods.push({ from: member.from || stage.from, to: member.to ?? stage.to });
      }
    });
  });
  if (!periods.length && (team.from || team.to)) periods.push({ from: team.from, to: team.to });
  return periods;
}

function renderMembers(team) {
  const stageMembers = [];
  (Array.isArray(team.timeline) ? team.timeline : []).forEach(stage => {
    (Array.isArray(stage.members) ? stage.members : []).forEach(member => {
      const id = member.id || member.name;
      if (id && !stageMembers.some(existing => existing.id === id)) stageMembers.push({ id, member });
    });
  });

  const ids = stageMembers.length ? stageMembers.map(item => item.id) : teamIds(team);
  if (!ids.length) {
    $("[data-detail-members]").innerHTML = `<p class="tw-empty-note">No hay integrantes registrados.</p>`;
    return;
  }

  $("[data-detail-members]").innerHTML = ids.map(id => {
    const wrestler = findWrestler(id);
    const memberRecord = stageMembers.find(item => item.id === id)?.member;
    const image = currentRender(wrestler);
    const displayName = wrestler?.name || id;
    const periods = memberPeriods(team, id);
    const periodMarkup = periods.length
      ? periods.map(period => `<span class="tw-member-period">${safe(datePeriod(period.from, period.to))}</span>`).join("")
      : `<span class="tw-member-period">PERÍODO NO INDICADO</span>`;
    const imageMarkup = image
      ? `<img src="${safe(image)}" alt="${safe(displayName)}" loading="lazy">`
      : `<span class="tw-member-no-image">${safe(displayName)}</span>`;
    return `
      <article class="tw-member-card">
        <div class="tw-member-portrait">${imageMarkup}</div>
        <div class="tw-member-caption">
          <h4>${safe(displayName)}</h4>
          ${periodMarkup}
        </div>
      </article>`;
  }).join("");
  bindImageFallback($("[data-detail-members]"));
}

function renderMatches(team) {
  const root = $("[data-detail-matches]");
  const matches = Array.isArray(team.matches) ? team.matches : [];
  if (!matches.length) {
    root.innerHTML = `<p class="tw-empty-note">El historial de luchas todavía no está cargado en la base de datos. Esta sección queda preparada para mostrar los combates del equipo cuando estén conectados los registros de eventos.</p>`;
    return;
  }

  root.innerHTML = `<div class="tw-match-track">${matches.map((match, index) => {
    if (Array.isArray(match)) {
      const [date, event, opponents, result] = match;
      return `<article class="tw-match-item"><span class="tw-match-point">${index + 1}</span><div><time>${safe(date || "FECHA")}</time><h4>${safe(event || "Combate")}</h4><p>${safe(opponents || "")}</p><strong>${safe(result || "")}</strong></div></article>`;
    }
    return `<article class="tw-match-item"><span class="tw-match-point">${index + 1}</span><div><time>${safe(match.date || "FECHA")}</time><h4>${safe(match.event || match.name || "Combate")}</h4><p>${safe(match.match || match.opponent || match.description || "")}</p><strong>${safe(match.result || "")}</strong></div></article>`;
  }).join("")}</div>`;
}

function renderAchievements(team) {
  const root = $("[data-detail-achievements]");
  const achievements = Array.isArray(team.achievements) ? team.achievements : [];
  if (!achievements.length) {
    root.innerHTML = `<p class="tw-empty-note">Todavía no hay logros asociados a este equipo. Se mostrarán aquí los campeonatos y reconocimientos obtenidos durante su período de actividad cuando esos datos estén registrados.</p>`;
    return;
  }
  root.innerHTML = `<div class="tw-achievement-list">${achievements.map(item => {
    if (typeof item === "string") return `<article class="tw-achievement-item"><span>★</span><p>${safe(item)}</p></article>`;
    return `<article class="tw-achievement-item"><span>★</span><p><strong>${safe(item.title || item.name || "Logro")}</strong>${item.date ? `<small>${safe(item.date)}</small>` : ""}${item.description ? `<small>${safe(item.description)}</small>` : ""}</p></article>`;
  }).join("")}</div>`;
}

function openTeam(index) {
  const team = allTeams[index];
  if (!team) return;
  currentTeam = team;
  lastFocusedElement = document.activeElement;

  $("[data-detail-type]").textContent = typeLabel(team.type);
  $("[data-detail-title]").textContent = team.name || "EQUIPO";
  $("[data-detail-status]").textContent = team.status || "ESTADO NO INDICADO";
  const firstPeriod = Array.isArray(team.timeline) && team.timeline.length
    ? team.timeline[0] : team;
  $("[data-detail-period]").textContent = datePeriod(firstPeriod.from, firstPeriod.to);

  renderMembers(team);
  renderMatches(team);
  renderAchievements(team);

  detail.classList.add("is-open");
  detail.setAttribute("aria-hidden", "false");
  document.body.classList.add("tw-team-detail-open");
  detailScroll.scrollTop = 0;
  window.setTimeout(() => detailPanel.focus({ preventScroll: true }), 320);
}

function closeTeam() {
  if (!detail.classList.contains("is-open")) return;
  detail.classList.remove("is-open");
  detail.setAttribute("aria-hidden", "true");
  document.body.classList.remove("tw-team-detail-open");
  currentTeam = null;
  if (lastFocusedElement?.focus) lastFocusedElement.focus();
}

function applyTheme(theme) {
  const next = theme === "light" ? "light" : "dark";
  document.documentElement.dataset.teamsTheme = next;
  try { localStorage.setItem("tw-teams-theme", next); } catch (_) {}
  const dark = next === "dark";
  themeButton.setAttribute("aria-label", dark ? "Cambiar a modo claro" : "Cambiar a modo oscuro");
  $("[data-theme-icon]").textContent = dark ? "☼" : "☾";
  $("[data-theme-label]").textContent = dark ? "CLARO" : "OSCURO";
  detailThemeButton.textContent = dark ? "☼" : "☾";
  const meta = $("meta[name='theme-color']");
  if (meta) meta.content = dark ? "#090909" : "#f4f4f4";
}

function initTheme() {
  let saved = "dark";
  try { saved = localStorage.getItem("tw-teams-theme") || "dark"; } catch (_) {}
  applyTheme(saved);
  const toggle = () => applyTheme(document.documentElement.dataset.teamsTheme === "dark" ? "light" : "dark");
  themeButton.addEventListener("click", toggle);
  detailThemeButton.addEventListener("click", toggle);
}

searchInput.addEventListener("input", () => {
  searchTerm = searchInput.value.trim().toLocaleLowerCase("es");
  renderCatalog();
});

$$("[data-team-filter]").forEach(button => button.addEventListener("click", () => {
  activeType = button.dataset.teamFilter || "all";
  $$("[data-team-filter]").forEach(item => {
    const active = item === button;
    item.classList.toggle("is-active", active);
    item.setAttribute("aria-pressed", String(active));
  });
  renderCatalog();
}));

$$("[data-status-filter]").forEach(button => button.addEventListener("click", () => {
  activeStatus = button.dataset.statusFilter || "all";
  $$("[data-status-filter]").forEach(item => {
    const active = item === button;
    item.classList.toggle("is-active", active);
    item.setAttribute("aria-pressed", String(active));
  });
  renderCatalog();
}));

document.addEventListener("click", event => {
  const card = event.target.closest("[data-team-index]");
  if (card) openTeam(Number(card.dataset.teamIndex));
  if (event.target.closest("[data-detail-back]")) closeTeam();
});

document.addEventListener("keydown", event => {
  if (event.key === "Escape") closeTeam();
});

// Evita el gesto de zoom por pellizco en Safari/iOS. El meta viewport cubre Android.
document.addEventListener("gesturestart", event => event.preventDefault(), { passive: false });
document.addEventListener("gesturechange", event => event.preventDefault(), { passive: false });

initTheme();
renderCatalog();

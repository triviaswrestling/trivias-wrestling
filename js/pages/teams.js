/* =========================================================================
   TRIVIAS WRESTLING — TEAMS PAGE
   Lee la base existente de js/equipos.js. No duplica ni modifica los datos.
   ========================================================================= */

import { teams } from "../equipos.js";

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

const featuredRoot = $(`[data-team-featured]`);
const gridRoot = $(`[data-team-grid]`);
const searchInput = $(`[data-team-search]`);
const countLabel = $(`[data-team-count]`);
const emptyLabel = $(`[data-team-empty]`);
const modal = $(`[data-team-modal]`);
const themeButton = $(`[data-theme-toggle]`);

const allTeams = Array.isArray(teams) ? teams : [];
let activeFilter = "all";
let searchTerm = "";
let lastFocusedElement = null;

function escapeHTML(value = "") {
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

function teamNames(team) {
  if (Array.isArray(team.id)) return team.id.filter(Boolean).map(String);
  return [];
}

function cardMarkup(team, index, featured = false) {
  const name = escapeHTML(team.name || "Equipo sin nombre");
  const image = teamImage(team);
  const imageMarkup = image
    ? `<img class="tw-team-card__image" src="${escapeHTML(image)}" alt="Logo de ${name}" loading="lazy">`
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
    const matchesType = activeFilter === "all" || normalType(team.type) === activeFilter;
    const haystack = [team.name, typeLabel(team.type), ...teamNames(team)].join(" ").toLocaleLowerCase("es");
    return matchesType && haystack.includes(searchTerm);
  });
}

function render() {
  const results = filteredTeams();
  const featured = results.slice(0, 2);
  const regular = results.slice(2);

  featuredRoot.innerHTML = featured.map(({ team, index }) => cardMarkup(team, index, true)).join("");
  gridRoot.innerHTML = regular.map(({ team, index }) => cardMarkup(team, index)).join("");

  [...featuredRoot.querySelectorAll("img"), ...gridRoot.querySelectorAll("img")].forEach(img => {
    img.addEventListener("error", () => {
      const fallback = document.createElement("span");
      fallback.className = "tw-team-card__fallback";
      fallback.textContent = img.alt.replace(/^Logo de /, "");
      img.replaceWith(fallback);
    }, { once: true });
  });

  countLabel.textContent = `${results.length} ${results.length === 1 ? "AGRUPACIÓN" : "AGRUPACIONES"}`;
  emptyLabel.hidden = results.length !== 0;

  if (results.length === 0) {
    featuredRoot.innerHTML = "";
    gridRoot.innerHTML = "";
  }
}

function formatPeriod(from, to) {
  const start = from || "Fecha no indicada";
  const end = to === null || to === undefined ? "Actualidad" : (to || "Fecha no indicada");
  return `${start} — ${end}`;
}

function openTeam(index) {
  const team = allTeams[index];
  if (!team) return;
  lastFocusedElement = document.activeElement;

  const image = teamImage(team);
  const modalImage = $(`[data-modal-image]`);
  if (image) {
    modalImage.src = image;
    modalImage.alt = `Logo de ${team.name || "equipo"}`;
    modalImage.hidden = false;
    modalImage.onerror = () => { modalImage.hidden = true; };
  } else {
    modalImage.removeAttribute("src");
    modalImage.hidden = true;
  }

  $(`[data-modal-type]`).textContent = typeLabel(team.type);
  $(`[data-modal-title]`).textContent = team.name || "Equipo";
  $(`[data-modal-status]`).textContent = team.status || "Estado no indicado";

  const historyRoot = $(`[data-modal-history]`);
  const groups = Array.isArray(team.timeline) ? team.timeline : [];
  if (groups.length) {
    historyRoot.innerHTML = groups.map((period, i) => {
      const members = Array.isArray(period.members) ? period.members : [];
      const memberMarkup = members.length
        ? `<p><strong>Integrantes:</strong> ${members.map(member => escapeHTML(member.id || "Sin nombre")).join(", ")}</p>`
        : "";
      return `<section class="tw-team-history-group"><h3>${groups.length > 1 ? `ETAPA ${i + 1}` : "HISTORIAL"}</h3><p>${escapeHTML(formatPeriod(period.from, period.to))}</p>${memberMarkup}</section>`;
    }).join("");
  } else {
    const names = teamNames(team);
    historyRoot.innerHTML = `<section class="tw-team-history-group"><h3>INTEGRANTES</h3><p>${names.length ? names.map(escapeHTML).join(", ") : "Sin integrantes cargados"}</p></section>`;
    if (team.from || team.to) {
      historyRoot.innerHTML += `<section class="tw-team-history-group"><h3>ACTIVIDAD</h3><p>${escapeHTML(formatPeriod(team.from, team.to))}</p></section>`;
    }
  }

  modal.hidden = false;
  document.body.style.overflow = "hidden";
  $(`[data-modal-close]`, modal).focus();
}

function closeModal() {
  if (modal.hidden) return;
  modal.hidden = true;
  document.body.style.overflow = "";
  if (lastFocusedElement && typeof lastFocusedElement.focus === "function") lastFocusedElement.focus();
}

function applyTheme(theme) {
  const next = theme === "light" ? "light" : "dark";
  document.documentElement.dataset.teamsTheme = next;
  try { localStorage.setItem("tw-teams-theme", next); } catch (_) {}
  const isDark = next === "dark";
  themeButton.setAttribute("aria-label", isDark ? "Cambiar a modo claro" : "Cambiar a modo oscuro");
  $(`[data-theme-icon]`).textContent = isDark ? "☼" : "☾";
  $(`[data-theme-label]`).textContent = isDark ? "CLARO" : "OSCURO";
  const metaTheme = $("meta[name='theme-color']");
  if (metaTheme) metaTheme.content = isDark ? "#090909" : "#f4f4f4";
}

function initTheme() {
  let saved = "dark";
  try { saved = localStorage.getItem("tw-teams-theme") || "dark"; } catch (_) {}
  applyTheme(saved);
  themeButton.addEventListener("click", () => {
    applyTheme(document.documentElement.dataset.teamsTheme === "dark" ? "light" : "dark");
  });
}

searchInput.addEventListener("input", () => {
  searchTerm = searchInput.value.trim().toLocaleLowerCase("es");
  render();
});

$$(`[data-team-filter]`).forEach(button => {
  button.addEventListener("click", () => {
    activeFilter = button.dataset.teamFilter || "all";
    $$(`[data-team-filter]`).forEach(item => {
      const active = item === button;
      item.classList.toggle("is-active", active);
      item.setAttribute("aria-pressed", String(active));
    });
    render();
  });
});

document.addEventListener("click", event => {
  const card = event.target.closest("[data-team-index]");
  if (card) openTeam(Number(card.dataset.teamIndex));
  if (event.target.closest("[data-modal-close]")) closeModal();
});

document.addEventListener("keydown", event => {
  if (event.key === "Escape") closeModal();
});

initTheme();
render();


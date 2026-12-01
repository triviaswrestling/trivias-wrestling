
/* =========================================================================
   TRIVIAS WRESTLING — CAMPEONATOS.JS
   Catálogo, reinados, campeones e historial.
   Referencias mediante nombres canónicos.
   ========================================================================= */

import { getWrestler } from "./luchadores.js";
import { teams } from "./equipos.js";

/* 1. CATÁLOGO DE CAMPEONATOS */

export const championships = [
  { id: "wwe-championship", name: "WWE Championship", promotion: "WWE", category: "world", image: "images/championships/wwe.webp", file: "wwe-championship.json" },
  { id: "world-championship", name: "World Championship", promotion: "WWE", category: "world", image: "images/championships/world.webp", file: "world-championship.json" },
  { id: "intercontinental-championship", name: "Intercontinental Championship", promotion: "WWE", category: "singles", image: "images/championships/intercontinental.webp", file: "intercontinental-championship.json" },
  { id: "usa-championship", name: "United States Championship", promotion: "WWE", category: "singles", image: "images/championships/usa.webp", file: "usa-championship.json" },
  { id: "world-tag-championship", name: "World Tag Team Championship", promotion: "WWE", category: "tag-team", image: "images/championships/world-tag.webp", file: "world-tag-championship.json" },
  { id: "speed-championship", name: "Speed Championship", promotion: "WWE", category: "singles", image: "", file: "speed-championship.json" },
  { id: "nxt-championship", name: "NXT Championship", promotion: "WWE", category: "singles", image: "images/championships/nxt.webp", file: "nxt-championship.json" },
  { id: "crown-jewel-championship", name: "Crown Jewel Championship", promotion: "WWE", category: "singles", image: "", file: "crown-jewel-championship.json" },
  { id: "aaa-megacampeonato", name: "AAA Megacampeonato", promotion: "AAA", category: "world", image: "", file: "aaa-megacampeonato.json" },
  { id: "aew-championship", name: "AEW Championship", promotion: "AEW", category: "world", image: "", file: "aew-championship.json" }
];

/* 2. ALMACENAMIENTO */

const reignsData = new Map();
let loaded = false;
let loadingPromise = null;

/* 3. FECHAS */

export function parseChampionshipDate(value) {
  if (!value) return null;

  if (value instanceof Date) return value;

  const text = String(value).trim();

  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) {
    const [year, month, day] = text.split("-").map(Number);
    return new Date(year, month - 1, day);
  }

  if (/^\d{2}\/\d{2}\/\d{4}$/.test(text)) {
    const [day, month, year] = text.split("/").map(Number);
    return new Date(year, month - 1, day);
  }

  return null;
}

export function formatChampionshipDate(value) {
  const date = parseChampionshipDate(value);

  if (!date) return "";

  return date.toLocaleDateString("es-AR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric"
  });
}

export function getReignDuration(reign, now = new Date()) {
  const start = parseChampionshipDate(reign?.startDate);
  const end = reign?.endDate
    ? parseChampionshipDate(reign.endDate)
    : now;

  if (!start || !end) return 0;

  return Math.max(
    0,
    Math.floor((end - start) / 86400000)
  );
}

/* 4. CARGA DE JSON */

export async function loadChampionships({ force = false } = {}) {
  if (loaded && !force) return getChampionships();

  if (loadingPromise && !force) return loadingPromise;

  loadingPromise = Promise.all(
    championships.map(async championship => {
      const url = new URL(
        `../data/campeonatos/${championship.file}`,
        import.meta.url
      );

      const response = await fetch(url);

      if (!response.ok) {
        throw new Error(
          `No se pudo cargar ${championship.file}: ${response.status}`
        );
      }

      const data = await response.json();

      if (!Array.isArray(data)) {
        throw new Error(
          `${championship.file} debe contener un array de reinados`
        );
      }

      return [championship.id, data];
    })
  )
    .then(results => {
      reignsData.clear();

      results.forEach(([id, reigns]) => {
        reignsData.set(id, reigns);
      });

      loaded = true;
      return getChampionships();
    })
    .catch(error => {
      loadingPromise = null;
      throw error;
    });

  return loadingPromise;
}

/* 5. CONSULTAS DE CAMPEONATOS */

export function getChampionships() {
  return [...championships];
}

export function getChampionship(identifier) {
  if (!identifier) return null;

  return championships.find(championship =>
    championship.id === identifier ||
    championship.name.toLowerCase() ===
      String(identifier).toLowerCase()
  ) ?? null;
}

export function getChampionshipReigns(identifier) {
  const championship = getChampionship(identifier);

  if (!championship) return [];

  return reignsData.get(championship.id) ?? [];
}

/* 6. REINADO ACTUAL */

export function getCurrentReign(identifier) {
  return getChampionshipReigns(identifier).find(
    reign => reign.endDate === null
  ) ?? null;
}

export function getCurrentChampion(identifier) {
  const reign = getCurrentReign(identifier);

  return reign ? getReignChampion(reign) : null;
}

/* 7. IDENTIFICAR CAMPEÓN */

export function getReignChampion(reign) {
  if (!reign?.champion) return null;

  const wrestler = getWrestler(reign.champion);

  if (wrestler) {
    return {
      type: "wrestler",
      data: wrestler
    };
  }

  const team = teams.find(item =>
    item.name.toLowerCase() ===
    String(reign.champion).toLowerCase()
  );

  if (team) {
    return {
      type: "team",
      data: team
    };
  }

  return null;
}

/* 8. RENDERS HISTÓRICOS */

export function getReignImages(reign) {
  if (!reign) return [];

  if (Array.isArray(reign.images)) {
    return reign.images;
  }

  if (reign.image) {
    return [{
      wrestler: reign.champion,
      image: reign.image
    }];
  }

  return [];
}

/* 9. HISTORIAL DE UN LUCHADOR */

export function getWrestlerChampionshipHistory(identifier) {
  if (!identifier) return [];

  const target = String(identifier).toLowerCase();
  const history = [];

  championships.forEach(championship => {
    getChampionshipReigns(championship.id).forEach(reign => {
      const isChampion = String(reign.champion).toLowerCase() === target;

      const appearsInImages = getReignImages(reign).some(item =>
        String(item.wrestler).toLowerCase() === target
      );

      if (isChampion || appearsInImages) {
        history.push({
          championship,
          reign
        });
      }
    });
  });

  return history;
}

/* 10. ESTADÍSTICAS */

export function getChampionshipStats(identifier) {
  const reigns = getChampionshipReigns(identifier);

  return {
    totalReigns: reigns.length,
    currentReign: getCurrentReign(identifier),
    currentChampion: getCurrentChampion(identifier),
    longestReign: reigns.reduce((longest, reign) =>
      !longest ||
      getReignDuration(reign) > getReignDuration(longest)
        ? reign
        : longest,
      null
    )
  };
}

/* 11. BÚSQUEDA */

export function searchChampionships(query) {
  const value = String(query ?? "").trim().toLowerCase();

  if (!value) return getChampionships();

  return championships.filter(championship =>
    championship.name.toLowerCase().includes(value) ||
    championship.promotion.toLowerCase().includes(value) ||
    championship.category.toLowerCase().includes(value)
  );
}

/* 12. VALIDACIÓN */

export function validateChampionshipData() {
  const errors = [];

  championships.forEach(championship => {
    const reigns = getChampionshipReigns(championship.id);

    const currentReigns = reigns.filter(
      reign => reign.endDate === null
    );

    if (currentReigns.length > 1) {
      errors.push(
        `${championship.name}: hay más de un reinado actual`
      );
    }

    reigns.forEach((reign, index) => {
      if (!reign.champion) {
        errors.push(
          `${championship.name}: falta el campeón en el reinado ${index + 1}`
        );
      }

      if (!reign.startDate || !parseChampionshipDate(reign.startDate)) {
        errors.push(
          `${championship.name}: fecha inicial inválida en reinado ${index + 1}`
        );
      }

      if (reign.endDate && !parseChampionshipDate(reign.endDate)) {
        errors.push(
          `${championship.name}: fecha final inválida en reinado ${index + 1}`
        );
      }

      if (reign.endDate === null && !reign.image && !reign.images?.length) {
        errors.push(
          `${championship.name}: falta el render del reinado actual`
        );
      }

      if (reign.endDate !== null && reign.endDate &&
          parseChampionshipDate(reign.endDate) <
          parseChampionshipDate(reign.startDate)) {
        errors.push(
          `${championship.name}: la fecha final es anterior a la inicial`
        );
      }
    });
  });

  return {
    valid: errors.length === 0,
    errors
  };
}

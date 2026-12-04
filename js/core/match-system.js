
/* ==========================================================
   TRIVIAS WRESTLING — MATCH SYSTEM
   Lector universal de formatos y lados
   ========================================================== */

const SIDE_KEYS = [
  "sideA", "sideB", "sideC", "sideD",
  "sideE", "sideF", "sideG", "sideH"
];

const arr = value => Array.isArray(value) ? value : [];

const norm = value => String(value ?? "")
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .toLowerCase()
  .replace(/[^a-z0-9]/g, "");

function person(value) {
  if (typeof value === "string" || typeof value === "number") {
    return { name: String(value) };
  }

  if (!value || typeof value !== "object") {
    return { name: "" };
  }

  return {
    ...value,
    name: value.name ||
      value.wrestlerName ||
      value.displayName ||
      value.wrestlerId ||
      ""
  };
}

function normalizeMatchData(raw) {
  if (Array.isArray(raw)) {
    const metadata =
      raw[4] && typeof raw[4] === "object" ? raw[4] : {};

    if (Array.isArray(raw[0]) && Array.isArray(raw[1])) {
      return {
        ...metadata,
        type: metadata.type || "TAG TEAM",
        sideA: raw[0],
        sideB: raw[1],
        scores: [raw[2], raw[3]]
      };
    }

    return {
      ...metadata,
      type: metadata.type || "SINGLES",
      wrestler1: raw[0],
      wrestler2: raw[1],
      score1: raw[2],
      score2: raw[3]
    };
  }

  const match = raw && typeof raw === "object" ? raw : {};

  let participants = [];

  if (SIDE_KEYS.some(key => Array.isArray(match[key]))) {
    SIDE_KEYS.forEach((key, sideIndex) => {
      arr(match[key]).forEach(member => {
        participants.push({
          ...person(member),
          side: String.fromCharCode(65 + sideIndex)
        });
      });
    });
  } else if (Array.isArray(match.sides)) {
    match.sides.forEach((side, sideIndex) => {
      arr(side.members || side.participants).forEach(member => {
        participants.push({
          ...person(member),
          side: String.fromCharCode(65 + sideIndex),
          teamId: side.teamId || side.id
        });
      });
    });
  } else if (
    Array.isArray(match.team1) ||
    Array.isArray(match.team2)
  ) {
    arr(match.team1).forEach(member => {
      participants.push({
        ...person(member),
        side: "A"
      });
    });

    arr(match.team2).forEach(member => {
      participants.push({
        ...person(member),
        side: "B"
      });
    });
  } else if (match.wrestler1 || match.wrestler2) {
    participants = [
      {
        name: match.wrestler1 || "",
        wrestlerId: match.wrestler1Id,
        side: "A"
      },
      {
        name: match.wrestler2 || "",
        wrestlerId: match.wrestler2Id,
        side: "B"
      }
    ];
  } else {
    participants = arr(match.participants).map(person);
  }

  return {
    ...match,
    participants
  };
}

function getMatchParticipants(raw) {
  return normalizeMatchData(raw).participants;
}

function getMatchScores(raw, sides = null) {
  const match = normalizeMatchData(raw);
  const count = sides?.length || 0;

  let scores = [];

  if (Array.isArray(match.scores)) {
    scores = match.scores;
  } else if (Array.isArray(match.sideScores)) {
    scores = match.sideScores;
  } else if (
    match.score1 !== undefined ||
    match.score2 !== undefined
  ) {
    scores = [match.score1, match.score2];
  }

  if (count && scores.length === count) {
    return scores.map(value =>
      value === "" || value == null ? null : Number(value)
    );
  }

  if (count && sides.every(side => side.score != null)) {
    return sides.map(side => Number(side.score));
  }

  return [];
}

function getMatchSides(raw) {
  const match = normalizeMatchData(raw);
  const participants = match.participants;
  const scores = Array.isArray(match.scores)
    ? match.scores
    : Array.isArray(match.sideScores)
      ? match.sideScores
      : [];

  const makeSide = (key, label, members, score) => ({
    key,
    label: label || members
      .map(item => item.participant.name)
      .filter(Boolean)
      .join(" & "),
    members,
    score: score ?? null
  });

  // NUEVO FORMATO: sideA, sideB, sideC...
  const directSides = SIDE_KEYS
    .map((key, index) => {
      if (!Array.isArray(match[key])) return null;

      const members = [];
      let participantIndex = 0;

      participants.forEach((participant, indexInMatch) => {
        if (norm(participant.side) === norm(key.replace("side", ""))) {
          members.push({
            participant,
            index: indexInMatch
          });
          participantIndex++;
        }
      });

      if (!members.length) {
        arr(match[key]).forEach(member => {
          members.push({
            participant: person(member),
            index: participantIndex++
          });
        });
      }

      return makeSide(
        key.replace("side", ""),
        match[`${key}Label`] || "",
        members,
        scores[index]
      );
    })
    .filter(Boolean);

  if (directSides.length) return directSides;

  // FORMATO ALTERNATIVO: sides[]
  if (Array.isArray(match.sides) && match.sides.length) {
    let cursor = 0;

    return match.sides.map((side, index) => {
      const members = arr(side.members || side.participants)
        .map(member => ({
          participant: person(member),
          index: cursor++
        }));

      return makeSide(
        side.id || String.fromCharCode(65 + index),
        side.name || side.label || "",
        members,
        side.score ?? scores[index]
      );
    });
  }

  // FORMATO ANTIGUO: team1 / team2
  if (
    Array.isArray(match.team1) ||
    Array.isArray(match.team2)
  ) {
    const first = participants.filter(p => norm(p.side) === "a");
    const second = participants.filter(p => norm(p.side) === "b");

    return [
      makeSide("A", "", first.map(p => ({
        participant: p,
        index: participants.indexOf(p)
      })), scores[0] ?? match.score1),

      makeSide("B", "", second.map(p => ({
        participant: p,
        index: participants.indexOf(p)
      })), scores[1] ?? match.score2)
    ].filter(side => side.members.length);
  }

  // PARTICIPANTES CON SIDE / TEAM ID
  const groups = new Map();

  participants.forEach((participant, index) => {
    const key = participant.side || participant.teamId;

    if (!key) return;

    if (!groups.has(String(key))) {
      groups.set(String(key), []);
    }

    groups.get(String(key)).push({
      participant,
      index
    });
  });

  if (groups.size >= 2) {
    return [...groups.entries()].map(([key, members], index) =>
      makeSide(
        key,
        members[0]?.participant.sideLabel || "",
        members,
        scores[index]
      )
    );
  }

  const type = norm(match.type || match.format);

  // TAG TEAM ANTIGUO: solo se conserva la división
  // automática cuando los equipos tienen igual cantidad.
  if (
    type.includes("tagteam") ||
    type === "team" ||
    type.includes("trios")
  ) {
    if (participants.length >= 4 && participants.length % 2 === 0) {
      const half = participants.length / 2;

      return [
        makeSide("A", "", participants.slice(0, half).map((p, i) => ({
          participant: p,
          index: i
        })), scores[0]),

        makeSide("B", "", participants.slice(half).map((p, i) => ({
          participant: p,
          index: i + half
        })), scores[1])
      ];
    }

    return [];
  }

  // HANDICAP: nunca se adivina qué miembros pertenecen a cada lado.
  if (type.includes("handicap")) return [];

  // SINGLES Y MULTI-WAY: cada participante es un lado.
  return participants.map((participant, index) =>
    makeSide(
      String.fromCharCode(65 + index),
      "",
      [{ participant, index }],
      scores[index]
    )
  );
}

function countType(count) {
  const labels = {
    3: "triple-threat",
    4: "fatal-four-way",
    5: "five-way",
    6: "six-way",
    7: "seven-way",
    8: "eight-way"
  };

  return labels[count] || "multi-way";
}

function inferMatchType(raw = {}) {
  const match = normalizeMatchData(raw);

  const description = norm([
    match.type,
    match.format
  ].filter(Boolean).join(" "));

  const sides = getMatchSides(match);
  const participants = match.participants;

  if (description.includes("royalrumble")) return "royal-rumble";
  if (description.includes("battleroyal")) return "battle-royal";

  if (description.includes("handicap")) return "handicap";

  if (description.includes("eliminationchamber")) {
    return "elimination-chamber";
  }

  if (description.includes("tagteam") ||
      description === "team" ||
      description.includes("trios")) {
    return "team";
  }

  if (sides.length >= 3) {
    return countType(sides.length);
  }

  if (sides.length === 2) {
    const a = sides[0].members.length;
    const b = sides[1].members.length;

    if (a !== b) return "handicap";
    if (a === 1 && b === 1) return "singles";

    return "team";
  }

  if (participants.length >= 3) {
    return countType(participants.length);
  }

  if (participants.length === 2) return "singles";

  return "unknown";
}

export {
  normalizeMatchData,
  getMatchParticipants,
  getMatchSides,
  getMatchScores,
  inferMatchType
};

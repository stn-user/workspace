const MONTHS = new Map([
  ["janvier", 1],
  ["fevrier", 2],
  ["mars", 3],
  ["avril", 4],
  ["mai", 5],
  ["juin", 6],
  ["juillet", 7],
  ["aout", 8],
  ["septembre", 9],
  ["octobre", 10],
  ["novembre", 11],
  ["decembre", 12]
]);

const SEASONS = new Map([
  ["printemps", { startMonth: 3, endMonth: 6 }],
  ["ete", { startMonth: 6, endMonth: 9 }],
  ["automne", { startMonth: 9, endMonth: 12 }],
  ["hiver", { startMonth: 12, endMonth: 3 }]
]);

function normalizeText(value) {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function containsPhrase(text, phrase) {
  return phrase !== "" && new RegExp(`(?:^| )${escapeRegExp(phrase)}(?: |$)`).test(text);
}

function isValidDate(year, month, day) {
  if (!Number.isInteger(year) || year < 1 || year > 9999 || month < 1 || month > 12) return false;
  const leapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const daysInMonth = [31, leapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return day >= 1 && day <= daysInMonth[month - 1];
}

function dateString(year, month, day) {
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function parseDate(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value ?? "");
  if (!match) return null;
  const [, year, month, day] = match.map(Number);
  return isValidDate(year, month, day) ? { year, month, day } : null;
}

function addYears(value, years) {
  const date = parseDate(value);
  if (!date) return null;
  const targetYear = date.year + years;
  if (targetYear > 9999) return null;
  const leapDayClamped = date.month === 2 && date.day === 29
    && !isValidDate(targetYear, date.month, date.day);
  return dateString(targetYear, date.month, leapDayClamped ? 28 : date.day);
}

function getMemberMatches(text, members) {
  const matches = [];
  for (const member of members) {
    if (typeof member?.id !== "string" || typeof member?.displayName !== "string") continue;
    const name = normalizeText(member.displayName);
    if (containsPhrase(text, name)) matches.push(member);
  }
  return matches;
}

function catalogMatches(text, catalog, getAliases) {
  const matches = [];
  for (const entry of catalog) {
    const aliases = getAliases(entry)
      .filter(alias => typeof alias === "string")
      .map(normalizeText)
      .filter(Boolean);
    if (aliases.some(alias => containsPhrase(text, alias))) matches.push(entry);
  }
  return matches;
}

function getDateBasis(text) {
  return /\b(?:importe|importee|importes|importees|ajoute|ajoutee|ajoutes|ajoutees|telecharge|telechargee|telecharges|telechargees)\b/.test(text)
    ? "import"
    : "capture";
}

function getExplanation(filter, phrase, reason) {
  return { filter, phrase, reason };
}

function clarification(filters, explanations, reason) {
  return { status: "clarification", filters, explanations, clarificationReason: reason };
}

const MONTH_PATTERN = "janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre";
const LEADING_ARTICLE = /^(?:le|la|les|l|un|une|des|du|de|d) /;

function removePhrase(text, phrase) {
  return text.replace(new RegExp(`(?:^| )${escapeRegExp(phrase)}(?= |$)`), " ").replace(/\s+/g, " ").trim();
}

// Groupes nommés : le libellé complet ou sans article initial (« les cousins » → « cousins »).
function getGroupMatches(text, groups) {
  const matches = [];
  for (const group of groups) {
    if (typeof group?.id !== "string" || typeof group?.label !== "string") continue;
    const full = normalizeText(group.label);
    const phrases = [full, full.replace(LEADING_ARTICLE, "")].filter(Boolean);
    const phrase = phrases.find(candidate => containsPhrase(text, candidate));
    if (phrase) matches.push({ group, phrase });
  }
  return matches;
}

function nextDay(value) {
  const date = new Date(`${value}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
}

// Périodes explicites du mode étendu : années, mois, dates et bornes ouvertes. Une borne est
// toujours exprimée en date de début inclusive / fin exclusive, comme le reste des filtres.
function parsePeriodRange(text, dateBasis) {
  const keys = dateBasis === "import"
    ? { start: "importDateStart", end: "importDateEndExclusive" }
    : { start: "captureDateStart", end: "captureDateEndExclusive" };
  const reasonPrefix = dateBasis === "import" ? "explicit-import-period" : "explicit-capture-period";
  const build = (phrase, start, endExclusive) => {
    if (start && endExclusive && start >= endExclusive) return { clarification: "invalid-period" };
    const filters = {};
    const explanations = [];
    if (start) {
      filters[keys.start] = start;
      explanations.push(getExplanation(keys.start, phrase, reasonPrefix));
    }
    if (endExclusive) {
      filters[keys.end] = endExclusive;
      explanations.push(getExplanation(keys.end, phrase, reasonPrefix));
    }
    return { filters, explanations };
  };
  const validYear = year => Number.isInteger(year) && year >= 1 && year <= 9998;

  const yearRange = /\b(?:entre|de|du)(?: l an)? (\d{4}) (?:et|a|au) (\d{4})\b/.exec(text);
  if (yearRange) {
    const [phrase, first, last] = yearRange;
    if (!validYear(Number(first)) || !validYear(Number(last)) || Number(first) > Number(last)) {
      return { clarification: "invalid-period" };
    }
    return build(phrase, `${first}-01-01`, `${String(Number(last) + 1).padStart(4, "0")}-01-01`);
  }

  const dateTokens = [...text.matchAll(new RegExp(`\\b(\\d{1,2}) (${MONTH_PATTERN}) (\\d{4})\\b`, "g"))];
  if (dateTokens.length >= 2 && /\b(?:entre|du)\b/.test(text)) {
    const [first, second] = dateTokens.map(match => ({
      phrase: match[0], day: Number(match[1]), month: MONTHS.get(match[2]), year: Number(match[3])
    }));
    if (![first, second].every(item => isValidDate(item.year, item.month, item.day))) {
      return { clarification: "invalid-date" };
    }
    const start = dateString(first.year, first.month, first.day);
    const end = dateString(second.year, second.month, second.day);
    return build(`${first.phrase} ${second.phrase}`, start, start <= end ? nextDay(end) : end);
  }

  const monthYear = new RegExp(`(?<!\\d )\\b(${MONTH_PATTERN}) (\\d{4})\\b`).exec(text);
  if (monthYear) {
    const month = MONTHS.get(monthYear[1]);
    const year = Number(monthYear[2]);
    if (!validYear(year) || (month === 12 && year === 9999)) return { clarification: "year-out-of-range" };
    const endYear = month === 12 ? year + 1 : year;
    return build(monthYear[0], dateString(year, month, 1), dateString(endYear, month === 12 ? 1 : month + 1, 1));
  }

  const open = /\b(depuis|apres|avant|jusqu a|jusqu en) (\d{4})\b/.exec(text);
  if (open) {
    const year = Number(open[2]);
    if (!validYear(year)) return { clarification: "year-out-of-range" };
    const edge = offset => dateString(year + offset, 1, 1);
    if (open[1] === "depuis") return build(open[0], edge(0), null);
    if (open[1] === "apres") return build(open[0], edge(1), null);
    if (open[1] === "avant") return build(open[0], null, edge(0));
    return build(open[0], null, edge(1));
  }
  return null;
}

function getPersonCombination(text, persons) {
  const names = persons.map(member => escapeRegExp(normalizeText(member.displayName))).join("|");
  const together = /\b(?:ensemble|avec|tous les (?:deux|trois|quatre|cinq)|toutes les (?:deux|trois|quatre|cinq))\b/.test(text);
  const either = /\bau moins (?:un|une)\b|\bl (?:un|une) des\b/.test(text)
    || (names !== "" && new RegExp(`(?:${names}) ou (?:${names})`).test(text));
  if (together && either) return "ambiguous";
  return together ? "all" : either ? "any" : null;
}

export function interpretMomentsLifeQuery(query, {
  members = [],
  places = [],
  events = [],
  groups = [],
  extended = false
} = {}) {
  if (typeof query !== "string" || query.trim() === "") {
    return clarification({}, [], "empty-query");
  }

  const text = normalizeText(query);
  const filters = {};
  const explanations = [];
  let clarificationReason = null;
  const matchedGroups = extended ? getGroupMatches(text, groups) : [];
  if (matchedGroups.length > 1) return clarification({}, [], "group-ambiguous");
  const group = matchedGroups[0]?.group ?? null;
  const matchedMembers = getMemberMatches(group ? removePhrase(text, matchedGroups[0].phrase) : text, members);
  const ageMatch = /\b(?:quand (?:il|elle) avait|avait|avait alors|a ses)\s+(\d{1,2})\s+ans?\b/.exec(text);

  if (extended) {
    const byName = new Map();
    for (const matched of matchedMembers) {
      const key = normalizeText(matched.displayName);
      byName.set(key, [...(byName.get(key) ?? []), matched]);
    }
    if ([...byName.values()].some(entries => entries.length > 1)) {
      return clarification({}, [], "person-ambiguous");
    }
  } else if (matchedMembers.length > 1) {
    return clarification({}, [], "person-ambiguous");
  }
  const multiplePeople = extended && (matchedMembers.length > 1 || group !== null);
  const member = multiplePeople ? null : matchedMembers[0] ?? null;
  if (multiplePeople && /\b(?:ne(?:e|s|es)? (?:le|en)|date de naissance)\b|\b(?:quand (?:il|elle) avait|avait|a ses)\s+\d{1,2}\s+ans?\b/.test(text)) {
    return clarification({}, [], "single-person-required");
  }
  if (member) {
    filters.personId = member.id;
    explanations.push(getExplanation("personId", member.displayName, "explicit-member-name"));
  } else if (multiplePeople) {
    const combination = getPersonCombination(text, matchedMembers);
    if (combination === "ambiguous" || (matchedMembers.length > 1 && combination === null)) {
      return clarification({}, [], "person-combination-ambiguous");
    }
    if (matchedMembers.length) {
      filters.personIds = matchedMembers.map(item => item.id);
      for (const matched of matchedMembers) {
        explanations.push(getExplanation("personIds", matched.displayName, "explicit-member-name"));
      }
    }
    if (group) {
      filters.groupId = group.id;
      explanations.push(getExplanation("groupId", group.label, "explicit-group-name"));
    }
    filters.personMatch = combination === "any" ? "any" : "all";
    explanations.push(getExplanation("personMatch",
      filters.personMatch === "any" ? "au moins une personne" : "ensemble",
      combination ? "explicit-person-combination" : "group-all-members"));
  }

  const birthDateMatch = /\b(?:ne(?:e|s|es)? le|date de naissance(?:(?: de| d) [a-z0-9]+){0,3}(?: est)?(?: le)?) (\d{1,2}) (janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre) (\d{4})\b/.exec(text);
  const birthYearMatch = /\b(?:ne(?:e|s|es)? en|date de naissance(?:(?: de| d) [a-z0-9]+){0,3}(?: est)? en) (\d{4})\b/.exec(text);
  if (birthDateMatch) {
    if (!member) {
      clarificationReason = "person-required";
    } else {
      const [, dayText, monthName, yearText] = birthDateMatch;
      const birthDate = dateString(Number(yearText), MONTHS.get(monthName), Number(dayText));
      if (!isValidDate(Number(yearText), MONTHS.get(monthName), Number(dayText))) {
        clarificationReason = "invalid-birth-date";
      } else {
        filters.memberBirthDate = birthDate;
        explanations.push(getExplanation("memberBirthDate", birthDateMatch[0], "explicit-birth-date"));
      }
    }
  }
  if (birthYearMatch) {
    if (!member) {
      clarificationReason = clarificationReason ?? "person-required";
    } else {
      filters.memberBirthYear = Number(birthYearMatch[1]);
      explanations.push(getExplanation("memberBirthYear", birthYearMatch[0], "explicit-birth-year"));
    }
  }

  if (ageMatch) {
    const ageYears = Number(ageMatch[1]);
    if (!member) {
      clarificationReason = clarificationReason ?? "person-required";
    } else if (typeof member.birthDate !== "string" || !parseDate(member.birthDate)) {
      clarificationReason = clarificationReason ?? "birth-date-required";
    } else {
      const start = addYears(member.birthDate, ageYears);
      const endExclusive = addYears(member.birthDate, ageYears + 1);
      if (!start || !endExclusive) {
        clarificationReason = clarificationReason ?? "age-out-of-range";
      } else {
        filters.ageYears = ageYears;
        filters.captureDateStart = start;
        filters.captureDateEndExclusive = endExclusive;
        explanations.push(getExplanation("ageYears", ageMatch[0], "explicit-age"));
        explanations.push(getExplanation("captureDateStart", member.birthDate, "birth-date-anniversary-range"));
        explanations.push(getExplanation("captureDateEndExclusive", member.birthDate, "birth-date-anniversary-range"));
      }
    }
  }

  const dateBasis = getDateBasis(text);
  const numericDateMatch = /\b(?:(\d{4})-(\d{2})-(\d{2})|(\d{1,2})([/.-])(\d{1,2})\5(\d{4}))\b/.exec(query);
  const fullDateMatch = birthDateMatch ? null
    : numericDateMatch
      ? [
        numericDateMatch[0],
        numericDateMatch[4] ?? numericDateMatch[3],
        numericDateMatch[6] ?? numericDateMatch[2],
        numericDateMatch[7] ?? numericDateMatch[1]
      ]
      : /\b(\d{1,2}) (janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre) (\d{4})\b/.exec(text);
  const partialDateMatch = fullDateMatch || birthDateMatch ? null
    : /\b(\d{1,2}) (janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre)\b/.exec(text);
  const seasonEntries = [...SEASONS.entries()].filter(([season]) => containsPhrase(text, season));
  const textWithoutBirthDate = birthDateMatch
    ? text.replace(birthDateMatch[0], "")
    : birthYearMatch ? text.replace(birthYearMatch[0], "") : text;
  const explicitYear = /\b(\d{4})\b/.exec(textWithoutBirthDate)?.[1];

  const period = extended ? parsePeriodRange(textWithoutBirthDate, dateBasis) : null;
  if (period?.clarification) {
    clarificationReason = clarificationReason ?? period.clarification;
  } else if (period) {
    Object.assign(filters, period.filters);
    explanations.push(...period.explanations);
  } else if (fullDateMatch) {
    const [, dayText, monthName, yearText] = fullDateMatch;
    const year = Number(yearText);
    const month = numericDateMatch ? Number(monthName) : MONTHS.get(monthName);
    const day = Number(dayText);
    if (!isValidDate(year, month, day)) {
      clarificationReason = clarificationReason ?? "invalid-date";
    } else {
      const filter = dateBasis === "import" ? "importLocalDate" : "captureLocalDate";
      filters[filter] = dateString(year, month, day);
      explanations.push(getExplanation(filter, fullDateMatch[0], dateBasis === "import"
        ? "explicit-import-date"
        : "explicit-capture-date"));
    }
  } else if (partialDateMatch) {
    clarificationReason = clarificationReason ?? "year-required";
  } else if (seasonEntries.length > 1) {
    clarificationReason = clarificationReason ?? "season-ambiguous";
  } else if (seasonEntries.length === 1) {
    if (!explicitYear) {
      clarificationReason = clarificationReason ?? "year-required";
    } else {
      const [season, range] = seasonEntries[0];
      const year = Number(explicitYear);
      if (!isValidDate(year, range.startMonth, 1)
        || (range.startMonth > range.endMonth && year === 9999)) {
        clarificationReason = clarificationReason ?? "year-out-of-range";
      } else if (range.startMonth > range.endMonth) {
        filters.captureDateStart = dateString(year, range.startMonth, 1);
        filters.captureDateEndExclusive = dateString(year + 1, range.endMonth, 1);
      } else {
        filters.captureDateStart = dateString(year, range.startMonth, 1);
        filters.captureDateEndExclusive = dateString(year, range.endMonth, 1);
      }
      explanations.push(getExplanation("captureDateStart", season, "meteorological-season"));
      explanations.push(getExplanation("captureDateEndExclusive", season, "meteorological-season"));
    }
  } else if (explicitYear) {
    const filter = dateBasis === "import" ? "importYear" : "captureYear";
    filters[filter] = Number(explicitYear);
    explanations.push(getExplanation(filter, explicitYear, dateBasis === "import"
      ? "explicit-import-year"
      : "explicit-capture-year"));
  }

  const eventMatches = catalogMatches(text, events, event => [
    event?.label,
    ...(Array.isArray(event?.aliases) ? event.aliases : [])
  ]);
  if (eventMatches.length > 1) {
    clarificationReason = clarificationReason ?? "event-ambiguous";
  } else if (eventMatches.length === 1 && typeof eventMatches[0]?.tag === "string") {
    filters.eventTag = eventMatches[0].tag;
    explanations.push(getExplanation("eventTag", eventMatches[0].label, "explicit-event-label"));
  } else if (extended && /\banniversaires?\b/.test(text)) {
    // Un anniversaire n'est cherché que par une annotation d'événement explicite, jamais par la date de naissance.
    clarificationReason = clarificationReason ?? "event-not-annotated";
  }

  const matchedPlaces = catalogMatches(text, places, place => [place?.label])
    .filter(place => place.source === "user");
  if (matchedPlaces.length > 1) {
    clarificationReason = clarificationReason ?? "place-ambiguous";
  } else if (matchedPlaces.length === 1) {
    filters.placeLabel = matchedPlaces[0].label;
    filters.placeSource = "user";
    explanations.push(getExplanation("placeLabel", matchedPlaces[0].label, "user-entered-place"));
  } else {
    const freePlaceMatch = /(?:^|\s)(?:à|a|au|aux|dans)\s+([^.!?]+)$/iu.exec(query);
    if (freePlaceMatch) {
      let label = freePlaceMatch[1].replace(/\s+\b(?:en|du|le|import[ée]e?s?|prises?|prise|quand)\b.*$/iu, "").trim();
      if (extended) {
        // Une période (« entre 2022 et 2024 », « à 2024 ») n'est pas un lieu.
        label = label.replace(/\s+(?:(?:entre|depuis|avant|après|apres|jusqu\S*|ensemble)\b|(?:de|du|des)\s+\d).*$/iu, "").trim();
        if (/^(?:\d|moins\b)/iu.test(label)) label = "";
      }
      if (label && !/^ses\s+\d+\s+ans?$/iu.test(label)) {
        filters.placeLabel = label;
        filters.placeSource = "user";
        explanations.push(getExplanation("placeLabel", label, "explicit-place-query"));
      }
    }
  }

  if (clarificationReason) return clarification(filters, explanations, clarificationReason);
  if (Object.keys(filters).length === 0) {
    return clarification(filters, explanations, "unsupported-query");
  }
  return { status: "ready", filters, explanations, clarificationReason: null };
}

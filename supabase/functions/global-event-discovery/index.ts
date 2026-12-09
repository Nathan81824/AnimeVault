
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
};

const NAGER_API = "https://date.nager.at/api/v3";

const DEFAULT_LOOKAHEAD_DAYS = 120;
const MAX_RANGE_DAYS = 366;
const REQUEST_TIMEOUT = 12000;

type EventRecord = {
  id: string;
  title: string;
  name: string;
  description: string;
  date: string;
  startDate: string;
  endDate: string;
  category: string;
  type: string;
  countryCode: string | null;
  global: boolean;
  importance: string;
  isMajor: boolean;
  isOfficial: boolean;
  source: string;
  sourceUrl: string;
  tags: string[];
};

function jsonResponse(
  body: unknown,
  status = 200,
) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
      "Cache-Control": "public, max-age=1800",
    },
  });
}

function normalizeDate(value: string | null) {
  if (!value) return null;

  const match = value.match(
    /^(\d{4})-(\d{2})-(\d{2})$/,
  );

  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  const date = new Date(
    Date.UTC(year, month - 1, day),
  );

  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }

  return value;
}

function dateToUTC(value: string) {
  return new Date(`${value}T00:00:00.000Z`);
}

function dateDifference(
  start: string,
  end: string,
) {
  return Math.floor(
    (
      dateToUTC(end).getTime() -
      dateToUTC(start).getTime()
    ) / 86400000,
  );
}

function isValidCountryCode(value: string) {
  return /^[A-Z]{2}$/.test(value);
}

function normalizeText(value: unknown) {
  return typeof value === "string"
    ? value.trim()
    : "";
}

function createEventId(
  title: string,
  date: string,
  countryCode = "GLOBAL",
) {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

  return `${slug}-${date}-${countryCode}`;
}

function normalizeHoliday(
  holiday: Record<string, unknown>,
  countryCode: string,
): EventRecord | null {
  const date = normalizeDate(
    normalizeText(holiday.date),
  );

  const title = normalizeText(
    holiday.name || holiday.localName,
  );

  if (!date || !title) return null;

  return {
    id: createEventId(
      title,
      date,
      countryCode,
    ),
    title,
    name: title,
    description: normalizeText(
      holiday.localName,
    ),
    date,
    startDate: date,
    endDate: date,
    category: "public-holiday",
    type: "public-holiday",
    countryCode,
    global: false,
    importance: "moderate",
    isMajor: false,
    isOfficial: true,
    source: "Nager.Date",
    sourceUrl: "https://date.nager.at/",
    tags: ["public-holiday"],
  };
}

function createFixedDateEvent(
  title: string,
  description: string,
  month: number,
  day: number,
  year: number,
  category: string,
  importance: string,
  global = true,
): EventRecord | null {
  const date = normalizeDate(
    `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`,
  );

  if (!date) return null;

  return {
    id: createEventId(title, date),
    title,
    name: title,
    description,
    date,
    startDate: date,
    endDate: date,
    category,
    type: category,
    countryCode: null,
    global,
    importance,
    isMajor: importance === "major",
    isOfficial: true,
    source: "Anime Vault Observance Baseline",
    sourceUrl: "",
    tags: ["observance", "fixed-date"],
  };
}

function getBaselineObservances(
  from: string,
  to: string,
): EventRecord[] {
  const startYear = Number(from.slice(0, 4));
  const endYear = Number(to.slice(0, 4));

  const events: EventRecord[] = [];

  for (
    let year = startYear;
    year <= endYear;
    year++
  ) {
    const yearEvents = [
      createFixedDateEvent(
        "New Year's Day",
        "Beginning of the calendar year.",
        1,
        1,
        year,
        "international",
        "major",
      ),
      createFixedDateEvent(
        "International Women's Day",
        "Recognizes women's achievements and equality.",
        3,
        8,
        year,
        "international",
        "moderate",
      ),
      createFixedDateEvent(
        "Earth Day",
        "Promotes environmental protection and awareness.",
        4,
        22,
        year,
        "international",
        "moderate",
      ),
      createFixedDateEvent(
        "World Environment Day",
        "Encourages environmental awareness and action.",
        6,
        5,
        year,
        "international",
        "moderate",
      ),
      createFixedDateEvent(
        "International Youth Day",
        "Highlights issues affecting young people.",
        8,
        12,
        year,
        "international",
        "informational",
      ),
      createFixedDateEvent(
        "Halloween",
        "A cultural celebration observed in many communities.",
        10,
        31,
        year,
        "cultural-religious",
        "informational",
      ),
      createFixedDateEvent(
        "Christmas Day",
        "Christian celebration observed in many countries.",
        12,
        25,
        year,
        "cultural-religious",
        "major",
      ),
    ];

    events.push(
      ...yearEvents.filter(
        (event): event is EventRecord =>
          event !== null,
      ),
    );
  }

  return events.filter(
    (event) =>
      event.date >= from &&
      event.date <= to,
  );
}

async function fetchWithTimeout(
  url: string,
): Promise<Response> {
  const controller = new AbortController();

  const timeout = setTimeout(
    () => controller.abort(),
    REQUEST_TIMEOUT,
  );

  try {
    return await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: "application/json",
        "User-Agent": "AnimeVault-GlobalEvents/1.0",
      },
    });
  } finally {
    clearTimeout(timeout);
  }
}

async function getCountryHolidays(
  year: number,
  countryCode: string,
): Promise<EventRecord[]> {
  const url =
    `${NAGER_API}/PublicHolidays/${year}/${countryCode}`;

  const response = await fetchWithTimeout(url);

  if (!response.ok) {
    throw new Error(
      `Nager.Date returned ${response.status}`,
    );
  }

  const payload = await response.json();

  if (!Array.isArray(payload)) {
    throw new Error(
      "Unexpected Nager.Date response.",
    );
  }

  return payload
    .map((holiday: Record<string, unknown>) =>
      normalizeHoliday(holiday, countryCode),
    )
    .filter(
      (event: EventRecord | null): event is EventRecord =>
        event !== null,
    );
}

function deduplicateEvents(
  events: EventRecord[],
): EventRecord[] {
  const map = new Map<string, EventRecord>();

  for (const event of events) {
    const key = [
      event.title.toLowerCase(),
      event.date,
      event.countryCode || "GLOBAL",
    ].join("|");

    const existing = map.get(key);

    if (!existing) {
      map.set(key, event);
      continue;
    }

    map.set(key, {
      ...existing,
      ...event,
      description:
        event.description ||
        existing.description,
      tags: [
        ...new Set([
          ...existing.tags,
          ...event.tags,
        ]),
      ],
    });
  }

  return [...map.values()].sort(
    (a, b) => a.date.localeCompare(b.date),
  );
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      headers: corsHeaders,
    });
  }

  if (req.method !== "GET") {
    return jsonResponse(
      {
        error: "Method not allowed.",
      },
      405,
    );
  }

  try {
    const url = new URL(req.url);

    const countryCode = normalizeText(
      url.searchParams.get("countryCode") || "NG",
    ).toUpperCase();

    if (!isValidCountryCode(countryCode)) {
      return jsonResponse(
        {
          error: "Invalid countryCode. Use a two-letter ISO country code.",
        },
        400,
      );
    }

    const today = new Date();

    const defaultFrom = today
      .toISOString()
      .slice(0, 10);

    const defaultToDate = new Date(today);

    defaultToDate.setUTCDate(
      defaultToDate.getUTCDate() +
        DEFAULT_LOOKAHEAD_DAYS,
    );

    const defaultTo = defaultToDate
      .toISOString()
      .slice(0, 10);

    const from = normalizeDate(
      url.searchParams.get("from"),
    ) || defaultFrom;

    const to = normalizeDate(
      url.searchParams.get("to"),
    ) || defaultTo;

    if (to < from) {
      return jsonResponse(
        {
          error: "The end date must not be before the start date.",
        },
        400,
      );
    }

    const rangeDays = dateDifference(from, to);

    if (rangeDays > MAX_RANGE_DAYS) {
      return jsonResponse(
        {
          error: `Date range cannot exceed ${MAX_RANGE_DAYS} days.`,
        },
        400,
      );
    }

    const years = new Set<number>();

    for (
      let year = Number(from.slice(0, 4));
      year <= Number(to.slice(0, 4));
      year++
    ) {
      years.add(year);
    }

    const holidayResults = await Promise.allSettled(
      [...years].map((year) =>
        getCountryHolidays(year, countryCode),
      ),
    );

    const holidays: EventRecord[] = [];

    const errors: string[] = [];

    for (const result of holidayResults) {
      if (result.status === "fulfilled") {
        holidays.push(...result.value);
      } else {
        errors.push(
          "Some public holidays could not be retrieved.",
        );
      }
    }

    const observances = getBaselineObservances(
      from,
      to,
    );

    const events = deduplicateEvents([
      ...holidays.filter(
        (event) =>
          event.date >= from &&
          event.date <= to,
      ),
      ...observances,
    ]);

    return jsonResponse({
      success: true,
      range: {
        from,
        to,
      },
      countryCode,
      count: events.length,
      events,
      sources: [
        "Nager.Date",
        "Anime Vault Observance Baseline",
      ],
      errors,
    });
  } catch (error) {
    console.error(
      "Global event discovery error:",
      error,
    );

    return jsonResponse(
      {
        success: false,
        events: [],
        count: 0,
        errors: [
          error instanceof Error
            ? error.message
            : "Unexpected server error.",
        ],
      },
      502,
    );
  }
});

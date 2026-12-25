import { DEFAULT_USER_ID } from "@/lib/auth";
import { addDays, eachDay, isoWeekday, type DateString } from "@/lib/date";
import { epley1Rm, macrosForGrams, sumMacros } from "@/lib/fitness";
import type * as schema from "./schema";
import type { MealType } from "./schema";

type Insert<T extends keyof typeof schema> = (typeof schema)[T] extends infer Table
  ? Table extends { $inferInsert: infer Row }
    ? Row & { id: string }
    : never
  : never;

const userId = DEFAULT_USER_ID;
const HISTORY_DAYS = 90;

/** Deterministyczny generator (mulberry32): ten sam dzień daje te same dane. */
function createRandom(seed: number) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function localTime(date: DateString, hour: number, minute = 0): Date {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(year, month - 1, day, hour, minute);
}

// [slug, nazwa, marka, kcal, białko, węglowodany, tłuszcz, ulubiony]
const PRODUCTS: readonly (readonly [string, string, string | null, number, number, number, number, boolean])[] = [
  ["platki-owsiane", "Płatki owsiane górskie", null, 372, 13, 59, 7, true],
  ["mleko", "Mleko 2%", null, 50, 3.4, 4.8, 2, false],
  ["skyr", "Skyr naturalny", null, 64, 12, 4, 0, true],
  ["twarog", "Twaróg półtłusty", null, 132, 18, 3.7, 4.7, true],
  ["kefir", "Kefir naturalny 2%", null, 51, 3.4, 4.7, 2, false],
  ["ser-gouda", "Ser żółty gouda", null, 356, 25, 0, 28, false],
  ["jajka", "Jajka kurze", null, 140, 12.5, 0.6, 9.7, true],
  ["piers-kurczaka", "Pierś z kurczaka", null, 99, 21.5, 0, 1.3, true],
  ["indyk-mielony", "Mięso mielone z indyka", null, 131, 20, 0, 5.6, false],
  ["schab", "Schab wieprzowy", null, 129, 22, 0, 4.5, false],
  ["losos", "Łosoś atlantycki, filet", null, 201, 20, 0, 13.5, false],
  ["tunczyk", "Tuńczyk w sosie własnym", null, 99, 23, 0, 0.8, false],
  ["szynka", "Szynka gotowana", null, 105, 19, 1, 2.8, false],
  ["kabanosy", "Kabanosy wieprzowe", null, 460, 25, 2, 39, false],
  ["ryz-bialy", "Ryż biały (suchy)", null, 349, 6.7, 78.9, 0.7, true],
  ["kasza-gryczana", "Kasza gryczana (sucha)", null, 343, 12.6, 63.4, 3.1, false],
  ["makaron", "Makaron pełnoziarnisty (suchy)", null, 344, 13, 63, 2.5, false],
  ["ziemniaki", "Ziemniaki", null, 77, 2, 16.8, 0.1, false],
  ["pierogi-ruskie", "Pierogi ruskie", null, 193, 6, 31, 4.8, false],
  ["chleb-zytni", "Chleb żytni razowy", null, 217, 5.9, 42, 1.7, true],
  ["tortilla", "Tortilla pszenna", null, 306, 8, 51, 7.4, false],
  ["banan", "Banan", null, 89, 1.1, 20.2, 0.3, true],
  ["jablko", "Jabłko", null, 52, 0.3, 11.4, 0.2, false],
  ["borowki", "Borówki amerykańskie", null, 57, 0.7, 12, 0.3, false],
  ["brokul", "Brokuł", null, 34, 2.8, 4, 0.4, false],
  ["pomidor", "Pomidor", null, 18, 0.9, 2.7, 0.2, false],
  ["ogorek-kiszony", "Ogórek kiszony", null, 12, 0.7, 1.6, 0.1, false],
  ["oliwa", "Oliwa z oliwek", null, 884, 0, 0, 100, false],
  ["maslo", "Masło ekstra 82%", null, 748, 0.7, 0.7, 82, false],
  ["maslo-orzechowe", "Masło orzechowe 100%", null, 612, 27, 13, 49, false],
  ["orzechy-wloskie", "Orzechy włoskie", null, 666, 16, 11.5, 60, false],
  ["bialko-wpc", "Odżywka białkowa WPC 80", null, 395, 78, 7, 6, true],
  ["czekolada", "Czekolada gorzka 70%", null, 575, 8, 38, 41, false],
];

/** Miary domowe: nazwa i masa jednej sztuki w gramach. */
const SERVINGS: Readonly<Record<string, readonly [name: string, grams: number]>> = {
  jajka: ["sztuka", 56],
  "chleb-zytni": ["kromka", 35],
  tortilla: ["sztuka", 62],
  banan: ["sztuka", 120],
  jablko: ["sztuka", 180],
  pomidor: ["sztuka", 130],
  mleko: ["szklanka", 250],
  kefir: ["szklanka", 250],
  skyr: ["opakowanie", 150],
  "platki-owsiane": ["łyżka", 10],
  oliwa: ["łyżka", 10],
  maslo: ["łyżeczka", 5],
  "maslo-orzechowe": ["łyżka", 20],
  "bialko-wpc": ["miarka", 30],
  "ser-gouda": ["plaster", 20],
  szynka: ["plaster", 15],
  kabanosy: ["sztuka", 25],
  czekolada: ["kostka", 6],
};

type Portion = readonly [slug: string, grams: number];

const MENU: Readonly<Record<MealType, readonly (readonly Portion[])[]>> = {
  breakfast: [
    [["platki-owsiane", 70], ["mleko", 250], ["banan", 120], ["bialko-wpc", 25]],
    [["jajka", 180], ["chleb-zytni", 110], ["maslo", 10], ["pomidor", 150]],
    [["skyr", 300], ["platki-owsiane", 50], ["borowki", 120], ["maslo-orzechowe", 20]],
    [["chleb-zytni", 120], ["szynka", 80], ["ser-gouda", 30], ["ogorek-kiszony", 80]],
  ],
  lunch: [
    [["piers-kurczaka", 220], ["ryz-bialy", 90], ["brokul", 200], ["oliwa", 12]],
    [["indyk-mielony", 200], ["makaron", 100], ["pomidor", 200], ["ser-gouda", 25]],
    [["losos", 170], ["ziemniaki", 350], ["brokul", 150], ["oliwa", 8]],
    [["schab", 200], ["kasza-gryczana", 90], ["ogorek-kiszony", 150], ["oliwa", 12]],
    [["pierogi-ruskie", 320], ["kefir", 300]],
  ],
  dinner: [
    [["twarog", 200], ["chleb-zytni", 90], ["pomidor", 150], ["oliwa", 8]],
    [["tortilla", 125], ["piers-kurczaka", 150], ["pomidor", 100], ["ser-gouda", 25]],
    [["tunczyk", 130], ["chleb-zytni", 100], ["jajka", 60], ["ogorek-kiszony", 100]],
    [["jajka", 180], ["chleb-zytni", 90], ["maslo", 10], ["pomidor", 120]],
  ],
  snack: [
    [["bialko-wpc", 30], ["banan", 130]],
    [["skyr", 200], ["orzechy-wloskie", 25], ["jablko", 180]],
    [["jablko", 200], ["czekolada", 25], ["bialko-wpc", 30]],
    [["kabanosy", 40], ["jablko", 180], ["skyr", 150]],
  ],
};

const MEAL_HOURS: Readonly<Record<MealType, number>> = { breakfast: 7, lunch: 13, snack: 16, dinner: 19 };
const MEAL_ORDER: readonly MealType[] = ["breakfast", "lunch", "snack", "dinner"];

const EXERCISES: readonly (readonly [slug: string, name: string, muscleGroup: string])[] = [
  ["wyciskanie-lezac", "Wyciskanie sztangi leżąc", "Klatka piersiowa"],
  ["wyciskanie-skos", "Wyciskanie hantli na skosie", "Klatka piersiowa"],
  ["podciaganie", "Podciąganie nachwytem", "Plecy"],
  ["wioslowanie", "Wiosłowanie sztangą", "Plecy"],
  ["sciaganie-drazka", "Ściąganie drążka do klatki", "Plecy"],
  ["martwy-ciag", "Martwy ciąg", "Plecy"],
  ["ohp", "Wyciskanie żołnierskie", "Barki"],
  ["wznosy-bokiem", "Wznosy hantli bokiem", "Barki"],
  ["przysiad", "Przysiad ze sztangą", "Nogi"],
  ["rdl", "Rumuński martwy ciąg", "Nogi"],
  ["prasa", "Wypychanie na suwnicy", "Nogi"],
  ["uginanie-nog", "Uginanie nóg leżąc", "Nogi"],
  ["wykroki", "Wykroki z hantlami", "Nogi"],
  ["hip-thrust", "Hip thrust", "Pośladki"],
  ["uginanie-biceps", "Uginanie ramion ze sztangą", "Biceps"],
  ["triceps-wyciag", "Prostowanie ramion na wyciągu", "Triceps"],
  ["wspiecia", "Wspięcia na palce", "Łydki"],
  ["brzuszki-linka", "Spięcia brzucha z linką", "Brzuch"],
];

interface PlanRow {
  slug: string;
  sets: number;
  min: number;
  max: number;
  /** Ciężar startowy i przyrost (kg na sesję) dla historii. */
  start: number;
  step: number;
  /** Przerwa po serii w sekundach. */
  rest: number;
}

const row = (
  slug: string, sets: number, min: number, max: number, start: number, step: number, rest = 90,
): PlanRow => ({ slug, sets, min, max, start, step, rest });

const PLANS = [
  {
    slug: "upper",
    name: "Góra (Upper)",
    description: "Klatka, plecy, barki i ramiona. Dwa razy w tygodniu.",
    weekdays: [1, 4],
    exercises: [
      row("wyciskanie-lezac", 4, 6, 8, 70, 0.7, 180),
      row("wioslowanie", 4, 8, 10, 60, 0.6, 120),
      row("ohp", 3, 6, 8, 40, 0.4, 120),
      row("sciaganie-drazka", 3, 10, 12, 50, 0.5),
      row("uginanie-biceps", 3, 10, 12, 25, 0.25),
      row("triceps-wyciag", 3, 10, 12, 22.5, 0.3),
    ],
  },
  {
    slug: "lower",
    name: "Dół (Lower)",
    description: "Nogi, pośladki i brzuch. Dwa razy w tygodniu.",
    weekdays: [2, 5],
    exercises: [
      row("przysiad", 4, 6, 8, 85, 0.9, 180),
      row("rdl", 3, 8, 10, 75, 0.8, 120),
      row("prasa", 3, 10, 12, 130, 1.6),
      row("uginanie-nog", 3, 10, 12, 35, 0.35),
      row("wspiecia", 4, 12, 15, 60, 0.6),
      row("brzuszki-linka", 3, 12, 15, 30, 0.4),
    ],
  },
] as const;

const HABITS: readonly (readonly [
  slug: string, name: string, icon: string,
  type: "boolean" | "number" | "auto_kcal" | "auto_protein" | "auto_workout",
  target: number, unit: string | null,
])[] = [
  ["kcal", "Kalorie w celu", "flame", "auto_kcal", 1, "kcal"],
  ["protein", "Białko w celu", "drumstick", "auto_protein", 1, "g"],
  ["workout", "Trening lub regeneracja", "dumbbell", "auto_workout", 1, null],
  ["water", "2,5 l wody", "droplets", "number", 2.5, "l"],
  ["steps", "8 000 kroków", "footprints", "number", 8000, "kroków"],
  ["supplements", "Suplementy", "pill", "boolean", 1, null],
  ["stretching", "Rozciąganie 10 min", "stretch", "number", 10, "min"],
  ["sleep", "Sen min. 7h", "bed", "number", 7, "h"],
];

const productId = (slug: string) => `seed-product-${slug}`;
const exerciseId = (slug: string) => `seed-exercise-${slug}`;
const planId = (slug: string) => `seed-plan-${slug}`;
const habitId = (slug: string) => `seed-habit-${slug}`;

export function buildCatalog(today: DateString) {
  const start = addDays(today, 1 - HISTORY_DAYS);

  const settings: Insert<"userSettings"> = {
    id: "seed-settings",
    userId,
    displayName: "Właściciel",
    dailyKcalTarget: 2400,
    proteinTargetG: 160,
    carbsTargetG: 260,
    fatTargetG: 75,
    kcalTolerance: 150,
    weeklyWorkoutTarget: 4,
  };
  const products = PRODUCTS.map(
    ([slug, name, brand, kcal, protein, carbs, fat, isFavorite]): Insert<"products"> => ({
      id: productId(slug),
      userId,
      name,
      brand,
      kcalPer100g: kcal,
      proteinPer100g: protein,
      carbsPer100g: carbs,
      fatPer100g: fat,
      servingName: SERVINGS[slug]?.[0] ?? null,
      servingGrams: SERVINGS[slug]?.[1] ?? null,
      isFavorite,
    }),
  );
  const templates = [
    { id: "seed-template-owsianka", name: "Owsianka z bananem i białkiem", items: MENU.breakfast[0] },
    { id: "seed-template-kurczak-ryz", name: "Kurczak z ryżem i brokułem", items: MENU.lunch[0] },
  ];
  const mealTemplates = templates.map(({ id, name }): Insert<"mealTemplates"> => ({ id, userId, name }));
  const mealTemplateItems = templates.flatMap(({ id, items }) =>
    items.map(
      ([slug, grams], orderIndex): Insert<"mealTemplateItems"> => ({
        id: `${id}-${orderIndex}`,
        templateId: id,
        productId: productId(slug),
        grams,
        orderIndex,
      }),
    ),
  );
  const exercises = EXERCISES.map(
    ([slug, name, muscleGroup]): Insert<"exercises"> => ({ id: exerciseId(slug), userId, name, muscleGroup }),
  );
  const workoutPlans = PLANS.map(
    ({ slug, name, description }): Insert<"workoutPlans"> => ({ id: planId(slug), userId, name, description }),
  );
  const workoutPlanExercises = PLANS.flatMap((plan) =>
    plan.exercises.map(
      (item, orderIndex): Insert<"workoutPlanExercises"> => ({
        id: `seed-plan-${plan.slug}-${orderIndex}`,
        planId: planId(plan.slug),
        exerciseId: exerciseId(item.slug),
        targetSets: item.sets,
        targetRepsMin: item.min,
        targetRepsMax: item.max,
        restSeconds: item.rest,
        orderIndex,
      }),
    ),
  );
  const habits = HABITS.map(
    ([slug, name, icon, type, targetValue, unit], sortOrder): Insert<"habits"> => ({
      id: habitId(slug),
      userId,
      name,
      icon,
      type,
      targetValue,
      unit,
      sortOrder,
      createdDate: start,
    }),
  );
  return {
    settings, products, mealTemplates, mealTemplateItems, exercises,
    workoutPlans, workoutPlanExercises, habits,
  };
}

export function buildHistory(today: DateString) {
  const random = createRandom(20260);
  const between = (min: number, max: number) => min + random() * (max - min);
  const pick = <T,>(items: readonly T[]): T => items[Math.floor(random() * items.length)];
  const productBySlug = new Map(
    buildCatalog(today).products.map((product) => [product.id.replace("seed-product-", ""), product]),
  );

  const foodLogs: Insert<"foodLogs">[] = [];
  const habitLogs: Insert<"habitLogs">[] = [];
  const workoutSessions: Insert<"workoutSessions">[] = [];
  const workoutSets: Insert<"workoutSets">[] = [];
  const restDays: Insert<"restDays">[] = [];
  const bodyMetrics: Insert<"bodyMetrics">[] = [];

  const logMeal = (date: DateString, meal: MealType, portions: readonly Portion[], scale: number) => {
    portions.forEach(([slug, baseGrams], index) => {
      const product = productBySlug.get(slug);
      if (!product) throw new Error(`Nieznany produkt w menu: ${slug}`);
      const grams = Math.max(5, Math.round((baseGrams * scale) / 5) * 5);
      foodLogs.push({
        id: `seed-food-${date}-${meal}-${index}`,
        userId,
        date,
        mealType: meal,
        productId: product.id,
        productNameSnapshot: product.name,
        grams,
        ...macrosForGrams(product, grams),
        createdAt: localTime(date, MEAL_HOURS[meal], index),
      });
    });
  };
  const logHabit = (date: DateString, slug: string, value: number, target: number) => {
    habitLogs.push({
      id: `seed-habit-log-${date}-${slug}`,
      userId,
      habitId: habitId(slug),
      date,
      value,
      completed: value >= target,
    });
  };
  const roundTo = (value: number, step: number) => Number((Math.round(value / step) * step).toFixed(2));

  const best = new Map<string, { oneRm: number; weight: number }>();
  const sessionCount = new Map<string, number>();
  const start = addDays(today, 1 - HISTORY_DAYS);

  eachDay(start, addDays(today, -1)).forEach((date, index) => {
    const daysAgo = HISTORY_DAYS - 1 - index;
    // Kilka dni choroby bez wpisów, falująca regularność i dobra ostatnia passa.
    const sick = daysAgo >= 50 && daysAgo <= 53;
    const strong = daysAgo <= 9;
    const quality = strong ? 0.96 : Math.min(0.95, Math.max(0.15, 0.66 + 0.24 * Math.sin(index / 6) + between(-0.2, 0.2)));

    if (index % 3 === 0 || daysAgo === 1) {
      const trend = 84.8 - (3.4 * index) / HISTORY_DAYS;
      bodyMetrics.push({
        id: `seed-weight-${date}`,
        userId,
        date,
        weightKg: roundTo(trend + between(-0.4, 0.4), 0.1),
      });
    }
    if (sick) {
      restDays.push({ id: `seed-rest-${date}`, userId, date, notes: "Przeziębienie" });
      return;
    }

    const meals = MEAL_ORDER.map((meal) => ({ meal, portions: pick(MENU[meal]) }));
    const baseKcal = sumMacros(
      meals.flatMap(({ portions }) =>
        portions.flatMap(([slug, grams]) => {
          const product = productBySlug.get(slug);
          return product ? [macrosForGrams(product, grams)] : [];
        }),
      ),
    ).kcal;
    const onTarget = random() < quality;
    const offset = onTarget ? between(-110, 110) : between(230, 650) * (random() < 0.6 ? 1 : -1);
    const scale = (2400 + offset) / baseKcal;
    for (const { meal, portions } of meals) logMeal(date, meal, portions, scale);

    const manual: readonly (readonly [string, number, number, number])[] = [
      ["water", 2.5, 0.25, 1.3],
      ["steps", 8000, 100, 1.5],
      ["supplements", 1, 1, 1],
      ["stretching", 10, 1, 1.8],
      ["sleep", 7, 0.25, 1.2],
    ];
    for (const [slug, target, step, ceiling] of manual) {
      const done = random() < quality;
      if (slug === "supplements") {
        if (done) logHabit(date, slug, 1, target);
        continue;
      }
      const value = done ? between(target, target * ceiling) : between(target * 0.3, target * 0.92);
      logHabit(date, slug, roundTo(value, step), target);
    }

    const plan = PLANS.find(({ weekdays }) => (weekdays as readonly number[]).includes(isoWeekday(date)));
    if (!plan) {
      if (random() < 0.5 + quality / 2) restDays.push({ id: `seed-rest-${date}`, userId, date });
      return;
    }
    if (random() > 0.55 + quality / 2) return;

    const count = sessionCount.get(plan.slug) ?? 0;
    sessionCount.set(plan.slug, count + 1);
    const sessionId = `seed-session-${date}`;
    const startedAt = localTime(date, 17, Math.floor(between(0, 50)));
    workoutSessions.push({
      id: sessionId,
      userId,
      date,
      planId: planId(plan.slug),
      name: plan.name,
      status: "completed",
      startedAt,
      finishedAt: new Date(startedAt.getTime() + Math.round(between(55, 80)) * 60_000),
    });

    plan.exercises.forEach((exercise, exerciseOrder) => {
      // Co szósta sesja jest lżejsza (deload).
      const factor = count % 6 === 5 ? 0.9 : 1;
      const weightKg = roundTo((exercise.start + exercise.step * count) * factor, 1.25);
      const sets = Array.from({ length: exercise.sets }, (_, setIndex): Insert<"workoutSets"> => ({
        id: `${sessionId}-${exerciseOrder}-${setIndex}`,
        sessionId,
        exerciseId: exerciseId(exercise.slug),
        exerciseOrder,
        setNumber: setIndex + 1,
        weightKg,
        reps: Math.max(exercise.min - 1, exercise.max - Math.floor(setIndex * 0.7 + random() * 1.6)),
        completed: true,
        isPr: false,
      }));
      const top = sets.reduce((a, b) => (epley1Rm(b.weightKg ?? 0, b.reps ?? 0) > epley1Rm(a.weightKg ?? 0, a.reps ?? 0) ? b : a));
      const oneRm = epley1Rm(weightKg, top.reps ?? 0);
      const previous = best.get(exercise.slug);
      if (previous && (oneRm > previous.oneRm || weightKg > previous.weight)) top.isPr = true;
      best.set(exercise.slug, {
        oneRm: Math.max(oneRm, previous?.oneRm ?? 0),
        weight: Math.max(weightKg, previous?.weight ?? 0),
      });
      workoutSets.push(...sets);
    });
  });

  // Dzisiejszy dzień jest w toku: śniadanie i część nawyków.
  logMeal(today, "breakfast", MENU.breakfast[0], 1);
  logHabit(today, "water", 1, 2.5);
  logHabit(today, "supplements", 1, 1);
  logHabit(today, "sleep", 7.5, 7);

  return { foodLogs, habitLogs, workoutSessions, workoutSets, restDays, bodyMetrics };
}

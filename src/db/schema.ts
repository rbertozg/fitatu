import { relations, sql } from "drizzle-orm";
import {
  boolean,
  date,
  doublePrecision,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

const id = () =>
  text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID());
const userId = () => text("user_id").notNull();
/** Lokalny dzień kalendarzowy jako string `YYYY-MM-DD`. */
const day = (name: string) => date(name, { mode: "string" });
const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

export const productSourceEnum = pgEnum("product_source", ["manual", "openfoodfacts"]);
export const mealTypeEnum = pgEnum("meal_type", ["breakfast", "lunch", "dinner", "snack"]);
export const sessionStatusEnum = pgEnum("workout_session_status", ["in_progress", "completed"]);
export const habitTypeEnum = pgEnum("habit_type", [
  "boolean",
  "number",
  "auto_kcal",
  "auto_protein",
  "auto_workout",
]);

export const userSettings = pgTable("user_settings", {
  id: id(),
  userId: userId().unique(),
  displayName: text("display_name").notNull(),
  dailyKcalTarget: integer("daily_kcal_target").notNull().default(2400),
  proteinTargetG: integer("protein_target_g").notNull().default(160),
  carbsTargetG: integer("carbs_target_g").notNull().default(260),
  fatTargetG: integer("fat_target_g").notNull().default(75),
  kcalTolerance: integer("kcal_tolerance").notNull().default(150),
  weeklyWorkoutTarget: integer("weekly_workout_target").notNull().default(4),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

/**
 * Cele obowiązujące od danego dnia. Dzięki nim zmiana celu nie przelicza
 * wstecz nawyków automatycznych, heatmapy ani serii.
 */
export const goalHistory = pgTable(
  "goal_history",
  {
    id: id(),
    userId: userId(),
    effectiveFrom: day("effective_from").notNull(),
    dailyKcalTarget: integer("daily_kcal_target").notNull(),
    proteinTargetG: integer("protein_target_g").notNull(),
    carbsTargetG: integer("carbs_target_g").notNull(),
    fatTargetG: integer("fat_target_g").notNull(),
    kcalTolerance: integer("kcal_tolerance").notNull(),
  },
  (t) => [uniqueIndex("goal_history_user_date_uq").on(t.userId, t.effectiveFrom)],
);

export const products = pgTable(
  "products",
  {
    id: id(),
    userId: userId(),
    name: text("name").notNull(),
    brand: text("brand"),
    barcode: text("barcode"),
    kcalPer100g: doublePrecision("kcal_per_100g").notNull(),
    proteinPer100g: doublePrecision("protein_per_100g").notNull(),
    carbsPer100g: doublePrecision("carbs_per_100g").notNull(),
    fatPer100g: doublePrecision("fat_per_100g").notNull(),
    /** Miara domowa, np. „sztuka” = 60 g. Obie kolumny są ustawione albo obie puste. */
    servingName: text("serving_name"),
    servingGrams: doublePrecision("serving_grams"),
    isFavorite: boolean("is_favorite").notNull().default(false),
    source: productSourceEnum("source").notNull().default("manual"),
    createdAt: createdAt(),
  },
  (t) => [
    index("products_user_name_idx").on(t.userId, t.name),
    // NULL-e są w PostgreSQL rozłączne, więc produkty bez kodu nie kolidują.
    uniqueIndex("products_user_barcode_uq").on(t.userId, t.barcode),
  ],
);

export const foodLogs = pgTable(
  "food_logs",
  {
    id: id(),
    userId: userId(),
    date: day("date").notNull(),
    mealType: mealTypeEnum("meal_type").notNull(),
    productId: text("product_id").references(() => products.id, { onDelete: "set null" }),
    productNameSnapshot: text("product_name_snapshot").notNull(),
    /** `null` = szybki wpis samych kalorii i makro, bez gramatury. */
    grams: doublePrecision("grams"),
    kcal: doublePrecision("kcal").notNull(),
    proteinG: doublePrecision("protein_g").notNull(),
    carbsG: doublePrecision("carbs_g").notNull(),
    fatG: doublePrecision("fat_g").notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    index("food_logs_user_date_idx").on(t.userId, t.date),
    index("food_logs_product_idx").on(t.productId),
  ],
);

export const mealTemplates = pgTable(
  "meal_templates",
  {
    id: id(),
    userId: userId(),
    name: text("name").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("meal_templates_user_idx").on(t.userId)],
);

export const mealTemplateItems = pgTable(
  "meal_template_items",
  {
    id: id(),
    templateId: text("template_id")
      .notNull()
      .references(() => mealTemplates.id, { onDelete: "cascade" }),
    productId: text("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    grams: doublePrecision("grams").notNull(),
    orderIndex: integer("order_index").notNull().default(0),
  },
  (t) => [
    index("meal_template_items_template_idx").on(t.templateId),
    index("meal_template_items_product_idx").on(t.productId),
  ],
);

export const exercises = pgTable(
  "exercises",
  {
    id: id(),
    userId: userId(),
    name: text("name").notNull(),
    muscleGroup: text("muscle_group").notNull(),
    notes: text("notes"),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("exercises_user_name_uq").on(t.userId, t.name)],
);

export const workoutPlans = pgTable(
  "workout_plans",
  {
    id: id(),
    userId: userId(),
    name: text("name").notNull(),
    description: text("description"),
    createdAt: createdAt(),
  },
  (t) => [index("workout_plans_user_idx").on(t.userId)],
);

export const workoutPlanExercises = pgTable(
  "workout_plan_exercises",
  {
    id: id(),
    planId: text("plan_id")
      .notNull()
      .references(() => workoutPlans.id, { onDelete: "cascade" }),
    exerciseId: text("exercise_id")
      .notNull()
      .references(() => exercises.id, { onDelete: "cascade" }),
    targetSets: integer("target_sets").notNull().default(3),
    targetRepsMin: integer("target_reps_min").notNull().default(8),
    targetRepsMax: integer("target_reps_max").notNull().default(12),
    /** Przerwa po serii; `null` = ostatnio wybrana w timerze. */
    restSeconds: integer("rest_seconds"),
    orderIndex: integer("order_index").notNull().default(0),
  },
  (t) => [
    index("workout_plan_exercises_plan_idx").on(t.planId, t.orderIndex),
    index("workout_plan_exercises_exercise_idx").on(t.exerciseId),
  ],
);

export const workoutSessions = pgTable(
  "workout_sessions",
  {
    id: id(),
    userId: userId(),
    date: day("date").notNull(),
    planId: text("plan_id").references(() => workoutPlans.id, { onDelete: "set null" }),
    name: text("name").notNull(),
    status: sessionStatusEnum("status").notNull().default("in_progress"),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
    notes: text("notes"),
  },
  (t) => [
    index("workout_sessions_user_date_idx").on(t.userId, t.date),
    index("workout_sessions_plan_idx").on(t.planId),
    // Najwyżej jeden aktywny trening na użytkownika.
    uniqueIndex("workout_sessions_one_active_uq")
      .on(t.userId)
      .where(sql`${t.status} = 'in_progress'`),
  ],
);

export const workoutSets = pgTable(
  "workout_sets",
  {
    id: id(),
    sessionId: text("session_id")
      .notNull()
      .references(() => workoutSessions.id, { onDelete: "cascade" }),
    // Ćwiczenia z historią serii nie można usunąć (chroni progresję).
    exerciseId: text("exercise_id")
      .notNull()
      .references(() => exercises.id, { onDelete: "restrict" }),
    /** Kolejność ćwiczenia w ramach sesji. */
    exerciseOrder: integer("exercise_order").notNull().default(0),
    setNumber: integer("set_number").notNull(),
    weightKg: doublePrecision("weight_kg").notNull().default(0),
    reps: integer("reps").notNull().default(0),
    completed: boolean("completed").notNull().default(false),
    /** Rozgrzewka nie wchodzi do objętości, rekordów ani progresji. */
    isWarmup: boolean("is_warmup").notNull().default(false),
    isPr: boolean("is_pr").notNull().default(false),
  },
  (t) => [
    index("workout_sets_session_idx").on(t.sessionId),
    index("workout_sets_exercise_idx").on(t.exerciseId),
  ],
);

export const restDays = pgTable(
  "rest_days",
  {
    id: id(),
    userId: userId(),
    date: day("date").notNull(),
    notes: text("notes"),
  },
  (t) => [uniqueIndex("rest_days_user_date_uq").on(t.userId, t.date)],
);

export const habits = pgTable(
  "habits",
  {
    id: id(),
    userId: userId(),
    name: text("name").notNull(),
    /** Klucz ikony z `src/components/habits/habit-icon.tsx`. */
    icon: text("icon").notNull().default("circle-check"),
    type: habitTypeEnum("type").notNull().default("boolean"),
    targetValue: doublePrecision("target_value").notNull().default(1),
    unit: text("unit"),
    /** Dni tygodnia ISO: 1 = poniedziałek … 7 = niedziela. */
    activeDays: integer("active_days").array().notNull().default([1, 2, 3, 4, 5, 6, 7]),
    sortOrder: integer("sort_order").notNull().default(0),
    createdDate: day("created_date").notNull(),
    archivedDate: day("archived_date"),
  },
  (t) => [index("habits_user_sort_idx").on(t.userId, t.sortOrder)],
);

export const habitLogs = pgTable(
  "habit_logs",
  {
    id: id(),
    userId: userId(),
    habitId: text("habit_id")
      .notNull()
      .references(() => habits.id, { onDelete: "cascade" }),
    date: day("date").notNull(),
    value: doublePrecision("value").notNull().default(0),
    completed: boolean("completed").notNull().default(false),
    /** Dzień pominięty celowo: nawyk nie liczy się wtedy ani na plus, ani na minus. */
    skipped: boolean("skipped").notNull().default(false),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    uniqueIndex("habit_logs_habit_date_uq").on(t.habitId, t.date),
    index("habit_logs_user_date_idx").on(t.userId, t.date),
  ],
);

export const bodyMetrics = pgTable(
  "body_metrics",
  {
    id: id(),
    userId: userId(),
    date: day("date").notNull(),
    weightKg: doublePrecision("weight_kg").notNull(),
    notes: text("notes"),
  },
  (t) => [uniqueIndex("body_metrics_user_date_uq").on(t.userId, t.date)],
);

export const productsRelations = relations(products, ({ many }) => ({
  foodLogs: many(foodLogs),
  templateItems: many(mealTemplateItems),
}));
export const foodLogsRelations = relations(foodLogs, ({ one }) => ({
  product: one(products, { fields: [foodLogs.productId], references: [products.id] }),
}));
export const mealTemplatesRelations = relations(mealTemplates, ({ many }) => ({
  items: many(mealTemplateItems),
}));
export const mealTemplateItemsRelations = relations(mealTemplateItems, ({ one }) => ({
  template: one(mealTemplates, {
    fields: [mealTemplateItems.templateId],
    references: [mealTemplates.id],
  }),
  product: one(products, { fields: [mealTemplateItems.productId], references: [products.id] }),
}));
export const exercisesRelations = relations(exercises, ({ many }) => ({
  planExercises: many(workoutPlanExercises),
  sets: many(workoutSets),
}));
export const workoutPlansRelations = relations(workoutPlans, ({ many }) => ({
  exercises: many(workoutPlanExercises),
  sessions: many(workoutSessions),
}));
export const workoutPlanExercisesRelations = relations(workoutPlanExercises, ({ one }) => ({
  plan: one(workoutPlans, { fields: [workoutPlanExercises.planId], references: [workoutPlans.id] }),
  exercise: one(exercises, {
    fields: [workoutPlanExercises.exerciseId],
    references: [exercises.id],
  }),
}));
export const workoutSessionsRelations = relations(workoutSessions, ({ one, many }) => ({
  plan: one(workoutPlans, { fields: [workoutSessions.planId], references: [workoutPlans.id] }),
  sets: many(workoutSets),
}));
export const workoutSetsRelations = relations(workoutSets, ({ one }) => ({
  session: one(workoutSessions, {
    fields: [workoutSets.sessionId],
    references: [workoutSessions.id],
  }),
  exercise: one(exercises, { fields: [workoutSets.exerciseId], references: [exercises.id] }),
}));
export const habitsRelations = relations(habits, ({ many }) => ({ logs: many(habitLogs) }));
export const habitLogsRelations = relations(habitLogs, ({ one }) => ({
  habit: one(habits, { fields: [habitLogs.habitId], references: [habits.id] }),
}));

export type UserSettings = typeof userSettings.$inferSelect;
export type GoalHistory = typeof goalHistory.$inferSelect;
export type Product = typeof products.$inferSelect;
export type FoodLog = typeof foodLogs.$inferSelect;
export type MealTemplate = typeof mealTemplates.$inferSelect;
export type MealTemplateItem = typeof mealTemplateItems.$inferSelect;
export type Exercise = typeof exercises.$inferSelect;
export type WorkoutPlan = typeof workoutPlans.$inferSelect;
export type WorkoutPlanExercise = typeof workoutPlanExercises.$inferSelect;
export type WorkoutSession = typeof workoutSessions.$inferSelect;
export type WorkoutSet = typeof workoutSets.$inferSelect;
export type RestDay = typeof restDays.$inferSelect;
export type Habit = typeof habits.$inferSelect;
export type HabitLog = typeof habitLogs.$inferSelect;
export type BodyMetric = typeof bodyMetrics.$inferSelect;
export type MealType = (typeof mealTypeEnum.enumValues)[number];
export type HabitType = (typeof habitTypeEnum.enumValues)[number];

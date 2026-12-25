import { z } from "zod";
import { pl } from "zod/locales";
import { isDateString } from "./date";

// Domyślne komunikaty zod po polsku, na wypadek pól bez własnego tekstu.
z.config(pl());

export const idSchema = z.string().min(1, "Brak identyfikatora.").max(100);
export const dateSchema = z.string().refine(isDateString, "Nieprawidłowa data.");
export const mealTypeSchema = z.enum(["breakfast", "lunch", "dinner", "snack"], {
  error: "Nieprawidłowy posiłek.",
});
export const gramsSchema = z
  .number({ error: "Podaj gramaturę." })
  .positive("Gramatura musi być większa od zera.")
  .max(5000, "Gramatura może wynosić maksymalnie 5000 g.");

"use client";

import { useState } from "react";
import type { DateString } from "@/lib/date";
import type { ActiveSession, ExerciseOption, FinishResult, Plan } from "@/lib/workout-queries";
import { ActiveWorkout } from "./active-workout";
import { ResultDialog } from "./result-dialog";
import { StartPanel } from "./start-panel";

export function ActiveTab({
  today, session, plans, exercises, isRestDay,
}: {
  today: DateString;
  session: ActiveSession | null;
  plans: Plan[];
  exercises: ExerciseOption[];
  isRestDay: boolean;
}) {
  // Wynik żyje tutaj, bo po zakończeniu widok aktywnego treningu znika.
  const [result, setResult] = useState<FinishResult | null>(null);
  const [resultOpen, setResultOpen] = useState(false);

  return (
    <>
      {session ? (
        <ActiveWorkout
          key={session.id}
          session={session}
          today={today}
          options={exercises}
          onFinished={(finished) => {
            setResult(finished);
            setResultOpen(true);
          }}
        />
      ) : (
        <StartPanel today={today} plans={plans} isRestDay={isRestDay} />
      )}
      {result && <ResultDialog result={result} open={resultOpen} onOpenChange={setResultOpen} />}
    </>
  );
}

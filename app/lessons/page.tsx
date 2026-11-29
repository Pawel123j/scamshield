"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { BookOpen, CheckCircle2 } from "lucide-react";
import { LessonCard, lessonOpenButtonId } from "@/components/LessonCard";
import { lessons } from "@/data/lessons";
import { useLocalStorage } from "@/hooks/useLocalStorage";
import { storageKeys } from "@/lib/storage";
import { cn } from "@/lib/cn";

export default function LessonsPage() {
  const [progress, setProgress] = useLocalStorage<Record<string, boolean>>(storageKeys.lessons, {});
  const [selectedId, setSelectedId] = useState(lessons[0]?.id ?? "");
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [submitted, setSubmitted] = useState(false);
  const lessonHeadingRef = useRef<HTMLHeadingElement>(null);
  const focusLessonOnOpen = useRef(false);

  const selectedLesson = lessons.find((lesson) => lesson.id === selectedId) ?? lessons[0];
  const score = useMemo(() => {
    if (!selectedLesson) {
      return 0;
    }

    return selectedLesson.quiz.reduce((total, question, index) => {
      return answers[index] === question.correctAnswerIndex ? total + 1 : total;
    }, 0);
  }, [answers, selectedLesson]);

  const focusLessonHeading = () => {
    const heading = lessonHeadingRef.current;
    heading?.focus({ preventScroll: true });
    // scroll-mt keeps the heading clear of the sticky header.
    heading?.scrollIntoView({ block: "start" });
  };

  // On narrow screens the lesson is rendered below the whole list, so without
  // moving focus a keyboard or screen-reader user does not notice it opened.
  useEffect(() => {
    if (focusLessonOnOpen.current) {
      focusLessonOnOpen.current = false;
      focusLessonHeading();
    }
  }, [selectedId]);

  const openLesson = (lessonId: string) => {
    focusLessonOnOpen.current = true;
    setSelectedId(lessonId);
    setAnswers({});
    setSubmitted(false);
    // Re-opening the lesson that is already shown does not change selectedId.
    if (lessonId === selectedId) {
      focusLessonOnOpen.current = false;
      focusLessonHeading();
    }
  };

  const backToList = () => {
    const button = document.getElementById(lessonOpenButtonId(selectedLesson.id));
    button?.focus({ preventScroll: true });
    button?.scrollIntoView({ block: "center" });
  };

  const submitQuiz = () => {
    if (!selectedLesson || Object.keys(answers).length < selectedLesson.quiz.length) {
      return;
    }

    setSubmitted(true);
    setProgress({ ...progress, [selectedLesson.id]: true });
  };

  return (
    <div className="space-y-8">
      <section className="rounded-3xl bg-white p-6 shadow-soft">
        <p className="font-bold text-tealguard">Cyber lessons</p>
        <h1 className="mt-2 text-3xl font-black text-ink sm:text-4xl">Learn scam prevention step by step</h1>
        <p className="mt-3 max-w-3xl text-slate-600">
          Short lessons in simple Polish, each with a mini quiz. Progress is saved locally in this browser.
        </p>
      </section>

      <div className="grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-1">
          {lessons.map((lesson) => (
            <LessonCard
              key={lesson.id}
              lesson={lesson}
              completed={Boolean(progress[lesson.id])}
              onOpen={() => openLesson(lesson.id)}
            />
          ))}
        </section>

        {selectedLesson && (
          <section className="rounded-3xl border border-teal-100 bg-white p-6 shadow-soft">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="font-bold text-tealguard">{selectedLesson.durationMinutes} min lesson</p>
                <h2 ref={lessonHeadingRef} tabIndex={-1} className="mt-2 scroll-mt-28 text-3xl font-black text-ink focus:outline-hidden focus:ring-4 focus:ring-teal-200">
                  {selectedLesson.title}
                </h2>
              </div>
              {progress[selectedLesson.id] && (
                <span className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm font-bold text-emerald-800">
                  <CheckCircle2 aria-hidden="true" size={18} />
                  Completed
                </span>
              )}
            </div>

            <p className="mt-5 text-lg leading-8 text-slate-700">{selectedLesson.explanation}</p>
            <ul className="mt-5 space-y-3">
              {selectedLesson.bullets.map((bullet) => (
                <li key={bullet} className="flex gap-3 text-slate-700">
                  <span aria-hidden="true" className="mt-2 h-2.5 w-2.5 shrink-0 rounded-full bg-tealguard" />
                  <span>{bullet}</span>
                </li>
              ))}
            </ul>

            <div className="mt-8 border-t border-slate-100 pt-6">
              <h3 className="flex items-center gap-2 text-2xl font-black text-ink">
                <BookOpen aria-hidden="true" size={24} />
                Mini quiz
              </h3>
              <div className="mt-5 space-y-5">
                {selectedLesson.quiz.map((question, questionIndex) => (
                  <fieldset key={question.question} className="rounded-3xl border border-slate-100 bg-slate-50 p-5">
                    <legend className="px-1 font-black text-ink">{question.question}</legend>
                    <div className="mt-4 grid gap-3">
                      {question.options.map((option, optionIndex) => {
                        const checked = answers[questionIndex] === optionIndex;
                        const isCorrect = submitted && optionIndex === question.correctAnswerIndex;
                        const isWrong = submitted && checked && optionIndex !== question.correctAnswerIndex;

                        return (
                          <label
                            key={option}
                            className={cn(
                              "flex cursor-pointer items-center gap-3 rounded-2xl border bg-white p-4 transition",
                              checked ? "border-tealguard" : "border-slate-200",
                              isCorrect && "border-emerald-300 bg-emerald-50",
                              isWrong && "border-red-300 bg-red-50"
                            )}
                          >
                            <input
                              type="radio"
                              name={`question-${questionIndex}`}
                              checked={checked}
                              onChange={() => setAnswers({ ...answers, [questionIndex]: optionIndex })}
                              className="h-5 w-5 accent-tealguard"
                            />
                            <span className="font-semibold text-ink">{option}</span>
                          </label>
                        );
                      })}
                    </div>
                    {submitted && <p className="mt-4 text-sm leading-6 text-slate-600">{question.explanation}</p>}
                  </fieldset>
                ))}
              </div>

              <button
                type="button"
                onClick={submitQuiz}
                disabled={Object.keys(answers).length < selectedLesson.quiz.length}
                className="mt-6 inline-flex min-h-12 items-center justify-center rounded-2xl bg-tealguard px-6 py-3 font-black text-white shadow-soft transition hover:bg-ocean focus:outline-hidden focus:ring-4 focus:ring-teal-200 disabled:cursor-not-allowed disabled:bg-slate-300"
              >
                Check answers
              </button>

              {submitted && (
                <p className="mt-4 rounded-2xl bg-teal-50 p-4 font-bold text-tealguard">
                  Wynik: {score}/{selectedLesson.quiz.length}. Lekcja została zapisana jako ukończona.
                </p>
              )}

              <button
                type="button"
                onClick={backToList}
                className="mt-4 inline-flex min-h-12 items-center rounded-2xl px-3 py-2 font-bold text-tealguard underline hover:bg-teal-50 focus:outline-hidden focus:ring-4 focus:ring-teal-200"
              >
                Wróć do listy lekcji
              </button>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

import { QuestionType } from "../types/testQuestion";

import {
  createQuestionDraft,
  type QuestionDraft,
} from "./testDraft";

import type {
  QuestionImportRowDto,
} from "../types/questionImport";

function readQuestionType(type: number) {
  if (
    type === QuestionType.SingleChoice ||
    type === QuestionType.MultipleChoice ||
    type === QuestionType.TrueFalse
  ) {
    return type;
  }

  throw new Error("Непідтримуваний тип питання.");
}

export function mapImportedQuestionToDraft(
  row: QuestionImportRowDto,
): QuestionDraft {
  if (!row.isValid || !row.question) {
    throw new Error(
      row.errors.join(" ") ||
        "Питання містить помилки імпорту.",
    );
  }

  const question = row.question;
  const type = readQuestionType(question.type);

  if (!question.text?.trim()) {
    throw new Error("Не вказано текст питання.");
  }

  if (
    !Number.isSafeInteger(question.points) ||
    question.points < 1
  ) {
    throw new Error("Некоректна кількість балів.");
  }

  if (
    !Array.isArray(question.answerOptions) ||
    question.answerOptions.length < 2
  ) {
    throw new Error("Недостатньо варіантів відповіді.");
  }

  const options = [...question.answerOptions].sort(
    (a, b) => a.order - b.order,
  );

  if (
    options.some(
      (option) =>
        typeof option.text !== "string" ||
        !option.text.trim() ||
        typeof option.isCorrect !== "boolean",
    )
  ) {
    throw new Error("Некоректні варіанти відповідей.");
  }

  const correctCount = options.filter(
    (option) => option.isCorrect,
  ).length;

  if (
    (type === QuestionType.SingleChoice &&
      correctCount !== 1) ||
    (type === QuestionType.MultipleChoice &&
      correctCount < 2) ||
    (type === QuestionType.TrueFalse &&
      (options.length !== 2 || correctCount !== 1))
  ) {
    throw new Error(
      "Кількість правильних відповідей не відповідає типу питання.",
    );
  }

  const draft = createQuestionDraft();

  const optionTemplate = draft.answerOptions[0];

  if (!optionTemplate) {
    throw new Error(
      "Не вдалося створити шаблон варіанта відповіді.",
    );
  }

  const answerOptions: QuestionDraft["answerOptions"] =
    options.map((option, index) => ({
      ...optionTemplate,
      key: crypto.randomUUID(),
      text: option.text.trim(),
      isCorrect: option.isCorrect,
      order: index + 1,
    }));

return {
  ...draft,
  text: question.text.trim(),
  type,
  points: String(question.points),
  answerOptions,
};
}

function normalizeText(text: string): string {
  return text
    .trim()
    .replace(/\s+/g, " ")
    .toLocaleLowerCase("uk-UA");
}

export function getQuestionFingerprint(
  question: QuestionDraft,
): string {
  const options = question.answerOptions
    .map((option) => ({
      text: normalizeText(option.text),
      isCorrect: option.isCorrect,
    }))
    .sort(
      (a, b) =>
        a.text.localeCompare(b.text) ||
        Number(a.isCorrect) - Number(b.isCorrect),
    );

  return JSON.stringify({
    type: question.type,
    text: normalizeText(question.text),
    options,
  });
}
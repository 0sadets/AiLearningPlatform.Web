import axios from "axios";
import api from "./axiosInstance";

export type QuestionExportFormat = "xlsx" | "gift" | "xml";

export async function previewQuestionImport<T>(
  courseId: number,
  file: File,
): Promise<T> {
  const formData = new FormData();
  formData.append("file", file);

  const { data } = await api.post<T>(
    `/api/courses/${courseId}/questions/import/preview`,
    formData,
  );

  return data;
}

function getExportFilename(
  disposition: string | undefined,
  fallback: string,
): string {
  if (!disposition) return fallback;

  const encoded = disposition.match(
    /filename\*\s*=\s*(?:UTF-8'')([^;]+)/i,
  );

  const regular = disposition.match(
    /filename\s*=\s*"([^"]+)"|filename\s*=\s*([^;]+)/i,
  );

  let filename = fallback;

  try {
    if (encoded?.[1]) {
      filename = decodeURIComponent(
        encoded[1].trim().replace(/^"|"$/g, ""),
      );
    } else {
      filename = (
        regular?.[1] ??
        regular?.[2] ??
        fallback
      ).trim();
    }
  } catch {
    filename = fallback;
  }

  return (
    filename
      .replace(/[/\\]/g, "_")
      .replace(/[\x00-\x1f\x7f]/g, "")
      .trim() || fallback
  );
}

export async function exportTestQuestions(
  testId: number,
  format: QuestionExportFormat,
): Promise<void> {
  const response = await api.get<Blob>(
    `/api/tests/${testId}/questions/export`,
    {
      params: { format },
      responseType: "blob",
    },
  );

  const fallback = `ilearn-test-${testId}.${format}`;

  const filename = getExportFilename(
    response.headers["content-disposition"],
    fallback,
  );

  const url = URL.createObjectURL(response.data);
  const anchor = document.createElement("a");

  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);

  try {
    anchor.click();
  } finally {
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

export async function getQuestionTransferError(
  error: unknown,
): Promise<string> {
  if (!axios.isAxiosError(error)) {
    return "Сталася помилка. Спробуйте ще раз.";
  }

  const status = error.response?.status;

  if (status === 401) {
    return "Сеанс завершився. Увійдіть повторно.";
  }

  if (status === 403) {
    return "У вас немає доступу до цієї дії.";
  }

  if (status === 404) {
    return "Курс або тест не знайдено.";
  }

  let responseData: unknown = error.response?.data;

  if (responseData instanceof Blob) {
    try {
      responseData = JSON.parse(await responseData.text());
    } catch {
      responseData = null;
    }
  }

  if (
    typeof responseData === "object" &&
    responseData !== null &&
    "message" in responseData &&
    typeof responseData.message === "string"
  ) {
    return responseData.message;
  }

  if (status === 400) {
    return "Перевірте файл або параметри запиту.";
  }

  return "Не вдалося виконати операцію. Перевірте з'єднання та повторіть спробу.";
}
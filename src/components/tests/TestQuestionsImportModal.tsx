import { useEffect, useMemo, useState } from "react";
import { FileSpreadsheet, Upload, X } from "lucide-react";
import { useToast } from "../../context/ToastContext";
import axios from "axios";
import {
  getQuestionTransferError,
  previewQuestionImport,
} from "../../api/questionTransferApi";

import { mapImportedQuestionToDraft } from "../../utils/questionImportDraft";

import type { QuestionDraft } from "../../utils/testDraft";

import type {
  QuestionImportPreviewDto,
  QuestionImportRowDto,
} from "../../types/questionImport";

interface Props {
  courseId: number;
  onClose: () => void;
  onAdd: (questions: QuestionDraft[]) => { added: number; duplicates: number };
}

const MAX_FILE_SIZE = 5 * 1024 * 1024;

function getQuestionTitle(row: QuestionImportRowDto, index: number): string {
  return row.question?.text?.trim() || `Питання ${index + 1}`;
}

function getTypeLabel(type: number | string | undefined): string {
  switch (String(type ?? "").toLowerCase()) {
    case "1":
    case "singlechoice":
      return "Одна правильна відповідь";
    case "2":
    case "multiplechoice":
      return "Декілька правильних відповідей";
    case "3":
    case "truefalse":
      return "Так / Ні";
    default:
      return "Невідомий тип";
  }
}

export default function TestQuestionsImportModal({
  courseId,
  onClose,
  onAdd,
}: Props) {
  const [file, setFile] = useState<File | null>(null);

  const [preview, setPreview] = useState<QuestionImportPreviewDto | null>(null);

  const [selected, setSelected] = useState<Set<number>>(() => new Set());

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const { showToast } = useToast();

  const preparedRows = useMemo(
    () =>
      (preview?.rows ?? []).map((row, index) => {
        try {
          return {
            row,
            index,
            draft: mapImportedQuestionToDraft(row),
            mappingError: null as string | null,
          };
        } catch (err) {
          return {
            row,
            index,
            draft: null as QuestionDraft | null,
            mappingError:
              err instanceof Error
                ? err.message
                : "Не вдалося підготувати питання.",
          };
        }
      }),
    [preview],
  );
  const validCount = preview?.validCount ?? 0;
  const invalidCount = preview?.invalidCount ?? 0;
  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isLoading) {
        onClose();
      }
    };

    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("keydown", handleEscape);
    };
  }, [isLoading, onClose]);

  const handlePreview = async () => {
    if (!file || isLoading) return;

    const extension = file.name.split(".").pop()?.toLowerCase();

    if (!extension || !["xlsx", "txt", "gift", "xml"].includes(extension)) {
      setError("Підтримуються XLSX, TXT, GIFT та XML.");
      return;
    }

    if (file.size === 0 || file.size > MAX_FILE_SIZE) {
      setError("Розмір файлу має бути від 1 байта до 5 МБ.");
      return;
    }

    setIsLoading(true);
    setError("");
    setPreview(null);
    setSelected(new Set());

    try {
      const data = await previewQuestionImport<QuestionImportPreviewDto>(
        courseId,
        file,
      );

      if (!Array.isArray(data.rows)) {
        throw new Error(
          "Сервер повернув некоректну структуру попереднього перегляду.",
        );
      }

      if (data.rows.length > 100) {
        throw new Error("За один імпорт дозволено не більше 100 питань.");
      }

      setPreview(data);

      const selectable = data.rows.flatMap((row, index) => {
        try {
          mapImportedQuestionToDraft(row);
          return [index];
        } catch {
          return [];
        }
      });

      setSelected(new Set(selectable));
    } catch (err) {
      const message =
        err instanceof Error && !axios.isAxiosError(err)
          ? err.message
          : await getQuestionTransferError(err);

      setError(message);
      showToast(message, "error");
    } finally {
      setIsLoading(false);
    }
  };

  const handleAdd = () => {
    if (isLoading) return;

    const drafts = preparedRows.flatMap((item) =>
      selected.has(item.index) && item.draft ? [item.draft] : [],
    );

    if (drafts.length === 0) {
      setError("Виберіть хоча б одне коректне питання.");
      return;
    }

    const result = onAdd(drafts);

    if (result.added === 0) {
      setError("Усі вибрані питання вже є у чернетці. Нових питань не додано.");
      return;
    }

    onClose();
  };

  const toggleSelection = (index: number) => {
    setSelected((current) => {
      const next = new Set(current);

      if (next.has(index)) next.delete(index);
      else next.add(index);

      return next;
    });
  };

  return (
    <div
      className="test-transfer-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !isLoading) {
          onClose();
        }
      }}
    >
      <div
        className="test-transfer-modal test-transfer-modal--wide"
        role="dialog"
        aria-modal="true"
        aria-labelledby="test-import-title"
      >
        <div className="test-transfer-header">
          <div>
            <h2 id="test-import-title">Імпортувати питання</h2>
            <p>
              Завантажте файл, перевірте питання та додайте потрібні до поточної
              чернетки.
            </p>
          </div>

          <button
            type="button"
            className="test-transfer-close"
            aria-label="Закрити"
            disabled={isLoading}
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </div>

        <div className="test-transfer-upload">
          <label className="test-transfer-field">
            <span>Файл із питаннями</span>

            <input
              type="file"
              accept=".xlsx,.txt,.gift,.xml"
              disabled={isLoading}
              onChange={(event) => {
                setFile(event.target.files?.[0] ?? null);
                setPreview(null);
                setSelected(new Set());
                setError("");
              }}
            />
          </label>

          <div className="test-transfer-upload-bottom">
            <span>До 5 МБ · До 100 питань</span>

            <a
              href="/templates/questions-import-template.xlsx"
              download
              className="test-transfer-template-link"
            >
              <FileSpreadsheet size={16} />
              Завантажити шаблон Excel
            </a>
          </div>

          <button
            type="button"
            className="test-btn test-btn--secondary"
            disabled={!file || isLoading}
            onClick={() => void handlePreview()}
          >
            <Upload size={16} />
            {isLoading ? "Перевіряємо файл..." : "Перевірити файл"}
          </button>
        </div>

        {error && (
          <div className="test-transfer-error" role="alert">
            {error}
          </div>
        )}

        {preview && (
          <>
            <div className="test-transfer-summary">
              <div>
                <span>Усього</span>
                <strong>{preview.totalRows}</strong>
              </div>
              <div>
                <span>Коректних</span>
                <strong>{validCount}</strong>
              </div>
              <div>
                <span>Із помилками</span>
                <strong>{invalidCount}</strong>
              </div>
              <div>
                <span>Вибрано</span>
                <strong>{selected.size}</strong>
              </div>
            </div>

            {(preview.skippedSheets?.length ?? 0) > 0 && (
              <div className="test-transfer-warning">
                Пропущені аркуші Excel: {preview.skippedSheets!.join(", ")}.
              </div>
            )}

            <div className="test-transfer-selection-header">
              <h3>Перегляд питань</h3>

              <label>
                <input
                  type="checkbox"
                  checked={
                    preparedRows.some((item) => item.draft) &&
                    preparedRows
                      .filter((item) => item.draft)
                      .every((item) => selected.has(item.index))
                  }
                  onChange={(event) => {
                    setSelected(
                      event.target.checked
                        ? new Set(
                            preparedRows
                              .filter((item) => item.draft)
                              .map((item) => item.index),
                          )
                        : new Set(),
                    );
                  }}
                />
                Вибрати всі коректні
              </label>
            </div>

            <div className="test-transfer-rows">
              {preparedRows.map((item) => {
                const question = item.row.question;

                const options = [...(question?.answerOptions ?? [])].sort(
                  (a, b) => a.order - b.order,
                );

                const type = question?.type;
                const points = question?.points;
                return (
                  <article
                    key={item.index}
                    className={`test-transfer-row ${
                      !item.draft ? "test-transfer-row--invalid" : ""
                    }`}
                  >
                    <div className="test-transfer-row-heading">
                      <label>
                        <input
                          type="checkbox"
                          checked={selected.has(item.index)}
                          disabled={!item.draft}
                          onChange={() => toggleSelection(item.index)}
                        />
                        <strong>
                          {item.index + 1}.{" "}
                          {getQuestionTitle(item.row, item.index)}
                        </strong>
                      </label>

                      <span>{item.draft ? "Коректне" : "Із помилками"}</span>
                    </div>

                    <div className="test-transfer-row-meta">
                      <span>{getTypeLabel(type)}</span>
                      <span>{points ?? "—"} балів</span>

                      {item.row.sheetName && (
                        <span>Аркуш: {item.row.sheetName}</span>
                      )}

                      {item.row.rowNumber != null && (
                        <span>Рядок: {item.row.rowNumber}</span>
                      )}
                    </div>

                    {options.length > 0 && (
                      <div className="test-transfer-options">
                        {options.map((option, index) => (
                          <p key={index}>
                            {option.isCorrect ? "✓" : "○"} {option.text}
                          </p>
                        ))}
                      </div>
                    )}

                    {item.row.warnings?.map((warning, index) => (
                      <p
                        key={`warning-${index}`}
                        className="test-transfer-row-warning"
                      >
                        {warning}
                      </p>
                    ))}

                    {item.row.errors?.map((message, index) => (
                      <p
                        key={`error-${index}`}
                        className="test-transfer-row-error"
                      >
                        {message}
                      </p>
                    ))}

                    {item.mappingError && (
                      <p className="test-transfer-row-error">
                        {item.mappingError}
                      </p>
                    )}
                  </article>
                );
              })}
            </div>
          </>
        )}

        <div className="test-transfer-actions">
          <button
            type="button"
            className="test-btn test-btn--secondary"
            disabled={isLoading}
            onClick={onClose}
          >
            Скасувати
          </button>

          {preview && (
            <button
              type="button"
              className="test-btn test-btn--primary"
              disabled={isLoading || selected.size === 0}
              onClick={handleAdd}
            >
              Додати {selected.size} питань
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

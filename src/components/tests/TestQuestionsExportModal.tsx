import { useEffect, useState } from "react";
import { Download, X } from "lucide-react";

import {
  exportTestQuestions,
  getQuestionTransferError,
  type QuestionExportFormat,
} from "../../api/questionTransferApi";
import { useToast } from "../../context/ToastContext";

interface Props {
  testId: number;
  isDirty: boolean;
  onClose: () => void;
}

const formats: {
  value: QuestionExportFormat;
  label: string;
}[] = [
  { value: "xlsx", label: "Excel (.xlsx)" },
  { value: "gift", label: "Moodle GIFT (.gift)" },
  { value: "xml", label: "Moodle XML (.xml)" },
];

export default function TestQuestionsExportModal({
  testId,
  isDirty,
  onClose,
}: Props) {
  const [format, setFormat] = useState<QuestionExportFormat>("xlsx");

  const [isDownloading, setIsDownloading] = useState(false);
  const [error, setError] = useState("");
  const { showToast } = useToast();

  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isDownloading) {
        onClose();
      }
    };

    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("keydown", handleEscape);
    };
  }, [isDownloading, onClose]);

 const handleDownload = async () => {
  if (isDownloading) return;

  setIsDownloading(true);
  setError("");

  try {
    await exportTestQuestions(testId, format);

    showToast("Файл підготовлено до завантаження.", "success");
    onClose();
  } catch (err) {
    const message = await getQuestionTransferError(err);

    setError(message);
    showToast(message, "error");
  } finally {
    setIsDownloading(false);
  }
};

  return (
    <div
      className="test-transfer-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !isDownloading) {
          onClose();
        }
      }}
    >
      <div
        className="test-transfer-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="test-export-title"
      >
        <div className="test-transfer-header">
          <div>
            <h2 id="test-export-title">Експортувати питання</h2>
            <p>
              Завантажте питання тесту для повторного використання або
              перенесення в Moodle.
            </p>
          </div>

          <button
            type="button"
            className="test-transfer-close"
            aria-label="Закрити"
            disabled={isDownloading}
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </div>

        {isDirty && (
          <div className="test-transfer-warning">
            У тесті є незбережені зміни. Буде експортовано тільки питання,
            збережені на сервері. Поточні зміни не експортуватимуться.
          </div>
        )}

        <label className="test-transfer-field">
          <span>Формат файлу</span>

          <select
            value={format}
            disabled={isDownloading}
            onChange={(event) =>
              setFormat(event.target.value as QuestionExportFormat)
            }
          >
            {formats.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </label>

        {error && (
          <p className="test-transfer-error" role="alert">
            {error}
          </p>
        )}

        <div className="test-transfer-actions">
          <button
            type="button"
            className="test-btn test-btn--secondary"
            disabled={isDownloading}
            onClick={onClose}
          >
            Скасувати
          </button>

          <button
            type="button"
            className="test-btn test-btn--primary"
            disabled={isDownloading}
            onClick={() => void handleDownload()}
          >
            <Download size={16} />
            {isDownloading ? "Завантажуємо..." : "Завантажити"}
          </button>
        </div>
      </div>
    </div>
  );
}

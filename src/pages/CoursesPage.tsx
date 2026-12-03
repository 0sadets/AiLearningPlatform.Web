import { useEffect, useMemo, useState } from "react";
import { AxiosError } from "axios";
import {
  BookOpen,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";

import CourseCard from "../components/CourseCard";
import { getPublicCourses } from "../api/coursesApi";
import type { Course } from "../types/course";
import { useToast } from "../context/ToastContext";

import "../styles/courses.css";

type CourseSort = "newest" | "oldest" | "title";

function CoursesPage() {
  const { showToast } = useToast();

  const [courses, setCourses] = useState<Course[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<CourseSort>("newest");
  const [onlyEnrolled, setOnlyEnrolled] = useState(false);
  const [showFilters, setShowFilters] = useState(false);

  useEffect(() => {
    const loadCourses = async () => {
      setIsLoading(true);

      try {
        const data = await getPublicCourses();
        setCourses(data);
      } catch (error) {
        if (
          error instanceof AxiosError &&
          error.response?.status === 401
        ) {
          localStorage.removeItem("token");
          window.location.href = "/login";
          return;
        }

        showToast(
          "Не вдалося завантажити публічні курси.",
          "error",
        );
      } finally {
        setIsLoading(false);
      }
    };

    void loadCourses();
  }, [showToast]);

  const filteredCourses = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("uk-UA");

    return courses
      .filter((course) => {
        const matchesSearch =
          !query ||
          course.title.toLocaleLowerCase("uk-UA").includes(query) ||
          (course.description ?? "")
            .toLocaleLowerCase("uk-UA")
            .includes(query) ||
          (course.createdByUserName ?? "")
            .toLocaleLowerCase("uk-UA")
            .includes(query);

        const matchesEnrollment =
          !onlyEnrolled || course.isEnrolled;

        return matchesSearch && matchesEnrollment;
      })
      .sort((a, b) => {
        if (sort === "title") {
          return a.title.localeCompare(b.title, "uk-UA");
        }

        const dateA = new Date(a.createdAt).getTime();
        const dateB = new Date(b.createdAt).getTime();

        return sort === "newest"
          ? dateB - dateA
          : dateA - dateB;
      });
  }, [courses, search, sort, onlyEnrolled]);

  const hasActiveFilters =
    search.trim() !== "" ||
    onlyEnrolled ||
    sort !== "newest";

  const resetFilters = () => {
    setSearch("");
    setSort("newest");
    setOnlyEnrolled(false);
  };

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Курси</h1>
          <p>
            Знаходьте навчальні курси та приєднуйтеся до них
          </p>
        </div>
      </div>

      <div className="catalog-toolbar">
        <div className="catalog-search">
          <Search size={18} />

          <input
            type="search"
            placeholder="Пошук курсів..."
            aria-label="Пошук курсів"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />

          {search && (
            <button
              type="button"
              className="catalog-search-clear"
              aria-label="Очистити пошук"
              onClick={() => setSearch("")}
            >
              <X size={16} />
            </button>
          )}
        </div>

        <div className="catalog-filter-wrapper">
          <button
            type="button"
            className={`catalog-filter-button ${
              hasActiveFilters ? "catalog-filter-button--active" : ""
            }`}
            aria-expanded={showFilters}
            aria-controls="catalog-filters"
            onClick={() => setShowFilters((value) => !value)}
          >
            <SlidersHorizontal size={17} />
            Фільтри
          </button>

          {showFilters && (
            <div
              id="catalog-filters"
              className="catalog-filter-popover"
            >
              <h3>Фільтри курсів</h3>

              <label className="catalog-filter-field">
                <span>Сортування</span>

                <select
                  value={sort}
                  onChange={(event) =>
                    setSort(event.target.value as CourseSort)
                  }
                >
                  <option value="newest">Спочатку новіші</option>
                  <option value="oldest">Спочатку старіші</option>
                  <option value="title">За назвою (А–Я)</option>
                </select>
              </label>

              <label className="catalog-filter-checkbox">
                <input
                  type="checkbox"
                  checked={onlyEnrolled}
                  onChange={(event) =>
                    setOnlyEnrolled(event.target.checked)
                  }
                />
                Лише курси, до яких я приєднався
              </label>

              <div className="catalog-filter-actions">
                <button
                  type="button"
                  onClick={resetFilters}
                  disabled={!hasActiveFilters}
                >
                  Скинути
                </button>

                <button
                  type="button"
                  onClick={() => setShowFilters(false)}
                >
                  Готово
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <section className="catalog-section">
        <div className="catalog-section-header">
          <div>
            <h2>Усі курси</h2>
            <p>
              Доступні публічні навчальні курси
            </p>
          </div>

          {!isLoading && courses.length > 0 && (
            <span className="catalog-results-count">
              Знайдено: {filteredCourses.length}
            </span>
          )}
        </div>

        {isLoading ? (
          <p>Завантаження курсів...</p>
        ) : courses.length === 0 ? (
          <div className="catalog-empty">
            <BookOpen size={34} />
            <h3>Каталог курсів поки порожній</h3>
            <p>
              Публічні курси з'являться тут, коли
              викладачі їх опублікують.
            </p>
          </div>
        ) : filteredCourses.length === 0 ? (
          <div className="catalog-empty">
            <Search size={34} />
            <h3>Курсів не знайдено</h3>
            <p>
              Спробуйте змінити пошуковий запит або фільтри.
            </p>

            <button
              type="button"
              className="catalog-reset-button"
              onClick={resetFilters}
            >
              Скинути фільтри
            </button>
          </div>
        ) : (
          <div className="course-grid">
            {filteredCourses.map((course) => (
              <CourseCard key={course.id} course={course} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export default CoursesPage;
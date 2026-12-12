"use client";

import React, { useId } from "react";
import { Icon } from "./Icon";
import { Popover } from "./Popover";
import { Button } from "./Button";
import { mergeStyles, resolveDot } from "../hooks/useDotMap";

/**
 * DatePicker 컴포넌트의 props / DatePicker component props
 * @typedef {Object} DatePickerProps
 * @property {Date | null} [value] - 선택된 날짜 / Selected date
 * @property {(date: Date | null) => void} [onChange] - 날짜 변경 핸들러 / Date change handler
 * @property {Date} [minDate] - 최소 날짜 / Minimum date
 * @property {Date} [maxDate] - 최대 날짜 / Maximum date
 * @property {string} [placeholder] - 언어별 기본 안내를 대체 / Override the localized prompt
 * @property {boolean} [disabled=false] - 비활성화 상태 / Disabled state
 * @property {boolean} [error=false] - 에러 상태 / Error state
 * @property {string} [dateFormat="YYYY-MM-DD"] - 날짜 포맷 / Date format
 * @property {string} [locale="ko-KR"] - 로케일 / Locale
 * @property {"sm" | "md" | "lg"} [size="md"] - 크기 / Size
 * @extends {Omit<React.HTMLAttributes<HTMLDivElement>, 'onChange'>}
 */
export interface DatePickerProps extends Omit<
  React.HTMLAttributes<HTMLDivElement>,
  "onChange"
> {
  mode?: "single";
  value?: Date | null;
  onChange?: (date: Date | null) => void;
  minDate?: Date;
  maxDate?: Date;
  placeholder?: string;
  disabled?: boolean;
  error?: boolean;
  dateFormat?: string;
  locale?: string;
  size?: "sm" | "md" | "lg";
  /** 표시할 날짜 배열 (점으로 표시) / Dates to mark with a dot
   * @deprecated markedDateKeys 사용 권장 (타임존 안전) */
  markedDates?: Date[];
  /** 표시할 날짜 키 배열 (YYYY-MM-DD 형식, 타임존 안전) / Date keys to mark with a dot */
  markedDateKeys?: string[];
  /** dot 유틸리티 스트링 (인라인 스타일로 변환) / dot utility string (converted to inline style) */
  dot?: string;
  /** 추가 인라인 스타일 / Additional inline style */
  style?: React.CSSProperties;
  /** trigger 버튼의 id (label htmlFor 연결용) / id for the trigger button (for label htmlFor linking) */
  triggerId?: string;
}

/** Local calendar days, inclusive and ordered. A partial range stays in the dialog. */
export type DatePickerRange = readonly [start: Date, end: Date];
export interface DateRangePickerProps extends Omit<
  DatePickerProps,
  "mode" | "value" | "onChange"
> {
  mode: "range";
  value?: DatePickerRange | null;
  onChange?: (range: DatePickerRange) => void;
}

const localDay = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate());

const sizeStyles: Record<string, React.CSSProperties> = {
  sm: { height: "2rem", fontSize: "0.875rem", padding: "0 0.75rem" },
  md: { height: "2.5rem", fontSize: "0.875rem", padding: "0 1rem" },
  lg: { height: "3rem", fontSize: "1rem", padding: "0 1.25rem" },
};

const formatDate = (
  date: Date | null,
  format: string = "YYYY-MM-DD",
  _locale: string = "ko-KR",
): string => {
  if (!date) return "";

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return format
    .replace("YYYY", String(year))
    .replace("MM", month)
    .replace("DD", day);
};

const getDaysInMonth = (year: number, month: number): number => {
  return new Date(year, month + 1, 0).getDate();
};

const getFirstDayOfMonth = (year: number, month: number): number => {
  return new Date(year, month, 1).getDay();
};

/**
 * DatePicker 컴포넌트 / DatePicker component
 *
 * 날짜를 선택할 수 있는 컴포넌트입니다.
 * 캘린더 팝오버를 통해 직관적으로 날짜를 선택할 수 있습니다.
 *
 * Component for selecting dates.
 * Allows intuitive date selection through a calendar popover.
 *
 * @component
 * @example
 * // 기본 사용 / Basic usage
 * <DatePicker
 *   value={selectedDate}
 *   onChange={setSelectedDate}
 * />
 *
 * @example
 * // 날짜 범위 제한 / Date range restriction
 * <DatePicker
 *   value={date}
 *   onChange={setDate}
 *   minDate={new Date("2024-01-01")}
 *   maxDate={new Date("2024-12-31")}
 *   placeholder="날짜 선택"
 * />
 *
 * @example
 * // Controlled range. Escape or Cancel discards an unfinished selection.
 * const [range, setRange] = React.useState<DatePickerRange | null>(null);
 * <DatePicker mode="range" value={range} onChange={setRange} />
 *
 * @param {DatePickerProps | DateRangePickerProps} props - DatePicker 컴포넌트의 props / DatePicker component props
 * @returns {JSX.Element} DatePicker 컴포넌트 / DatePicker component
 */
export const DatePicker = React.forwardRef<
  HTMLDivElement,
  DatePickerProps | DateRangePickerProps
>(
  (
    {
      mode,
      value,
      onChange,
      minDate,
      maxDate,
      placeholder,
      disabled = false,
      error = false,
      dateFormat = "YYYY-MM-DD",
      locale = "ko-KR",
      size = "md",
      markedDates,
      markedDateKeys,
      dot: dotProp,
      style,
      triggerId,
      ...props
    },
    ref,
  ) => {
    const autoTriggerId = useId();
    const finalTriggerId = triggerId || autoTriggerId;

    const start = mode === "range" ? value?.[0] : value;
    const [pending, setPending] = React.useState<Date | null>(null);
    const [cursor, setCursor] = React.useState<Date | null>(null);
    const activeDay = React.useRef<HTMLButtonElement>(null);
    const moveFocus = React.useRef(false);
    const activeMonth = React.useRef<HTMLButtonElement>(null);
    const header = React.useRef<HTMLButtonElement>(null);

    const [isOpen, setIsOpen] = React.useState(false);
    const [currentMonth, setCurrentMonth] = React.useState(
      start ? localDay(start) : new Date(),
    );
    const [hoveredDate, setHoveredDate] = React.useState<Date | null>(null);
    const [viewMode, setViewMode] = React.useState<"days" | "months" | "years">(
      "days",
    );

    // Month/year buttons unmount when chosen. Restore keyboard focus to the
    // next grid, or to the heading if the entire month is outside the bounds.
    React.useLayoutEffect(() => {
      if (moveFocus.current) {
        const target = viewMode === "months" ? activeMonth : activeDay;
        (target.current ?? header.current)?.focus();
        moveFocus.current = false;
      }
    }, [cursor, viewMode]);

    const ko = locale.startsWith("ko");
    const ja = locale.startsWith("ja");
    const hint =
      placeholder ??
      (ko ? "날짜를 선택하세요" : ja ? "日付を選択" : "Select a date");
    const format = (date: Date) => formatDate(date, dateFormat, locale);
    const displayDate =
      mode === "range"
        ? value?.map(format).join(" – ")
        : value && format(value);

    const min = mode === "range" && minDate ? localDay(minDate) : minDate;
    const max = mode === "range" && maxDate ? localDay(maxDate) : maxDate;
    const isDateDisabled = (date: Date) =>
      Boolean((min && date < min) || (max && date > max));

    const handleDateSelect = (date: Date) => {
      if (disabled || isDateDisabled(date)) return;
      if (mode === "range") {
        if (!pending || isDateDisabled(pending)) {
          moveFocus.current = true;
          setPending(date);
          setCursor(date);
          setCurrentMonth(date);
          return;
        }
        onChange?.(date < pending ? [date, pending] : [pending, date]);
        setPending(null);
      } else {
        onChange?.(date);
      }
      setIsOpen(false);
    };

    const navigateDay = (event: React.KeyboardEvent, date: Date) => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const steps: Record<string, number> = {
        ArrowLeft: -1,
        ArrowRight: 1,
        ArrowUp: -7,
        ArrowDown: 7,
        Home: -date.getDay(),
        End: 6 - date.getDay(),
      };
      const next = localDay(date);
      if (event.key === "PageUp" || event.key === "PageDown") {
        const step =
          (event.key === "PageUp" ? -1 : 1) * (event.shiftKey ? 12 : 1);
        next.setMonth(next.getMonth() + step, 1);
        next.setDate(
          Math.min(
            date.getDate(),
            getDaysInMonth(next.getFullYear(), next.getMonth()),
          ),
        );
      } else if (Object.prototype.hasOwnProperty.call(steps, event.key)) {
        next.setDate(next.getDate() + steps[event.key]);
      } else return;
      event.preventDefault();
      if (isDateDisabled(next)) return;
      moveFocus.current = true;
      setCurrentMonth(next);
      setCursor(next);
    };

    const handlePrevMonth = () => {
      setCurrentMonth(
        new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1),
      );
    };

    const handleNextMonth = () => {
      setCurrentMonth(
        new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1),
      );
    };

    const handleToday = () => {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      handleDateSelect(today);
    };

    const handleMonthSelect = (monthIndex: number) => {
      moveFocus.current = true;
      setCurrentMonth(new Date(currentMonth.getFullYear(), monthIndex));
      setViewMode("days");
    };

    const handleYearSelect = (selectedYear: number) => {
      moveFocus.current = true;
      setCurrentMonth(new Date(selectedYear, currentMonth.getMonth()));
      setViewMode("months");
    };

    const handleHeaderClick = () => {
      if (viewMode === "days") setViewMode("months");
      else if (viewMode === "months") setViewMode("years");
      else setViewMode("months");
    };

    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();
    const daysInMonth = getDaysInMonth(year, month);
    const firstDay = getFirstDayOfMonth(year, month);

    // 로케일별 요일 텍스트
    const weekDaysMap: Record<string, string[]> = {
      "ko-KR": ["일", "월", "화", "수", "목", "금", "토"],
      ko: ["일", "월", "화", "수", "목", "금", "토"],
      "ja-JP": ["日", "月", "火", "水", "木", "金", "土"],
      ja: ["日", "月", "火", "水", "木", "金", "土"],
      "en-US": ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
      en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
    };
    const weekDays = weekDaysMap[locale] || weekDaysMap["en"];

    // 로케일별 월 포맷
    const formatMonth = (year: number, month: number, loc: string): string => {
      if (loc === "ko-KR" || loc === "ko") {
        return `${year}년 ${month + 1}월`;
      } else if (loc === "ja-JP" || loc === "ja") {
        return `${year}年 ${month + 1}月`;
      } else {
        const monthNames = [
          "January",
          "February",
          "March",
          "April",
          "May",
          "June",
          "July",
          "August",
          "September",
          "October",
          "November",
          "December",
        ];
        return `${monthNames[month]} ${year}`;
      }
    };

    // 로케일별 "오늘" 텍스트
    const todayTextMap: Record<string, string> = {
      "ko-KR": "오늘",
      ko: "오늘",
      "ja-JP": "今日",
      ja: "今日",
      "en-US": "Today",
      en: "Today",
    };
    const todayText = todayTextMap[locale] || "Today";

    // 로케일별 짧은 월 이름
    const shortMonthsMap: Record<string, string[]> = {
      "ko-KR": [
        "1월",
        "2월",
        "3월",
        "4월",
        "5월",
        "6월",
        "7월",
        "8월",
        "9월",
        "10월",
        "11월",
        "12월",
      ],
      ko: [
        "1월",
        "2월",
        "3월",
        "4월",
        "5월",
        "6월",
        "7월",
        "8월",
        "9월",
        "10월",
        "11월",
        "12월",
      ],
      "ja-JP": [
        "1月",
        "2月",
        "3月",
        "4月",
        "5月",
        "6月",
        "7月",
        "8月",
        "9月",
        "10月",
        "11月",
        "12月",
      ],
      ja: [
        "1月",
        "2月",
        "3月",
        "4月",
        "5月",
        "6月",
        "7月",
        "8月",
        "9月",
        "10月",
        "11月",
        "12月",
      ],
      "en-US": [
        "Jan",
        "Feb",
        "Mar",
        "Apr",
        "May",
        "Jun",
        "Jul",
        "Aug",
        "Sep",
        "Oct",
        "Nov",
        "Dec",
      ],
      en: [
        "Jan",
        "Feb",
        "Mar",
        "Apr",
        "May",
        "Jun",
        "Jul",
        "Aug",
        "Sep",
        "Oct",
        "Nov",
        "Dec",
      ],
    };
    const shortMonths = shortMonthsMap[locale] || shortMonthsMap["en"];

    // 로케일별 aria-label 텍스트
    const ariaLabels = {
      prevMonth: locale.startsWith("ko")
        ? "이전 달"
        : locale.startsWith("ja")
          ? "前月"
          : "Previous month",
      nextMonth: locale.startsWith("ko")
        ? "다음 달"
        : locale.startsWith("ja")
          ? "翌月"
          : "Next month",
      prevYear: locale.startsWith("ko")
        ? "이전 연도"
        : locale.startsWith("ja")
          ? "前年"
          : "Previous year",
      nextYear: locale.startsWith("ko")
        ? "다음 연도"
        : locale.startsWith("ja")
          ? "翌年"
          : "Next year",
      prevYearPage: locale.startsWith("ko")
        ? "이전 12년"
        : locale.startsWith("ja")
          ? "前の12年"
          : "Previous 12 years",
      nextYearPage: locale.startsWith("ko")
        ? "다음 12년"
        : locale.startsWith("ja")
          ? "次の12年"
          : "Next 12 years",
      selectMonthYear: locale.startsWith("ko")
        ? "월/연도 선택"
        : locale.startsWith("ja")
          ? "月/年選択"
          : "Select month/year",
    };

    // 날짜 aria-label 포맷
    const formatDateAriaLabel = (date: Date, loc: string): string => {
      if (loc.startsWith("ko")) {
        return `${date.getFullYear()}년 ${date.getMonth() + 1}월 ${date.getDate()}일`;
      } else if (loc.startsWith("ja")) {
        return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日`;
      } else {
        return date.toLocaleDateString("en-US", {
          year: "numeric",
          month: "long",
          day: "numeric",
        });
      }
    };

    // Compare local calendar days, including when a caller supplies timestamps.
    const rangeStart = mode === "range" && (pending ?? value?.[0]);
    const rangeEnd = mode === "range" && (pending ?? value?.[1]);
    const first = rangeStart ? +localDay(rangeStart) : null;
    const last = rangeEnd ? +localDay(rangeEnd) : null;
    const single = mode !== "range" && value ? +localDay(value) : null;

    const isToday = (date: Date): boolean => {
      const today = new Date();
      return (
        date.getFullYear() === today.getFullYear() &&
        date.getMonth() === today.getMonth() &&
        date.getDate() === today.getDate()
      );
    };

    const toDateKey = (date: Date): string => {
      const y = date.getFullYear();
      const m = String(date.getMonth() + 1).padStart(2, "0");
      const d = String(date.getDate()).padStart(2, "0");
      return `${y}-${m}-${d}`;
    };

    const markedKeySet = React.useMemo(
      () => (markedDateKeys ? new Set(markedDateKeys) : null),
      [markedDateKeys],
    );

    const isMarkedDate = (date: Date): boolean => {
      if (markedKeySet) {
        return markedKeySet.has(toDateKey(date));
      }
      if (!markedDates) return false;
      return markedDates.some(
        (marked) =>
          marked.getFullYear() === date.getFullYear() &&
          marked.getMonth() === date.getMonth() &&
          marked.getDate() === date.getDate(),
      );
    };

    const calendarDays: (Date | null)[] = [];

    // 이전 달의 마지막 날들
    for (let i = firstDay - 1; i >= 0; i--) {
      const date = new Date(year, month, -i);
      calendarDays.push(date);
    }

    // 현재 달의 날들
    for (let day = 1; day <= daysInMonth; day++) {
      calendarDays.push(new Date(year, month, day));
    }

    // 다음 달의 첫 날들 (현재 행만 채우기 - 불필요한 추가 행 방지)
    const totalRows = Math.ceil(calendarDays.length / 7);
    const totalSlots = totalRows * 7;
    const remainingDays = totalSlots - calendarDays.length;
    for (let day = 1; day <= remainingDays; day++) {
      calendarDays.push(new Date(year, month + 1, day));
    }

    const enabledDays = calendarDays.filter(
      (day): day is Date =>
        !!day && day.getMonth() === month && !isDateDisabled(day),
    );
    const focusDay =
      enabledDays.find(
        (day) => +day === +(cursor ?? start ?? localDay(new Date())),
      ) ?? enabledDays[0];

    const triggerButtonStyle: React.CSSProperties = mergeStyles(
      resolveDot("rounded-lg"),
      {
        display: "flex",
        width: "100%",
        alignItems: "center",
        justifyContent: "space-between",
        border: error
          ? "1px solid var(--color-destructive)"
          : "1px solid var(--color-input)",
        backgroundColor: "var(--color-background)",
        textAlign: "left",
        fontSize: sizeStyles[size].fontSize,
        height: sizeStyles[size].height,
        padding: sizeStyles[size].padding,
        transition: "all 150ms",
        cursor: disabled ? "not-allowed" : "pointer",
        opacity: disabled ? 0.5 : 1,
      },
    );

    const triggerButton = (
      <button
        type="button"
        id={finalTriggerId}
        disabled={disabled}
        style={triggerButtonStyle}
        aria-label={displayDate || hint}
      >
        <span
          style={{
            flex: 1,
            color: displayDate
              ? "var(--color-foreground)"
              : "var(--color-muted-foreground)",
          }}
        >
          {displayDate || hint}
        </span>
        <Icon name="calendar" dot="ml-2 h-4 w-4" />
      </button>
    );

    return (
      <div
        ref={ref}
        style={mergeStyles(resolveDot("relative"), resolveDot(dotProp), style)}
        {...props}
      >
        <Popover
          open={isOpen}
          onOpenChange={(open) => {
            setIsOpen(open);
            setPending(null);
            if (open) {
              setViewMode("days");
              if (mode !== "range") return;
              let target = localDay(start ?? new Date());
              if (minDate && target < localDay(minDate))
                target = localDay(minDate);
              if (maxDate && target > localDay(maxDate))
                target = localDay(maxDate);
              setCursor(target);
              setCurrentMonth(target);
            }
          }}
          initialFocusRef={activeDay}
          trigger={triggerButton}
          position="bottom"
          align="start"
          fullWidth
          contentStyle={{ padding: 0, width: "19.375rem" }}
        >
          <div
            style={mergeStyles(resolveDot("rounded-lg"), {
              backgroundColor: "var(--color-popover)",
              maxHeight: "calc(100dvh - 18px)",
              overflowY: "auto",
            })}
          >
            <div style={resolveDot("p-4")}>
              {mode === "range" && (
                <div
                  role="status"
                  style={{ fontSize: "0.875rem", marginBottom: 8 }}
                >
                  {pending
                    ? `${format(pending)} · ${ko ? "종료일 선택" : ja ? "終了日を選択" : "Choose end date"}`
                    : ko
                      ? "시작일 선택"
                      : ja
                        ? "開始日を選択"
                        : "Choose start date"}
                </div>
              )}
              {/* 헤더 */}
              <div
                style={mergeStyles(resolveDot("mb-4"), {
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                })}
              >
                <button
                  type="button"
                  onClick={() => {
                    if (viewMode === "days") handlePrevMonth();
                    else if (viewMode === "years")
                      setCurrentMonth(
                        new Date(
                          currentMonth.getFullYear() - 12,
                          currentMonth.getMonth(),
                        ),
                      );
                    else
                      setCurrentMonth(
                        new Date(
                          currentMonth.getFullYear() - 1,
                          currentMonth.getMonth(),
                        ),
                      );
                  }}
                  style={mergeStyles(resolveDot("rounded-lg p-2"), {
                    backgroundColor: "transparent",
                    border: "none",
                    cursor: "pointer",
                    transition: "background-color 150ms",
                    minWidth: "2.25rem",
                    minHeight: "2.25rem",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  })}
                  onMouseEnter={(e) => {
                    (e.currentTarget as HTMLElement).style.backgroundColor =
                      "var(--color-muted)";
                  }}
                  onMouseLeave={(e) => {
                    (e.currentTarget as HTMLElement).style.backgroundColor =
                      "transparent";
                  }}
                  aria-label={
                    viewMode === "days"
                      ? ariaLabels.prevMonth
                      : viewMode === "years"
                        ? ariaLabels.prevYearPage
                        : ariaLabels.prevYear
                  }
                >
                  <Icon name="chevronLeft" dot="h-4 w-4" />
                </button>
                <button
                  type="button"
                  ref={header}
                  onClick={handleHeaderClick}
                  style={mergeStyles(resolveDot("rounded-md py-1 px-3"), {
                    fontSize: "1.125rem",
                    fontWeight: 600,
                    color: "var(--color-foreground)",
                    backgroundColor: "transparent",
                    border: "none",
                    cursor: "pointer",
                    transition: "background-color 150ms",
                  })}
                  onMouseEnter={(e) => {
                    (e.currentTarget as HTMLElement).style.backgroundColor =
                      "var(--color-muted)";
                  }}
                  onMouseLeave={(e) => {
                    (e.currentTarget as HTMLElement).style.backgroundColor =
                      "transparent";
                  }}
                  aria-label={ariaLabels.selectMonthYear}
                >
                  {viewMode === "years"
                    ? `${year - 5}–${year + 6}`
                    : viewMode === "months"
                      ? `${year}`
                      : formatMonth(year, month, locale)}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (viewMode === "days") handleNextMonth();
                    else if (viewMode === "years")
                      setCurrentMonth(
                        new Date(
                          currentMonth.getFullYear() + 12,
                          currentMonth.getMonth(),
                        ),
                      );
                    else
                      setCurrentMonth(
                        new Date(
                          currentMonth.getFullYear() + 1,
                          currentMonth.getMonth(),
                        ),
                      );
                  }}
                  style={mergeStyles(resolveDot("rounded-lg p-2"), {
                    backgroundColor: "transparent",
                    border: "none",
                    cursor: "pointer",
                    transition: "background-color 150ms",
                    minWidth: "2.25rem",
                    minHeight: "2.25rem",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  })}
                  onMouseEnter={(e) => {
                    (e.currentTarget as HTMLElement).style.backgroundColor =
                      "var(--color-muted)";
                  }}
                  onMouseLeave={(e) => {
                    (e.currentTarget as HTMLElement).style.backgroundColor =
                      "transparent";
                  }}
                  aria-label={
                    viewMode === "days"
                      ? ariaLabels.nextMonth
                      : viewMode === "years"
                        ? ariaLabels.nextYearPage
                        : ariaLabels.nextYear
                  }
                >
                  <Icon name="chevronRight" dot="h-4 w-4" />
                </button>
              </div>

              {viewMode === "days" && (
                <>
                  {/* 요일 헤더 */}
                  <div
                    style={mergeStyles(resolveDot("gap-1 mb-2"), {
                      display: "grid",
                      gridTemplateColumns: "repeat(7, minmax(0, 1fr))",
                    })}
                  >
                    {weekDays.map((day, index) => (
                      <div
                        key={index}
                        style={{
                          textAlign: "center",
                          fontSize: "0.75rem",
                          fontWeight: 500,
                          padding: "0.5rem 0",
                          color:
                            index === 0
                              ? "var(--color-destructive)"
                              : index === 6
                                ? "var(--color-primary)"
                                : "var(--color-foreground)",
                        }}
                      >
                        {day}
                      </div>
                    ))}
                  </div>

                  {/* 캘린더 그리드 */}
                  <div
                    style={mergeStyles(resolveDot("gap-1"), {
                      display: "grid",
                      gridTemplateColumns: "repeat(7, minmax(0, 1fr))",
                    })}
                  >
                    {calendarDays.map((date, index) => {
                      if (!date) return <div key={index} />;

                      const isCurrentMonth = date.getMonth() === month;
                      const isDisabled = isDateDisabled(date);
                      const endpoint = +date === first || +date === last;
                      const interior =
                        first !== null &&
                        last !== null &&
                        +date > first &&
                        +date < last;
                      const isSelected =
                        endpoint || interior || +date === single;
                      const isTodayDate = isToday(date);
                      const isMarked = isMarkedDate(date);
                      const isHovered =
                        hoveredDate &&
                        date.getFullYear() === hoveredDate.getFullYear() &&
                        date.getMonth() === hoveredDate.getMonth() &&
                        date.getDate() === hoveredDate.getDate();

                      const buttonStyle: React.CSSProperties = mergeStyles(
                        resolveDot("rounded-lg"),
                        {
                          position: "relative",
                          display: "flex",
                          flexDirection: "column",
                          alignItems: "center",
                          justifyContent: "center",
                          height: "2.25rem",
                          width: "100%",
                          padding: 0,
                          fontSize: "0.875rem",
                          fontWeight: 500,
                          transition: "all 150ms",
                          border: "none",
                          cursor: isDisabled ? "not-allowed" : "pointer",
                          color: "var(--color-foreground)",
                          backgroundColor: "transparent",
                          ...(!isCurrentMonth && !isSelected
                            ? { opacity: 0.3 }
                            : {}),
                        },
                        endpoint
                          ? {
                              backgroundColor:
                                "color-mix(in srgb, var(--color-primary) 25%, var(--color-popover-foreground, var(--color-foreground)))",
                              color:
                                "var(--color-popover, var(--color-background))",
                              fontWeight: 700,
                            }
                          : interior
                            ? {
                                backgroundColor:
                                  "color-mix(in srgb, var(--color-primary) 18%, var(--color-popover, var(--color-background)))",
                                color:
                                  "var(--color-popover-foreground, var(--color-foreground))",
                              }
                            : isSelected
                              ? {
                                  backgroundColor: "var(--color-primary)",
                                  color: "#fff",
                                }
                              : {},
                        {
                          ...(isTodayDate && !isSelected
                            ? {
                                boxShadow:
                                  "inset 0 0 0 2px var(--color-primary)",
                                fontWeight: 700,
                              }
                            : {}),
                          ...(isHovered && !isSelected
                            ? {
                                backgroundColor:
                                  "color-mix(in srgb, var(--color-primary) 15%, transparent)",
                              }
                            : {}),
                        },
                      );

                      return (
                        <button
                          key={index}
                          type="button"
                          ref={date === focusDay ? activeDay : undefined}
                          tabIndex={date === focusDay ? 0 : -1}
                          aria-pressed={isSelected}
                          onKeyDown={(event) => navigateDay(event, date)}
                          disabled={isDisabled}
                          onClick={() => handleDateSelect(date)}
                          onMouseEnter={() => setHoveredDate(date)}
                          onMouseLeave={() => setHoveredDate(null)}
                          style={buttonStyle}
                          aria-label={formatDateAriaLabel(date, locale)}
                        >
                          <span
                            style={{
                              position: "relative",
                              zIndex: 10,
                              lineHeight: 1,
                            }}
                          >
                            {date.getDate()}
                          </span>
                          {isMarked && (
                            <span
                              style={{
                                position: "absolute",
                                bottom: "1px",
                                width: "6px",
                                height: "6px",
                                borderRadius: "9999px",
                                backgroundColor: isSelected
                                  ? "currentColor"
                                  : "var(--color-primary)",
                              }}
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </>
              )}

              {viewMode === "months" && (
                <div
                  style={mergeStyles(resolveDot("gap-2"), {
                    display: "grid",
                    gridTemplateColumns: "repeat(3, 1fr)",
                  })}
                >
                  {shortMonths.map((monthName, index) => {
                    const isCurrentMonthSelected = month === index;
                    const cellStyle: React.CSSProperties = mergeStyles(
                      resolveDot("rounded-lg py-3 px-2"),
                      {
                        border: "none",
                        cursor: "pointer",
                        fontSize: "0.875rem",
                        fontWeight: isCurrentMonthSelected ? 600 : 400,
                        backgroundColor: isCurrentMonthSelected
                          ? "var(--color-primary)"
                          : "transparent",
                        color: isCurrentMonthSelected
                          ? "#fff"
                          : "var(--color-foreground)",
                        transition: "all 150ms",
                      },
                    );
                    return (
                      <button
                        key={index}
                        type="button"
                        ref={isCurrentMonthSelected ? activeMonth : undefined}
                        onClick={() => handleMonthSelect(index)}
                        onMouseEnter={(e) => {
                          if (!isCurrentMonthSelected)
                            (
                              e.currentTarget as HTMLElement
                            ).style.backgroundColor = "var(--color-muted)";
                        }}
                        onMouseLeave={(e) => {
                          if (!isCurrentMonthSelected)
                            (
                              e.currentTarget as HTMLElement
                            ).style.backgroundColor = "transparent";
                        }}
                        style={cellStyle}
                        aria-label={`${monthName} ${year}`}
                      >
                        {monthName}
                      </button>
                    );
                  })}
                </div>
              )}

              {viewMode === "years" && (
                <div
                  style={mergeStyles(resolveDot("gap-2"), {
                    display: "grid",
                    gridTemplateColumns: "repeat(3, 1fr)",
                  })}
                >
                  {Array.from({ length: 12 }, (_, i) => year - 5 + i).map(
                    (y) => {
                      const isCurrentYear = year === y;
                      const cellStyle: React.CSSProperties = mergeStyles(
                        resolveDot("rounded-lg py-3 px-2"),
                        {
                          border: "none",
                          cursor: "pointer",
                          fontSize: "0.875rem",
                          fontWeight: isCurrentYear ? 600 : 400,
                          backgroundColor: isCurrentYear
                            ? "var(--color-primary)"
                            : "transparent",
                          color: isCurrentYear
                            ? "#fff"
                            : "var(--color-foreground)",
                          transition: "all 150ms",
                        },
                      );
                      return (
                        <button
                          key={y}
                          type="button"
                          onClick={() => handleYearSelect(y)}
                          onMouseEnter={(e) => {
                            if (!isCurrentYear)
                              (
                                e.currentTarget as HTMLElement
                              ).style.backgroundColor = "var(--color-muted)";
                          }}
                          onMouseLeave={(e) => {
                            if (!isCurrentYear)
                              (
                                e.currentTarget as HTMLElement
                              ).style.backgroundColor = "transparent";
                          }}
                          style={cellStyle}
                          aria-label={String(y)}
                        >
                          {y}
                        </button>
                      );
                    },
                  )}
                </div>
              )}

              {/* 오늘 버튼 */}
              <div
                style={mergeStyles(resolveDot("mt-4 pt-4"), {
                  borderTop: "1px solid var(--color-border)",
                })}
              >
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const now = new Date();
                    setViewMode("days");
                    setCurrentMonth(
                      new Date(now.getFullYear(), now.getMonth()),
                    );
                    handleToday();
                  }}
                  dot="w-full"
                >
                  {todayText}
                </Button>
                {mode === "range" && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    dot="w-full mt-2"
                    onClick={() => {
                      setPending(null);
                      setIsOpen(false);
                    }}
                  >
                    {ko ? "취소" : ja ? "キャンセル" : "Cancel"}
                  </Button>
                )}
              </div>
            </div>
          </div>
        </Popover>
      </div>
    );
  },
);

DatePicker.displayName = "DatePicker";

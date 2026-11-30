
/* =========================================================
   ALGOL — PERSONAL UNIVERSE
   js/app.js

   Main application controller
   ========================================================= */

"use strict";

/* =========================================================
   01. STORAGE
   ========================================================= */

const STORAGE_KEYS = {
  plans: "one-for-all-plans-v1",
  logs: "one-for-all-logs-v1",
  settings: "one-for-all-settings-v1",
  goals: "one-for-all-goals-v1",

  subjects: "algol-subjects-v1",
  studyItems: "algol-study-items-v1",
  studyRecords: "algol-study-records-v1",
  countdowns: "algol-countdowns-v1",
  reviews: "algol-reviews-v1"
};

const DEFAULT_SETTINGS = {
  mode: 0,
  dailyTarget: 60,
  weeklyTarget: 420,
  reminderEnabled: false,
  scheduleNotification: false
};

const DEFAULT_SUBJECTS = [
  { id: "subject-english", name: "英語" },
  { id: "subject-math", name: "数学" },
  { id: "subject-japanese", name: "国語" },
  { id: "subject-science", name: "理科" },
  { id: "subject-social", name: "社会" }
];

const DEFAULT_GOALS = [
  {
    id: "goal-main",
    title: "第一志望合格",
    parentId: null,
    description: "自分の目標を達成する",
    deadline: "",
    progress: 0,
    completed: false,
    x: null,
    y: null
  }
];


/* =========================================================
   02. STATE
   ========================================================= */

const state = {
  plans: [],
  logs: [],
  settings: { ...DEFAULT_SETTINGS },
  goals: [],

  subjects: [],
  studyItems: [],
  studyRecords: [],
  countdowns: [],
  reviews: [],

  currentMonth: new Date(
    new Date().getFullYear(),
    new Date().getMonth(),
    1
  ),

  selectedDate: dateKey(new Date()),

  activePage: "today",

  statisticsPeriod: "week",
  chartMode: "subject",

  timerSeconds: 0,
  timerRunning: false,
  timerIntervalId: null,
  timerStartedAt: null,
  timerSubjectId: "",
  timerItemId: "",

  selectedGoalId: null,

  goalScale: 1,
  goalOffsetX: 0,
  goalOffsetY: 0,

  editingPlanId: null,

  goalPointerState: null,
  goalPointers: new Map(),

  lastSaved: null
};


/* =========================================================
   03. UTILITIES
   ========================================================= */

function $(id) {
  return document.getElementById(id);
}

function $all(selector, root = document) {
  return [...root.querySelectorAll(selector)];
}

function makeId(prefix = "id") {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function dateKey(date) {
  const d = new Date(date);

  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function parseDate(value) {
  if (!value) return new Date();

  const [year, month, day] = value.split("-").map(Number);

  return new Date(year, month - 1, day);
}

function addDays(date, amount) {
  const result = new Date(date);
  result.setDate(result.getDate() + amount);
  return result;
}

function startOfWeek(date) {
  const result = new Date(date);
  const day = result.getDay();

  result.setDate(result.getDate() - day);
  result.setHours(0, 0, 0, 0);

  return result;
}

function endOfWeek(date) {
  const result = startOfWeek(date);
  result.setDate(result.getDate() + 6);
  result.setHours(23, 59, 59, 999);

  return result;
}

function formatDate(date, options = {}) {
  return new Intl.DateTimeFormat("ja-JP", options).format(date);
}

function formatMinutes(minutes) {
  const total = Math.max(0, Math.floor(Number(minutes) || 0));

  const hours = Math.floor(total / 60);
  const mins = total % 60;

  if (hours === 0) return `${mins}分`;
  if (mins === 0) return `${hours}時間`;

  return `${hours}時間${mins}分`;
}

function formatTimer(seconds) {
  const total = Math.max(0, Math.floor(seconds));

  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = total % 60;

  return [
    String(hours).padStart(2, "0"),
    String(minutes).padStart(2, "0"),
    String(secs).padStart(2, "0")
  ].join(":");
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function getElementValue(id, fallback = "") {
  return $(id)?.value ?? fallback;
}

function setText(id, value) {
  const element = $(id);
  if (element) element.textContent = value;
}

function setHTML(id, value) {
  const element = $(id);
  if (element) element.innerHTML = value;
}

function setWidth(id, percent) {
  const element = $(id);
  if (element) {
    element.style.width = `${clamp(percent, 0, 100)}%`;
  }
}

function showMessage(message) {
  let toast = $("algol-toast");

  if (!toast) {
    toast = document.createElement("div");
    toast.id = "algol-toast";

    Object.assign(toast.style, {
      position: "fixed",
      left: "50%",
      bottom: "100px",
      zIndex: "100",
      transform: "translateX(-50%)",
      padding: "12px 18px",
      border: "1px solid var(--line-strong)",
      borderRadius: "12px",
      background: "var(--panel)",
      color: "var(--text)",
      fontSize: "0.82rem",
      boxShadow: "var(--shadow)",
      opacity: "0",
      transition: "opacity 0.2s ease",
      pointerEvents: "none",
      maxWidth: "90%",
      textAlign: "center"
    });

    document.body.appendChild(toast);
  }

  toast.textContent = message;
  toast.style.opacity = "1";

  clearTimeout(toast._timeout);

  toast._timeout = setTimeout(() => {
    toast.style.opacity = "0";
  }, 2400);
}


/* =========================================================
   04. STORAGE HELPERS
   ========================================================= */

function loadStorage(key, fallback) {
  try {
    const value = localStorage.getItem(key);

    if (value === null) {
      return structuredCloneSafe(fallback);
    }

    return JSON.parse(value);
  } catch (error) {
    console.error(`Storage load error: ${key}`, error);
    return structuredCloneSafe(fallback);
  }
}

function structuredCloneSafe(value) {
  return JSON.parse(JSON.stringify(value));
}

function saveStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    state.lastSaved = new Date();
    return true;
  } catch (error) {
    console.error(`Storage save error: ${key}`, error);
    showMessage("保存できませんでした。空き容量を確認してください。");
    return false;
  }
}

function saveAll() {
  saveStorage(STORAGE_KEYS.plans, state.plans);
  saveStorage(STORAGE_KEYS.logs, state.logs);
  saveStorage(STORAGE_KEYS.settings, state.settings);
  saveStorage(STORAGE_KEYS.goals, state.goals);

  saveStorage(STORAGE_KEYS.subjects, state.subjects);
  saveStorage(STORAGE_KEYS.studyItems, state.studyItems);
  saveStorage(STORAGE_KEYS.studyRecords, state.studyRecords);
  saveStorage(STORAGE_KEYS.countdowns, state.countdowns);
  saveStorage(STORAGE_KEYS.reviews, state.reviews);
}

function loadAll() {
  state.plans = loadStorage(STORAGE_KEYS.plans, []);
  state.logs = loadStorage(STORAGE_KEYS.logs, []);

  state.settings = {
    ...DEFAULT_SETTINGS,
    ...loadStorage(STORAGE_KEYS.settings, {})
  };

  state.goals = loadStorage(
    STORAGE_KEYS.goals,
    DEFAULT_GOALS
  );

  state.subjects = loadStorage(
    STORAGE_KEYS.subjects,
    DEFAULT_SUBJECTS
  );

  state.studyItems = loadStorage(
    STORAGE_KEYS.studyItems,
    []
  );

  state.studyRecords = loadStorage(
    STORAGE_KEYS.studyRecords,
    []
  );

  state.countdowns = loadStorage(
    STORAGE_KEYS.countdowns,
    []
  );

  state.reviews = loadStorage(
    STORAGE_KEYS.reviews,
    []
  );

  if (!Array.isArray(state.plans)) state.plans = [];
  if (!Array.isArray(state.logs)) state.logs = [];
  if (!Array.isArray(state.goals)) state.goals = [];
  if (!Array.isArray(state.subjects)) state.subjects = [];
  if (!Array.isArray(state.studyItems)) state.studyItems = [];
  if (!Array.isArray(state.studyRecords)) state.studyRecords = [];
  if (!Array.isArray(state.countdowns)) state.countdowns = [];
  if (!Array.isArray(state.reviews)) state.reviews = [];

  if (state.subjects.length === 0) {
    state.subjects = structuredCloneSafe(DEFAULT_SUBJECTS);
  }

  if (state.goals.length === 0) {
    state.goals = structuredCloneSafe(DEFAULT_GOALS);
  }

  applyTheme();
}


/* =========================================================
   05. HOLIDAYS
   ========================================================= */

const HOLIDAYS = {
  "2025-01-01": "元日",
  "2025-01-13": "成人の日",
  "2025-02-11": "建国記念の日",
  "2025-02-23": "天皇誕生日",
  "2025-02-24": "振替休日",
  "2025-03-20": "春分の日",
  "2025-04-29": "昭和の日",
  "2025-05-03": "憲法記念日",
  "2025-05-04": "みどりの日",
  "2025-05-05": "こどもの日",
  "2025-05-06": "振替休日",
  "2025-07-21": "海の日",
  "2025-08-11": "山の日",
  "2025-09-15": "敬老の日",
  "2025-09-23": "秋分の日",
  "2025-10-13": "スポーツの日",
  "2025-11-03": "文化の日",
  "2025-11-23": "勤労感謝の日",
  "2025-11-24": "振替休日",

  "2026-01-01": "元日",
  "2026-01-12": "成人の日",
  "2026-02-11": "建国記念の日",
  "2026-02-23": "天皇誕生日",
  "2026-03-20": "春分の日",
  "2026-04-29": "昭和の日",
  "2026-05-03": "憲法記念日",
  "2026-05-04": "みどりの日",
  "2026-05-05": "こどもの日",
  "2026-05-06": "振替休日",
  "2026-07-20": "海の日",
  "2026-08-11": "山の日",
  "2026-09-21": "敬老の日",
  "2026-09-22": "国民の休日",
  "2026-09-23": "秋分の日",
  "2026-10-12": "スポーツの日",
  "2026-11-03": "文化の日",
  "2026-11-23": "勤労感謝の日",

  "2027-01-01": "元日",
  "2027-01-11": "成人の日",
  "2027-02-11": "建国記念の日",
  "2027-02-23": "天皇誕生日",
  "2027-03-21": "春分の日",
  "2027-03-22": "振替休日",
  "2027-04-29": "昭和の日",
  "2027-05-03": "憲法記念日",
  "2027-05-04": "みどりの日",
  "2027-05-05": "こどもの日",
  "2027-07-19": "海の日",
  "2027-08-11": "山の日",
  "2027-09-20": "敬老の日",
  "2027-09-23": "秋分の日",
  "2027-10-11": "スポーツの日",
  "2027-11-03": "文化の日",
  "2027-11-23": "勤労感謝の日"
};


/* =========================================================
   06. NAVIGATION
   ========================================================= */

function navigateTo(page) {
  const target = document.querySelector(
    `.page[data-page="${page}"]`
  );

  if (!target) return;

  state.activePage = page;

  $all(".page").forEach(section => {
    section.classList.toggle(
      "active",
      section.dataset.page === page
    );
  });

  $all(".bottom-nav [data-page]").forEach(button => {
    button.classList.toggle(
      "active",
      button.dataset.page === page
    );
  });

  $all(".side-nav-item[data-page]").forEach(button => {
    button.classList.toggle(
      "active",
      button.dataset.page === page
    );
  });

  closeMenu();

  window.scrollTo({
    top: 0,
    behavior: "smooth"
  });

  if (page === "today") renderHome();
  if (page === "schedule") renderCalendar();
  if (page === "study") renderStudy();
  if (page === "statistics") renderStatistics();
  if (page === "goals") renderGoals();
  if (page === "countdown") renderCountdown();
  if (page === "review") renderReviews();
  if (page === "settings") renderSettings();
}

function openMenu() {
  $("side-menu")?.classList.add("open");
  $("menu-backdrop")?.removeAttribute("hidden");

  $("side-menu")?.setAttribute("aria-hidden", "false");
}

function closeMenu() {
  $("side-menu")?.classList.remove("open");
  $("menu-backdrop")?.setAttribute("hidden", "");

  $("side-menu")?.setAttribute("aria-hidden", "true");
}


/* =========================================================
   07. HOME
   ========================================================= */

function getStudyMinutesForDate(date) {
  return state.studyRecords
    .filter(record => record.date === date)
    .reduce((sum, record) => sum + Number(record.minutes || 0), 0);
}

function getPlansForDate(date) {
  return state.plans.filter(plan => plan.date === date);
}

function getTodayTaskProgress(date) {
  const plans = getPlansForDate(date);

  if (plans.length === 0) return 0;

  const completed = plans.filter(plan => plan.completed).length;

  return Math.round((completed / plans.length) * 100);
}

function getMainGoal() {
  return state.goals.find(goal => !goal.parentId)
    || state.goals[0]
    || null;
}

function renderHome() {
  const today = dateKey(new Date());
  const studyMinutes = getStudyMinutesForDate(today);
  const plans = getPlansForDate(today);
  const taskProgress = getTodayTaskProgress(today);

  setText("current-date-label", formatDate(new Date(), {
    year: "numeric",
    month: "long",
    day: "numeric",
    weekday: "short"
  }));

  setText("today-study-time", formatMinutes(studyMinutes));
  setText("today-plan-count", `${plans.length}件`);
  setText("today-task-progress", `${taskProgress}%`);

  const dailyTarget = Math.max(
    1,
    Number(state.settings.dailyTarget) || 60
  );

  const studyProgress = Math.round(
    studyMinutes / dailyTarget * 100
  );

  const ring = $("today-goal-ring");

  if (ring) {
    ring.style.background = `conic-gradient(
      var(--accent) 0deg,
      var(--cyan) ${clamp(studyProgress, 0, 100) * 3.6}deg,
      rgba(255,255,255,0.07) ${clamp(studyProgress, 0, 100) * 3.6}deg
    )`;
  }

  setText("today-goal-percent", `${studyProgress}%`);
  setText(
    "today-goal-description",
    `${formatMinutes(studyMinutes)} / ${formatMinutes(dailyTarget)}`
  );

  const mainGoal = getMainGoal();

  setText(
    "goal-main-title",
    mainGoal?.title || "目標を設定しよう"
  );

  renderHomeCountdown();
  renderTodaySchedule();
}

function renderTodaySchedule() {
  const today = dateKey(new Date());

  const plans = getPlansForDate(today)
    .sort((a, b) => (a.time || "").localeCompare(b.time || ""));

  const container = $("today-schedule-list");

  if (!container) return;

  if (plans.length === 0) {
    container.innerHTML = `
      <li class="empty-message">
        今日の予定はありません
      </li>
    `;
    return;
  }

  container.innerHTML = plans.map(plan => `
    <li>
      <div class="item-text">
        <strong>${escapeHtml(plan.title)}</strong>
        <span class="small-muted">
          ${escapeHtml(plan.time || "時間未設定")}
          ${plan.category ? ` · ${escapeHtml(plan.category)}` : ""}
        </span>
      </div>
      <span class="badge">
        ${plan.completed ? "完了" : "予定"}
      </span>
    </li>
  `).join("");
}

function renderHomeCountdown() {
  const upcoming = state.countdowns
    .filter(item => item.date)
    .sort((a, b) => a.date.localeCompare(b.date))
    .find(item => item.date >= dateKey(new Date()));

  if (!upcoming) {
    setText("home-countdown-title", "イベントを登録しよう");
    setText("home-countdown-days", "--");
    setText("home-countdown-date", "COUNTDOWN");
    return;
  }

  const days = Math.ceil(
    (parseDate(upcoming.date) - parseDate(dateKey(new Date()))) /
    86400000
  );

  setText("home-countdown-title", upcoming.title);
  setText("home-countdown-days", days === 0 ? "TODAY" : `${days}`);
  setText(
    "home-countdown-date",
    days === 0 ? "今日" : `あと${days}日 · ${upcoming.date}`
  );
}


/* =========================================================
   08. CALENDAR
   ========================================================= */

function renderCalendar() {
  const year = state.currentMonth.getFullYear();
  const month = state.currentMonth.getMonth();

  setText(
    "calendar-month-label",
    `${year}年 ${month + 1}月`
  );

  const grid = $("calendar-grid");
  if (!grid) return;

  const firstDay = new Date(year, month, 1);
  const start = new Date(year, month, 1 - firstDay.getDay());

  let html = "";

  for (let i = 0; i < 42; i++) {
    const current = addDays(start, i);
    const key = dateKey(current);

    const outside = current.getMonth() !== month;
    const selected = key === state.selectedDate;

    const holiday = HOLIDAYS[key];
    const day = current.getDay();

    const plans = getPlansForDate(key);
    const logs = state.logs.filter(log => log.date === key);

    const classes = [
      "day-cell",
      outside ? "outside-month" : "",
      selected ? "selected" : "",
      day === 0 || day === 6 ? "weekend" : "",
      holiday ? "holiday" : "",
      day === 0 ? "sun-day" : "",
      day === 6 ? "sat-day" : ""
    ].filter(Boolean).join(" ");

    const labels = [];

    if (plans.length > 0) {
      labels.push(`<span class="day-pill">${plans.length}件</span>`);
    }

    if (logs.length > 0) {
      labels.push(`<span class="day-pill">記録</span>`);
    }

    html += `
      <button
        type="button"
        class="${classes}"
        data-date="${key}"
        aria-label="${key}${holiday ? ` ${holiday}` : ""}"
      >
        <span class="day-number">${current.getDate()}</span>
        ${holiday ? `<span class="small-muted">${escapeHtml(holiday)}</span>` : ""}
        <span class="day-meta">${labels.join("")}</span>
      </button>
    `;
  }

  grid.innerHTML = html;

  renderSelectedDate();
}

function renderSelectedDate() {
  const selected = state.selectedDate;
  const date = parseDate(selected);

  setText(
    "selected-date-label",
    formatDate(date, {
      year: "numeric",
      month: "long",
      day: "numeric",
      weekday: "long"
    })
  );

  const plans = getPlansForDate(selected)
    .sort((a, b) => (a.time || "").localeCompare(b.time || ""));

  const logs = state.logs.filter(log => log.date === selected);

  const planContainer = $("selected-date-plans");
  const logContainer = $("selected-date-logs");

  if (planContainer) {
    planContainer.innerHTML = plans.length
      ? plans.map(plan => `
        <li>
          <div class="item-text">
            <strong>${escapeHtml(plan.title)}</strong>
            <span class="small-muted">
              ${escapeHtml(plan.time || "時間未設定")}
              · ${escapeHtml(plan.category || "その他")}
              · ${escapeHtml(plan.priority || "通常")}
            </span>
            ${plan.note ? `<span class="small-muted">${escapeHtml(plan.note)}</span>` : ""}
          </div>
          <div class="button-row">
            <button
              type="button"
              class="secondary-button"
              data-edit-plan="${plan.id}"
            >編集</button>
            <button
              type="button"
              class="delete-button"
              data-delete-plan="${plan.id}"
            >削除</button>
          </div>
        </li>
      `).join("")
      : `<li class="empty-message">この日の予定はありません</li>`;
  }

  if (logContainer) {
    logContainer.innerHTML = logs.length
      ? logs.map(log => `
        <li>
          <div class="item-text">
            <strong>${escapeHtml(log.title)}</strong>
            <span class="small-muted">
              ${formatMinutes(log.minutes)}
              · ${escapeHtml(log.category || "その他")}
            </span>
          </div>
          <button
            type="button"
            class="delete-button"
            data-delete-log="${log.id}"
          >削除</button>
        </li>
      `).join("")
      : `<li class="empty-message">この日の実績はありません</li>`;
  }
}

function changeCalendarMonth(amount) {
  state.currentMonth = new Date(
    state.currentMonth.getFullYear(),
    state.currentMonth.getMonth() + amount,
    1
  );

  renderCalendar();
}

function resetPlanForm() {
  const form = $("plan-form");
  if (!form) return;

  form.reset();

  state.editingPlanId = null;

  const dateInput = $("plan-date");
  if (dateInput) dateInput.value = state.selectedDate;

  const heading = $("plan-form-heading");
  if (heading) heading.textContent = "予定を追加";

  const cancel = $("goal-form-cancel");
  if (cancel) cancel.hidden = true;
}

function editPlan(id) {
  const plan = state.plans.find(item => item.id === id);
  if (!plan) return;

  state.editingPlanId = id;

  $("plan-title").value = plan.title || "";
  $("plan-date").value = plan.date || state.selectedDate;
  $("plan-time").value = plan.time || "";
  $("plan-category").value = plan.category || "その他";
  $("plan-priority").value = plan.priority || "通常";
  $("plan-note").value = plan.note || "";
  $("plan-repeat").value = plan.repeat || "none";

  const heading = $("plan-form-heading");
  if (heading) heading.textContent = "予定を編集";

  const dateInput = $("plan-date");
  if (dateInput) {
    dateInput.scrollIntoView({
      behavior: "smooth",
      block: "center"
    });
  }
}

function savePlan(event) {
  event.preventDefault();

  const title = getElementValue("plan-title").trim();
  const date = getElementValue("plan-date");

  if (!title || !date) {
    showMessage("予定名と日付を入力してください");
    return;
  }

  const data = {
    title,
    date,
    time: getElementValue("plan-time"),
    category: getElementValue("plan-category", "その他"),
    priority: getElementValue("plan-priority", "通常"),
    note: getElementValue("plan-note"),
    repeat: getElementValue("plan-repeat", "none")
  };

  if (state.editingPlanId) {
    const index = state.plans.findIndex(
      item => item.id === state.editingPlanId
    );

    if (index >= 0) {
      state.plans[index] = {
        ...state.plans[index],
        ...data
      };
    }
  } else {
    state.plans.push({
      id: makeId("plan"),
      ...data,
      completed: false
    });

    createRepeatedPlans(data);
  }

  saveStorage(STORAGE_KEYS.plans, state.plans);

  state.selectedDate = date;
  resetPlanForm();
  renderCalendar();
  renderHome();

  showMessage("予定を保存しました");
}

function createRepeatedPlans(data) {
  const repeat = data.repeat;

  if (!repeat || repeat === "none") return;

  const base = parseDate(data.date);

  const count = repeat === "daily" ? 30
    : repeat === "weekly" ? 12
    : repeat === "monthly" ? 12
    : 0;

  for (let i = 1; i <= count; i++) {
    let next;

    if (repeat === "daily") {
      next = addDays(base, i);
    } else if (repeat === "weekly") {
      next = addDays(base, i * 7);
    } else {
      next = new Date(
        base.getFullYear(),
        base.getMonth() + i,
        base.getDate()
      );
    }

    state.plans.push({
      id: makeId("plan"),
      ...data,
      date: dateKey(next),
      repeat: "none",
      completed: false
    });
  }
}

function deletePlan(id) {
  if (!confirm("この予定を削除しますか？")) return;

  state.plans = state.plans.filter(plan => plan.id !== id);

  saveStorage(STORAGE_KEYS.plans, state.plans);

  renderCalendar();
  renderHome();

  showMessage("予定を削除しました");
}

function saveScheduleLog(event) {
  event.preventDefault();

  const title = getElementValue("schedule-log-title").trim();
  const date = getElementValue("schedule-log-date");
  const minutes = Number(getElementValue("schedule-log-duration"));

  if (!title || !date || !Number.isFinite(minutes) || minutes <= 0) {
    showMessage("内容・日付・時間を正しく入力してください");
    return;
  }

  state.logs.push({
    id: makeId("log"),
    title,
    date,
    minutes,
    category: getElementValue("schedule-log-category", "その他")
  });

  saveStorage(STORAGE_KEYS.logs, state.logs);

  $("schedule-log-form")?.reset();

  state.selectedDate = date;

  renderCalendar();
  renderHome();

  showMessage("実績を保存しました");
}

function deleteScheduleLog(id) {
  if (!confirm("この実績を削除しますか？")) return;

  state.logs = state.logs.filter(log => log.id !== id);

  saveStorage(STORAGE_KEYS.logs, state.logs);

  renderCalendar();
  renderHome();
}


/* =========================================================
   09. STUDY SUBJECTS AND ITEMS
   ========================================================= */

function getSubjectName(id) {
  return state.subjects.find(subject => subject.id === id)?.name
    || "未分類";
}

function getStudyItemName(id) {
  return state.studyItems.find(item => item.id === id)?.name
    || "";
}

function renderStudySelectors() {
  const subjectOptions = state.subjects.map(subject => `
    <option value="${escapeHtml(subject.id)}">
      ${escapeHtml(subject.name)}
    </option>
  `).join("");

  const itemOptions = state.studyItems.map(item => `
    <option value="${escapeHtml(item.id)}">
      ${escapeHtml(item.name)}
    </option>
  `).join("");

  ["study-subject", "manual-study-subject", "study-item-subject"]
    .forEach(id => {
      const element = $(id);
      if (!element) return;

      const current = element.value;

      element.innerHTML = id === "study-item-subject"
        ? subjectOptions
        : `<option value="">教科を選択</option>${subjectOptions}`;

      if ([...element.options].some(option => option.value === current)) {
        element.value = current;
      }
    });

  const itemSelect = $("study-item");
  if (itemSelect) {
    const subjectId = getElementValue("study-subject");
    const filtered = state.studyItems.filter(
      item => !subjectId || item.subjectId === subjectId
    );

    itemSelect.innerHTML = `
      <option value="">学習項目を選択</option>
      ${filtered.map(item => `
        <option value="${escapeHtml(item.id)}">
          ${escapeHtml(item.name)}
        </option>
      `).join("")}
    `;
  }

  const manualItem = $("manual-study-item");

  if (manualItem) {
    const subjectId = getElementValue("manual-study-subject");

    const filtered = state.studyItems.filter(
      item => !subjectId || item.subjectId === subjectId
    );

    manualItem.innerHTML = `
      <option value="">学習項目を選択</option>
      ${filtered.map(item => `
        <option value="${escapeHtml(item.id)}">
          ${escapeHtml(item.name)}
        </option>
      `).join("")}
    `;
  }
}

function renderSubjectList() {
  const container = $("subject-list");
  if (!container) return;

  container.innerHTML = state.subjects.length
    ? state.subjects.map(subject => `
      <li>
        <strong>${escapeHtml(subject.name)}</strong>
        <button
          type="button"
          class="delete-button"
          data-delete-subject="${subject.id}"
        >削除</button>
      </li>
    `).join("")
    : `<li class="empty-message">教科がありません</li>`;
}

function renderStudyItemList() {
  const container = $("study-item-list");
  if (!container) return;

  container.innerHTML = state.studyItems.length
    ? state.studyItems.map(item => `
      <li>
        <div class="item-text">
          <strong>${escapeHtml(item.name)}</strong>
          <span class="small-muted">
            ${escapeHtml(getSubjectName(item.subjectId))}
          </span>
        </div>
        <button
          type="button"
          class="delete-button"
          data-delete-study-item="${item.id}"
        >削除</button>
      </li>
    `).join("")
    : `<li class="empty-message">学習項目がありません</li>`;
}

function addSubject(event) {
  event.preventDefault();

  const name = getElementValue("subject-name").trim();

  if (!name) {
    showMessage("教科名を入力してください");
    return;
  }

  if (state.subjects.some(subject => subject.name === name)) {
    showMessage("この教科はすでに登録されています");
    return;
  }

  state.subjects.push({
    id: makeId("subject"),
    name
  });

  saveStorage(STORAGE_KEYS.subjects, state.subjects);

  $("subject-form")?.reset();

  renderStudy();

  showMessage("教科を追加しました");
}

function deleteSubject(id) {
  const subject = state.subjects.find(item => item.id === id);
  if (!subject) return;

  if (!confirm(`「${subject.name}」を削除しますか？`)) return;

  state.subjects = state.subjects.filter(item => item.id !== id);

  saveStorage(STORAGE_KEYS.subjects, state.subjects);

  renderStudy();

  showMessage("教科を削除しました");
}

function addStudyItem(event) {
  event.preventDefault();

  const subjectId = getElementValue("study-item-subject");
  const name = getElementValue("study-item-name").trim();

  if (!subjectId || !name) {
    showMessage("教科と学習項目を入力してください");
    return;
  }

  state.studyItems.push({
    id: makeId("item"),
    subjectId,
    name
  });

  saveStorage(STORAGE_KEYS.studyItems, state.studyItems);

  $("study-item-form")?.reset();

  renderStudy();

  showMessage("学習項目を追加しました");
}

function deleteStudyItem(id) {
  if (!confirm("この学習項目を削除しますか？")) return;

  state.studyItems = state.studyItems.filter(item => item.id !== id);

  saveStorage(STORAGE_KEYS.studyItems, state.studyItems);

  renderStudy();

  showMessage("学習項目を削除しました");
}


/* =========================================================
   10. STUDY TIMER
   ========================================================= */

function updateTimerDisplay() {
  setText("timer-display", formatTimer(state.timerSeconds));
}

function startTimer() {
  if (state.timerRunning) return;

  const subjectId = getElementValue("study-subject");
  const itemId = getElementValue("study-item");

  if (!subjectId) {
    showMessage("教科を選択してください");
    return;
  }

  state.timerSubjectId = subjectId;
  state.timerItemId = itemId;

  state.timerRunning = true;
  state.timerStartedAt = Date.now();

  setText("timer-status", "FOCUSING");

  state.timerIntervalId = setInterval(() => {
    if (!state.timerRunning) return;

    state.timerSeconds += 1;
    updateTimerDisplay();
  }, 1000);

  showMessage("タイマーを開始しました");
}

function pauseTimer() {
  if (!state.timerRunning) return;

  state.timerRunning = false;

  clearInterval(state.timerIntervalId);
  state.timerIntervalId = null;

  setText("timer-status", "PAUSED");

  showMessage("タイマーを一時停止しました");
}

function resetTimer() {
  if (state.timerRunning) {
    const shouldReset = confirm(
      "計測中の時間を保存せずにリセットしますか？"
    );

    if (!shouldReset) return;
  }

  clearInterval(state.timerIntervalId);

  state.timerIntervalId = null;
  state.timerRunning = false;
  state.timerSeconds = 0;

  setText("timer-status", "READY");

  updateTimerDisplay();
}

function finishTimer() {
  if (state.timerRunning) {
    pauseTimer();
  }

  const minutes = Math.floor(state.timerSeconds / 60);

  if (minutes <= 0) {
    showMessage("1分未満の記録は保存できません");
    return;
  }

  saveStudyRecord({
    subjectId: state.timerSubjectId,
    itemId: state.timerItemId,
    date: dateKey(new Date()),
    minutes,
    note: "タイマー記録"
  });

  state.timerSeconds = 0;
  updateTimerDisplay();

  setText("timer-status", "SAVED");

  showMessage(`${minutes}分の学習時間を保存しました`);
}

function saveStudyRecord(record) {
  state.studyRecords.push({
    id: makeId("study"),
    subjectId: record.subjectId || "",
    itemId: record.itemId || "",
    date: record.date || dateKey(new Date()),
    minutes: Math.max(0, Number(record.minutes) || 0),
    note: record.note || "",
    createdAt: new Date().toISOString()
  });

  saveStorage(STORAGE_KEYS.studyRecords, state.studyRecords);

  renderHome();

  if (state.activePage === "statistics") {
    renderStatistics();
  }
}

function saveManualStudy(event) {
  event.preventDefault();

  const subjectId = getElementValue("manual-study-subject");
  const itemId = getElementValue("manual-study-item");
  const date = getElementValue("manual-study-date");
  const minutes = Number(getElementValue("manual-study-duration"));
  const note = getElementValue("manual-study-note");

  if (!subjectId || !date || !Number.isFinite(minutes) || minutes <= 0) {
    showMessage("教科・日付・学習時間を正しく入力してください");
    return;
  }

  saveStudyRecord({
    subjectId,
    itemId,
    date,
    minutes,
    note
  });

  $("manual-study-form")?.reset();

  if ($("manual-study-date")) {
    $("manual-study-date").value = dateKey(new Date());
  }

  renderStudy();

  showMessage("学習記録を保存しました");
}

function renderStudy() {
  renderStudySelectors();
  renderSubjectList();
  renderStudyItemList();

  updateTimerDisplay();

  if ($("manual-study-date") && !$("manual-study-date").value) {
    $("manual-study-date").value = dateKey(new Date());
  }
}


/* =========================================================
   11. STATISTICS
   ========================================================= */

function getFilteredStudyRecords() {
  const today = parseDate(dateKey(new Date()));

  if (state.statisticsPeriod === "day") {
    const key = dateKey(today);

    return state.studyRecords.filter(record => record.date === key);
  }

  if (state.statisticsPeriod === "week") {
    const start = startOfWeek(today);
    const end = endOfWeek(today);

    return state.studyRecords.filter(record => {
      const date = parseDate(record.date);
      return date >= start && date <= end;
    });
  }

  const year = today.getFullYear();
  const month = today.getMonth();

  return state.studyRecords.filter(record => {
    const date = parseDate(record.date);

    return date.getFullYear() === year
      && date.getMonth() === month;
  });
}

function renderStatistics() {
  const records = getFilteredStudyRecords();

  const total = records.reduce(
    (sum, record) => sum + Number(record.minutes || 0),
    0
  );

  const days = state.statisticsPeriod === "day"
    ? 1
    : state.statisticsPeriod === "week"
      ? 7
      : new Date(
          new Date().getFullYear(),
          new Date().getMonth() + 1,
          0
        ).getDate();

  const average = Math.round(total / days);

  setText("statistics-total", formatMinutes(total));
  setText("statistics-average", formatMinutes(average));

  renderStudyChart(records);
  renderDistributionChart(records);
  renderTargetProgress();
}

function renderStudyChart(records) {
  const container = $("study-chart");
  if (!container) return;

  const today = new Date();
  let labels = [];

  if (state.statisticsPeriod === "day") {
    labels = Array.from({ length: 12 }, (_, i) => ({
      label: `${i * 2}時`,
      date: dateKey(today),
      hour: i * 2
    }));
  } else {
    const count = state.statisticsPeriod === "week"
      ? 7
      : new Date(
          today.getFullYear(),
          today.getMonth() + 1,
          0
        ).getDate();

    const start = state.statisticsPeriod === "week"
      ? startOfWeek(today)
      : new Date(today.getFullYear(), today.getMonth(), 1);

    labels = Array.from({ length: count }, (_, i) => {
      const date = addDays(start, i);

      return {
        label: state.statisticsPeriod === "week"
          ? ["日", "月", "火", "水", "木", "金", "土"][date.getDay()]
          : `${date.getDate()}日`,
        date: dateKey(date)
      };
    });
  }

  const values = labels.map(item => {
    if (state.statisticsPeriod === "day") {
      return records
        .filter(record => record.date === item.date)
        .reduce((sum, record) => {
          const hour = new Date(record.createdAt || `${record.date}T00:00:00`).getHours();

          return hour >= item.hour && hour < item.hour + 2
            ? sum + Number(record.minutes || 0)
            : sum;
        }, 0);
    }

    return records
      .filter(record => record.date === item.date)
      .reduce((sum, record) => sum + Number(record.minutes || 0), 0);
  });

  const max = Math.max(60, ...values);

  const width = 600;
  const height = 190;
  const left = 35;
  const right = 12;
  const top = 12;
  const bottom = 32;

  const chartWidth = width - left - right;
  const chartHeight = height - top - bottom;

  const slot = chartWidth / labels.length;
  const barWidth = Math.max(5, slot * 0.55);

  const bars = values.map((value, index) => {
    const barHeight = value / max * chartHeight;

    const x = left + index * slot + (slot - barWidth) / 2;
    const y = top + chartHeight - barHeight;

    return `
      <rect
        x="${x}"
        y="${y}"
        width="${barWidth}"
        height="${Math.max(0, barHeight)}"
        rx="4"
        fill="var(--accent)"
        opacity="0.85"
      />
      <text
        x="${left + index * slot + slot / 2}"
        y="${height - 10}"
        text-anchor="middle"
        fill="var(--muted)"
        font-size="10"
      >${escapeHtml(labels[index].label)}</text>
    `;
  }).join("");

  const gridLines = [0, 0.5, 1].map(ratio => {
    const y = top + chartHeight * ratio;

    return `
      <line
        x1="${left}"
        y1="${y}"
        x2="${width - right}"
        y2="${y}"
        stroke="var(--line)"
        stroke-width="1"
      />
    `;
  }).join("");

  container.innerHTML = `
    <svg
      viewBox="0 0 ${width} ${height}"
      width="100%"
      role="img"
      aria-label="学習時間グラフ"
    >
      ${gridLines}
      ${bars}
    </svg>
  `;
}

function renderDistributionChart(records) {
  const container = $("distribution-chart");
  const list = $("distribution-list");

  if (!container || !list) return;

  const groups = new Map();

  records.forEach(record => {
    const key = state.chartMode === "subject"
      ? record.subjectId || "unknown"
      : record.itemId || "unknown";

    const label = state.chartMode === "subject"
      ? getSubjectName(key)
      : getStudyItemName(key) || "項目未設定";

    groups.set(key, {
      label,
      minutes: (groups.get(key)?.minutes || 0)
        + Number(record.minutes || 0)
    });
  });

  const entries = [...groups.values()]
    .sort((a, b) => b.minutes - a.minutes);

  const total = entries.reduce(
    (sum, item) => sum + item.minutes,
    0
  );

  if (total <= 0) {
    container.innerHTML = `
      <div class="chart-placeholder">
        まだ学習記録がありません
      </div>
    `;

    list.innerHTML = `
      <li class="empty-message">記録が追加されると表示されます</li>
    `;

    return;
  }

  const colors = [
    "#8aa2ff",
    "#72e1ed",
    "#7ee6bd",
    "#ffd58e",
    "#ff9fc5",
    "#c39aff",
    "#8ecbff"
  ];

  let angle = 0;

  const segments = entries.map((entry, index) => {
    const percent = entry.minutes / total * 100;
    const nextAngle = angle + percent * 3.6;

    const segment = `${colors[index % colors.length]} ${angle}deg ${nextAngle}deg`;

    angle = nextAngle;

    return segment;
  });

  container.innerHTML = `
    <div style="
      width:150px;
      height:150px;
      max-width:100%;
      margin:12px auto;
      border-radius:50%;
      background:conic-gradient(${segments.join(",")});
      position:relative;
      display:grid;
      place-items:center;
    ">
      <div style="
        width:94px;
        height:94px;
        border-radius:50%;
        background:var(--bg-secondary);
        display:grid;
        place-items:center;
        text-align:center;
        font-weight:800;
        font-size:0.85rem;
      ">
        ${formatMinutes(total)}
      </div>
    </div>
  `;

  list.innerHTML = entries.map((entry, index) => {
    const percent = Math.round(entry.minutes / total * 100);

    return `
      <li>
        <span style="
          display:inline-block;
          width:10px;
          height:10px;
          flex-shrink:0;
          margin:5px 8px 0 0;
          border-radius:50%;
          background:${colors[index % colors.length]};
        "></span>
        <div class="item-text">
          <strong>${escapeHtml(entry.label)}</strong>
          <span class="small-muted">
            ${formatMinutes(entry.minutes)} · ${percent}%
          </span>
        </div>
      </li>
    `;
  }).join("");
}

function renderTargetProgress() {
  const today = dateKey(new Date());
  const todayMinutes = getStudyMinutesForDate(today);

  const dailyTarget = Math.max(
    1,
    Number(state.settings.dailyTarget) || 60
  );

  const weekStart = startOfWeek(new Date());
  const weekEnd = endOfWeek(new Date());

  const weeklyMinutes = state.studyRecords
    .filter(record => {
      const date = parseDate(record.date);
      return date >= weekStart && date <= weekEnd;
    })
    .reduce((sum, record) => sum + Number(record.minutes || 0), 0);

  const weeklyTarget = Math.max(
    1,
    Number(state.settings.weeklyTarget) || 420
  );

  const dailyPercent = Math.round(todayMinutes / dailyTarget * 100);
  const weeklyPercent = Math.round(weeklyMinutes / weeklyTarget * 100);

  setText(
    "daily-target-progress",
    `${formatMinutes(todayMinutes)} / ${formatMinutes(dailyTarget)} (${dailyPercent}%)`
  );

  setText(
    "weekly-target-progress",
    `${formatMinutes(weeklyMinutes)} / ${formatMinutes(weeklyTarget)} (${weeklyPercent}%)`
  );

  setWidth("statistics-progress-fill", dailyPercent);
}


/* =========================================================
   12. GOAL MAP
   ========================================================= */

function getGoalChildren(id) {
  return state.goals.filter(goal => goal.parentId === id);
}

function getGoalProgress(goal) {
  if (!goal) return 0;

  const children = getGoalChildren(goal.id);

  if (children.length > 0) {
    const average = children.reduce(
      (sum, child) => sum + getGoalProgress(child),
      0
    ) / children.length;

    return Math.round(average);
  }

  return clamp(Number(goal.progress) || 0, 0, 100);
}

function getGoalDepth(goal) {
  let depth = 0;
  let current = goal;
  const visited = new Set();

  while (current?.parentId && depth < 20) {
    if (visited.has(current.id)) break;

    visited.add(current.id);

    current = state.goals.find(
      item => item.id === current.parentId
    );

    if (!current) break;

    depth++;
  }

  return depth;
}

function getGoalTree() {
  return state.goals.filter(goal => {
    return !goal.parentId
      || !state.goals.some(parent => parent.id === goal.parentId);
  });
}

function renderGoals() {
  const rootGoals = getGoalTree();

  if (!state.selectedGoalId && state.goals.length) {
    state.selectedGoalId = rootGoals[0]?.id || state.goals[0].id;
  }

  const mainGoal = getMainGoal();

  setText(
    "goal-main-title",
    mainGoal?.title || "目標を設定しよう"
  );

  const totalProgress = mainGoal
    ? getGoalProgress(mainGoal)
    : 0;

  setText("goal-total-progress", `${totalProgress}%`);
  setWidth("goal-total-progress-fill", totalProgress);

  renderGoalMap();
  renderGoalDetail();
  renderGoalParentOptions();
}

function renderGoalParentOptions() {
  const select = $("goal-parent");
  if (!select) return;

  const current = select.value;

  select.innerHTML = `
    <option value="">最上位の目標</option>
    ${state.goals.map(goal => `
      <option value="${escapeHtml(goal.id)}">
        ${escapeHtml(goal.title)}
      </option>
    `).join("")}
  `;

  if ([...select.options].some(option => option.value === current)) {
    select.value = current;
  }
}

function getGoalLayout() {
  const roots = getGoalTree();

  const positions = new Map();

  const centerX = 50;
  const centerY = 50;

  const ringSpacing = 19;

  function placeChildren(parent, depth, angleStart, angleEnd) {
    const children = getGoalChildren(parent.id);

    if (children.length === 0) return;

    const span = angleEnd - angleStart;

    children.forEach((child, index) => {
      const angle = angleStart + span * (
        (index + 0.5) / children.length
      );

      const radians = angle * Math.PI / 180;
      const radius = ringSpacing * depth;

      const x = centerX + Math.cos(radians) * radius;
      const y = centerY + Math.sin(radians) * radius;

      positions.set(child.id, {
        x: child.x ?? x,
        y: child.y ?? y
      });

      const childSpan = span / children.length;

      placeChildren(
        child,
        depth + 1,
        angle - childSpan / 2,
        angle + childSpan / 2
      );
    });
  }

  roots.forEach((root, rootIndex) => {
    const rootAngle = roots.length === 1
      ? -90
      : -90 + rootIndex * (360 / roots.length);

    positions.set(root.id, {
      x: root.x ?? centerX,
      y: root.y ?? centerY
    });

    placeChildren(
      root,
      1,
      rootAngle - 150,
      rootAngle + 150
    );
  });

  state.goals.forEach(goal => {
    if (!positions.has(goal.id)) {
      positions.set(goal.id, {
        x: goal.x ?? centerX,
        y: goal.y ?? centerY
      });
    }
  });

  return positions;
}

function renderGoalMap() {
  const nodes = $("goal-map-nodes");
  const lines = $("goal-map-lines");

  if (!nodes || !lines) return;

  const positions = getGoalLayout();

  const svgLines = [];

  state.goals.forEach(goal => {
    if (!goal.parentId) return;

    const parentPosition = positions.get(goal.parentId);
    const childPosition = positions.get(goal.id);

    if (!parentPosition || !childPosition) return;

    svgLines.push(`
      <line
        x1="${parentPosition.x}%"
        y1="${parentPosition.y}%"
        x2="${childPosition.x}%"
        y2="${childPosition.y}%"
      />
    `);
  });

  lines.innerHTML = svgLines.join("");

  nodes.innerHTML = state.goals.map(goal => {
    const position = positions.get(goal.id) || {
      x: 50,
      y: 50
    };

    const progress = getGoalProgress(goal);

    const isRoot = !goal.parentId;
    const selected = state.selectedGoalId === goal.id;

    const classes = [
      "goal-node",
      isRoot ? "main-goal" : "",
      selected ? "selected" : "",
      goal.completed ? "completed" : ""
    ].filter(Boolean).join(" ");

    return `
      <button
        type="button"
        class="${classes}"
        data-goal-id="${escapeHtml(goal.id)}"
        style="
          left:${position.x}%;
          top:${position.y}%;
        "
      >
        <strong>${escapeHtml(goal.title)}</strong>
        <small>${goal.completed ? "COMPLETE" : `${progress}%`}</small>
      </button>
    `;
  }).join("");

  updateGoalCanvasTransform();
}

function updateGoalCanvasTransform() {
  const canvas = $("goal-map-canvas");
  if (!canvas) return;

  canvas.style.transform = `
    translate(${state.goalOffsetX}px, ${state.goalOffsetY}px)
    scale(${state.goalScale})
  `;
}

function renderGoalDetail() {
  const container = $("goal-detail");
  if (!container) return;

  const goal = state.goals.find(
    item => item.id === state.selectedGoalId
  );

  if (!goal) {
    container.innerHTML = `
      <p class="empty-message">
        目標を選択すると詳細が表示されます
      </p>
    `;
    return;
  }

  const progress = getGoalProgress(goal);

  container.innerHTML = `
    <div class="section-head">
      <h3>${escapeHtml(goal.title)}</h3>
      <span class="badge">${progress}%</span>
    </div>

    <p class="muted-text">
      ${escapeHtml(goal.description || "説明はありません")}
    </p>

    ${goal.deadline ? `
      <p class="small-muted">
        期限：${escapeHtml(goal.deadline)}
      </p>
    ` : ""}

    <div class="progress-track">
      <div class="progress-fill" style="width:${progress}%"></div>
    </div>

    <p class="small-muted">
      ${getGoalChildren(goal.id).length}個の関連目標
    </p>

    <div class="button-row">
      <button
        type="button"
        class="secondary-button"
        data-edit-goal="${goal.id}"
      >編集</button>

      <button
        type="button"
        class="secondary-button"
        data-toggle-goal="${goal.id}"
      >${goal.completed ? "未完了に戻す" : "達成済みにする"}</button>

      <button
        type="button"
        class="delete-button"
        data-delete-goal="${goal.id}"
      >削除</button>
    </div>
  `;
}

function resetGoalForm() {
  $("goal-form")?.reset();

  if ($("goal-id")) $("goal-id").value = "";

  const heading = $("goal-form-heading");
  if (heading) heading.textContent = "目標を追加";

  const cancel = $("goal-form-cancel");
  if (cancel) cancel.hidden = true;
}

function saveGoal(event) {
  event.preventDefault();

  const id = getElementValue("goal-id");
  const title = getElementValue("goal-title").trim();
  const parentId = getElementValue("goal-parent");
  const description = getElementValue("goal-description");
  const deadline = getElementValue("goal-deadline");
  const progress = clamp(
    Number(getElementValue("goal-progress")) || 0,
    0,
    100
  );

  if (!title) {
    showMessage("目標名を入力してください");
    return;
  }

  if (id && parentId === id) {
    showMessage("自分自身を親目標にはできません");
    return;
  }

  if (id && parentId && isGoalDescendant(parentId, id)) {
    showMessage("親子関係が循環するため設定できません");
    return;
  }

  const data = {
    title,
    parentId: parentId || null,
    description,
    deadline,
    progress
  };

  if (id) {
    const index = state.goals.findIndex(goal => goal.id === id);

    if (index >= 0) {
      state.goals[index] = {
        ...state.goals[index],
        ...data
      };
    }
  } else {
    const newGoal = {
      id: makeId("goal"),
      ...data,
      completed: false,
      x: null,
      y: null
    };

    state.goals.push(newGoal);
    state.selectedGoalId = newGoal.id;
  }

  saveStorage(STORAGE_KEYS.goals, state.goals);

  resetGoalForm();
  renderGoals();

  showMessage("目標を保存しました");
}

function isGoalDescendant(candidateId, ancestorId) {
  let current = state.goals.find(goal => goal.id === candidateId);
  const visited = new Set();

  while (current?.parentId) {
    if (current.parentId === ancestorId) return true;

    if (visited.has(current.id)) return true;
    visited.add(current.id);

    current = state.goals.find(
      goal => goal.id === current.parentId
    );
  }

  return false;
}

function editGoal(id) {
  const goal = state.goals.find(item => item.id === id);
  if (!goal) return;

  $("goal-id").value = goal.id;
  $("goal-title").value = goal.title || "";
  $("goal-parent").value = goal.parentId || "";
  $("goal-description").value = goal.description || "";
  $("goal-deadline").value = goal.deadline || "";
  $("goal-progress").value = goal.progress || 0;

  const heading = $("goal-form-heading");
  if (heading) heading.textContent = "目標を編集";

  const cancel = $("goal-form-cancel");
  if (cancel) cancel.hidden = false;

  $("goal-form")?.scrollIntoView({
    behavior: "smooth",
    block: "center"
  });
}

function toggleGoalCompleted(id) {
  const goal = state.goals.find(item => item.id === id);
  if (!goal) return;

  goal.completed = !goal.completed;

  if (goal.completed) {
    goal.progress = 100;
  } else if (goal.progress >= 100) {
    goal.progress = 0;
  }

  saveStorage(STORAGE_KEYS.goals, state.goals);

  renderGoals();

  showMessage(
    goal.completed ? "目標を達成済みにしました" : "未完了に戻しました"
  );
}

function deleteGoal(id) {
  const goal = state.goals.find(item => item.id === id);
  if (!goal) return;

  const children = getGoalChildren(id);

  if (children.length > 0) {
    showMessage("先に子目標を移動または削除してください");
    return;
  }

  if (!confirm(`「${goal.title}」を削除しますか？`)) return;

  state.goals = state.goals.filter(item => item.id !== id);

  if (state.selectedGoalId === id) {
    state.selectedGoalId = getGoalTree()[0]?.id || null;
  }

  saveStorage(STORAGE_KEYS.goals, state.goals);

  renderGoals();

  showMessage("目標を削除しました");
}

function resetGoalMap() {
  state.goalScale = 1;
  state.goalOffsetX = 0;
  state.goalOffsetY = 0;

  state.goals.forEach(goal => {
    goal.x = null;
    goal.y = null;
  });

  saveStorage(STORAGE_KEYS.goals, state.goals);

  renderGoalMap();

  showMessage("マップを初期配置に戻しました");
}

function zoomGoalMap(amount) {
  state.goalScale = clamp(
    state.goalScale + amount,
    0.5,
    2.5
  );

  updateGoalCanvasTransform();
}

function selectGoal(id) {
  state.selectedGoalId = id;

  renderGoalMap();
  renderGoalDetail();
}

function setupGoalMapInteractions() {
  const viewport = $("goal-map-viewport");
  const canvas = $("goal-map-canvas");

  if (!viewport || !canvas) return;

  viewport.addEventListener("pointerdown", event => {
    const node = event.target.closest(".goal-node");

    state.goalPointers.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY
    });

    if (node) {
      const goalId = node.dataset.goalId;

      state.selectedGoalId = goalId;

      const goal = state.goals.find(item => item.id === goalId);

      state.goalPointerState = {
        type: "node",
        goalId,
        startX: event.clientX,
        startY: event.clientY,
        originalX: goal?.x,
        originalY: goal?.y,
        moved: false
      };

      node.setPointerCapture?.(event.pointerId);
    } else {
      state.goalPointerState = {
        type: "pan",
        startX: event.clientX,
        startY: event.clientY,
        originalX: state.goalOffsetX,
        originalY: state.goalOffsetY
      };
    }
  });

  viewport.addEventListener("pointermove", event => {
    if (!state.goalPointers.has(event.pointerId)) return;

    const previous = state.goalPointers.get(event.pointerId);

    state.goalPointers.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY
    });

    const active = state.goalPointerState;
    if (!active) return;

    const dx = event.clientX - active.startX;
    const dy = event.clientY - active.startY;

    if (active.type === "pan") {
      state.goalOffsetX = active.originalX + dx;
      state.goalOffsetY = active.originalY + dy;

      updateGoalCanvasTransform();
      return;
    }

    if (active.type === "node") {
      if (Math.abs(dx) + Math.abs(dy) > 5) {
        active.moved = true;
      }

      if (!active.moved) return;

      const goal = state.goals.find(
        item => item.id === active.goalId
      );

      if (!goal) return;

      const rect = viewport.getBoundingClientRect();

      const scale = state.goalScale || 1;

      const offsetX = (event.clientX - active.startX) / scale;
      const offsetY = (event.clientY - active.startY) / scale;

      const original = getGoalLayout().get(goal.id);

      const baseX = active.originalX ?? original?.x ?? 50;
      const baseY = active.originalY ?? original?.y ?? 50;

      goal.x = clamp(
        baseX + offsetX / rect.width * 100,
        4,
        96
      );

      goal.y = clamp(
        baseY + offsetY / rect.height * 100,
        6,
        94
      );

      renderGoalMap();
    }
  });

  function endPointer(event) {
    state.goalPointers.delete(event.pointerId);

    const active = state.goalPointerState;

    if (active?.type === "node" && active.moved) {
      saveStorage(STORAGE_KEYS.goals, state.goals);
    }

    if (active?.type === "node" && !active.moved) {
      selectGoal(active.goalId);
    }

    state.goalPointerState = null;
  }

  viewport.addEventListener("pointerup", endPointer);
  viewport.addEventListener("pointercancel", endPointer);

  let initialDistance = null;
  let initialScale = 1;

  viewport.addEventListener("touchstart", event => {
    if (event.touches.length === 2) {
      const [a, b] = event.touches;

      initialDistance = Math.hypot(
        b.clientX - a.clientX,
        b.clientY - a.clientY
      );

      initialScale = state.goalScale;
    }
  }, { passive: true });

  viewport.addEventListener("touchmove", event => {
    if (event.touches.length !== 2 || !initialDistance) return;

    const [a, b] = event.touches;

    const distance = Math.hypot(
      b.clientX - a.clientX,
      b.clientY - a.clientY
    );

    state.goalScale = clamp(
      initialScale * distance / initialDistance,
      0.5,
      2.5
    );

    updateGoalCanvasTransform();
  }, { passive: true });

  viewport.addEventListener("touchend", () => {
    initialDistance = null;
  }, { passive: true });
}


/* =========================================================
   13. COUNTDOWN
   ========================================================= */

function renderCountdown() {
  const sorted = [...state.countdowns]
    .filter(item => item.date)
    .sort((a, b) => a.date.localeCompare(b.date));

  const upcoming = sorted.find(
    item => item.date >= dateKey(new Date())
  );

  if (upcoming) {
    const days = Math.ceil(
      (parseDate(upcoming.date) - parseDate(dateKey(new Date()))) /
      86400000
    );

    setText("countdown-main-title", upcoming.title);
    setText("countdown-main-days", days === 0 ? "TODAY" : `${days}日`);
    setText("countdown-main-date", upcoming.date);
  } else {
    setText("countdown-main-title", "イベントを登録しよう");
    setText("countdown-main-days", "--");
    setText("countdown-main-date", "");
  }

  const container = $("countdown-list");
  if (!container) return;

  container.innerHTML = sorted.length
    ? sorted.map(item => {
      const days = Math.ceil(
        (parseDate(item.date) - parseDate(dateKey(new Date()))) /
        86400000
      );

      return `
        <li>
          <div class="item-text">
            <strong>${escapeHtml(item.title)}</strong>
            <span class="small-muted">
              ${escapeHtml(item.date)}
              · ${days < 0 ? `${Math.abs(days)}日経過` : days === 0 ? "今日" : `あと${days}日`}
            </span>
            ${item.note ? `<span class="small-muted">${escapeHtml(item.note)}</span>` : ""}
          </div>
          <button
            type="button"
            class="delete-button"
            data-delete-countdown="${item.id}"
          >削除</button>
        </li>
      `;
    }).join("")
    : `<li class="empty-message">イベントが登録されていません</li>`;
}

function addCountdown(event) {
  event.preventDefault();

  const title = getElementValue("countdown-title").trim();
  const date = getElementValue("countdown-date");

  if (!title || !date) {
    showMessage("イベント名と日付を入力してください");
    return;
  }

  state.countdowns.push({
    id: makeId("countdown"),
    title,
    date,
    note: getElementValue("countdown-note")
  });

  saveStorage(STORAGE_KEYS.countdowns, state.countdowns);

  $("countdown-form")?.reset();

  renderCountdown();
  renderHome();

  showMessage("イベントを追加しました");
}

function deleteCountdown(id) {
  if (!confirm("このイベントを削除しますか？")) return;

  state.countdowns = state.countdowns.filter(
    item => item.id !== id
  );

  saveStorage(STORAGE_KEYS.countdowns, state.countdowns);

  renderCountdown();
  renderHome();
}


/* =========================================================
   14. DAILY REVIEW
   ========================================================= */

function renderReviews() {
  const container = $("review-list");
  if (!container) return;

  const sorted = [...state.reviews]
    .sort((a, b) => b.date.localeCompare(a.date));

  container.innerHTML = sorted.length
    ? sorted.map(review => `
      <li>
        <div class="item-text">
          <strong>${escapeHtml(review.date)}</strong>
          <span class="small-muted">
            できたこと：${escapeHtml(review.achievements || "未入力")}
          </span>
          <span class="small-muted">
            改善点：${escapeHtml(review.improvements || "未入力")}
          </span>
          <span class="small-muted">
            明日の目標：${escapeHtml(review.tomorrow || "未入力")}
          </span>
        </div>
        <button
          type="button"
          class="delete-button"
          data-delete-review="${review.id}"
        >削除</button>
      </li>
    `).join("")
    : `<li class="empty-message">振り返りはまだありません</li>`;

  if ($("review-date") && !$("review-date").value) {
    $("review-date").value = dateKey(new Date());
  }
}

function saveReview(event) {
  event.preventDefault();

  const date = getElementValue("review-date");
  if (!date) {
    showMessage("日付を選択してください");
    return;
  }

  const review = {
    id: makeId("review"),
    date,
    achievements: getElementValue("review-achievements"),
    improvements: getElementValue("review-improvements"),
    tomorrow: getElementValue("review-tomorrow")
  };

  const existingIndex = state.reviews.findIndex(
    item => item.date === date
  );

  if (existingIndex >= 0) {
    review.id = state.reviews[existingIndex].id;
    state.reviews[existingIndex] = review;
  } else {
    state.reviews.push(review);
  }

  saveStorage(STORAGE_KEYS.reviews, state.reviews);

  $("review-form")?.reset();

  if ($("review-date")) {
    $("review-date").value = dateKey(new Date());
  }

  renderReviews();

  showMessage("振り返りを保存しました");
}

function deleteReview(id) {
  if (!confirm("この振り返りを削除しますか？")) return;

  state.reviews = state.reviews.filter(
    item => item.id !== id
  );

  saveStorage(STORAGE_KEYS.reviews, state.reviews);

  renderReviews();
}


/* =========================================================
   15. SETTINGS / THEMES
   ========================================================= */

function applyTheme() {
  const mode = clamp(
    Number(state.settings.mode) || 0,
    0,
    3
  );

  document.body.dataset.mode = String(mode);
}

function renderSettings() {
  applyTheme();

  const mode = Number(state.settings.mode) || 0;

  $all(".mode-card").forEach(card => {
    card.classList.toggle(
      "active",
      Number(card.dataset.mode) === mode
    );
  });

  setText(
    "mode-description",
    [
      "COSMOS — 深い宇宙をイメージした標準テーマ",
      "OBSIDIAN — 落ち着いたシンプルなテーマ",
      "NEBULA — 銀河をイメージしたテーマ",
      "AURORA — オーロラをイメージしたテーマ"
    ][mode]
  );

  if ($("daily-target")) {
    $("daily-target").value = state.settings.dailyTarget;
  }

  if ($("weekly-target")) {
    $("weekly-target").value = state.settings.weeklyTarget;
  }

  if ($("reminder-enabled")) {
    $("reminder-enabled").checked = Boolean(
      state.settings.reminderEnabled
    );
  }

  if ($("schedule-notification")) {
    $("schedule-notification").checked = Boolean(
      state.settings.scheduleNotification
    );
  }
}

function changeTheme(mode) {
  state.settings.mode = clamp(Number(mode) || 0, 0, 3);

  saveStorage(STORAGE_KEYS.settings, state.settings);

  applyTheme();
  renderSettings();

  showMessage("テーマを変更しました");
}

function saveTargetSettings(event) {
  event.preventDefault();

  const daily = Number(getElementValue("daily-target"));
  const weekly = Number(getElementValue("weekly-target"));

  if (
    !Number.isFinite(daily) || daily <= 0 ||
    !Number.isFinite(weekly) || weekly <= 0
  ) {
    showMessage("目標時間は1以上の数字を入力してください");
    return;
  }

  state.settings.dailyTarget = daily;
  state.settings.weeklyTarget = weekly;

  saveStorage(STORAGE_KEYS.settings, state.settings);

  renderStatistics();
  renderHome();

  showMessage("目標時間を保存しました");
}

function saveReminderSettings() {
  state.settings.reminderEnabled = Boolean(
    $("reminder-enabled")?.checked
  );

  state.settings.scheduleNotification = Boolean(
    $("schedule-notification")?.checked
  );

  saveStorage(STORAGE_KEYS.settings, state.settings);
}


/* =========================================================
   16. DATA EXPORT / IMPORT
   ========================================================= */

function exportData() {
  const data = {
    app: "ALGOL",
    version: 1,
    exportedAt: new Date().toISOString(),

    plans: state.plans,
    logs: state.logs,
    settings: state.settings,
    goals: state.goals,

    subjects: state.subjects,
    studyItems: state.studyItems,
    studyRecords: state.studyRecords,
    countdowns: state.countdowns,
    reviews: state.reviews
  };

  const blob = new Blob(
    [JSON.stringify(data, null, 2)],
    { type: "application/json" }
  );

  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");
  link.href = url;
  link.download = `ALGOL-backup-${dateKey(new Date())}.json`;

  document.body.appendChild(link);
  link.click();
  link.remove();

  URL.revokeObjectURL(url);

  showMessage("バックアップを作成しました");
}

function importDataFile(event) {
  const file = event.target.files?.[0];
  if (!file) return;

  const reader = new FileReader();

  reader.onload = () => {
    try {
      const data = JSON.parse(reader.result);

      if (!data || typeof data !== "object") {
        throw new Error("Invalid data");
      }

      if (!confirm("現在のデータをバックアップ内のデータに置き換えますか？")) {
        event.target.value = "";
        return;
      }

      if (Array.isArray(data.plans)) state.plans = data.plans;
      if (Array.isArray(data.logs)) state.logs = data.logs;
      if (data.settings && typeof data.settings === "object") {
        state.settings = {
          ...DEFAULT_SETTINGS,
          ...data.settings
        };
      }
      if (Array.isArray(data.goals)) state.goals = data.goals;

      if (Array.isArray(data.subjects)) state.subjects = data.subjects;
      if (Array.isArray(data.studyItems)) state.studyItems = data.studyItems;
      if (Array.isArray(data.studyRecords)) state.studyRecords = data.studyRecords;
      if (Array.isArray(data.countdowns)) state.countdowns = data.countdowns;
      if (Array.isArray(data.reviews)) state.reviews = data.reviews;

      saveAll();

      renderAll();

      showMessage("データを復元しました");
    } catch (error) {
      console.error(error);
      showMessage("ファイルを読み込めませんでした");
    }

    event.target.value = "";
  };

  reader.readAsText(file);
}


/* =========================================================
   17. RENDER ALL
   ========================================================= */

function renderAll() {
  applyTheme();

  renderHome();
  renderCalendar();
  renderStudy();
  renderStatistics();
  renderGoals();
  renderCountdown();
  renderReviews();
  renderSettings();
}


/* =========================================================
   18. EVENT LISTENERS
   ========================================================= */

function setupNavigationEvents() {
  $("menu-open")?.addEventListener("click", openMenu);
  $("menu-close")?.addEventListener("click", closeMenu);
  $("menu-backdrop")?.addEventListener("click", closeMenu);

  $("home-button")?.addEventListener("click", () => {
    navigateTo("today");
  });

  $all("[data-page]").forEach(button => {
    button.addEventListener("click", () => {
      navigateTo(button.dataset.page);
    });
  });

  document.addEventListener("keydown", event => {
    if (event.key === "Escape") closeMenu();
  });
}

function setupCalendarEvents() {
  $("calendar-prev")?.addEventListener("click", () => {
    changeCalendarMonth(-1);
  });

  $("calendar-next")?.addEventListener("click", () => {
    changeCalendarMonth(1);
  });

  $("calendar-grid")?.addEventListener("click", event => {
    const button = event.target.closest("[data-date]");
    if (!button) return;

    state.selectedDate = button.dataset.date;

    const date = parseDate(state.selectedDate);

    state.currentMonth = new Date(
      date.getFullYear(),
      date.getMonth(),
      1
    );

    renderCalendar();
  });

  $("plan-form")?.addEventListener("submit", savePlan);

  $("schedule-log-form")?.addEventListener(
    "submit",
    saveScheduleLog
  );

  $("plan-form")?.addEventListener("reset", () => {
    state.editingPlanId = null;
  });

  $("selected-date-plans")?.addEventListener("click", event => {
    const edit = event.target.closest("[data-edit-plan]");
    const remove = event.target.closest("[data-delete-plan]");

    if (edit) editPlan(edit.dataset.editPlan);
    if (remove) deletePlan(remove.dataset.deletePlan);
  });

  $("selected-date-logs")?.addEventListener("click", event => {
    const remove = event.target.closest("[data-delete-log]");
    if (remove) deleteScheduleLog(remove.dataset.deleteLog);
  });
}

function setupStudyEvents() {
  $("subject-form")?.addEventListener("submit", addSubject);

  $("study-item-form")?.addEventListener(
    "submit",
    addStudyItem
  );

  $("manual-study-form")?.addEventListener(
    "submit",
    saveManualStudy
  );

  $("study-subject")?.addEventListener("change", () => {
    renderStudySelectors();
  });

  $("manual-study-subject")?.addEventListener("change", () => {
    renderStudySelectors();
  });

  $("timer-start")?.addEventListener("click", startTimer);
  $("timer-pause")?.addEventListener("click", pauseTimer);

  $("timer-reset")?.addEventListener("click", () => {
    if (state.timerSeconds > 0) {
      finishTimer();
    } else {
      resetTimer();
    }
  });

  $("subject-list")?.addEventListener("click", event => {
    const button = event.target.closest("[data-delete-subject]");
    if (button) deleteSubject(button.dataset.deleteSubject);
  });

  $("study-item-list")?.addEventListener("click", event => {
    const button = event.target.closest("[data-delete-study-item]");
    if (button) deleteStudyItem(button.dataset.deleteStudyItem);
  });
}

function setupStatisticsEvents() {
  $("statistics-period")?.addEventListener("change", event => {
    state.statisticsPeriod = event.target.value;
    renderStatistics();
  });

  $("chart-mode-subject")?.addEventListener("click", () => {
    state.chartMode = "subject";

    $("chart-mode-subject")?.classList.add("active");
    $("chart-mode-item")?.classList.remove("active");

    renderStatistics();
  });

  $("chart-mode-item")?.addEventListener("click", () => {
    state.chartMode = "item";

    $("chart-mode-item")?.classList.add("active");
    $("chart-mode-subject")?.classList.remove("active");

    renderStatistics();
  });
}

function setupGoalEvents() {
  $("goal-form")?.addEventListener("submit", saveGoal);

  $("goal-form-cancel")?.addEventListener("click", resetGoalForm);

  $("goal-add-button")?.addEventListener("click", () => {
    resetGoalForm();

    $("goal-form")?.scrollIntoView({
      behavior: "smooth",
      block: "center"
    });
  });

  $("goal-zoom-in")?.addEventListener("click", () => {
    zoomGoalMap(0.15);
  });

  $("goal-zoom-out")?.addEventListener("click", () => {
    zoomGoalMap(-0.15);
  });

  $("goal-map-reset")?.addEventListener("click", resetGoalMap);

  $("goal-map-nodes")?.addEventListener("click", event => {
    const node = event.target.closest("[data-goal-id]");
    if (!node) return;

    selectGoal(node.dataset.goalId);
  });

  $("goal-detail")?.addEventListener("click", event => {
    const edit = event.target.closest("[data-edit-goal]");
    const toggle = event.target.closest("[data-toggle-goal]");
    const remove = event.target.closest("[data-delete-goal]");

    if (edit) editGoal(edit.dataset.editGoal);
    if (toggle) toggleGoalCompleted(toggle.dataset.toggleGoal);
    if (remove) deleteGoal(remove.dataset.deleteGoal);
  });

  setupGoalMapInteractions();
}

function setupCountdownEvents() {
  $("countdown-form")?.addEventListener("submit", addCountdown);

  $("countdown-list")?.addEventListener("click", event => {
    const button = event.target.closest("[data-delete-countdown]");
    if (button) deleteCountdown(button.dataset.deleteCountdown);
  });
}

function setupReviewEvents() {
  $("review-form")?.addEventListener("submit", saveReview);

  $("review-list")?.addEventListener("click", event => {
    const button = event.target.closest("[data-delete-review]");
    if (button) deleteReview(button.dataset.deleteReview);
  });
}

function setupSettingsEvents() {
  $all(".mode-card[data-mode]").forEach(card => {
    card.addEventListener("click", () => {
      changeTheme(card.dataset.mode);
    });
  });

  $("target-settings-form")?.addEventListener(
    "submit",
    saveTargetSettings
  );

  $("reminder-enabled")?.addEventListener(
    "change",
    saveReminderSettings
  );

  $("schedule-notification")?.addEventListener(
    "change",
    saveReminderSettings
  );

  $("export-data")?.addEventListener("click", exportData);

  $("import-data-button")?.addEventListener("click", () => {
    $("import-data-file")?.click();
  });

  $("import-data-file")?.addEventListener(
    "change",
    importDataFile
  );
}


/* =========================================================
   19. INITIALIZATION
   ========================================================= */

function initializeDefaultInputs() {
  if ($("plan-date") && !$("plan-date").value) {
    $("plan-date").value = state.selectedDate;
  }

  if ($("schedule-log-date") && !$("schedule-log-date").value) {
    $("schedule-log-date").value = state.selectedDate;
  }

  if ($("manual-study-date") && !$("manual-study-date").value) {
    $("manual-study-date").value = dateKey(new Date());
  }

  if ($("review-date") && !$("review-date").value) {
    $("review-date").value = dateKey(new Date());
  }

  if ($("countdown-date") && !$("countdown-date").value) {
    $("countdown-date").value = dateKey(new Date());
  }
}

function initializeApp() {
  loadAll();

  setupNavigationEvents();
  setupCalendarEvents();
  setupStudyEvents();
  setupStatisticsEvents();
  setupGoalEvents();
  setupCountdownEvents();
  setupReviewEvents();
  setupSettingsEvents();

  initializeDefaultInputs();

  renderAll();

  navigateTo("today");

  updateTimerDisplay();

  console.log("ALGOL initialized successfully.");
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initializeApp);
} else {
  initializeApp();
}


/* =========================================================
   END OF ALGOL APP
   ========================================================= */


const MONTHS = [
  "Січень", "Лютий", "Березень", "Квітень",
  "Травень", "Червень", "Липень", "Серпень",
  "Вересень", "Жовтень", "Листопад", "Грудень"
];

const STORAGE_KEY = "payment_calculator_v3";
const YEAR_KEY = "payment_calculator_selected_year";

let payments = loadPayments();

let selectedYear = Number(
  localStorage.getItem(YEAR_KEY)
) || new Date().getFullYear();

let selectedMonth = null;
let selectedDay = null;

const $ = id => document.getElementById(id);


// Завантаження виплат
function loadPayments() {
  try {
    return JSON.parse(
      localStorage.getItem(STORAGE_KEY)
    ) || {};
  } catch {
    return {};
  }
}


// Збереження виплат
function savePayments() {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify(payments)
  );
}


// Збереження вибраного року
function saveYear() {
  localStorage.setItem(
    YEAR_KEY,
    String(selectedYear)
  );
}


// Формат дати зберігаємо як рік-місяць-день
function dateKey(year, month, day) {
  return `${year}-${month}-${day}`;
}


// Форматування грошей
function money(amount) {
  return Number(amount).toLocaleString("uk-UA") + " ₴";
}


// Отримання суми за місяць
function getMonthTotal(year, month) {
  let total = 0;

  Object.entries(payments).forEach(([key, value]) => {
    const parts = key.split("-").map(Number);

    if (
      parts[0] === year &&
      parts[1] === month + 1
    ) {
      total += Number(
        typeof value === "object"
          ? value.amount
          : value
      ) || 0;
    }
  });

  return total;
}


// Перемикання року
function renderYear() {
  $("selectedYear").textContent = selectedYear;
  renderMonths();
}


$("prevYear").addEventListener("click", () => {
  if (selectedYear > 1900) {
    selectedYear--;
    saveYear();
    renderYear();
  }
});


$("nextYear").addEventListener("click", () => {
  if (selectedYear < 9999) {
    selectedYear++;
    saveYear();
    renderYear();
  }
});


// Відображення місяців
function renderMonths() {
  const grid = $("monthsGrid");
  grid.innerHTML = "";

  MONTHS.forEach((name, month) => {
    const button = document.createElement("button");

    button.className = "month-button";
    button.type = "button";

    button.innerHTML = `
      <strong>${name}</strong>
      <span>${money(getMonthTotal(selectedYear, month))}</span>
    `;

    button.addEventListener("click", () => {
      openMonth(month);
    });

    grid.appendChild(button);
  });
}


// Відкриття місяця
function openMonth(month) {
  selectedMonth = month;
  selectedDay = null;

  $("monthsView").classList.add("hidden");
  $("calendarView").classList.remove("hidden");

  $("calendarTitle").textContent = MONTHS[month];
  $("calendarSubtitle").textContent = selectedYear;
  $("selectedDateLabel").textContent = "Не обрано";

  renderCalendar();
  renderHistory();
}


// Повернення до місяців
$("backToMonths").addEventListener("click", () => {
  $("calendarView").classList.add("hidden");
  $("monthsView").classList.remove("hidden");

  renderMonths();
});


// Відображення календаря
function renderCalendar() {
  const grid = $("calendarDays");
  grid.innerHTML = "";

  const firstDay = new Date(
    selectedYear,
    selectedMonth,
    1
  ).getDay();

  const offset = (firstDay + 6) % 7;

  const daysInMonth = new Date(
    selectedYear,
    selectedMonth + 1,
    0
  ).getDate();

  // Порожні клітинки на початку
  for (let i = 0; i < offset; i++) {
    const empty = document.createElement("div");
    empty.className = "empty-day";
    grid.appendChild(empty);
  }

  // Дні місяця
  for (let day = 1; day <= daysInMonth; day++) {
    const key = dateKey(
      selectedYear,
      selectedMonth + 1,
      day
    );

    const entry = payments[key];

    const amount = Number(
      typeof entry === "object"
        ? entry?.amount
        : entry
    );

    const button = document.createElement("button");

    button.type = "button";
    button.className = "day-btn";
    button.textContent = day;

    if (amount === 1000) {
      button.classList.add("status-1000");
    }

    if (amount === 3333) {
      button.classList.add("status-3333");
    }

    if (selectedDay === day) {
      button.classList.add("selected");
    }

    if (amount === 1000 || amount === 3333) {
      const check = document.createElement("span");

      check.className = "day-check";
      check.textContent = "✓";

      button.appendChild(check);
    }

    button.addEventListener("click", () => {
      selectedDay = day;

      $("selectedDateLabel").textContent =
        `${day} ${MONTHS[selectedMonth]} ${selectedYear}`;

      renderCalendar();
    });

    grid.appendChild(button);
  }

  updateTotal();
}


// Оновлення суми місяця
function updateTotal() {
  $("monthTotal").textContent =
    selectedMonth === null
      ? "0 ₴"
      : money(getMonthTotal(selectedYear, selectedMonth));
}


// Запис виплати
function setPayment(amount, note) {
  if (
    selectedMonth === null ||
    selectedDay === null
  ) {
    alert("Спочатку обери день у календарі.");
    return;
  }

  const key = dateKey(
    selectedYear,
    selectedMonth + 1,
    selectedDay
  );

  payments[key] = {
    amount: amount,
    note: note,
    updatedAt: new Date().toISOString()
  };

  savePayments();

  renderCalendar();
  renderHistory();
  renderMonths();
}


// Кнопка 1000
$("add1000").addEventListener("click", () => {
  setPayment(1000, "Виплата 1000 ₴");
});


// Кнопка 3333
$("add3333").addEventListener("click", () => {
  setPayment(3333, "Виплата 3333 ₴");
});


// Відміна місії
// Заміщує попередню суму на 1000
$("cancelMission").addEventListener("click", () => {
  setPayment(1000, "Відміна місії — 1000 ₴");
});


// Історія місяця
function renderHistory() {
  const history = $("monthHistory");
  history.innerHTML = "";

  const entries = [];

  Object.entries(payments).forEach(([key, value]) => {
    const parts = key.split("-").map(Number);

    const year = parts[0];
    const month = parts[1];
    const day = parts[2];

    if (
      year === selectedYear &&
      month === selectedMonth + 1
    ) {
      const amount = Number(
        typeof value === "object"
          ? value.amount
          : value
      ) || 0;

      entries.push({
        day,
        amount
      });
    }
  });

  entries.sort((a, b) => a.day - b.day);

  if (entries.length === 0) {
    history.innerHTML =
      '<p class="empty-history">Виплат поки немає.</p>';
  } else {
    entries.forEach(entry => {
      const row = document.createElement("div");
      row.className = "history-row";

      const date = document.createElement("span");
      date.textContent =
        `${entry.day} ${MONTHS[selectedMonth]}`;

      const amount = document.createElement("strong");
      amount.textContent = money(entry.amount);

      row.appendChild(date);
      row.appendChild(amount);

      history.appendChild(row);
    });
  }

  updateTotal();
}


// Запуск
renderYear();

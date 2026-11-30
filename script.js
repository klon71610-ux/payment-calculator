
const STORAGE_KEY = "payment_calculator_v5";
const YEAR_KEY = "payment_calculator_selected_year";
const MANUAL_KEY = "payment_calculator_manual_totals_v1";

let payments = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
let manualMonthTotals = JSON.parse(localStorage.getItem(MANUAL_KEY) || "{}");

let selectedYear = Number(localStorage.getItem(YEAR_KEY)) || new Date().getFullYear();
let selectedMonth = null;
let selectedDay = null;

const monthNames = [
    "Січень", "Лютий", "Березень", "Квітень",
    "Травень", "Червень", "Липень", "Серпень",
    "Вересень", "Жовтень", "Листопад", "Грудень"
];

function savePayments() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payments));
}

function saveManualTotals() {
    localStorage.setItem(MANUAL_KEY, JSON.stringify(manualMonthTotals));
}

function dateKey(year, month, day) {
    return `${year}-${month}-${day}`;
}

function monthKey(year, month) {
    return `${year}-${month}`;
}

function getRecordAmount(record) {
    if (!record) return 0;
    return Number(typeof record === "object" ? record.amount : record) || 0;
}

function formatMoney(value) {
    return Number(value).toLocaleString("uk-UA") + " ₴";
}

function getMonthTotal(year, month) {
    let total = 0;
    const days = new Date(year, month, 0).getDate();

    for (let day = 1; day <= days; day++) {
        total += getRecordAmount(payments[dateKey(year, month, day)]);
    }

    return total;
}

function getDisplayedMonthTotal(year, month) {
    const key = monthKey(year, month);

    if (Object.prototype.hasOwnProperty.call(manualMonthTotals, key)) {
        return Number(manualMonthTotals[key]) || 0;
    }

    return getMonthTotal(year, month);
}

function renderYear() {
    document.getElementById("selectedYear").textContent = selectedYear;
    localStorage.setItem(YEAR_KEY, selectedYear);
    renderMonths();
}

function renderMonths() {
    const grid = document.getElementById("monthsGrid");
    grid.innerHTML = "";

    monthNames.forEach((name, index) => {
        const month = index + 1;
        const total = getDisplayedMonthTotal(selectedYear, month);
        const count = countMonthPayments(selectedYear, month);

        const card = document.createElement("div");
        card.className = "month-card";

        card.innerHTML = `
            <h3>${name}</h3>
            <strong>${formatMoney(total)}</strong>
            <small>Відмічено днів: ${count}</small>
        `;

        card.addEventListener("click", () => openMonth(month));
        grid.appendChild(card);
    });
}

function countMonthPayments(year, month) {
    let count = 0;
    const days = new Date(year, month, 0).getDate();

    for (let day = 1; day <= days; day++) {
        if (payments[dateKey(year, month, day)]) count++;
    }

    return count;
}

function openMonth(month) {
    selectedMonth = month;
    selectedDay = null;

    document.getElementById("monthsView").hidden = true;
    document.getElementById("calendarView").hidden = false;
    document.getElementById("currentMonthTitle").textContent =
        monthNames[month - 1] + " " + selectedYear;

    document.getElementById("editTotalBox").hidden = true;

    renderCalendar();
    renderMonthTotal();
    renderHistory();
}

function returnToMonths() {
    selectedMonth = null;
    selectedDay = null;

    document.getElementById("calendarView").hidden = true;
    document.getElementById("monthsView").hidden = false;

    renderMonths();
}

function renderCalendar() {
    const calendar = document.getElementById("calendarDays");
    calendar.innerHTML = "";

    const firstDay = new Date(selectedYear, selectedMonth - 1, 1).getDay();
    const offset = (firstDay + 6) % 7;
    const daysInMonth = new Date(selectedYear, selectedMonth, 0).getDate();

    for (let i = 0; i < offset; i++) {
        calendar.appendChild(document.createElement("div"));
    }

    for (let day = 1; day <= daysInMonth; day++) {
        const key = dateKey(selectedYear, selectedMonth, day);
        const record = payments[key];
        const amount = getRecordAmount(record);

        const cell = document.createElement("div");
        cell.className = "day";

        if (amount === 1000) cell.classList.add("paid1000");
        if (amount === 3333) cell.classList.add("paid3333");

        if (record && amount === 0) {
            cell.classList.add("cancelled");
        }

        if (selectedDay === day) {
            cell.classList.add("selected");
        }

        cell.innerHTML = `
            <span>${day}</span>
            ${record ? '<span class="check">✓</span>' : ""}
        `;

        cell.addEventListener("click", () => {
            selectedDay = day;
            renderCalendar();
        });

        calendar.appendChild(cell);
    }
}

function setPayment(amount) {
    if (!selectedMonth || !selectedDay) {
        alert("Спочатку вибери число!");
        return;
    }

    const key = dateKey(selectedYear, selectedMonth, selectedDay);

    payments[key] = {
        amount: amount,
        status: amount === 0 ? "cancelled" : "paid"
    };

    savePayments();
    refreshViews();
}

function cancelMission() {
    if (!selectedMonth || !selectedDay) {
        alert("Спочатку вибери число!");
        return;
    }

    const key = dateKey(selectedYear, selectedMonth, selectedDay);
    const currentAmount = getRecordAmount(payments[key]);

    if (currentAmount !== 3333) {
        alert("Відміна місії застосовується до виплати 3333 ₴");
        return;
    }

    payments[key] = {
        amount: 1000,
        status: "mission-cancelled"
    };

    savePayments();
    refreshViews();
}

function cancelPayment() {
    if (!selectedMonth || !selectedDay) {
        alert("Спочатку вибери число!");
        return;
    }

    const key = dateKey(selectedYear, selectedMonth, selectedDay);

    if (!payments[key]) {
        alert("Для цього дня немає виплати для скасування");
        return;
    }

    const oldAmount = getRecordAmount(payments[key]);

    payments[key] = {
        amount: 0,
        status: "cancelled",
        previousAmount: oldAmount
    };

    savePayments();
    refreshViews();
}

function refreshViews() {
    renderCalendar();
    renderMonthTotal();
    renderHistory();
    renderMonths();
}

function renderMonthTotal() {
    document.getElementById("monthTotal").textContent =
        formatMoney(getDisplayedMonthTotal(selectedYear, selectedMonth));
}

function renderHistory() {
    const history = document.getElementById("monthHistory");
    history.innerHTML = "";

    const days = new Date(selectedYear, selectedMonth, 0).getDate();
    let found = false;

    for (let day = 1; day <= days; day++) {
        const record = payments[dateKey(selectedYear, selectedMonth, day)];
        if (!record) continue;

        found = true;

        const amount = getRecordAmount(record);
        const cancelled = record.status === "cancelled";

        const item = document.createElement("div");
        item.className = "history-item";

        if (cancelled) item.classList.add("cancelled-history");

        const description = cancelled
            ? `Скасовано: ${formatMoney(record.previousAmount || 0)}`
            : formatMoney(amount);

        item.innerHTML = `
            <span>${day} ${monthNames[selectedMonth - 1]}</span>
            <strong>${description}</strong>
        `;

        history.appendChild(item);
    }

    if (!found) {
        history.innerHTML = '<div class="empty">Поки немає записів</div>';
    }
}

// РУЧНЕ РЕДАГУВАННЯ СУМИ

function editMonthTotal() {
    document.getElementById("manualMonthTotal").value =
        getDisplayedMonthTotal(selectedYear, selectedMonth);

    document.getElementById("editTotalBox").hidden = false;
}

function saveMonthTotal() {
    const input = document.getElementById("manualMonthTotal");
    const value = Number(input.value);

    if (input.value.trim() === "" || !Number.isFinite(value) || value < 0) {
        alert("Введи правильну суму");
        return;
    }

    manualMonthTotals[monthKey(selectedYear, selectedMonth)] = value;
    saveManualTotals();

    document.getElementById("editTotalBox").hidden = true;

    renderMonthTotal();
    renderMonths();
}

function resetMonthTotal() {
    delete manualMonthTotals[monthKey(selectedYear, selectedMonth)];
    saveManualTotals();

    document.getElementById("editTotalBox").hidden = true;

    renderMonthTotal();
    renderMonths();
}

// КНОПКИ

document.getElementById("prevYear").addEventListener("click", () => {
    selectedYear--;
    renderYear();
});

document.getElementById("nextYear").addEventListener("click", () => {
    selectedYear++;
    renderYear();
});

document.getElementById("backToMonths").addEventListener("click", returnToMonths);

document.getElementById("btn1000").addEventListener("click", () => setPayment(1000));

document.getElementById("btn3333").addEventListener("click", () => setPayment(3333));

document.getElementById("btnCancel").addEventListener("click", cancelMission);

document.getElementById("btnZero").addEventListener("click", cancelPayment);

document.getElementById("editMonthTotal").addEventListener("click", editMonthTotal);

document.getElementById("saveMonthTotal").addEventListener("click", saveMonthTotal);

document.getElementById("cancelMonthTotal").addEventListener("click", () => {
    document.getElementById("editTotalBox").hidden = true;
});

document.getElementById("resetMonthTotal").addEventListener("click", resetMonthTotal);

// ЗАПУСК

renderYear();

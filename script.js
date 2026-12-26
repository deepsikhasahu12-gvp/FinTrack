
// ============================================
// FINTRACK - PERSONAL FINANCE MANAGEMENT SYSTEM
// ============================================

const API_URL = new URL("api/transactions", window.location.href);

let allTransactions = [];
let incomeExpenseChart = null;
let expenseCategoryChart = null;
let monthlyTrendsChart = null;

// 1. DATE

function setCurrentDate() {
    const element = document.getElementById("currentDate");

    if (element) {
        element.textContent = new Date().toLocaleDateString("en-IN", {
            day: "2-digit",
            month: "short",
            year: "numeric"
        });
    }
}

// 2. CURRENCY

function formatCurrency(amount) {
    return Number(amount).toLocaleString("en-IN", {
        style: "currency",
        currency: "INR",
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
}

// 3. API RESPONSE

async function readAPIResponse(response) {
    const text = await response.text();

    let result;

    try {
        result = JSON.parse(text);
    } catch {
        throw new Error("Invalid server response. Please check Tomcat.");
    }

    if (!response.ok) {
        throw new Error(
            result.error || result.message || `Request failed: ${response.status}`
        );
    }

    return result;
}

// 4. LOAD TRANSACTIONS

async function loadTransactions() {
    const tableBody = document.getElementById("transactionTableBody");

    try {
        const response = await fetch(API_URL, {
            method: "GET",
            cache: "no-store"
        });

        const transactions = await readAPIResponse(response);

        if (!Array.isArray(transactions)) {
            throw new Error("Invalid transaction data.");
        }

        allTransactions = transactions;

        displayTransactions(allTransactions);
        updateSummary(allTransactions);
        updateCharts(allTransactions);

    } catch (error) {
        console.error("FinTrack loading error:", error);

        if (tableBody) {
            tableBody.innerHTML =
                '<tr><td colspan="6">Unable to load transactions.</td></tr>';
        }
    }
}

// 5. DISPLAY TRANSACTIONS

function displayTransactions(transactions) {
    const tableBody = document.getElementById("transactionTableBody");

    if (!tableBody) return;

    tableBody.innerHTML = "";

    if (transactions.length === 0) {
        tableBody.innerHTML =
            '<tr><td colspan="6">No matching transactions found.</td></tr>';
        return;
    }

    transactions.forEach(transaction => {
        const row = document.createElement("tr");

        const isIncome =
            String(transaction.type).toLowerCase() === "income";

        const date = transaction.date
            ? new Date(transaction.date + "T00:00:00")
                .toLocaleDateString("en-IN", {
                    day: "2-digit",
                    month: "short",
                    year: "numeric"
                })
            : "-";

        const values = [
            transaction.category || "-",
            transaction.description || "-",
            date,
            transaction.type || "-",
            (isIncome ? "+" : "-") + formatCurrency(transaction.amount)
        ];

        values.forEach((value, index) => {
            const cell = document.createElement("td");
            cell.textContent = value;

            if (index === 3 || index === 4) {
                cell.classList.add(isIncome ? "positive" : "negative");
            }

            row.appendChild(cell);
        });

        const actionCell = document.createElement("td");
        const actionContainer = document.createElement("div");
        actionContainer.className = "action-buttons";

        const editButton = document.createElement("button");
        editButton.type = "button";
        editButton.className = "edit-transaction-btn";
        editButton.textContent = "Edit";
        editButton.dataset.id = transaction.id;

        const deleteButton = document.createElement("button");
        deleteButton.type = "button";
        deleteButton.className = "delete-transaction-btn";
        deleteButton.textContent = "Delete";
        deleteButton.dataset.id = transaction.id;

        actionContainer.append(editButton, deleteButton);
        actionCell.appendChild(actionContainer);
        row.appendChild(actionCell);

        tableBody.appendChild(row);
    });
}

// 6. SEARCH

function setupTransactionSearch() {
    const searchInput = document.getElementById("transactionSearch");

    if (!searchInput) return;

    searchInput.addEventListener("input", () => {
        const term = searchInput.value.trim().toLowerCase();

        const filtered = allTransactions.filter(transaction => {
            return [
                transaction.category,
                transaction.description,
                transaction.type,
                transaction.amount,
                transaction.date
            ].some(value => String(value || "").toLowerCase().includes(term));
        });

        displayTransactions(filtered);
    });
}

// 7. DASHBOARD SUMMARY

function updateSummary(transactions) {
    let income = 0;
    let expenses = 0;

    transactions.forEach(transaction => {
        const amount = Number(transaction.amount) || 0;
        const type = String(transaction.type).toLowerCase();

        if (type === "income") {
            income += amount;
        } else if (type === "expense") {
            expenses += amount;
        }
    });

    const balance = income - expenses;

    const incomeElement = document.getElementById("totalIncome");
    const expenseElement = document.getElementById("totalExpenses");
    const balanceElement = document.getElementById("availableBalance");
    const savingsElement = document.getElementById("netSavings");

    if (incomeElement) incomeElement.textContent = formatCurrency(income);
    if (expenseElement) expenseElement.textContent = formatCurrency(expenses);
    if (balanceElement) balanceElement.textContent = formatCurrency(balance);
    if (savingsElement) savingsElement.textContent = formatCurrency(balance);
}

// 8. ANALYTICS CHARTS

function updateCharts(transactions) {
    if (typeof Chart === "undefined") {
        console.error("Chart.js is not loaded.");
        return;
    }

    let income = 0;
    let expenses = 0;
    const categoryTotals = {};

    transactions.forEach(transaction => {
        const amount = Number(transaction.amount) || 0;
        const type = String(transaction.type).toLowerCase();

        if (type === "income") {
            income += amount;
        } else if (type === "expense") {
            expenses += amount;

            const category = transaction.category || "Other";
            categoryTotals[category] =
                (categoryTotals[category] || 0) + amount;
        }
    });

    // INCOME VS EXPENSES

    const incomeCanvas = document.getElementById("incomeExpenseChart");

    if (incomeCanvas) {
        if (incomeExpenseChart) incomeExpenseChart.destroy();

        incomeExpenseChart = new Chart(incomeCanvas, {
            type: "bar",
            data: {
                labels: ["Income", "Expenses"],
                datasets: [{
                    label: "Amount (₹)",
                    data: [income, expenses],
                    backgroundColor: ["#22c55e", "#f43f5e"],
                    borderRadius: 10,
                    barThickness: 55
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        callbacks: {
                            label: context => formatCurrency(context.raw)
                        }
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: {
                            color: "#a1a1aa",
                            callback: value => "₹" + value
                        },
                        grid: { color: "rgba(255,255,255,0.07)" }
                    },
                    x: {
                        ticks: { color: "#d4d4d8" },
                        grid: { display: false }
                    }
                }
            }
        });
    }

    // EXPENSE CATEGORY

    const categoryCanvas = document.getElementById("expenseCategoryChart");

    if (categoryCanvas) {
        if (expenseCategoryChart) expenseCategoryChart.destroy();

        const labels = Object.keys(categoryTotals);
        const values = Object.values(categoryTotals);

        expenseCategoryChart = new Chart(categoryCanvas, {
            type: "doughnut",
            data: {
                labels: labels.length ? labels : ["No expenses"],
                datasets: [{
                    data: values.length ? values : [1],
                    backgroundColor: [
                        "#8b5cf6",
                        "#06b6d4",
                        "#f59e0b",
                        "#ec4899",
                        "#22c55e",
                        "#3b82f6",
                        "#f97316"
                    ],
                    borderWidth: 2,
                    borderColor: "#151923",
                    hoverOffset: 8
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                cutout: "68%",
                plugins: {
                    legend: {
                        position: "bottom",
                        labels: {
                            color: "#d4d4d8",
                            padding: 18,
                            usePointStyle: true
                        }
                    },
                    tooltip: {
                        callbacks: {
                            label: context => {
                                if (!values.length) {
                                    return "No expenses recorded";
                                }
                                return context.label + ": " +
                                    formatCurrency(context.raw);
                            }
                        }
                    }
                }
            }
        });
    }

    // MONTHLY TRENDS

    const monthlyCanvas = document.getElementById("monthlyTrendsChart");

    if (monthlyCanvas) {
        if (monthlyTrendsChart) monthlyTrendsChart.destroy();

        const monthlyData = {};

        transactions.forEach(transaction => {
            const date = transaction.date;

            if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return;

            const month = date.substring(0, 7);

            if (!monthlyData[month]) {
                monthlyData[month] = { income: 0, expenses: 0 };
            }

            const amount = Number(transaction.amount) || 0;
            const type = String(transaction.type).toLowerCase();

            if (type === "income") {
                monthlyData[month].income += amount;
            } else if (type === "expense") {
                monthlyData[month].expenses += amount;
            }
        });

        const months = Object.keys(monthlyData).sort();

        const labels = months.map(month => {
            const [year, monthNumber] = month.split("-").map(Number);

            return new Date(year, monthNumber - 1, 1)
                .toLocaleDateString("en-IN", {
                    month: "short",
                    year: "numeric"
                });
        });

        monthlyTrendsChart = new Chart(monthlyCanvas, {
            type: "line",
            data: {
                labels,
                datasets: [
                    {
                        label: "Income",
                        data: months.map(month => monthlyData[month].income),
                        borderColor: "#22c55e",
                        backgroundColor: "#22c55e",
                        tension: 0.3,
                        pointRadius: 4
                    },
                    {
                        label: "Expenses",
                        data: months.map(month => monthlyData[month].expenses),
                        borderColor: "#f43f5e",
                        backgroundColor: "#f43f5e",
                        tension: 0.3,
                        pointRadius: 4
                    },
                    {
                        label: "Savings",
                        data: months.map(month =>
                            monthlyData[month].income -
                            monthlyData[month].expenses
                        ),
                        borderColor: "#8b5cf6",
                        backgroundColor: "#8b5cf6",
                        tension: 0.3,
                        pointRadius: 4
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                interaction: {
                    mode: "index",
                    intersect: false
                },
                plugins: {
                    legend: {
                        position: "bottom",
                        labels: {
                            color: "#d4d4d8",
                            padding: 18,
                            usePointStyle: true
                        }
                    },
                    tooltip: {
                        callbacks: {
                            label: context =>
                                context.dataset.label + ": " +
                                formatCurrency(context.raw)
                        }
                    }
                },
                scales: {
                    y: {
                        ticks: {
                            color: "#a1a1aa",
                            callback: value => "₹" + value
                        },
                        grid: { color: "rgba(255,255,255,0.07)" }
                    },
                    x: {
                        ticks: { color: "#d4d4d8" },
                        grid: { display: false }
                    }
                }
            }
        });
    }
}

// 9. ADD TRANSACTION

function setupTransactionForm() {
    const form = document.getElementById("transactionForm");

    if (!form) return;

    form.addEventListener("submit", async event => {
        event.preventDefault();

        const button = document.getElementById("saveTransactionBtn");
        const message = document.getElementById("formMessage");

        if (button) {
            button.disabled = true;
            button.textContent = "Saving...";
        }

        try {
            const formData = new FormData(form);

            const response = await fetch(API_URL, {
                method: "POST",
                headers: {
                    "Content-Type": "application/x-www-form-urlencoded"
                },
                body: new URLSearchParams(formData)
            });

            await readAPIResponse(response);

            if (message) {
                message.textContent = "Transaction saved successfully!";
                message.style.color = "#22c55e";
            }

            form.reset();

            const dateInput = document.getElementById("date");
            if (dateInput) {
                dateInput.value = new Date().toISOString().split("T")[0];
            }

            await loadTransactions();

        } catch (error) {
            console.error("Add transaction error:", error);

            if (message) {
                message.textContent = error.message;
                message.style.color = "#f43f5e";
            }

        } finally {
            if (button) {
                button.disabled = false;
                button.textContent = "+ Save Transaction";
            }
        }
    });
}

// 10. DELETE TRANSACTION

function setupTransactionActions() {
    const tableBody = document.getElementById("transactionTableBody");

    if (!tableBody) return;

    tableBody.addEventListener("click", async event => {
        const editButton = event.target.closest(".edit-transaction-btn");
        const deleteButton = event.target.closest(".delete-transaction-btn");

        if (editButton) {
            const id = editButton.dataset.id;
            const transaction = allTransactions.find(
                item => String(item.id) === String(id)
            );

            if (!transaction) return;

            const newAmount = prompt(
                "Enter the updated amount:",
                transaction.amount
            );

            if (newAmount === null) return;

            const amount = Number(newAmount);

            if (!Number.isFinite(amount) || amount <= 0) {
                alert("Please enter a valid amount greater than zero.");
                return;
            }

            const newCategory = prompt(
                "Enter the updated category:",
                transaction.category
            );

            if (newCategory === null || !newCategory.trim()) return;

            const newDescription = prompt(
                "Enter the updated description:",
                transaction.description || ""
            );

            if (newDescription === null) return;

            const newDate = prompt(
                "Enter the updated date (YYYY-MM-DD):",
                transaction.date
            );

            if (newDate === null) return;

            if (!/^\d{4}-\d{2}-\d{2}$/.test(newDate)) {
                alert("Please enter the date in YYYY-MM-DD format.");
                return;
            }

            alert(
                "Your backend previously returned HTTP 405 for editing. " +
                "The edit request is not sent until backend PUT support is fixed."
            );

            return;
        }

        if (deleteButton) {
            const id = deleteButton.dataset.id;

            if (!confirm("Are you sure you want to delete this transaction?")) {
                return;
            }

            try {
                const response = await fetch(
                    new URL(`${API_URL.href}/${encodeURIComponent(id)}`),
                    { method: "DELETE" }
                );

                await readAPIResponse(response);

                const message = document.getElementById("transactionMessage");

                if (message) {
                    message.textContent = "Transaction deleted successfully.";
                    message.style.color = "#22c55e";
                }

                await loadTransactions();

            } catch (error) {
                console.error("Delete transaction error:", error);
                alert("Delete failed: " + error.message);
            }
        }
    });
}

// 11. REFRESH BUTTON

function setupRefreshButton() {
    const button = document.getElementById("viewAllBtn");

    if (!button) return;

    button.addEventListener("click", () => {
        loadTransactions();
    });
}

// 12. NAVIGATION

function setupNavigation() {
    const links = document.querySelectorAll(".nav-link");

    links.forEach(link => {
        link.addEventListener("click", () => {
            links.forEach(item => item.classList.remove("active"));
            link.classList.add("active");
        });
    });
}

// 13. INITIALIZE APPLICATION

document.addEventListener("DOMContentLoaded", () => {
    setCurrentDate();

    const dateInput = document.getElementById("date");

    if (dateInput && !dateInput.value) {
        dateInput.value = new Date().toISOString().split("T")[0];
    }

    setupTransactionSearch();
    setupTransactionForm();
    setupTransactionActions();
    setupRefreshButton();
    setupNavigation();

    loadTransactions();
});

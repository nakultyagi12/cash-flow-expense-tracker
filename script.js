
let appData = {
    totalSalary: 0,
    expenses: [],
    currency: 'USD',
    exchangeRate: 1 
};

// DOM 
const salaryForm = document.getElementById('salaryForm');
const salaryInput = document.getElementById('salaryInput');
const expenseForm = document.getElementById('expenseForm');
const expenseNameInput = document.getElementById('expenseNameInput');
const expenseAmountInput = document.getElementById('expenseAmountInput');
const expenseList = document.getElementById('expenseList');
const formError = document.getElementById('formError');
const totalSalaryDisplay = document.getElementById('totalSalaryDisplay');
const totalExpenseDisplay = document.getElementById('totalExpenseDisplay');
const remainingBalanceDisplay = document.getElementById('remainingBalanceDisplay');
const thresholdAlert = document.getElementById('thresholdAlert');
const downloadPdfBtn = document.getElementById('downloadPdfBtn');
const currencyToggleBtn = document.getElementById('currencyToggleBtn');


let expenseChartInstance = null;

document.addEventListener('DOMContentLoaded', () => {
    loadData();
    updateUI();
});


function loadData() {
    const storedData = localStorage.getItem('cashFlowData');
    if (storedData) {
        try {
            appData = JSON.parse(storedData);
            
            
            if (typeof appData.totalSalary !== 'number') appData.totalSalary = 0;
            if (!Array.isArray(appData.expenses)) appData.expenses = [];
            if (!appData.currency) appData.currency = 'USD';
            if (!appData.exchangeRate) appData.exchangeRate = 1;

        } catch (e) {
            console.error('Error parsing local storage data', e);
        }
    }
}


function saveData() {
    localStorage.setItem('cashFlowData', JSON.stringify(appData));
}


function formatCurrency(amount) {
    const convertedAmount = amount * appData.exchangeRate;
    return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: appData.currency
    }).format(convertedAmount);
}


salaryForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const salaryVal = parseFloat(salaryInput.value);
    
    if (isNaN(salaryVal) || salaryVal < 0) {
        alert("Please enter a valid positive salary.");
        return;
    }
    
    appData.totalSalary = salaryVal;
    saveData();
    updateUI();
    salaryInput.value = '';
});


expenseForm.addEventListener('submit', (e) => {
    e.preventDefault();
    
    const name = expenseNameInput.value.trim();
    const amount = parseFloat(expenseAmountInput.value);
    
    
    if (!name || isNaN(amount) || amount <= 0) {
        formError.classList.remove('hidden');
        expenseNameInput.classList.add('input-error');
        expenseAmountInput.classList.add('input-error');
        return;
    }
    
    
    formError.classList.add('hidden');
    expenseNameInput.classList.remove('input-error');
    expenseAmountInput.classList.remove('input-error');
    
    
    const newExpense = {
        id: Date.now().toString(),
        name: name,
        amount: amount
    };
    
    appData.expenses.push(newExpense);
    saveData();
    updateUI();
    
    
    expenseNameInput.value = '';
    expenseAmountInput.value = '';
});


expenseList.addEventListener('click', (e) => {
    if (e.target.closest('.delete-btn')) {
        const btn = e.target.closest('.delete-btn');
        const idToRemove = btn.getAttribute('data-id');
        
        appData.expenses = appData.expenses.filter(exp => exp.id !== idToRemove);
        saveData();
        updateUI();
    }
});

function updateUI() {
    //  Calculations
    const totalExpenses = appData.expenses.reduce((sum, item) => sum + item.amount, 0);
    const remainingBalance = appData.totalSalary - totalExpenses;
    
    
    totalSalaryDisplay.textContent = formatCurrency(appData.totalSalary);
    totalExpenseDisplay.textContent = formatCurrency(totalExpenses);
    remainingBalanceDisplay.textContent = formatCurrency(remainingBalance);
    
    const tenPercentThreshold = appData.totalSalary * 0.10;
    if (appData.totalSalary > 0 && remainingBalance < tenPercentThreshold) {
        remainingBalanceDisplay.classList.add('alert-text-red');
        thresholdAlert.classList.remove('hidden');
    } else {
        remainingBalanceDisplay.classList.remove('alert-text-red');
        thresholdAlert.classList.add('hidden');
    }
    
    
    renderExpenseList();
    
    renderChart(remainingBalance, totalExpenses);
}


function renderExpenseList() {
    expenseList.innerHTML = '';
    
    if (appData.expenses.length === 0) {
        expenseList.innerHTML = '<li style="text-align:center; padding:1rem; color:var(--text-secondary);">No expenses logged yet.</li>';
        return;
    }
    
    appData.expenses.forEach(expense => {
        const li = document.createElement('li');
        li.className = 'expense-item';
        
        li.innerHTML = `
            <span class="name">${expense.name}</span>
            <span class="amount">${formatCurrency(expense.amount)}</span>
            <button class="btn-icon delete-btn" data-id="${expense.id}" aria-label="Delete expense">
                <i class="fas fa-trash"></i>
            </button>
        `;
        
        expenseList.appendChild(li);
    });
}


function renderChart(remaining, expenses) {
    const ctx = document.getElementById('expenseChart').getContext('2d');
    
    
    const safeRemaining = remaining < 0 ? 0 : remaining;
    
    
    if (expenseChartInstance) {
        expenseChartInstance.destroy();
    }
    
    Chart.defaults.color = '#94a3b8';
    Chart.defaults.font.family = "'Inter', sans-serif";

    expenseChartInstance = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: ['Remaining Balance', 'Total Expenses'],
            datasets: [{
                data: [safeRemaining, expenses],
                backgroundColor: [
                    '#10b981', 
                    '#ef4444'  
                ],
                borderWidth: 0,
                hoverOffset: 4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: {
                        color: '#f8fafc',
                        padding: 20
                    }
                },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            let label = context.label || '';
                            if (label) {
                                label += ': ';
                            }
                            if (context.raw !== null) {
                                
                                label += formatCurrency(context.raw);
                            }
                            return label;
                        }
                    }
                }
            },
            cutout: '70%'
        }
    });
}


currencyToggleBtn.addEventListener('click', async () => {
    
    currencyToggleBtn.disabled = true;
    currencyToggleBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Converting...';
    
    try {
        if (appData.currency === 'USD') {
            
            const response = await fetch('https://api.frankfurter.app/latest?from=USD&to=INR');
            const data = await response.json();
            
            appData.currency = 'INR';
            appData.exchangeRate = data.rates.INR;
        } else {
            // Revert to USD
            appData.currency = 'USD';
            appData.exchangeRate = 1;
        }
        
        saveData();
        updateUI();
        
    } catch (error) {
        console.error("Currency conversion failed", error);
        alert("Failed to fetch exchange rates. Please check your connection.");
    } finally {
        currencyToggleBtn.disabled = false;
        currencyToggleBtn.innerHTML = '<i class="fas fa-exchange-alt"></i> Toggle USD/INR';
    }
});


downloadPdfBtn.addEventListener('click', () => {
    const { jsPDF } = window.jspdf;
    if (!jsPDF) {
        alert("PDF library failed to load.");
        return;
    }
    
    const doc = new jsPDF();
    
    // Document styling
    doc.setFontSize(22);
    doc.text("Cash-Flow Report", 20, 20);
    
    doc.setFontSize(14);
    doc.text(`Generated on: ${new Date().toLocaleDateString()}`, 20, 30);
    
    const totalExpenses = appData.expenses.reduce((sum, item) => sum + item.amount, 0);
    const remainingBalance = appData.totalSalary - totalExpenses;
    
    doc.text(`Total Salary: ${formatCurrency(appData.totalSalary)}`, 20, 45);
    doc.text(`Total Expenses: ${formatCurrency(totalExpenses)}`, 20, 55);
    
    doc.setFont(undefined, 'bold');
    doc.text(`Remaining Balance: ${formatCurrency(remainingBalance)}`, 20, 65);
    doc.setFont(undefined, 'normal');
    
    // Add Expense List
    doc.setFontSize(16);
    doc.text("Expense History:", 20, 85);
    
    doc.setFontSize(12);
    let yPos = 95;
    
    if (appData.expenses.length === 0) {
        doc.text("No expenses recorded.", 20, yPos);
    } else {
        appData.expenses.forEach((exp, index) => {
            // Check if we need a new page
            if (yPos > 270) {
                doc.addPage();
                yPos = 20;
            }
            doc.text(`${index + 1}. ${exp.name}`, 20, yPos);
            doc.text(`${formatCurrency(exp.amount)}`, 160, yPos, { align: 'right' });
            yPos += 10;
        });
    }
    
    doc.save("Cash-Flow-Report.pdf");
});

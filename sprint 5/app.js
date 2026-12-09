// app.js - Controller logic for the IFMIS Reports Dashboard

// Application State
const state = {
  currentUser: null,
  activeSection: "dashboard",
  selectedTreasury: "",
  selectedParentPD: "",
  selectedSubPD: "",
  selectedSubPDLevel: "All",
  selectedFinancialYear: "2025-26",
  selectedFromDate: "",
  selectedToDate: "",
  selectedReportType: "limits",
  selectedBillStatus: "All",
  
  // Simulator states
  systemErrorMode: false,
  noDataMode: false,
  
  // In-memory session audit logs
  auditLogs: [
    {
      id: "AUD-10001",
      user: "Rajesh Kumar",
      role: "Deposit Admin",
      action: "System Session Initialized",
      timestamp: "2026-07-14T09:00:00",
      details: "User logged into IFMIS with role Deposit Admin"
    }
  ],
  
  // Chart references to prevent redraw overlap
  charts: {
    limitUtilChart: null,
    cashBreakdownChart: null,
    agingChart: null
  }
};

// Current Date for Aging calculation (matching system metadata date: 2026-07-14)
const SYSTEM_DATE = new Date("2026-07-14");

// Helper: Format currency in Indian Rupees style (INR)
// Helper: Format currency as raw numbers (e.g., 100000)
function formatCurrency(amount) {
  if (amount === undefined || amount === null) return "0";
  return Math.round(amount).toString();
}

// Helper: Calculate days between two dates
function calculateDaysDifference(dateStr) {
  const dateVal = new Date(dateStr);
  const diffTime = Math.abs(SYSTEM_DATE - dateVal);
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  return diffDays;
}

// Helper: Assign Aging Bucket based on days
function getAgingBucket(days) {
  if (days <= 7) return "0–7 days";
  if (days <= 15) return "8–15 days";
  if (days <= 30) return "16–30 days";
  return "More than 30 days";
}

// Helper: Generate Random Reference ID
function generateRefId() {
  return "REF-" + Math.floor(10000000 + Math.random() * 90000000);
}

// Initialize Application
document.addEventListener("DOMContentLoaded", () => {
  initRoleSwitcher();
  initNavigation();
  initFormSelectors();
  initSimulator();
  
  // Load Default User (Rajesh Kumar - Deposit Admin)
  switchUser("admin_01");
  
  // Bind Report Forms
  document.getElementById("btn-generate-report").addEventListener("click", handleGenerateReport);
  document.getElementById("btn-reset-report").addEventListener("click", resetReportForm);
  document.getElementById("btn-export-csv").addEventListener("click", exportToCSV);
  document.getElementById("btn-export-pdf").addEventListener("click", exportToPDF);
  
  // Initialize Withdrawal Section
  initWithdrawalSection();
});

// Role Switcher Setup
function initRoleSwitcher() {
  const roleSelect = document.getElementById("role-select");
  roleSelect.innerHTML = "";
  
  mockDatabase.users.forEach(user => {
    const option = document.createElement("option");
    option.value = user.id;
    option.textContent = `${user.name} (${user.role})`;
    roleSelect.appendChild(option);
  });
  
  roleSelect.addEventListener("change", (e) => {
    switchUser(e.target.value);
  });
}

// Switch Active User and Role permissions
function switchUser(userId) {
  const user = mockDatabase.users.find(u => u.id === userId);
  if (!user) return;
  
  state.currentUser = user;
  
  // Update Profile details in Header
  document.getElementById("profile-name").textContent = user.name;
  document.getElementById("profile-role").textContent = user.role;
  document.getElementById("profile-avatar").textContent = user.name.split(" ").map(n => n[0]).join("");
  
  // Log switcher action
  logAuditAction(
    user.name,
    user.role,
    "Role Switched",
    `Switched user context to ${user.name} (${user.role}). Mapped Treasury: ${user.mappedTreasury}`
  );
  
  // Dynamic alerts for permissions
  const alertsContainer = document.getElementById("role-permission-alert");
  if (user.role === "Treasury Officer") {
    alertsContainer.style.display = "block";
    alertsContainer.textContent = "ℹ️ Treasury Officer Context: You have read-only access across all PDs mapped to your Treasury.";
    alertsContainer.className = "role-alert warning";
  } else if (user.role === "PD Operator") {
    alertsContainer.style.display = "block";
    alertsContainer.textContent = `ℹ️ PD Operator Context: Access is restricted to assigned Sub-PDs: ${user.mappedSubPDs.join(", ")}`;
    alertsContainer.className = "role-alert info";
  } else {
    alertsContainer.style.display = "none";
  }
  
  // Re-populate Parent PD and Sub-PD dropdown options based on new user role mapping
  repopulatePDSelectors();
  
  // Refresh Dashboard Data for new role
  refreshDashboard();
  
  // Refresh Withdrawal Section if defined
  if (typeof refreshWithdrawalSection === "function") {
    refreshWithdrawalSection();
  }
  
  // Clear any existing reports when role changes
  document.getElementById("report-output-card").classList.remove("active");
}

// Populates dropdown selectors dynamically according to User Role & Treasury Scope
function repopulatePDSelectors() {
  const treasurySelect = document.getElementById("param-treasury");
  const parentPDSelect = document.getElementById("param-parent-pd");
  const subPDSelect = document.getElementById("param-sub-pd");
  
  // Treasury selector setup
  treasurySelect.innerHTML = '<option value="">-- Select Treasury --</option>';
  mockDatabase.treasuries.forEach(tr => {
    // Treasury Officers and PD Operators/Admins only see their mapped Treasury
    if (state.currentUser.role === "Treasury Officer" || state.currentUser.mappedTreasury === tr.code) {
      const option = document.createElement("option");
      option.value = tr.code;
      option.textContent = tr.name;
      treasurySelect.appendChild(option);
    }
  });
  
  // Auto-select treasury if only one is available
  if (state.currentUser.mappedTreasury) {
    treasurySelect.value = state.currentUser.mappedTreasury;
  }
  
  // Parent PD setup
  parentPDSelect.innerHTML = '<option value="">-- Select Parent PD --</option>';
  mockDatabase.parentPDs.forEach(pd => {
    // Check if Parent PD belongs to selected treasury and user is mapped to it
    const inTreasury = (treasurySelect.value === "" || pd.treasuryCode === treasurySelect.value);
    const hasAccess = state.currentUser.role === "Treasury Officer" || state.currentUser.mappedParentPDs.includes(pd.number);
    
    if (inTreasury && hasAccess) {
      const option = document.createElement("option");
      option.value = pd.number;
      option.textContent = pd.name;
      parentPDSelect.appendChild(option);
    }
  });
  
  // Bind parent PD change to refresh Sub-PD listing
  parentPDSelect.onchange = () => {
    subPDSelect.innerHTML = '<option value="">-- All Sub-PDs --</option>';
    const selectedPD = parentPDSelect.value;
    
    if (selectedPD) {
      mockDatabase.subPDs.forEach(spd => {
        if (spd.parentPD === selectedPD) {
          // If PD Operator, restrict to mapped Sub-PDs
          const operatorAccess = state.currentUser.role !== "PD Operator" || state.currentUser.mappedSubPDs.includes(spd.code);
          if (operatorAccess) {
            const option = document.createElement("option");
            option.value = spd.code;
            option.textContent = spd.name;
            subPDSelect.appendChild(option);
          }
        }
      });
    }
  };
}

// Set up menu navigation
function initNavigation() {
  const navItems = document.querySelectorAll(".nav-item");
  navItems.forEach(item => {
    item.addEventListener("click", () => {
      // Remove active from all nav items
      navItems.forEach(i => i.classList.remove("active"));
      // Add active to current
      item.classList.add("active");
      
      const sectionId = item.getAttribute("data-section");
      state.activeSection = sectionId;
      
      // Toggle visibility of sections
      const sections = document.querySelectorAll(".page-section");
      sections.forEach(sec => sec.classList.remove("active"));
      
      document.getElementById(`${sectionId}-section`).classList.add("active");
      
      if (sectionId === "dashboard") {
        refreshDashboard();
      } else if (sectionId === "audit") {
        renderAuditLogs();
      } else if (sectionId === "withdrawal") {
        refreshWithdrawalSection();
      }
    });
  });
}

// Populates year selectors
function initFormSelectors() {
  const fySelect = document.getElementById("param-fy");
  fySelect.innerHTML = "";
  mockDatabase.financialYears.forEach(year => {
    const option = document.createElement("option");
    option.value = year;
    option.textContent = year;
    fySelect.appendChild(option);
  });
  fySelect.value = state.selectedFinancialYear;
}

// Initialise error simulator toggles
function initSimulator() {
  const toggleNoData = document.getElementById("toggle-nodata");
  const toggleError = document.getElementById("toggle-error");
  
  toggleNoData.addEventListener("change", (e) => {
    state.noDataMode = e.target.checked;
    if (state.activeSection === "dashboard") refreshDashboard();
  });
  
  toggleError.addEventListener("change", (e) => {
    state.systemErrorMode = e.target.checked;
    if (state.activeSection === "dashboard") refreshDashboard();
  });
}

// Write to audit log
function logAuditAction(userId, role, action, details) {
  const log = {
    id: generateRefId().replace("REF-", "AUD-"),
    user: userId,
    role: role,
    action: action,
    timestamp: new Date().toISOString().slice(0, 19),
    details: details
  };
  state.auditLogs.unshift(log);
}

// Renders the audit logs view
function renderAuditLogs() {
  const container = document.getElementById("audit-logs-list");
  container.innerHTML = "";
  
  if (state.auditLogs.length === 0) {
    container.innerHTML = `<div class="empty-state"><h4>No Audit Logs Recorded</h4></div>`;
    return;
  }
  
  state.auditLogs.forEach(log => {
    const item = document.createElement("div");
    item.className = "audit-log-item";
    item.innerHTML = `
      <div class="audit-info">
        <span class="audit-action">${log.action}</span>
        <div class="audit-meta">
          <span>User: <strong>${log.user} (${log.role})</strong></span>
          <span>Details: ${log.details}</span>
        </div>
      </div>
      <div class="audit-time">
        <span>${log.timestamp.replace("T", " ")}</span>
        <br>
        <span class="audit-ref">Ref: ${log.id}</span>
      </div>
    `;
    container.appendChild(item);
  });
}

// Aggregate and refresh Dashboard Statistics and Charts
function refreshDashboard() {
  // Check simulator toggles
  if (state.systemErrorMode) {
    showDashboardError("Data Source Error: Database Connection Failed (Simulated error for rule compliance).");
    return;
  }
  
  const dashboardContainer = document.getElementById("dashboard-active-content");
  const errorContainer = document.getElementById("dashboard-error-content");
  
  dashboardContainer.style.display = "block";
  errorContainer.style.display = "none";
  
  if (state.noDataMode) {
    updateDashboardStats(0, 0, 0, 0, 0, 0, []);
    drawCharts(0, 0, 0, 0);
    return;
  }
  
  // Aggregate data based on current user mappings
  let parentPDBalance = 0;
  let allocatedLimits = 0;
  let totalUtilized = 0;
  let totalBlocked = 0;
  
  // Filter parent PDs accessible to user
  const accessiblePDs = mockDatabase.parentPDs.filter(pd => {
    const isTreasuryMatch = state.currentUser.role === "Treasury Officer" || pd.treasuryCode === state.currentUser.mappedTreasury;
    const isPDMatch = state.currentUser.role === "Treasury Officer" || state.currentUser.mappedParentPDs.includes(pd.number);
    return isTreasuryMatch && isPDMatch;
  });
  
  accessiblePDs.forEach(pd => {
    parentPDBalance += pd.ledgerBalance;
  });
  
  const parentPDNumbers = accessiblePDs.map(pd => pd.number);
  
  // Sub-PD analysis
  const activeSubPDs = mockDatabase.subPDs.filter(spd => {
    const belongsToParent = parentPDNumbers.includes(spd.parentPD);
    const hasOperatorAccess = state.currentUser.role !== "PD Operator" || state.currentUser.mappedSubPDs.includes(spd.code);
    return belongsToParent && hasOperatorAccess;
  });
  
  activeSubPDs.forEach(spd => {
    allocatedLimits += spd.revisedLimit;
    
    // Utilization: successful transactions only
    const spdUtil = mockDatabase.utilizationLedger
      .filter(tx => tx.subPDCode === spd.code && tx.status === "Success")
      .reduce((sum, tx) => sum + tx.amount, 0);
    totalUtilized += spdUtil;
    
    // Blocked: Created/Pending/Approved/Undisbursed bills in process
    const spdBlocked = mockDatabase.bills
      .filter(bill => bill.subPDCode === spd.code && ["Created", "Pending", "Approved", "Undisbursed"].includes(bill.status))
      .reduce((sum, bill) => sum + bill.amount, 0);
    totalBlocked += spdBlocked;
  });
  
  // Net cash position formula: PD Balance - Total Allocated Limits - Total Blocked Amounts
  const netCashPosition = parentPDBalance - allocatedLimits - totalBlocked;
  
  const remainingLimit = allocatedLimits - totalUtilized - totalBlocked;
  
  updateDashboardStats(parentPDBalance, allocatedLimits, totalUtilized, totalBlocked, remainingLimit, netCashPosition, parentPDNumbers);
  drawCharts(allocatedLimits, totalUtilized, totalBlocked, netCashPosition, activeSubPDs);
}

// Show error screen for dashboard
function showDashboardError(message) {
  document.getElementById("dashboard-active-content").style.display = "none";
  const errorContainer = document.getElementById("dashboard-error-content");
  errorContainer.style.display = "block";
  errorContainer.innerHTML = `
    <div class="empty-state">
      <div class="empty-state-icon" style="color: var(--danger);">
        <svg fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"></path></svg>
      </div>
      <h4>System Error Encountered</h4>
      <p>${message}</p>
    </div>
  `;
}

// Update dashboard text values
function updateDashboardStats(balance, limits, utilized, blocked, remainingLimit, netCash, pdNumbers) {
  document.getElementById("dash-pd-balance").textContent = formatCurrency(balance);
  
  const pdAcNumberEl = document.getElementById("dash-pd-ac-number");
  if (pdAcNumberEl) {
    pdAcNumberEl.textContent = pdNumbers && pdNumbers.length > 0 ? `A/C: ${pdNumbers.join(", ")}` : "A/C: None";
  }

  document.getElementById("dash-allocated-limits").textContent = formatCurrency(limits);
  document.getElementById("dash-utilized-amount").textContent = formatCurrency(utilized);
  document.getElementById("dash-blocked-amount").textContent = formatCurrency(blocked);
  document.getElementById("dash-remaining-limit").textContent = formatCurrency(remainingLimit);
  
  const netCashEl = document.getElementById("dash-net-cash");
  netCashEl.textContent = formatCurrency(netCash);
  
  if (netCash < 0) {
    netCashEl.className = "stat-value text-danger";
    netCashEl.style.color = "var(--danger)";
  } else {
    netCashEl.className = "stat-value";
    netCashEl.style.color = "var(--text-main)";
  }
}

// Render dynamic visual charts utilizing Chart.js
function drawCharts(allocated, utilized, blocked, netCash, activeSubPDs) {
  // Chart 1: Limit vs Utilization breakdown per Sub-PD
  const ctxLimitUtil = document.getElementById("chart-limit-util").getContext("2d");
  if (state.charts.limitUtilChart) state.charts.limitUtilChart.destroy();
  
  const labels = activeSubPDs ? activeSubPDs.map(spd => spd.code) : [];
  const limitsData = activeSubPDs ? activeSubPDs.map(spd => spd.revisedLimit) : [];
  const utilizedData = activeSubPDs ? activeSubPDs.map(spd => {
    return mockDatabase.utilizationLedger
      .filter(tx => tx.subPDCode === spd.code && tx.status === "Success")
      .reduce((sum, tx) => sum + tx.amount, 0);
  }) : [];
  
  state.charts.limitUtilChart = new Chart(ctxLimitUtil, {
    type: 'bar',
    data: {
      labels: labels,
      datasets: [
        {
          label: 'Revised Limit',
          data: limitsData,
          backgroundColor: '#3b82f6',
          borderRadius: 4
        },
        {
          label: 'Utilized Amount',
          data: utilizedData,
          backgroundColor: '#10b981',
          borderRadius: 4
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        y: {
          beginAtZero: true,
          ticks: {
            callback: value => '₹' + (value / 100000).toFixed(0) + ' L'
          }
        }
      }
    }
  });

  // Chart 2: Cash Position Allocation Breakdown
  const ctxCashBreakdown = document.getElementById("chart-cash-breakdown").getContext("2d");
  if (state.charts.cashBreakdownChart) state.charts.cashBreakdownChart.destroy();
  
  state.charts.cashBreakdownChart = new Chart(ctxCashBreakdown, {
    type: 'doughnut',
    data: {
      labels: ['Utilized Funds', 'Blocked (Pending Bills)', 'Net Available Cash'],
      datasets: [{
        data: [utilized, blocked, Math.max(0, netCash)],
        backgroundColor: ['#10b981', '#f59e0b', '#3b82f6'],
        borderWidth: 2
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'bottom'
        }
      }
    }
  });

  // Chart 3: Blocked Amount Aging distribution
  const ctxAging = document.getElementById("chart-aging-buckets").getContext("2d");
  if (state.charts.agingChart) state.charts.agingChart.destroy();
  
  // Calculate buckets
  let bucket0_7 = 0;
  let bucket8_15 = 0;
  let bucket16_30 = 0;
  let bucket30Plus = 0;
  
  const subPDCodes = activeSubPDs ? activeSubPDs.map(spd => spd.code) : [];
  const activeBills = mockDatabase.bills.filter(bill => {
    return subPDCodes.includes(bill.subPDCode) && ["Created", "Pending", "Approved", "Undisbursed"].includes(bill.status);
  });
  
  activeBills.forEach(bill => {
    const days = calculateDaysDifference(bill.initiationDate);
    if (days <= 7) bucket0_7 += bill.amount;
    else if (days <= 15) bucket8_15 += bill.amount;
    else if (days <= 30) bucket16_30 += bill.amount;
    else bucket30Plus += bill.amount;
  });
  
  state.charts.agingChart = new Chart(ctxAging, {
    type: 'pie',
    data: {
      labels: ['0-7 Days', '8-15 Days', '16-30 Days', '>30 Days'],
      datasets: [{
        data: [bucket0_7, bucket8_15, bucket16_30, bucket30Plus],
        backgroundColor: ['#64748b', '#fbbf24', '#f97316', '#ef4444'],
        borderWidth: 1
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'bottom'
        }
      }
    }
  });
}

// Generate reports based on selected parameters
function handleGenerateReport() {
  const treasury = document.getElementById("param-treasury").value;
  const parentPD = document.getElementById("param-parent-pd").value;
  const subPD = document.getElementById("param-sub-pd").value;
  const level = document.getElementById("param-level").value;
  const fy = document.getElementById("param-fy").value;
  const fromDate = document.getElementById("param-from-date").value;
  const toDate = document.getElementById("param-to-date").value;
  const reportType = document.getElementById("param-report-type").value;
  const billStatus = document.getElementById("param-bill-status").value;
  
  // Validation Alert element
  const alertContainer = document.getElementById("validation-alert");
  alertContainer.style.display = "none";
  alertContainer.innerHTML = "";
  
  // Clear report view
  const reportCard = document.getElementById("report-output-card");
  reportCard.classList.remove("active");
  
  // AC-03: Parameter Validation
  const errors = [];
  if (!treasury) errors.push("Treasury Code is a mandatory selection.");
  if (!parentPD) errors.push("Parent PD Number is a mandatory selection.");
  if (!fy) errors.push("Financial Year is a mandatory selection.");
  if (fromDate && toDate && new Date(fromDate) > new Date(toDate)) {
    errors.push("From Date cannot be greater than To Date.");
  }
  
  if (errors.length > 0) {
    alertContainer.style.display = "block";
    alertContainer.innerHTML = `
      <svg style="width:20px;height:20px;fill:currentColor;flex-shrink:0" viewBox="0 0 20 20"><path fill-rule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clip-rule="evenodd"></path></svg>
      <div><strong>Validation Failures:</strong><ul style="padding-left:20px; margin-top:4px">${errors.map(e => `<li>${e}</li>`).join("")}</ul></div>
    `;
    
    // Log validation failure
    logAuditAction(
      state.currentUser.name,
      state.currentUser.role,
      "Report Parameters Validation Failed",
      `Validation error occurred during parameters check. Errors: ${errors.join(", ")}`
    );
    return;
  }
  
  // Update local state with chosen selections
  state.selectedTreasury = treasury;
  state.selectedParentPD = parentPD;
  state.selectedSubPD = subPD;
  state.selectedSubPDLevel = level;
  state.selectedFinancialYear = fy;
  state.selectedFromDate = fromDate;
  state.selectedToDate = toDate;
  state.selectedReportType = reportType;
  state.selectedBillStatus = billStatus;
  
  // Handle Simulated states
  if (state.systemErrorMode) {
    alertContainer.style.display = "block";
    alertContainer.className = "alert-box danger";
    alertContainer.textContent = "❌ System Error: The accounting ledger data source is currently offline. Please check logs.";
    logAuditAction(state.currentUser.name, state.currentUser.role, "Report Generation Error", "Database connection lost or table mapping failed.");
    return;
  }
  
  // Render report details
  generateSelectedReport();
}

// Resets parameter form
function resetReportForm() {
  document.getElementById("param-parent-pd").value = "";
  document.getElementById("param-sub-pd").value = "";
  document.getElementById("param-level").value = "All";
  document.getElementById("param-from-date").value = "";
  document.getElementById("param-to-date").value = "";
  document.getElementById("param-bill-status").value = "All";
  
  document.getElementById("validation-alert").style.display = "none";
  document.getElementById("report-output-card").classList.remove("active");
  
  repopulatePDSelectors();
}

// Executes filtering and displays correct report table structure
function generateSelectedReport() {
  const reportCard = document.getElementById("report-output-card");
  const reportTitle = document.getElementById("generated-report-title");
  const reportMeta = document.getElementById("generated-report-meta");
  const reportTableHead = document.getElementById("report-table-head");
  const reportTableBody = document.getElementById("report-table-body");
  
  // Display loader styling
  reportCard.classList.add("active");
  reportTableBody.innerHTML = `<tr><td colspan="10" style="text-align:center;padding:24px;">Processing and aggregating data...</td></tr>`;
  
  // Generate random reference ID for audits
  const reportRef = generateRefId();
  
  // Log request in audit log
  logAuditAction(
    state.currentUser.name,
    state.currentUser.role,
    "Report Generated",
    `Report Type: ${state.selectedReportType}. Parent PD: ${state.selectedParentPD}. Ref ID: ${reportRef}`
  );
  
  // Setup Metadata Text
  const formatTime = new Date().toLocaleString('en-IN');
  const parentPDName = mockDatabase.parentPDs.find(pd => pd.number === state.selectedParentPD)?.name || state.selectedParentPD;
  const treasuryName = mockDatabase.treasuries.find(tr => tr.code === state.selectedTreasury)?.name || state.selectedTreasury;
  
  reportMeta.innerHTML = `
    <div>Treasury: <span>${treasuryName}</span> | Parent PD: <span>${parentPDName}</span></div>
    <div>Financial Year: <span>${state.selectedFinancialYear}</span> | Generated On: <span>${formatTime}</span></div>
    <div>Report Ref ID: <span style="font-family:monospace">${reportRef}</span> | Generated By: <span>${state.currentUser.name} (${state.currentUser.role})</span></div>
  `;
  
  // Trigger specific query parser
  if (state.noDataMode) {
    showNoDataState(reportTableHead, reportTableBody);
    return;
  }
  
  switch (state.selectedReportType) {
    case "limits":
      reportTitle.textContent = "Sub-PD Drawing Limits & Fund Utilization Report";
      renderDrawingLimitsReport(reportTableHead, reportTableBody);
      break;
    case "modifications":
      reportTitle.textContent = "Drawing Limit Revision & Modification History Report";
      renderModificationHistoryReport(reportTableHead, reportTableBody);
      break;
    case "utilization":
      reportTitle.textContent = "Fund Utilization & Treasury Posting Ledger";
      renderFundUtilizationReport(reportTableHead, reportTableBody);
      break;
    case "claims":
      reportTitle.textContent = "Sub-PD Claims and Vouchers Under Processing";
      renderBillsInProcessReport(reportTableHead, reportTableBody, "Claims");
      break;
    case "bills":
      reportTitle.textContent = "Sub-PD Bills Under Processing";
      renderBillsInProcessReport(reportTableHead, reportTableBody, "Bills");
      break;
    case "blocked":
      reportTitle.textContent = "Blocked Amounts & Bill Aging Analysis Report";
      renderBlockedAmountsReport(reportTableHead, reportTableBody);
      break;
    case "cash-position":
      reportTitle.textContent = "Overall Cash Management & Cash Position Impact Summary";
      renderCashPositionImpactReport(reportTableHead, reportTableBody);
      break;
  }
}

// Show empty state inside report tables
function showNoDataState(thead, tbody) {
  thead.innerHTML = `<tr><th>Information</th></tr>`;
  tbody.innerHTML = `
    <tr>
      <td style="padding:40px 0;">
        <div class="empty-state">
          <div class="empty-state-icon">
            <svg fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path></svg>
          </div>
          <h4>No Data Available</h4>
          <p>No matching ledger records or transactions found for selected parameters.</p>
        </div>
      </td>
    </tr>
  `;
}

// Fetch active Sub-PD list considering filters and user permissions
function getFilteredSubPDs() {
  return mockDatabase.subPDs.filter(spd => {
    // Parent PD filter
    if (spd.parentPD !== state.selectedParentPD) return false;
    
    // Sub-PD Code filter
    if (state.selectedSubPD && spd.code !== state.selectedSubPD) return false;
    
    // Level filter
    if (state.selectedSubPDLevel !== "All" && spd.level !== state.selectedSubPDLevel) return false;
    
    // Role restrictions: PD Operator only sees mapped Sub-PDs
    if (state.currentUser.role === "PD Operator" && !state.currentUser.mappedSubPDs.includes(spd.code)) {
      return false;
    }
    
    return true;
  });
}

// 1. Render Drawing Limits & Utilization Report
function renderDrawingLimitsReport(thead, tbody) {
  thead.innerHTML = `
    <tr>
      <th>Sub-PD Code</th>
      <th>Sub-PD Name</th>
      <th>Level</th>
      <th style="text-align:right">Assigned Drawing Limit</th>
      <th style="text-align:right">Revised Drawing Limit</th>
      <th style="text-align:right">Total Utilized Amount</th>
      <th style="text-align:right">Blocked Amount</th>
      <th style="text-align:right">Available Drawing Limit</th>
      <th style="text-align:right">Util %</th>
      <th>Limit Effective Date</th>
    </tr>
  `;
  
  const filteredSubPDs = getFilteredSubPDs();
  
  if (filteredSubPDs.length === 0) {
    showNoDataState(thead, tbody);
    return;
  }
  
  tbody.innerHTML = "";
  
  // Accumulators for Summary Row
  let totalAssigned = 0;
  let totalRevised = 0;
  let totalUtil = 0;
  let totalBlocked = 0;
  let totalAvailable = 0;
  
  filteredSubPDs.forEach(spd => {
    // Calc Utilized (success transaction ledger only)
    const utilized = mockDatabase.utilizationLedger
      .filter(tx => tx.subPDCode === spd.code && tx.status === "Success")
      .reduce((sum, tx) => sum + tx.amount, 0);
      
    // Calc Blocked (created/pending/approved/undisbursed bills)
    const blocked = mockDatabase.bills
      .filter(bill => bill.subPDCode === spd.code && ["Created", "Pending", "Approved", "Undisbursed"].includes(bill.status))
      .reduce((sum, bill) => sum + bill.amount, 0);
      
    // Available limit rule: Assigned limit - Total utilized amount - Blocked amount
    const available = spd.revisedLimit - utilized - blocked;
    
    // Util% formula: (Utilized Amount / Revised Limit) * 100
    const utilPct = spd.revisedLimit > 0 ? (utilized / spd.revisedLimit) * 100 : 0;
    
    // Add to totals
    totalAssigned += spd.assignedLimit;
    totalRevised += spd.revisedLimit;
    totalUtil += utilized;
    totalBlocked += blocked;
    totalAvailable += available;
    
    const row = document.createElement("tr");
    row.innerHTML = `
      <td><strong>${spd.code}</strong></td>
      <td>${spd.name}</td>
      <td><span class="badge badge-secondary">${spd.level}</span></td>
      <td style="text-align:right">${formatCurrency(spd.assignedLimit)}</td>
      <td style="text-align:right; font-weight:600">${formatCurrency(spd.revisedLimit)}</td>
      <td style="text-align:right; color:var(--success)">${formatCurrency(utilized)}</td>
      <td style="text-align:right; color:var(--warning)">${formatCurrency(blocked)}</td>
      <td style="text-align:right; font-weight:700">${formatCurrency(available)}</td>
      <td style="text-align:right">
        <div style="font-weight:600">${utilPct.toFixed(1)}%</div>
        <div style="width:50px; background-color:#e2e8f0; height:4px; border-radius:2px; display:inline-block; overflow:hidden">
          <div style="width:${Math.min(100, utilPct)}%; background-color:${utilPct > 90 ? 'var(--danger)' : 'var(--success)'}; height:100%"></div>
        </div>
      </td>
      <td>${spd.effectiveDate}</td>
    `;
    tbody.appendChild(row);
  });
  
  // Summary Row
  const summaryRow = document.createElement("tr");
  summaryRow.className = "table-summary";
  const overallUtilPct = totalRevised > 0 ? (totalUtil / totalRevised) * 100 : 0;
  summaryRow.innerHTML = `
    <td colspan="3">Overall Summary Totals (${filteredSubPDs.length} Accounts)</td>
    <td style="text-align:right">${formatCurrency(totalAssigned)}</td>
    <td style="text-align:right">${formatCurrency(totalRevised)}</td>
    <td style="text-align:right">${formatCurrency(totalUtil)}</td>
    <td style="text-align:right">${formatCurrency(totalBlocked)}</td>
    <td style="text-align:right">${formatCurrency(totalAvailable)}</td>
    <td style="text-align:right">${overallUtilPct.toFixed(1)}%</td>
    <td>—</td>
  `;
  tbody.appendChild(summaryRow);
}

// 2. Render Limit Modification History Report
function renderModificationHistoryReport(thead, tbody) {
  thead.innerHTML = `
    <tr>
      <th>Mod ID</th>
      <th>Sub-PD Code</th>
      <th>Sub-PD Name</th>
      <th style="text-align:right">Previous Limit</th>
      <th style="text-align:right">Revised Limit</th>
      <th style="text-align:right">Modification Amount</th>
      <th>Type</th>
      <th>Modified By</th>
      <th>Modification Timestamp</th>
      <th>Reason for Modification</th>
    </tr>
  `;
  
  const spdCodes = getFilteredSubPDs().map(spd => spd.code);
  const modifications = mockDatabase.limitModifications.filter(mod => spdCodes.includes(mod.subPDCode));
  
  if (modifications.length === 0) {
    showNoDataState(thead, tbody);
    return;
  }
  
  tbody.innerHTML = "";
  
  let totalIncrease = 0;
  let totalDecrease = 0;
  
  modifications.forEach(mod => {
    const spd = mockDatabase.subPDs.find(s => s.code === mod.subPDCode);
    
    if (mod.type === "Increase") {
      totalIncrease += mod.modificationAmount;
    } else {
      totalDecrease += mod.modificationAmount;
    }
    
    const row = document.createElement("tr");
    row.innerHTML = `
      <td><span class="badge badge-info">${mod.id}</span></td>
      <td><strong>${mod.subPDCode}</strong></td>
      <td>${spd ? spd.name : 'Unknown Sub-PD'}</td>
      <td style="text-align:right">${formatCurrency(mod.previousLimit)}</td>
      <td style="text-align:right">${formatCurrency(mod.revisedLimit)}</td>
      <td style="text-align:right; font-weight:600; color: ${mod.type === 'Increase' ? 'var(--success)' : 'var(--danger)'}">
        ${mod.type === 'Increase' ? '+' : '-'}${formatCurrency(mod.modificationAmount)}
      </td>
      <td>
        <span class="badge ${mod.type === 'Increase' ? 'badge-success' : 'badge-danger'}">${mod.type}</span>
      </td>
      <td>${mod.modifiedBy}</td>
      <td>${mod.timestamp.replace("T", " ")}</td>
      <td style="max-width:200px; word-wrap:break-word;">${mod.reason}</td>
    `;
    tbody.appendChild(row);
  });
  
  // Summary Row
  const summaryRow = document.createElement("tr");
  summaryRow.className = "table-summary";
  summaryRow.innerHTML = `
    <td colspan="5">Net Modifications Summary</td>
    <td style="text-align:right; color: ${totalIncrease >= totalDecrease ? 'var(--success)' : 'var(--danger)'}">
      Net: ${totalIncrease >= totalDecrease ? '+' : '-'}${formatCurrency(Math.abs(totalIncrease - totalDecrease))}
    </td>
    <td colspan="4">
      <span style="font-weight:normal; font-size:11px">Total Increase: ${formatCurrency(totalIncrease)} | Total Decrease: ${formatCurrency(totalDecrease)}</span>
    </td>
  `;
  tbody.appendChild(summaryRow);
}

// 3. Render Fund Utilization Ledger Report
function renderFundUtilizationReport(thead, tbody) {
  thead.innerHTML = `
    <tr>
      <th>Transaction ID</th>
      <th>Sub-PD Code</th>
      <th>Sub-PD Name</th>
      <th style="text-align:right">Utilized Amount</th>
      <th>Voucher Number</th>
      <th>Status</th>
      <th>Posting Date</th>
      <th>Type</th>
      <th>Ledger Validation</th>
    </tr>
  `;
  
  const spdCodes = getFilteredSubPDs().map(spd => spd.code);
  
  // Apply date range filters if specified
  const transactions = mockDatabase.utilizationLedger.filter(tx => {
    if (!spdCodes.includes(tx.subPDCode)) return false;
    
    if (state.selectedFromDate && tx.date < state.selectedFromDate) return false;
    if (state.selectedToDate && tx.date > state.selectedToDate) return false;
    
    return true;
  });
  
  if (transactions.length === 0) {
    showNoDataState(thead, tbody);
    return;
  }
  
  tbody.innerHTML = "";
  
  let totalSuccessful = 0;
  
  transactions.forEach(tx => {
    const spd = mockDatabase.subPDs.find(s => s.code === tx.subPDCode);
    const isSuccess = tx.status === "Success";
    
    if (isSuccess) {
      totalSuccessful += tx.amount;
    }
    
    const row = document.createElement("tr");
    row.innerHTML = `
      <td><strong>${tx.txId}</strong></td>
      <td>${tx.subPDCode}</td>
      <td>${spd ? spd.name : 'Unknown Sub-PD'}</td>
      <td style="text-align:right; font-weight:600; color: ${isSuccess ? 'var(--text-main)' : 'var(--text-muted)'}">
        ${formatCurrency(tx.amount)}
      </td>
      <td>${tx.voucherNo ? tx.voucherNo : '<span style="color:var(--text-muted)">N/A</span>'}</td>
      <td>
        <span class="badge ${isSuccess ? 'badge-success' : (tx.status === 'Reversed' ? 'badge-warning' : 'badge-danger')}">
          ${tx.status}
        </span>
      </td>
      <td>${tx.date}</td>
      <td>${tx.type}</td>
      <td>
        ${isSuccess 
          ? '✔️ Mapped to Treasury Ledger' 
          : `<span style="color:var(--text-muted)">Excluded (Rule 4.2: ${tx.status})</span>`}
      </td>
    `;
    tbody.appendChild(row);
  });
  
  // Summary Row
  const summaryRow = document.createElement("tr");
  summaryRow.className = "table-summary";
  summaryRow.innerHTML = `
    <td colspan="3">Net Posted Fund Utilization (Excluding Failed & Reversed)</td>
    <td style="text-align:right; color:var(--success)">${formatCurrency(totalSuccessful)}</td>
    <td colspan="5">Vouchers posted to treasury account match. Ledger Synchronized.</td>
  `;
  tbody.appendChild(summaryRow);
}

// 4. Render Bills / Claims in Process Report
function renderBillsInProcessReport(thead, tbody, type) {
  thead.innerHTML = `
    <tr>
      <th>Bill Number</th>
      <th>Sub-PD Code</th>
      <th>Sub-PD Name</th>
      <th style="text-align:right">Bill Amount</th>
      <th>Bill Status</th>
      <th>Workflow Processing Stage</th>
      <th>Initiation Date</th>
      <th>Pending With</th>
      <th>Blocked Duration</th>
    </tr>
  `;
  
  const spdCodes = getFilteredSubPDs().map(spd => spd.code);
  
  const bills = mockDatabase.bills.filter(bill => {
    if (!spdCodes.includes(bill.subPDCode)) return false;
    
    // Bill status selection
    if (state.selectedBillStatus !== "All" && bill.status !== state.selectedBillStatus) return false;
    
    // Apply date range filters if specified
    if (state.selectedFromDate && bill.initiationDate < state.selectedFromDate) return false;
    if (state.selectedToDate && bill.initiationDate > state.selectedToDate) return false;
    
    return true;
  });
  
  if (bills.length === 0) {
    showNoDataState(thead, tbody);
    return;
  }
  
  tbody.innerHTML = "";
  let totalBillAmount = 0;
  
  bills.forEach(bill => {
    const spd = mockDatabase.subPDs.find(s => s.code === bill.subPDCode);
    totalBillAmount += bill.amount;
    
    const daysBlocked = calculateDaysDifference(bill.initiationDate);
    const bucket = getAgingBucket(daysBlocked);
    
    // Assign status badges
    let statusClass = "badge-secondary";
    if (bill.status === "Approved") statusClass = "badge-success";
    if (bill.status === "Pending") statusClass = "badge-warning";
    if (bill.status === "Undisbursed") statusClass = "badge-danger";
    
    const row = document.createElement("tr");
    row.innerHTML = `
      <td><strong>${bill.billNumber}</strong></td>
      <td>${bill.subPDCode}</td>
      <td>${spd ? spd.name : 'Unknown Sub-PD'}</td>
      <td style="text-align:right; font-weight:600; color:var(--warning)">${formatCurrency(bill.amount)}</td>
      <td><span class="badge ${statusClass}">${bill.status}</span></td>
      <td>${bill.workflowStage}</td>
      <td>${bill.initiationDate}</td>
      <td>${bill.pendingWith}</td>
      <td>
        <span style="font-weight:600">${daysBlocked} days</span> 
        <br>
        <span class="badge ${daysBlocked > 30 ? 'badge-danger' : (daysBlocked > 15 ? 'badge-warning' : 'badge-secondary')}" style="font-size:9px">${bucket}</span>
      </td>
    `;
    tbody.appendChild(row);
  });
  
  // Summary Row
  const summaryRow = document.createElement("tr");
  summaryRow.className = "table-summary";
  summaryRow.innerHTML = `
    <td colspan="3">Total Unresolved ${type} in Process (Blocked Funds)</td>
    <td style="text-align:right; color:var(--warning)">${formatCurrency(totalBillAmount)}</td>
    <td colspan="5">These claims are pending workflow processing. Outgoing funds are blocked.</td>
  `;
  tbody.appendChild(summaryRow);
}

// 5. Render Blocked Amounts & Aging Report
function renderBlockedAmountsReport(thead, tbody) {
  thead.innerHTML = `
    <tr>
      <th>Bill Number</th>
      <th>Sub-PD Code</th>
      <th>Sub-PD Name</th>
      <th style="text-align:right">Blocked Amount</th>
      <th>Blocked Since Date</th>
      <th>Blocked Duration</th>
      <th>Aging Bucket</th>
      <th>Current Workflow Stage</th>
      <th>Current Holding Desk</th>
    </tr>
  `;
  
  const spdCodes = getFilteredSubPDs().map(spd => spd.code);
  const activeBills = mockDatabase.bills.filter(bill => {
    return spdCodes.includes(bill.subPDCode) && ["Created", "Pending", "Approved", "Undisbursed"].includes(bill.status);
  });
  
  if (activeBills.length === 0) {
    showNoDataState(thead, tbody);
    return;
  }
  
  tbody.innerHTML = "";
  
  let totalBlocked = 0;
  let bucketCount = { "0-7": 0, "8-15": 0, "16-30": 0, ">30": 0 };
  
  activeBills.forEach(bill => {
    const spd = mockDatabase.subPDs.find(s => s.code === bill.subPDCode);
    totalBlocked += bill.amount;
    
    const days = calculateDaysDifference(bill.initiationDate);
    const bucket = getAgingBucket(days);
    
    if (days <= 7) bucketCount["0-7"] += bill.amount;
    else if (days <= 15) bucketCount["8-15"] += bill.amount;
    else if (days <= 30) bucketCount["16-30"] += bill.amount;
    else bucketCount[">30"] += bill.amount;
    
    let bucketBadgeClass = "badge-secondary";
    if (days > 30) bucketBadgeClass = "badge-danger";
    else if (days > 15) bucketBadgeClass = "badge-warning";
    else if (days > 7) bucketBadgeClass = "badge-info";
    
    const row = document.createElement("tr");
    row.innerHTML = `
      <td><strong>${bill.billNumber}</strong></td>
      <td>${bill.subPDCode}</td>
      <td>${spd ? spd.name : 'Unknown Sub-PD'}</td>
      <td style="text-align:right; font-weight:600; color:var(--danger)">${formatCurrency(bill.amount)}</td>
      <td>${bill.initiationDate}</td>
      <td><strong>${days} Days</strong></td>
      <td><span class="badge ${bucketBadgeClass}">${bucket}</span></td>
      <td>${bill.workflowStage}</td>
      <td>${bill.pendingWith}</td>
    `;
    tbody.appendChild(row);
  });
  
  // Summary Row
  const summaryRow = document.createElement("tr");
  summaryRow.className = "table-summary";
  summaryRow.innerHTML = `
    <td colspan="3">Aggregated Blocked Amounts Total</td>
    <td style="text-align:right; color:var(--danger)">${formatCurrency(totalBlocked)}</td>
    <td colspan="5">
      <span style="font-weight:normal; font-size:11px">
        <strong>0-7d:</strong> ${formatCurrency(bucketCount["0-7"])} | 
        <strong>8-15d:</strong> ${formatCurrency(bucketCount["8-15"])} | 
        <strong>16-30d:</strong> ${formatCurrency(bucketCount["16-30"])} | 
        <strong>&gt;30d:</strong> ${formatCurrency(bucketCount[">30"])}
      </span>
    </td>
  `;
  tbody.appendChild(summaryRow);
}

// 6. Render Cash Position Impact Report
function renderCashPositionImpactReport(thead, tbody) {
  thead.innerHTML = `
    <tr>
      <th>Asset/Balance Item</th>
      <th>Accounting Ledger Description</th>
      <th style="text-align:right">ledger Posted Amount</th>
      <th>State Cash Management Impact Analysis</th>
    </tr>
  `;
  
  // Find mapped Parent PD details
  const pd = mockDatabase.parentPDs.find(p => p.number === state.selectedParentPD);
  if (!pd) {
    showNoDataState(thead, tbody);
    return;
  }
  
  const subPDList = mockDatabase.subPDs.filter(spd => spd.parentPD === pd.number);
  
  // Accumulations
  const totalAllocatedSubLimits = subPDList.reduce((sum, spd) => sum + spd.revisedLimit, 0);
  
  const subPDCodes = subPDList.map(s => s.code);
  
  const totalUtilized = mockDatabase.utilizationLedger
    .filter(tx => subPDCodes.includes(tx.subPDCode) && tx.status === "Success")
    .reduce((sum, tx) => sum + tx.amount, 0);
    
  const totalBlocked = mockDatabase.bills
    .filter(bill => subPDCodes.includes(bill.subPDCode) && ["Created", "Pending", "Approved", "Undisbursed"].includes(bill.status))
    .reduce((sum, bill) => sum + bill.amount, 0);
    
  // Net cash position formula: PD Balance - Total Allocated Limits - Total Blocked Amounts
  const netCashPosition = pd.ledgerBalance - totalAllocatedSubLimits - totalBlocked;
  
  tbody.innerHTML = `
    <tr>
      <td><strong>(+) Parent PD Ledger Balance</strong></td>
      <td>Central Treasury Account Balance for ${pd.number}</td>
      <td style="text-align:right; font-weight:600">${formatCurrency(pd.ledgerBalance)}</td>
      <td style="color:var(--success)">Total cash balance allocated by State Treasury in ledger.</td>
    </tr>
    <tr>
      <td><strong>(-) Total Allocated Sub-PD Limits</strong></td>
      <td>Aggregated drawing limits revised for ${subPDList.length} sub-accounts</td>
      <td style="text-align:right; font-weight:600; color:var(--text-muted)">${formatCurrency(totalAllocatedSubLimits)}</td>
      <td style="color:var(--text-muted)">Encumbered cash assigned to active sub-allocations.</td>
    </tr>
    <tr>
      <td><strong>(-) Sub-PD Blocked Amount</strong></td>
      <td>Undisbursed claims/bills pending workflow review</td>
      <td style="text-align:right; font-weight:600; color:var(--warning)">${formatCurrency(totalBlocked)}</td>
      <td style="color:var(--warning)">Temporarily frozen liquidity due to processing stage.</td>
    </tr>
    <tr class="table-summary" style="background-color: var(--primary-light)">
      <td><strong>(=) Net Available Cash Position</strong></td>
      <td>Available liquidity for future allocation and redistribution</td>
      <td style="text-align:right; font-weight:700; color:var(--primary)">${formatCurrency(netCashPosition)}</td>
      <td>
        <strong>${netCashPosition < 0 ? '❌ Over-allocated / Negative Liquidity' : '✔️ Positive Net Reserves'}</strong>
        <br>
        <span style="font-size:11px; font-weight:normal">Actual usable cash remaining at State Treasury level for this department.</span>
      </td>
    </tr>
  `;
}

// Export to CSV Engine
function exportToCSV() {
  const table = document.querySelector(".data-table");
  if (!table) return;
  
  const title = document.getElementById("generated-report-title").textContent;
  let csvContent = "";
  
  // Add metadata headers
  csvContent += `"${title}"\n`;
  csvContent += `"Generated By","${state.currentUser.name} (${state.currentUser.role})"\n`;
  csvContent += `"Date","${new Date().toLocaleString()}"\n\n`;
  
  const rows = table.querySelectorAll("tr");
  rows.forEach(row => {
    const cols = row.querySelectorAll("th, td");
    const rowData = Array.from(cols).map(col => {
      // Clean innerText to remove linebreaks or currency symbols that disrupt CSV
      let text = col.innerText.replace(/"/g, '""').trim();
      text = text.replace(/₹/g, '').replace(/,/g, '');
      return `"${text}"`;
    });
    csvContent += rowData.join(",") + "\n";
  });
  
  // Download execution
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement("a");
  const url = URL.createObjectURL(blob);
  link.setAttribute("href", url);
  
  const reportFilename = state.selectedReportType + "_report_" + new Date().toISOString().slice(0,10) + ".csv";
  link.setAttribute("download", reportFilename);
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  
  // Log export action
  logAuditAction(
    state.currentUser.name,
    state.currentUser.role,
    "Report Exported (CSV)",
    `Exported report: ${title}. Filename: ${reportFilename}`
  );
}

// Export to PDF / Print Engine
function exportToPDF() {
  const title = document.getElementById("generated-report-title").textContent;
  
  // Log export action
  logAuditAction(
    state.currentUser.name,
    state.currentUser.role,
    "Report Exported (PDF)",
    `Triggered print window for report: ${title}`
  );
  
  // Open browser print window which triggers print stylesheet formatting
  window.print();
}

// ============================================================================
// Sprint 5: Sub-PD Withdrawal & drawing limit restoration controller
// ============================================================================

let activeSimulatingBillNumber = null;

function initWithrawalSection() {
  // Pre-populate Treasury Ledger if not initialized
  if (!mockDatabase.treasuryLedger) {
    mockDatabase.treasuryLedger = [];
    mockDatabase.utilizationLedger.forEach((tx, idx) => {
      const spd = mockDatabase.subPDs.find(s => s.code === tx.subPDCode);
      if (spd) {
        mockDatabase.treasuryLedger.push({
          voucherNo: tx.voucherNo || "N/A",
          billNo: `BIL-PREV-${100 + idx}`,
          subPDCode: tx.subPDCode,
          parentPD: spd.parentPD,
          amount: tx.amount,
          status: tx.status,
          details: tx.status === "Success" ? "Pre-existing settlement posted to Treasury." : (tx.status === "Failed" ? "Failed transaction log." : "Reversed transaction log."),
          timestamp: `2025-06-${10 + (idx % 20)} 12:00:00`
        });
      }
    });
  }

  // Setup Event Listeners
  const subPDSelect = document.getElementById("bill-sub-pd");
  if (subPDSelect) {
    subPDSelect.addEventListener("change", handleSubPDSelectionChange);
  }

  const billForm = document.getElementById("form-bill-creation");
  if (billForm) {
    billForm.addEventListener("submit", (e) => {
      e.preventDefault();
      handleCreateBill();
    });
  }

  const simOutcomeSelect = document.getElementById("sim-outcome");
  if (simOutcomeSelect) {
    simOutcomeSelect.addEventListener("change", (e) => {
      const reasonGroup = document.getElementById("sim-failure-reason-group");
      if (reasonGroup) {
        reasonGroup.style.display = e.target.value === "Failed" ? "block" : "none";
      }
    });
  }

  const cancelSimBtn = document.getElementById("btn-cancel-simulator");
  if (cancelSimBtn) {
    cancelSimBtn.addEventListener("click", cancelSimulator);
  }

  const triggerDNBtn = document.getElementById("btn-trigger-dn");
  if (triggerDNBtn) {
    triggerDNBtn.addEventListener("click", triggerDN);
  }
  
  // Set initial screen state
  refreshWithdrawalSection();
}

function refreshWithdrawalSection() {
  if (!state.currentUser) return;

  // 1. Populate Sub-PD Selector
  const billSubPDSelect = document.getElementById("bill-sub-pd");
  if (billSubPDSelect) {
    const previousSelected = billSubPDSelect.value;
    billSubPDSelect.innerHTML = '<option value="">-- Select Sub-PD --</option>';
    
    mockDatabase.subPDs.forEach(spd => {
      const parentPD = mockDatabase.parentPDs.find(p => p.number === spd.parentPD);
      if (!parentPD) return;
      
      const isTreasuryMatch = state.currentUser.role === "Treasury Officer" || parentPD.treasuryCode === state.currentUser.mappedTreasury;
      if (!isTreasuryMatch) return;
      
      const hasOperatorAccess = state.currentUser.role !== "PD Operator" || state.currentUser.mappedSubPDs.includes(spd.code);
      if (!hasOperatorAccess) return;
      
      const option = document.createElement("option");
      option.value = spd.code;
      option.textContent = `${spd.name} (${spd.code})`;
      billSubPDSelect.appendChild(option);
    });
    
    if (previousSelected && Array.from(billSubPDSelect.options).some(o => o.value === previousSelected)) {
      billSubPDSelect.value = previousSelected;
    } else {
      billSubPDSelect.value = "";
      handleSubPDSelectionChange();
    }
  }

  // 2. Set Treasury Metadata Title
  const treasuryMeta = document.getElementById("treasury-ledger-meta");
  if (treasuryMeta) {
    const trName = mockDatabase.treasuries.find(t => t.code === state.currentUser.mappedTreasury)?.name || "Capital Treasury (TR-101)";
    treasuryMeta.textContent = `Mapped Treasury: ${trName}`;
  }

  // 3. Render Bills Workflow Table
  renderBillsTable();

  // 4. Render Treasury Ledger Table
  renderTreasuryLedgerTable();
}

function handleSubPDSelectionChange() {
  const select = document.getElementById("bill-sub-pd");
  const emptyCard = document.getElementById("subpd-detail-empty");
  const contentCard = document.getElementById("subpd-detail-content");
  const limitsBar = document.getElementById("spd-info-limits-bar");
  
  const billLimitInput = document.getElementById("bill-drawing-limit");
  const billNumberInput = document.getElementById("bill-number-display");
  const billAmountInput = document.getElementById("bill-amount");
  const errorSpan = document.getElementById("bill-amount-error");
  
  if (errorSpan) errorSpan.style.display = "none";
  
  if (!select || select.value === "") {
    if (emptyCard) emptyCard.style.display = "block";
    if (contentCard) contentCard.style.display = "none";
    if (limitsBar) limitsBar.style.display = "none";
    if (billLimitInput) billLimitInput.value = "";
    if (billNumberInput) billNumberInput.value = "";
    if (billAmountInput) billAmountInput.value = "";
    return;
  }
  
  const spdCode = select.value;
  const spd = mockDatabase.subPDs.find(s => s.code === spdCode);
  if (!spd) return;
  
  const parentPD = mockDatabase.parentPDs.find(p => p.number === spd.parentPD);
  const treasury = mockDatabase.treasuries.find(t => t.code === parentPD.treasuryCode);

  // Compute Drawing Limit, Utilized and Blocked Amounts
  const utilized = mockDatabase.utilizationLedger
    .filter(tx => tx.subPDCode === spdCode && tx.status === "Success")
    .reduce((sum, tx) => sum + tx.amount, 0);
    
  const blocked = mockDatabase.bills
    .filter(b => b.subPDCode === spdCode && ["Created", "Pending", "Approved", "Undisbursed"].includes(b.status))
    .reduce((sum, b) => sum + b.amount, 0);
    
  // Available drawing limit = Revised Limit - Utilized - Blocked
  const availableLimit = Math.max(0, spd.revisedLimit - utilized - blocked);

  // Update inputs
  if (billLimitInput) {
    billLimitInput.value = `₹ ${availableLimit.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }
  if (billNumberInput) {
    const nextNum = mockDatabase.bills.length + 1;
    billNumberInput.value = "BIL-2026-" + nextNum.toString().padStart(3, '0');
  }

  // Update Details card
  if (emptyCard) emptyCard.style.display = "none";
  if (contentCard) contentCard.style.display = "block";
  if (limitsBar) limitsBar.style.display = "block";
  
  document.getElementById("spd-info-name").textContent = spd.name;
  document.getElementById("spd-info-parent").textContent = spd.parentPD;
  document.getElementById("spd-info-parent-balance").textContent = parentPD ? `₹ ${parentPD.ledgerBalance.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : "-";
  document.getElementById("spd-info-treasury").textContent = treasury ? treasury.name : parentPD.treasuryCode;
  document.getElementById("spd-info-assigned").textContent = `₹ ${spd.assignedLimit.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  document.getElementById("spd-info-revised").textContent = `₹ ${spd.revisedLimit.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  // Update visual limits bar
  const utilizedPct = Math.min(100, (utilized / spd.revisedLimit) * 100);
  const blockedPct = Math.min(100 - utilizedPct, (blocked / spd.revisedLimit) * 100);
  
  const utilizedFill = document.getElementById("spd-bar-utilized-fill");
  const blockedFill = document.getElementById("spd-bar-blocked-fill");
  if (utilizedFill) utilizedFill.style.width = `${utilizedPct}%`;
  if (blockedFill) blockedFill.style.width = `${blockedPct}%`;
  
  document.getElementById("spd-bar-utilized").textContent = `₹ ${utilized.toLocaleString('en-IN')}`;
  document.getElementById("spd-bar-remaining").textContent = `₹ ${availableLimit.toLocaleString('en-IN')}`;
}

function handleCreateBill() {
  const select = document.getElementById("bill-sub-pd");
  const amountInput = document.getElementById("bill-amount");
  const errorSpan = document.getElementById("bill-amount-error");
  
  if (!select || !amountInput) return;
  
  const spdCode = select.value;
  const amount = parseFloat(amountInput.value);
  
  if (!spdCode) {
    alert("Please select a Sub-PD Account.");
    return;
  }
  
  if (isNaN(amount) || amount <= 0) {
    alert("Please enter a valid withdrawal amount greater than zero.");
    return;
  }
  
  const spd = mockDatabase.subPDs.find(s => s.code === spdCode);
  if (!spd) return;
  
  // Calculate current available drawing limit
  const utilized = mockDatabase.utilizationLedger
    .filter(tx => tx.subPDCode === spdCode && tx.status === "Success")
    .reduce((sum, tx) => sum + tx.amount, 0);
    
  const blocked = mockDatabase.bills
    .filter(b => b.subPDCode === spdCode && ["Created", "Pending", "Approved", "Undisbursed"].includes(b.status))
    .reduce((sum, b) => sum + b.amount, 0);
    
  const availableLimit = Math.max(0, spd.revisedLimit - utilized - blocked);
  
  if (amount > availableLimit) {
    if (errorSpan) {
      errorSpan.textContent = `❌ Amount exceeds available drawing limit of ₹ ${availableLimit.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;
      errorSpan.style.display = "block";
    }
    return;
  }
  
  if (errorSpan) errorSpan.style.display = "none";
  
  const billNumber = document.getElementById("bill-number-display").value || `BIL-2026-${Date.now().toString().slice(-4)}`;
  
  // Create Bill Object
  const newBill = {
    billNumber: billNumber,
    subPDCode: spdCode,
    amount: amount,
    status: "Created",
    workflowStage: "Initiated by Operator",
    initiationDate: new Date().toISOString().slice(0, 10),
    pendingWith: "Drawing & Disbursing Officer (DDO)"
  };
  
  // Add to mock database
  mockDatabase.bills.push(newBill);
  
  // Log Audit Action
  logAuditAction(
    state.currentUser.name,
    state.currentUser.role,
    "Withdrawal Bill Initiated",
    `Created bill ${billNumber} for Sub-PD ${spdCode} for ₹${amount}. Drawing limit verified.`
  );
  
  // Reset Form
  amountInput.value = "";
  
  // Refresh section & Dashboard stats
  refreshWithdrawalSection();
  refreshDashboard();
  
  alert(`Bill ${billNumber} for ₹${amount.toLocaleString('en-IN')} has been successfully created. Available drawing limit remains unchanged until bank DN confirmation.`);
}

function renderBillsTable() {
  const tbody = document.getElementById("session-bills-table-body");
  if (!tbody) return;
  tbody.innerHTML = "";
  
  // Filter bills that belong to Sub-PDs accessible to the current user
  const parentPDNumbers = mockDatabase.parentPDs
    .filter(pd => state.currentUser.role === "Treasury Officer" || pd.treasuryCode === state.currentUser.mappedTreasury)
    .map(pd => pd.number);
    
  const accessibleSubPDs = mockDatabase.subPDs.filter(spd => {
    const belongsToParent = parentPDNumbers.includes(spd.parentPD);
    const hasOperatorAccess = state.currentUser.role !== "PD Operator" || state.currentUser.mappedSubPDs.includes(spd.code);
    return belongsToParent && hasOperatorAccess;
  }).map(spd => spd.code);
  
  // Get all bills and sort them (newest first)
  const filteredBills = mockDatabase.bills
    .filter(b => accessibleSubPDs.includes(b.subPDCode))
    .slice()
    .reverse(); // Latest first
    
  if (filteredBills.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7" style="text-align: center; color: var(--text-muted); padding: 20px;">No bills in process for this session.</td></tr>`;
    return;
  }
  
  filteredBills.forEach(bill => {
    let statusClass = "badge-secondary";
    if (bill.status === "Created") statusClass = "badge-info";
    else if (bill.status === "Pending" || bill.status === "Approved") statusClass = "badge-warning";
    else if (bill.status === "Success") statusClass = "badge-success";
    else if (bill.status === "Failed") statusClass = "badge-danger";
    
    // Determine action button based on workflow status
    let actionHtml = "";
    if (bill.status === "Created") {
      if (state.currentUser.role === "Treasury Officer") {
        actionHtml = `<span style="font-size:11px; color:var(--text-muted)">Awaiting DDO Approval</span>`;
      } else {
        actionHtml = `<button class="btn-xs btn-xs-primary" onclick="handleApproveBill('${bill.billNumber}')">Approve (DDO)</button>`;
      }
    } else if (bill.status === "Approved") {
      actionHtml = `<button class="btn-xs btn-xs-success" onclick="openBankSimulator('${bill.billNumber}')">Simulate Bank DN</button>`;
    } else if (bill.status === "Success") {
      actionHtml = `<span style="color:var(--success); font-weight:600; font-size:11px;">✔️ Settled</span>`;
    } else if (bill.status === "Failed") {
      actionHtml = `<span style="color:var(--danger); font-weight:600; font-size:11px;">❌ Failed</span>`;
    } else {
      // For any other mock status
      actionHtml = `<span style="font-size:11px; color:var(--text-muted)">${bill.workflowStage}</span>`;
    }
    
    const row = document.createElement("tr");
    row.innerHTML = `
      <td><strong>${bill.billNumber}</strong></td>
      <td>${bill.subPDCode}</td>
      <td style="text-align:right; font-weight:600;">₹ ${bill.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
      <td>${bill.initiationDate}</td>
      <td><span class="badge ${statusClass}">${bill.status}</span><br><span style="font-size:10px; color:var(--text-muted)">${bill.workflowStage}</span></td>
      <td><span style="font-family: monospace; font-size: 11px;">${bill.voucherNo || '-'}</span></td>
      <td>${actionHtml}</td>
    `;
    tbody.appendChild(row);
  });
}

function handleApproveBill(billNumber) {
  const bill = mockDatabase.bills.find(b => b.billNumber === billNumber);
  if (!bill) return;
  
  if (bill.status !== "Created") return;
  
  // Step 2: Approve bill. The drawing limit remains unchanged until bank DN.
  bill.status = "Approved";
  bill.workflowStage = "Approved (Pending Payment Transit)";
  bill.pendingWith = "SBI e-Gateway";
  
  // For accounting simulation: temporarily debit the Parent PD
  const spd = mockDatabase.subPDs.find(s => s.code === bill.subPDCode);
  const parentPD = mockDatabase.parentPDs.find(p => p.number === spd.parentPD);
  if (parentPD) {
    parentPD.ledgerBalance -= bill.amount;
  }
  
  // Log Audit Action
  logAuditAction(
    state.currentUser.name,
    state.currentUser.role,
    "Withdrawal Bill Approved",
    `Bill ${billNumber} approved. Forwarded to bank gateway. Parent PD ${parentPD.number} balance temporarily debited.`
  );
  
  // Refresh views
  refreshWithdrawalSection();
  refreshDashboard();
  
  alert(`Bill ${billNumber} approved by DDO. Sent to bank for payment execution. Parent PD balance temporarily debited by ₹${bill.amount.toLocaleString('en-IN')}. Drawing limit remains unchanged until bank DN is received.`);
}

function openBankSimulator(billNumber) {
  const bill = mockDatabase.bills.find(b => b.billNumber === billNumber);
  if (!bill) return;
  
  activeSimulatingBillNumber = billNumber;
  
  const panel = document.getElementById("bank-simulator-panel");
  const titleSpan = document.getElementById("simulator-selected-bill");
  
  if (panel) panel.style.display = "flex";
  if (titleSpan) titleSpan.textContent = `Bill: ${billNumber} (Amount: ₹${bill.amount.toLocaleString('en-IN')})`;
  
  // Reset outcome fields
  document.getElementById("sim-outcome").value = "Success";
  const reasonGroup = document.getElementById("sim-failure-reason-group");
  if (reasonGroup) reasonGroup.style.display = "none";
  document.getElementById("sim-failure-reason").value = "";
}

function cancelSimulator() {
  activeSimulatingBillNumber = null;
  const panel = document.getElementById("bank-simulator-panel");
  if (panel) panel.style.display = "none";
}

function triggerDN() {
  if (!activeSimulatingBillNumber) return;
  
  const billNumber = activeSimulatingBillNumber;
  const bill = mockDatabase.bills.find(b => b.billNumber === billNumber);
  if (!bill) return;
  
  const outcome = document.getElementById("sim-outcome").value;
  const failureReason = document.getElementById("sim-failure-reason").value.trim();
  
  if (outcome === "Failed" && failureReason === "") {
    alert("Please specify a failure reason (mandatory for failed transactions).");
    return;
  }
  
  const spd = mockDatabase.subPDs.find(s => s.code === bill.subPDCode);
  const parentPD = mockDatabase.parentPDs.find(p => p.number === spd.parentPD);
  
  if (outcome === "Success") {
    // Generate Voucher Number
    const voucherNo = "VOU-" + Math.floor(10000 + Math.random() * 90000);
    
    // Update Bill status and stage
    bill.status = "Success";
    bill.workflowStage = "Voucher Generated";
    bill.pendingWith = "None";
    bill.voucherNo = voucherNo;
    
    // Reduce Drawing Limit permanently by reducing revisedLimit
    spd.revisedLimit -= bill.amount;
    
    // Append to utilization ledger (success)
    mockDatabase.utilizationLedger.push({
      txId: "TX-" + Math.floor(100000 + Math.random() * 900000),
      subPDCode: bill.subPDCode,
      amount: bill.amount,
      status: "Success",
      type: "Withdrawal",
      date: new Date().toISOString().slice(0, 10),
      voucherNo: voucherNo
    });
    
    // Add central treasury accounting entry
    mockDatabase.treasuryLedger.unshift({
      voucherNo: voucherNo,
      billNo: billNumber,
      subPDCode: bill.subPDCode,
      parentPD: spd.parentPD,
      amount: bill.amount,
      status: "Success",
      details: "Debit Notification verified. Voucher generated. Sub-PD drawing limit reduced.",
      timestamp: new Date().toISOString().slice(0, 19).replace("T", " ")
    });
    
    // Log Audit
    logAuditAction(
      state.currentUser.name,
      state.currentUser.role,
      "Voucher Generated & Limit Reduced",
      `Bank DN received for bill ${billNumber}. Voucher ${voucherNo} generated. Sub-PD ${bill.subPDCode} drawing limit permanently reduced by ₹${bill.amount}.`
    );
    
    alert(`Success: Debit Notification (DN) verified. Voucher ${voucherNo} has been generated. Sub-PD drawing limit reduced by ₹${bill.amount.toLocaleString('en-IN')}.`);
    
  } else {
    // Transaction Failed
    bill.status = "Failed";
    bill.workflowStage = `Failed: ${failureReason}`;
    bill.pendingWith = "None";
    bill.failureReason = failureReason;
    
    // Drawing Limit is restored (freed from blocked bills calculation)
    // Credit back Parent PD Balance (reverse the transit debit)
    if (parentPD) {
      parentPD.ledgerBalance += bill.amount;
    }
    
    // Append to utilization ledger (failed)
    mockDatabase.utilizationLedger.push({
      txId: "TX-" + Math.floor(100000 + Math.random() * 900000),
      subPDCode: bill.subPDCode,
      amount: bill.amount,
      status: "Failed",
      type: "Withdrawal",
      date: new Date().toISOString().slice(0, 10),
      voucherNo: null,
      failureReason: failureReason
    });
    
    // Add central treasury accounting entry (Failed status)
    mockDatabase.treasuryLedger.unshift({
      voucherNo: "N/A",
      billNo: billNumber,
      subPDCode: bill.subPDCode,
      parentPD: spd.parentPD,
      amount: bill.amount,
      status: "Failed",
      details: `Failed: ${failureReason} (Drawing limit restored & Parent PD balance credited)`,
      timestamp: new Date().toISOString().slice(0, 19).replace("T", " ")
    });
    
    // Log Audit
    logAuditAction(
      state.currentUser.name,
      state.currentUser.role,
      "Transaction Failed & Limit Restored",
      `Bank DN received failed for bill ${billNumber}. Reason: ${failureReason}. Sub-PD limit restored & Parent PD credited.`
    );
    
    alert(`Transaction Failed: Debit Notification (DN) failed. Reason: ${failureReason}. Sub-PD Drawing Limit restored and ₹${bill.amount.toLocaleString('en-IN')} credited back to Parent PD ${parentPD.number}.`);
  }
  
  activeSimulatingBillNumber = null;
  const panel = document.getElementById("bank-simulator-panel");
  if (panel) panel.style.display = "none";
  
  // Refresh everything
  refreshWithdrawalSection();
  refreshDashboard();
}

function renderTreasuryLedgerTable() {
  const tbody = document.getElementById("treasury-ledger-table-body");
  if (!tbody) return;
  tbody.innerHTML = "";
  
  const mappedTreasuryCode = state.currentUser.mappedTreasury || "TR-101";
  
  const filteredEntries = mockDatabase.treasuryLedger.filter(entry => {
    const parentPD = mockDatabase.parentPDs.find(p => p.number === entry.parentPD);
    return !parentPD || parentPD.treasuryCode === mappedTreasuryCode;
  });
  
  if (filteredEntries.length === 0) {
    tbody.innerHTML = `<tr><td colspan="8" style="text-align: center; color: var(--text-muted); padding: 20px;">No accounting records posted to Treasury.</td></tr>`;
    return;
  }
  
  filteredEntries.forEach(entry => {
    let statusClass = "badge-secondary";
    if (entry.status === "Success") statusClass = "badge-success";
    else if (entry.status === "Failed") statusClass = "badge-danger";
    else if (entry.status === "Reversed") statusClass = "badge-warning";
    
    const row = document.createElement("tr");
    row.innerHTML = `
      <td><strong>${entry.voucherNo}</strong></td>
      <td>${entry.billNo}</td>
      <td>${entry.subPDCode}</td>
      <td><span style="font-size:11px; font-family: monospace;">${entry.parentPD}</span></td>
      <td style="text-align:right; font-weight:600;">₹ ${entry.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
      <td><span class="badge ${statusClass}">${entry.status}</span></td>
      <td style="font-size:12px;" title="${entry.details}">${entry.details}</td>
      <td style="font-size:11px; color: var(--text-muted);">${entry.timestamp}</td>
    `;
    tbody.appendChild(row);
  });
}

// Bind to window for inline onclick handlers
window.initWithdrawalSection = initWithrawalSection;
window.refreshWithdrawalSection = refreshWithdrawalSection;
window.handleSubPDSelectionChange = handleSubPDSelectionChange;
window.handleCreateBill = handleCreateBill;
window.handleApproveBill = handleApproveBill;
window.openBankSimulator = openBankSimulator;
window.cancelSimulator = cancelSimulator;
window.triggerDN = triggerDN;


// Mock database for IFMIS Deposit Account and Sub-PD Reports Dashboard
const mockDatabase = {
  // Configured roles and their mappings
  users: [
    {
      id: "admin_01",
      name: "Rajesh Kumar",
      role: "Deposit Admin",
      mappedTreasury: "TR-101",
      mappedParentPDs: ["PD/050/032026/23/1001", "PD/050/032026/23/1002"],
      mappedSubPDs: [] // Full access to child sub-PDs of mapped Parent PDs
    },
    {
      id: "operator_01",
      name: "Sanjay Singh",
      role: "PD Operator",
      mappedTreasury: "TR-101",
      mappedParentPDs: ["PD/050/032026/23/1001"],
      mappedSubPDs: ["SPD-9001", "SPD-9002"] // Restricted access to specific Sub-PDs
    },
    {
      id: "treasury_01",
      name: "Ananya Sharma",
      role: "Treasury Officer",
      mappedTreasury: "TR-101",
      mappedParentPDs: ["PD/050/032026/23/1001", "PD/050/032026/23/1002", "PD/050/032026/23/1003"], // Read-only across all PDs in TR-101
      mappedSubPDs: []
    }
  ],

  // Financial Years
  financialYears: ["2023-24", "2024-25", "2025-26"],

  // Treasuries Master
  treasuries: [
    { code: "TR-101", name: "Capital Treasury (TR-101)" },
    { code: "TR-102", name: "District Treasury, Indore (TR-102)" }
  ],

  // Parent PD Accounts Master - Capped under 10 Lakhs (1,000,000)
  parentPDs: [
    {
      number: "PD/050/032026/23/1001",
      name: "Directorate of Public Instruction (PD/050/032026/23/1001)",
      treasuryCode: "TR-101",
      ledgerBalance: 500000.00 // 5.00 Lakhs
    },
    {
      number: "PD/050/032026/23/1002",
      name: "Department of Tribal Welfare (PD/050/032026/23/1002)",
      treasuryCode: "TR-101",
      ledgerBalance: 350000.00 // 3.50 Lakhs
    },
    {
      number: "PD/050/032026/23/1003",
      name: "State Disaster Management (PD/050/032026/23/1003)",
      treasuryCode: "TR-101",
      ledgerBalance: 900000.00 // 9.00 Lakhs
    },
    {
      number: "PD/050/032026/23/1004",
      name: "Department of Higher Education (PD/050/032026/23/1004)",
      treasuryCode: "TR-102",
      ledgerBalance: 400000.00 // 4.00 Lakhs
    }
  ],

  // Sub-PD Accounts Master and Limits
  subPDs: [
    {
      code: "SPD-9001",
      name: "Sub-PD Bhopal District (SPD-9001)",
      parentPD: "PD/050/032026/23/1001",
      level: "Level-1",
      assignedLimit: 150000.00,
      revisedLimit: 150000.00,
      effectiveDate: "2025-04-01"
    },
    {
      code: "SPD-9002",
      name: "Sub-PD Indore District (SPD-9002)",
      parentPD: "PD/050/032026/23/1001",
      level: "Level-1",
      assignedLimit: 100000.00,
      revisedLimit: 120000.00, // Revised limit
      effectiveDate: "2025-05-15"
    },
    {
      code: "SPD-9003",
      name: "Sub-PD Gwalior Block (SPD-9003)",
      parentPD: "PD/050/032026/23/1001",
      level: "Level-2",
      assignedLimit: 50000.00,
      revisedLimit: 40000.00, // Revised down
      effectiveDate: "2025-06-10"
    },
    {
      code: "SPD-9004",
      name: "Sub-PD Dhar Tribal Welfare (SPD-9004)",
      parentPD: "PD/050/032026/23/1002",
      level: "Level-1",
      assignedLimit: 120000.00,
      revisedLimit: 120000.00,
      effectiveDate: "2025-04-01"
    },
    {
      code: "SPD-9005",
      name: "Sub-PD Jhabua Tribal Welfare (SPD-9005)",
      parentPD: "PD/050/032026/23/1002",
      level: "Level-1",
      assignedLimit: 80000.00,
      revisedLimit: 80000.00,
      effectiveDate: "2025-04-01"
    },
    {
      code: "SPD-9006",
      name: "Sub-PD Alirajpur Center (SPD-9006)",
      parentPD: "PD/050/032026/23/1002",
      level: "Level-2",
      assignedLimit: 30000.00,
      revisedLimit: 35000.00, // Revised
      effectiveDate: "2025-07-01"
    },
    {
      code: "SPD-9007",
      name: "Sub-PD SDRF Capital (SPD-9007)",
      parentPD: "PD/050/032026/23/1003",
      level: "Level-1",
      assignedLimit: 400000.00,
      revisedLimit: 400000.00,
      effectiveDate: "2025-04-01"
    },
    {
      code: "SPD-9008",
      name: "Sub-PD Ujjain Higher Edu (SPD-9008)",
      parentPD: "PD/050/032026/23/1004",
      level: "Level-1",
      assignedLimit: 150000.00,
      revisedLimit: 150000.00,
      effectiveDate: "2025-04-01"
    }
  ],

  // Drawing Limit Modifications
  limitModifications: [
    {
      id: "MOD-2025-001",
      subPDCode: "SPD-9002",
      previousLimit: 100000.00,
      revisedLimit: 120000.00,
      modificationAmount: 20000.00,
      type: "Increase",
      modifiedBy: "Rajesh Kumar (Deposit Admin)",
      timestamp: "2025-05-15T11:30:00",
      reason: "Additional fund requirement for new school building infrastructure."
    },
    {
      id: "MOD-2025-002",
      subPDCode: "SPD-9003",
      previousLimit: 50000.00,
      revisedLimit: 40000.00,
      modificationAmount: 10000.00,
      type: "Decrease",
      modifiedBy: "Rajesh Kumar (Deposit Admin)",
      timestamp: "2025-06-10T14:45:00",
      reason: "Surrender of unutilized limit for redistribution to SPD Bhopal."
    },
    {
      id: "MOD-2025-003",
      subPDCode: "SPD-9006",
      previousLimit: 30000.00,
      revisedLimit: 35000.00,
      modificationAmount: 5000.00,
      type: "Increase",
      modifiedBy: "Rajesh Kumar (Deposit Admin)",
      timestamp: "2025-07-01T10:15:00",
      reason: "Supplementary grant allocation for tribal hostellers support."
    }
  ],

  // Transaction Ledger (Successful Fund Utilization & Treasury-posted vouchers)
  utilizationLedger: [
    // Sub-PD Bhopal (SPD-9001) - Limit: 150,000.00
    { txId: "TX-10001", subPDCode: "SPD-9001", amount: 25000.00, status: "Success", type: "Withdrawal", date: "2025-04-12", voucherNo: "VOU-5001" },
    { txId: "TX-10002", subPDCode: "SPD-9001", amount: 48000.00, status: "Success", type: "Withdrawal", date: "2025-05-02", voucherNo: "VOU-5002" },
    { txId: "TX-10003", subPDCode: "SPD-9001", amount: 12000.00, status: "Failed", type: "Withdrawal", date: "2025-05-18", voucherNo: null }, // FAILED - should exclude
    { txId: "TX-10004", subPDCode: "SPD-9001", amount: 3500.00, status: "Success", type: "Withdrawal", date: "2025-06-05", voucherNo: "VOU-5003" },
    { txId: "TX-10005", subPDCode: "SPD-9001", amount: 6000.00, status: "Reversed", type: "Withdrawal", date: "2025-06-20", voucherNo: "VOU-5004" }, // REVERSED - should exclude

    // Sub-PD Indore (SPD-9002) - Limit: 120,000.00 (Revised)
    { txId: "TX-10006", subPDCode: "SPD-9002", amount: 30000.00, status: "Success", type: "Withdrawal", date: "2025-04-20", voucherNo: "VOU-5005" },
    { txId: "TX-10007", subPDCode: "SPD-9002", amount: 45000.00, status: "Success", type: "Withdrawal", date: "2025-05-22", voucherNo: "VOU-5006" },
    { txId: "TX-10008", subPDCode: "SPD-9002", amount: 15000.00, status: "Success", type: "Withdrawal", date: "2025-06-18", voucherNo: "VOU-5007" },

    // Sub-PD Gwalior (SPD-9003) - Limit: 40,000.00 (Revised)
    { txId: "TX-10009", subPDCode: "SPD-9003", amount: 12000.00, status: "Success", type: "Withdrawal", date: "2025-04-18", voucherNo: "VOU-5008" },
    { txId: "TX-10010", subPDCode: "SPD-9003", amount: 8000.00, status: "Success", type: "Withdrawal", date: "2025-05-10", voucherNo: "VOU-5009" },

    // Sub-PD Dhar (SPD-9004) - Limit: 120,000.00
    { txId: "TX-10011", subPDCode: "SPD-9004", amount: 50000.00, status: "Success", type: "Withdrawal", date: "2025-04-25", voucherNo: "VOU-5010" },
    { txId: "TX-10012", subPDCode: "SPD-9004", amount: 20000.00, status: "Success", type: "Withdrawal", date: "2025-05-30", voucherNo: "VOU-5011" },

    // Sub-PD Jhabua (SPD-9005) - Limit: 80,000.00
    { txId: "TX-10013", subPDCode: "SPD-9005", amount: 35000.00, status: "Success", type: "Withdrawal", date: "2025-04-30", voucherNo: "VOU-5012" },

    // Sub-PD Alirajpur (SPD-9006) - Limit: 35,000.00
    { txId: "TX-10014", subPDCode: "SPD-9006", amount: 10000.00, status: "Success", type: "Withdrawal", date: "2025-07-02", voucherNo: "VOU-5013" }
  ],

  // Bills & Claims in workflow processing
  bills: [
    // Sub-PD Bhopal (SPD-9001)
    {
      billNumber: "BIL-2025-001",
      subPDCode: "SPD-9001",
      amount: 15000.00,
      status: "Pending",
      workflowStage: "Under Treasury Scrutiny",
      initiationDate: "2026-07-10", // 4 days ago from 2026-07-14
      pendingWith: "Treasury Auditor"
    },
    {
      billNumber: "BIL-2025-002",
      subPDCode: "SPD-9001",
      amount: 8000.00,
      status: "Created",
      workflowStage: "Draft",
      initiationDate: "2026-07-13", // 1 day ago
      pendingWith: "PD Operator"
    },
    {
      billNumber: "BIL-2025-003",
      subPDCode: "SPD-9001",
      amount: 12000.00,
      status: "Approved",
      workflowStage: "Pending E-Advice Generation",
      initiationDate: "2026-06-25", // 19 days ago (8-15 or 16-30 bucket)
      pendingWith: "Drawing & Disbursing Officer (DDO)"
    },

    // Sub-PD Indore (SPD-9002)
    {
      billNumber: "BIL-2025-004",
      subPDCode: "SPD-9002",
      amount: 6000.00,
      status: "Undisbursed",
      workflowStage: "E-Payment Initiated",
      initiationDate: "2026-07-04", // 10 days ago (8-15 bucket)
      pendingWith: "SBI e-Gateway"
    },
    {
      billNumber: "BIL-2025-005",
      subPDCode: "SPD-9002",
      amount: 4500.00,
      status: "Pending",
      workflowStage: "Pending DDO Approval",
      initiationDate: "2026-05-10", // 65 days ago (>30 bucket)
      pendingWith: "DDO Officer"
    },

    // Sub-PD Gwalior (SPD-9003)
    {
      billNumber: "BIL-2025-006",
      subPDCode: "SPD-9003",
      amount: 3000.00,
      status: "Pending",
      workflowStage: "Under Treasury Scrutiny",
      initiationDate: "2026-07-11", // 3 days ago (0-7 bucket)
      pendingWith: "Treasury Accountant"
    },

    // Sub-PD Dhar (SPD-9004)
    {
      billNumber: "BIL-2025-007",
      subPDCode: "SPD-9004",
      amount: 25000.00,
      status: "Approved",
      workflowStage: "Pending Payment Approval",
      initiationDate: "2026-06-12", // 32 days ago (>30 bucket)
      pendingWith: "Treasury Officer"
    },
    
    // Sub-PD Jhabua (SPD-9005)
    {
      billNumber: "BIL-2025-008",
      subPDCode: "SPD-9005",
      amount: 9000.00,
      status: "Created",
      workflowStage: "Draft",
      initiationDate: "2026-07-01", // 13 days ago (8-15 bucket)
      pendingWith: "PD Operator"
    }
  ]
};

// Export for module use or browser scope attachment
if (typeof module !== "undefined" && module.exports) {
  module.exports = mockDatabase;
} else {
  window.mockDatabase = mockDatabase;
}

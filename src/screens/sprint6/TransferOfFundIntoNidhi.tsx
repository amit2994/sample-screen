import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  ArrowRight,
  ArrowRightLeft,
  Bell,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileCheck2,
  FileText,
  Landmark,
  Layers,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  UserCheck,
  Wallet,
  X,
  XCircle,
  AlertCircle,
  Eye,
} from 'lucide-react';
import CommentLayer from '../../components/feedback/CommentLayer';
import './TransferOfFundIntoNidhi.css';

// ============================================================================
// TYPES & INTERFACES
// ============================================================================

export type WorkflowRole =
  | 'DDO_CREATOR'
  | 'DDO_VERIFIER'
  | 'DDO_APPROVER'
  | 'BCO_VERIFIER'
  | 'BCO_APPROVER'
  | 'ADMIN_VERIFIER'
  | 'ADMIN_APPROVER'
  | 'FD_VERIFIER'
  | 'FD_APPROVER';

export type WorkflowStatus =
  | 'PENDING_DDO_VERIFIER'
  | 'PENDING_DDO_APPROVER'
  | 'PENDING_BCO_VERIFIER'
  | 'PENDING_BCO_APPROVER'
  | 'PENDING_ADMIN_VERIFIER'
  | 'PENDING_ADMIN_APPROVER'
  | 'PENDING_FD_VERIFIER'
  | 'PENDING_FD_APPROVER'
  | 'TRANSFERRED'
  | 'RETURNED_TO_DDO'
  | 'REJECTED'
  | 'FAILED';

export type TransactionStatus = 'Pending' | 'Successful' | 'Failed';

export interface DDOMaster {
  ddoCode: string;
  ddoName: string;
  treasuryName: string;
  departments: { deptCode: string; deptName: string }[];
}

export interface NidhiFundMaster {
  nidhiHead: string;
  nidhiDescription: string;
  category: string;
  initialBalance: number;
}

export interface MappedHoAMaster {
  id: string;
  ddoCode: string;
  deptCode: string;
  hoaCode: string;
  hoaDescription: string;
  objectHead: string;
  mappingCategory: 'TYPE_1_TRANSFER_INTO_NIDHI' | 'TYPE_2_EXPENDITURE' | 'TYPE_3_RERECEIPT';
  nidhiHead: string;
  initialBalance: number;
  status: 'ACTIVE' | 'INACTIVE';
}

export interface AuditEntry {
  id: string;
  timestamp: string;
  actorRole: string;
  actorName: string;
  action: string;
  remarks: string;
}

export interface FundTransferRequest {
  id: string;
  ddoCode: string;
  ddoName: string;
  deptCode: string;
  deptName: string;
  hoaId: string;
  hoaCode: string;
  hoaDescription: string;
  nidhiHead: string;
  nidhiName: string;
  availableBalanceAtSubmission: number;
  transferAmount: number;
  transferDate: string; // DD-MM-YYYY
  remarks: string;
  sanctionOrderNo?: string;
  sanctionOrderDate?: string;
  transactionRefNo: string;
  transactionStatus: TransactionStatus;
  workflowStatus: WorkflowStatus;
  submittedBy: string;
  submittedAt: string;
  returnedFromRole?: string;
  returnReason?: string;
  rejectionReason?: string;
  auditTrail: AuditEntry[];
}

export interface WorkflowNotification {
  id: string;
  requestId: string;
  title: string;
  message: string;
  recipients: string[];
  severity: 'info' | 'warning' | 'danger' | 'success';
  timestamp: string;
  read: boolean;
}

// ============================================================================
// CONSTANTS & MOCK MASTERS
// ============================================================================

const ROLE_META: {
  role: WorkflowRole;
  label: string;
  shortLabel: string;
  stepNo: number;
  stepSubtitle: string;
  officerName: string;
  pendingStatus?: WorkflowStatus;
}[] = [
    {
      role: 'DDO_CREATOR',
      label: 'DDO Creator',
      shortLabel: 'DDO Creator',
      stepNo: 1,
      stepSubtitle: 'Create Request',
      officerName: 'Shri R. K. Verma (DDO Creator)',
    },
    {
      role: 'DDO_VERIFIER',
      label: 'DDO Verifier',
      shortLabel: 'DDO Verifier',
      stepNo: 2,
      stepSubtitle: 'Verify Details',
      officerName: 'Smt. Anita Deshmukh (DDO Verifier)',
      pendingStatus: 'PENDING_DDO_VERIFIER',
    },
    {
      role: 'DDO_APPROVER',
      label: 'DDO Approver',
      shortLabel: 'DDO Approver',
      stepNo: 3,
      stepSubtitle: 'Sanction Order',
      officerName: 'Shri S. P. Tiwari (DDO Approver)',
      pendingStatus: 'PENDING_DDO_APPROVER',
    },
    {
      role: 'BCO_VERIFIER',
      label: 'BCO Verifier',
      shortLabel: 'BCO Verifier',
      stepNo: 4,
      stepSubtitle: 'BCO Verification',
      officerName: 'Shri V. K. Joshi (BCO Verifier)',
      pendingStatus: 'PENDING_BCO_VERIFIER',
    },
    {
      role: 'BCO_APPROVER',
      label: 'BCO Approver',
      shortLabel: 'BCO Approver',
      stepNo: 5,
      stepSubtitle: 'BCO Approval',
      officerName: 'Dr. M. L. Patidar (BCO Approver)',
      pendingStatus: 'PENDING_BCO_APPROVER',
    },
    {
      role: 'ADMIN_VERIFIER',
      label: 'Admin Dept Verifier',
      shortLabel: 'Admin Verifier',
      stepNo: 6,
      stepSubtitle: 'Dept Verification',
      officerName: 'Shri P. N. Mishra (Admin Dept Verifier)',
      pendingStatus: 'PENDING_ADMIN_VERIFIER',
    },
    {
      role: 'ADMIN_APPROVER',
      label: 'Admin Dept Approver',
      shortLabel: 'Admin Approver',
      stepNo: 7,
      stepSubtitle: 'Dept Approval',
      officerName: 'Smt. Kavita Singh (Admin Dept Approver)',
      pendingStatus: 'PENDING_ADMIN_APPROVER',
    },
    {
      role: 'FD_VERIFIER',
      label: 'FD Verifier',
      shortLabel: 'FD Verifier',
      stepNo: 8,
      stepSubtitle: 'FD Verification',
      officerName: 'Shri A. K. Shrivastava (FD Verifier)',
      pendingStatus: 'PENDING_FD_VERIFIER',
    },
    {
      role: 'FD_APPROVER',
      label: 'FD Approver',
      shortLabel: 'FD Approver',
      stepNo: 9,
      stepSubtitle: 'Final Transfer',
      officerName: 'Shri R. S. Chauhan (FD Approver)',
      pendingStatus: 'PENDING_FD_APPROVER',
    },
  ];

const DDO_MASTERS: DDOMaster[] = [
  {
    ddoCode: 'DDO-500040',
    ddoName: 'District Agriculture & Relief Officer, Bhopal',
    treasuryName: 'Bhopal Main Treasury (TR-501)',
    departments: [
      { deptCode: '15', deptName: 'Agriculture & Disaster Relief Department' },
      { deptCode: '30', deptName: 'Forest & Wildlife Department' },
      { deptCode: '41', deptName: 'Mineral Resources Department' },
    ],
  },
  {
    ddoCode: 'DDO-400030',
    ddoName: 'Executive Engineer, PWD Infrastructure Division',
    treasuryName: 'Indore District Treasury (TR-502)',
    departments: [
      { deptCode: '22', deptName: 'Public Works Department (PWD)' },
      { deptCode: '68', deptName: 'Urban Administration & Development Department' },
    ],
  },
];

const NIDHI_MASTERS: NidhiFundMaster[] = [
  {
    nidhiHead: '8121-00-122-0001',
    nidhiDescription: 'State Disaster Response Fund (SDRF)',
    category: 'General & Other Reserve Funds',
    initialBalance: 45000000,
  },
  {
    nidhiHead: '8121-00-129-1401',
    nidhiDescription: 'Compensatory Afforestation Fund (CAMPA)',
    category: 'Compensatory Afforestation Fund',
    initialBalance: 62500000,
  },
  {
    nidhiHead: '8121-00-130-2018',
    nidhiDescription: 'State Disaster Mitigation Fund (SDMF)',
    category: 'Disaster Mitigation Fund',
    initialBalance: 28000000,
  },
  {
    nidhiHead: '8229-00-110-7667',
    nidhiDescription: 'Mineral Area Development Nidhi Fund',
    category: 'Development & Welfare Funds',
    initialBalance: 38400000,
  },
  {
    nidhiHead: '8235-00-200-5504',
    nidhiDescription: 'MP State Infrastructure Development Nidhi Fund',
    category: 'Special Infrastructure Fund',
    initialBalance: 91000000,
  },
];

// Includes both eligible (Type 1 + Object Head 73 + ACTIVE) and ineligible rows
// so the system explicitly enforces the eligibility rule!
const HOA_MASTER_LIST: MappedHoAMaster[] = [
  {
    id: 'HOA-01',
    ddoCode: 'DDO-500040',
    deptCode: '15',
    hoaCode: '2245-02-102-01-2018-73-01',
    hoaDescription: 'Flood Relief & Emergency Disaster Transfer to SDRF Reserve',
    objectHead: '73',
    mappingCategory: 'TYPE_1_TRANSFER_INTO_NIDHI',
    nidhiHead: '8121-00-122-0001',
    initialBalance: 12500000,
    status: 'ACTIVE',
  },
  {
    id: 'HOA-01B',
    ddoCode: 'DDO-500040',
    deptCode: '15',
    hoaCode: '2245-02-102-01-2024-73-03',
    hoaDescription: 'Cyclone & Crop Loss Relief Contribution to SDRF Reserve',
    objectHead: '73',
    mappingCategory: 'TYPE_1_TRANSFER_INTO_NIDHI',
    nidhiHead: '8121-00-122-0001',
    initialBalance: 5300000,
    status: 'ACTIVE',
  },
  {
    id: 'HOA-02',
    ddoCode: 'DDO-500040',
    deptCode: '15',
    hoaCode: '2245-02-101-01-2019-73-02',
    hoaDescription: 'Drought Mitigation & Contingency Transfer Contribution to SDMF',
    objectHead: '73',
    mappingCategory: 'TYPE_1_TRANSFER_INTO_NIDHI',
    nidhiHead: '8121-00-130-2018',
    initialBalance: 6400000,
    status: 'ACTIVE',
  },
  {
    id: 'HOA-03',
    ddoCode: 'DDO-500040',
    deptCode: '30',
    hoaCode: '2406-03-102-01-1401-73-01',
    hoaDescription: 'Forest Diversion Compensatory Levy Transfer to CAMPA Nidhi',
    objectHead: '73',
    mappingCategory: 'TYPE_1_TRANSFER_INTO_NIDHI',
    nidhiHead: '8121-00-129-1401',
    initialBalance: 18750000,
    status: 'ACTIVE',
  },
  {
    id: 'HOA-04',
    ddoCode: 'DDO-500040',
    deptCode: '41',
    hoaCode: '2853-02-102-01-7667-73-04',
    hoaDescription: 'Mining Area Royalty Contribution Transfer to Mineral Nidhi Fund',
    objectHead: '73',
    mappingCategory: 'TYPE_1_TRANSFER_INTO_NIDHI',
    nidhiHead: '8229-00-110-7667',
    initialBalance: 9200000,
    status: 'ACTIVE',
  },
  {
    id: 'HOA-05',
    ddoCode: 'DDO-400030',
    deptCode: '22',
    hoaCode: '5054-04-800-01-5504-73-01',
    hoaDescription: 'State Highway Cess Inter-Fund Transfer to Infrastructure Nidhi',
    objectHead: '73',
    mappingCategory: 'TYPE_1_TRANSFER_INTO_NIDHI',
    nidhiHead: '8235-00-200-5504',
    initialBalance: 24500000,
    status: 'ACTIVE',
  },
  {
    id: 'HOA-06',
    ddoCode: 'DDO-400030',
    deptCode: '68',
    hoaCode: '4217-01-800-01-5504-73-02',
    hoaDescription: 'Urban Development Infrastructure Reserve Contribution to Nidhi',
    objectHead: '73',
    mappingCategory: 'TYPE_1_TRANSFER_INTO_NIDHI',
    nidhiHead: '8235-00-200-5504',
    initialBalance: 8900000,
    status: 'ACTIVE',
  },
  // Non-eligible examples (filtered out by business rule: Object Head != 73 or Type 2/3)
  {
    id: 'HOA-INELIG-01',
    ddoCode: 'DDO-500040',
    deptCode: '15',
    hoaCode: '2245-02-102-01-2018-31-01',
    hoaDescription: 'Grants-in-Aid Relief (Object Head 31 - Not Eligible for Nidhi Deposit)',
    objectHead: '31',
    mappingCategory: 'TYPE_2_EXPENDITURE',
    nidhiHead: '8121-00-122-0001',
    initialBalance: 4500000,
    status: 'ACTIVE',
  },
  {
    id: 'HOA-INELIG-02',
    ddoCode: 'DDO-500040',
    deptCode: '30',
    hoaCode: '2406-03-102-01-1401-21-01',
    hoaDescription: 'Forestry Supplies Expenditure Charged to CAMPA (Type 2 Mapping)',
    objectHead: '21',
    mappingCategory: 'TYPE_2_EXPENDITURE',
    nidhiHead: '8121-00-129-1401',
    initialBalance: 3100000,
    status: 'ACTIVE',
  },
];

// ============================================================================
// HELPER UTILITIES
// ============================================================================

function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

function getTodayDDMMYYYY(): string {
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yyyy = now.getFullYear();
  return `${dd}-${mm}-${yyyy}`;
}

function getCurrentTimestamp(): string {
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yyyy = now.getFullYear();
  const time = now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
  return `${dd}-${mm}-${yyyy} ${time}`;
}

let sanctionSeq = 10420;
let txnSeq = 847300;
let auditSeq = 1000;
let notifSeq = 100;
let failedSeq = 100000;

function generateSanctionOrderNo(): string {
  sanctionSeq += 1;
  return `SO/DDO/2026-27/${String(sanctionSeq).padStart(5, '0')}`;
}

function generateTransactionRefNo(): string {
  txnSeq += 1;
  return `TXN-NIDHI-2026-${txnSeq}`;
}

function generateFailedRefNo(): string {
  failedSeq += 1;
  return `FAILED-${failedSeq}`;
}

function generateAuditId(): string {
  auditSeq += 1;
  return `aud-${auditSeq}`;
}

function generateNotifId(): string {
  notifSeq += 1;
  return `notif-${notifSeq}`;
}

function getStatusLabel(status: WorkflowStatus): string {
  const map: Record<WorkflowStatus, string> = {
    PENDING_DDO_VERIFIER: 'Pending DDO Verifier',
    PENDING_DDO_APPROVER: 'Pending DDO Approver',
    PENDING_BCO_VERIFIER: 'Pending BCO Verifier',
    PENDING_BCO_APPROVER: 'Pending BCO Approver',
    PENDING_ADMIN_VERIFIER: 'Pending Admin Dept Verifier',
    PENDING_ADMIN_APPROVER: 'Pending Admin Dept Approver',
    PENDING_FD_VERIFIER: 'Pending FD Verifier',
    PENDING_FD_APPROVER: 'Pending FD Approver',
    TRANSFERRED: 'Approved & Transferred',
    RETURNED_TO_DDO: 'Returned to DDO Creator',
    REJECTED: 'Rejected & Closed',
    FAILED: 'Transfer Failed',
  };
  return map[status];
}

function getStatusChipClass(status: WorkflowStatus): string {
  if (status === 'TRANSFERRED') return 'success';
  if (status === 'RETURNED_TO_DDO') return 'returned';
  if (status === 'REJECTED' || status === 'FAILED') return 'rejected';
  return 'pending';
}

// ============================================================================
// INITIAL MOCK REQUESTS
// ============================================================================

const INITIAL_REQUESTS: FundTransferRequest[] = [
  {
    id: 'NTR-2026-0101',
    ddoCode: 'DDO-500040',
    ddoName: 'District Agriculture & Relief Officer, Bhopal',
    deptCode: '15',
    deptName: 'Agriculture & Disaster Relief Department',
    hoaId: 'HOA-01',
    hoaCode: '2245-02-102-01-2018-73-01',
    hoaDescription: 'Flood Relief & Emergency Disaster Transfer to SDRF Reserve',
    nidhiHead: '8121-00-122-0001',
    nidhiName: 'State Disaster Response Fund (SDRF)',
    availableBalanceAtSubmission: 12500000,
    transferAmount: 1500000,
    transferDate: '09-12-2026',
    remarks: 'Q3 state disaster response corpus transfer from Dept 15 under Object Head 73.',
    transactionRefNo: 'Pending Final FD Approval',
    transactionStatus: 'Pending',
    workflowStatus: 'PENDING_DDO_VERIFIER',
    submittedBy: 'Shri R. K. Verma (DDO Creator)',
    submittedAt: '09-12-2026 10:15 AM',
    auditTrail: [
      {
        id: 'aud-101-1',
        timestamp: '09-12-2026 10:15 AM',
        actorRole: 'DDO Creator',
        actorName: 'Shri R. K. Verma',
        action: 'Request Initiated & Submitted',
        remarks: 'Q3 state disaster response corpus transfer from Dept 15 under Object Head 73.',
      },
    ],
  },
  {
    id: 'NTR-2026-0102',
    ddoCode: 'DDO-500040',
    ddoName: 'District Agriculture & Relief Officer, Bhopal',
    deptCode: '30',
    deptName: 'Forest & Wildlife Department',
    hoaId: 'HOA-03',
    hoaCode: '2406-03-102-01-1401-73-01',
    hoaDescription: 'Forest Diversion Compensatory Levy Transfer to CAMPA Nidhi',
    nidhiHead: '8121-00-129-1401',
    nidhiName: 'Compensatory Afforestation Fund (CAMPA)',
    availableBalanceAtSubmission: 18750000,
    transferAmount: 2250000,
    transferDate: '08-12-2026',
    remarks: 'Compensatory afforestation levy deposit into CAMPA Nidhi account.',
    transactionRefNo: 'Pending Final FD Approval',
    transactionStatus: 'Pending',
    workflowStatus: 'PENDING_DDO_APPROVER',
    submittedBy: 'Shri R. K. Verma (DDO Creator)',
    submittedAt: '08-12-2026 02:40 PM',
    auditTrail: [
      {
        id: 'aud-102-1',
        timestamp: '08-12-2026 02:40 PM',
        actorRole: 'DDO Creator',
        actorName: 'Shri R. K. Verma',
        action: 'Request Initiated & Submitted',
        remarks: 'Compensatory afforestation levy deposit into CAMPA Nidhi account.',
      },
      {
        id: 'aud-102-2',
        timestamp: '08-12-2026 04:10 PM',
        actorRole: 'DDO Verifier',
        actorName: 'Smt. Anita Deshmukh',
        action: 'Verified & Forwarded to DDO Approver',
        remarks: 'HoA mapping (Type 1, Object Head 73) and available balance verified.',
      },
    ],
  },
  {
    id: 'NTR-2026-0103',
    ddoCode: 'DDO-500040',
    ddoName: 'District Agriculture & Relief Officer, Bhopal',
    deptCode: '41',
    deptName: 'Mineral Resources Department',
    hoaId: 'HOA-04',
    hoaCode: '2853-02-102-01-7667-73-04',
    hoaDescription: 'Mining Area Royalty Contribution Transfer to Mineral Nidhi Fund',
    nidhiHead: '8229-00-110-7667',
    nidhiName: 'Mineral Area Development Nidhi Fund',
    availableBalanceAtSubmission: 9200000,
    transferAmount: 1800000,
    transferDate: '07-12-2026',
    remarks: 'District mineral royalty transfer for community asset restoration fund.',
    sanctionOrderNo: 'SO/DDO/2026-27/00891',
    sanctionOrderDate: '07-12-2026',
    transactionRefNo: 'Pending Final FD Approval',
    transactionStatus: 'Pending',
    workflowStatus: 'PENDING_FD_APPROVER',
    submittedBy: 'Shri R. K. Verma (DDO Creator)',
    submittedAt: '07-12-2026 09:50 AM',
    auditTrail: [
      {
        id: 'aud-103-1',
        timestamp: '07-12-2026 09:50 AM',
        actorRole: 'DDO Creator',
        actorName: 'Shri R. K. Verma',
        action: 'Request Initiated',
        remarks: 'District mineral royalty transfer for community asset restoration fund.',
      },
      {
        id: 'aud-103-2',
        timestamp: '07-12-2026 10:30 AM',
        actorRole: 'DDO Verifier',
        actorName: 'Smt. Anita Deshmukh',
        action: 'Verified & Forwarded to DDO Approver',
        remarks: 'Verified Dept 41 & balance availability.',
      },
      {
        id: 'aud-103-3',
        timestamp: '07-12-2026 11:45 AM',
        actorRole: 'DDO Approver',
        actorName: 'Shri S. P. Tiwari',
        action: 'Approved & Sanction Order Generated (SO/DDO/2026-27/00891)',
        remarks: 'Sanction accorded for transfer into Mineral Area Development Nidhi.',
      },
      {
        id: 'aud-103-4',
        timestamp: '07-12-2026 01:15 PM',
        actorRole: 'BCO Verifier',
        actorName: 'Shri V. K. Joshi',
        action: 'Verified & Forwarded to BCO Approver',
        remarks: 'Budget allotment ceiling checked.',
      },
      {
        id: 'aud-103-5',
        timestamp: '07-12-2026 03:05 PM',
        actorRole: 'BCO Approver',
        actorName: 'Dr. M. L. Patidar',
        action: 'Approved & Forwarded to Admin Dept Verifier',
        remarks: 'BCO concurrence granted.',
      },
      {
        id: 'aud-103-6',
        timestamp: '08-12-2026 11:00 AM',
        actorRole: 'Admin Dept Verifier',
        actorName: 'Shri P. N. Mishra',
        action: 'Verified & Forwarded to Admin Dept Approver',
        remarks: 'Departmental scheme alignment confirmed.',
      },
      {
        id: 'aud-103-7',
        timestamp: '08-12-2026 02:20 PM',
        actorRole: 'Admin Dept Approver',
        actorName: 'Smt. Kavita Singh',
        action: 'Approved & Forwarded to FD Verifier',
        remarks: 'Admin Dept approval accorded.',
      },
      {
        id: 'aud-103-8',
        timestamp: '09-12-2026 09:40 AM',
        actorRole: 'FD Verifier',
        actorName: 'Shri A. K. Shrivastava',
        action: 'Verified & Forwarded to FD Approver',
        remarks: 'Finance Department treasury scrutiny completed.',
      },
    ],
  },
  {
    id: 'NTR-2026-0100',
    ddoCode: 'DDO-500040',
    ddoName: 'District Agriculture & Relief Officer, Bhopal',
    deptCode: '15',
    deptName: 'Agriculture & Disaster Relief Department',
    hoaId: 'HOA-02',
    hoaCode: '2245-02-101-01-2019-73-02',
    hoaDescription: 'Drought Mitigation & Contingency Transfer Contribution to SDMF',
    nidhiHead: '8121-00-130-2018',
    nidhiName: 'State Disaster Mitigation Fund (SDMF)',
    availableBalanceAtSubmission: 7400000,
    transferAmount: 1000000,
    transferDate: '04-12-2026',
    remarks: 'Annual mitigation reserve deposit for FY 2026-27.',
    sanctionOrderNo: 'SO/DDO/2026-27/00845',
    sanctionOrderDate: '04-12-2026',
    transactionRefNo: 'TXN-NIDHI-2026-847291',
    transactionStatus: 'Successful',
    workflowStatus: 'TRANSFERRED',
    submittedBy: 'Shri R. K. Verma (DDO Creator)',
    submittedAt: '04-12-2026 11:00 AM',
    auditTrail: [
      {
        id: 'aud-100-1',
        timestamp: '04-12-2026 11:00 AM',
        actorRole: 'DDO Creator',
        actorName: 'Shri R. K. Verma',
        action: 'Request Initiated & Submitted',
        remarks: 'Annual mitigation reserve deposit for FY 2026-27.',
      },
      {
        id: 'aud-100-2',
        timestamp: '04-12-2026 05:30 PM',
        actorRole: 'FD Approver',
        actorName: 'Shri R. S. Chauhan',
        action: 'Final Approval & Fund Transfer Executed (TXN-NIDHI-2026-847291)',
        remarks: 'HoA debited ₹10,00,000.00 and SDMF Nidhi credited.',
      },
    ],
  },
];

// ============================================================================
// MAIN COMPONENT
// ============================================================================

export default function TransferOfFundIntoNidhi() {
  // Active Role
  const [activeRole, setActiveRole] = useState<WorkflowRole>('DDO_CREATOR');
  const [isRoleBarExpanded, setIsRoleBarExpanded] = useState<boolean>(true);

  // Logged-in DDO Profile (Auto-populated from DDO Master)
  const [selectedDdoCode, setSelectedDdoCode] = useState<string>('DDO-500040');
  const activeDdo = useMemo(
    () => DDO_MASTERS.find((d) => d.ddoCode === selectedDdoCode) || DDO_MASTERS[0],
    [selectedDdoCode]
  );

  // Live HoA & Nidhi Balances (updated dynamically in Step 11)
  const [hoaBalances, setHoaBalances] = useState<Record<string, number>>(() => {
    const map: Record<string, number> = {};
    HOA_MASTER_LIST.forEach((h) => {
      map[h.id] = h.initialBalance;
    });
    return map;
  });

  const [nidhiBalances, setNidhiBalances] = useState<Record<string, number>>(() => {
    const map: Record<string, number> = {};
    NIDHI_MASTERS.forEach((n) => {
      map[n.nidhiHead] = n.initialBalance;
    });
    return map;
  });

  // Requests & Notifications
  const [requests, setRequests] = useState<FundTransferRequest[]>(INITIAL_REQUESTS);
  const [notifications, setNotifications] = useState<WorkflowNotification[]>([
    {
      id: 'notif-init-1',
      requestId: 'NTR-2026-0100',
      title: 'Fund Transfer Completed',
      message:
        'FD Approver executed transfer of ₹10,00,000.00 to SDMF (8121-00-130-2018). Txn Ref: TXN-NIDHI-2026-847291.',
      recipients: ['DDO Creator', 'DDO Verifier', 'DDO Approver', 'BCO', 'Admin Dept', 'FD'],
      severity: 'success',
      timestamp: '04-12-2026 05:30 PM',
      read: true,
    },
  ]);

  // Creator Form State
  const [selectedDeptCode, setSelectedDeptCode] = useState<string>('15');
  const [selectedNidhiHead, setSelectedNidhiHead] = useState<string>('');
  const [selectedHoaId, setSelectedHoaId] = useState<string>('');
  const [hoaDropdownOpen, setHoaDropdownOpen] = useState<boolean>(false);
  const [hoaSearchQuery, setHoaSearchQuery] = useState<string>('');
  const [transferAmountInput, setTransferAmountInput] = useState<string>('');
  const [remarksInput, setRemarksInput] = useState<string>('');
  const [editingReturnedReqId, setEditingReturnedReqId] = useState<string | null>(null);
  const [formSubmitAttempted, setFormSubmitAttempted] = useState<boolean>(false);

  // Reviewer Queue Selection & Remarks
  const [selectedReqId, setSelectedReqId] = useState<string | null>(null);
  const [reviewRemarks, setReviewRemarks] = useState<string>('');

  // Modals & Toasts
  const [sanctionModalReq, setSanctionModalReq] = useState<FundTransferRequest | null>(null);
  const [detailModalReq, setDetailModalReq] = useState<FundTransferRequest | null>(null);
  const [showNotifModal, setShowNotifModal] = useState<boolean>(false);
  const [toast, setToast] = useState<{ type: 'success' | 'warning' | 'error'; message: string } | null>(null);

  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setHoaDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const showToast = (type: 'success' | 'warning' | 'error', message: string) => {
    setToast({ type, message });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 4500);
  };

  // Eligible HoAs strictly enforcing:
  // 1) Mapped to selected DDO
  // 2) Active mapping under Type 1 ("Transfer Funds into Nidhi")
  // 3) Object Head === '73'
  const allEligibleHoasForDdo = useMemo(() => {
    return HOA_MASTER_LIST.filter(
      (h) =>
        h.ddoCode === activeDdo.ddoCode &&
        h.mappingCategory === 'TYPE_1_TRANSFER_INTO_NIDHI' &&
        h.objectHead === '73' &&
        h.status === 'ACTIVE'
    );
  }, [activeDdo.ddoCode]);

  const activeDepartment = useMemo(
    () => activeDdo.departments.find((d) => d.deptCode === selectedDeptCode) || null,
    [activeDdo.departments, selectedDeptCode]
  );

  // Eligible Nidhi Funds available for the selected DDO & 2-digit Department
  const availableNidhisForDept = useMemo(() => {
    const eligibleNidhiHeads = new Set(
      allEligibleHoasForDdo
        .filter((h) => !selectedDeptCode || h.deptCode === selectedDeptCode)
        .map((h) => h.nidhiHead)
    );
    return NIDHI_MASTERS.filter((n) => eligibleNidhiHeads.has(n.nidhiHead));
  }, [allEligibleHoasForDdo, selectedDeptCode]);

  // Eligible HoAs filtered by selected Nidhi & Department for the searchable HoA dropdown
  const filteredHoasForDropdown = useMemo(() => {
    if (!selectedNidhiHead) return [];
    const q = hoaSearchQuery.trim().toLowerCase();
    return allEligibleHoasForDdo.filter((h) => {
      const nidhiOk = h.nidhiHead === selectedNidhiHead;
      const deptOk = !selectedDeptCode || h.deptCode === selectedDeptCode;
      const searchOk =
        !q ||
        h.hoaCode.toLowerCase().includes(q) ||
        h.hoaDescription.toLowerCase().includes(q);
      return nidhiOk && deptOk && searchOk;
    });
  }, [allEligibleHoasForDdo, selectedNidhiHead, selectedDeptCode, hoaSearchQuery]);

  const selectedHoa = useMemo(
    () => HOA_MASTER_LIST.find((h) => h.id === selectedHoaId) || null,
    [selectedHoaId]
  );

  const selectedNidhi = useMemo(
    () => NIDHI_MASTERS.find((n) => n.nidhiHead === selectedNidhiHead) || null,
    [selectedNidhiHead]
  );

  const availableHoaBalance = selectedHoa ? hoaBalances[selectedHoa.id] ?? 0 : 0;

  // Validation for Transfer Amount
  const parsedAmount = parseFloat(transferAmountInput);
  const amountValidationError = useMemo(() => {
    if (!transferAmountInput.trim()) {
      return formSubmitAttempted ? 'Transfer Amount is mandatory.' : '';
    }
    if (Number.isNaN(parsedAmount) || parsedAmount <= 0) {
      return 'Transfer Amount must be greater than zero.';
    }
    if (selectedHoa && parsedAmount > availableHoaBalance) {
      return `Transfer Amount cannot exceed Available HoA Balance (${formatINR(availableHoaBalance)}).`;
    }
    return '';
  }, [transferAmountInput, parsedAmount, selectedHoa, availableHoaBalance, formSubmitAttempted]);

  // Switch 2-digit Department safely
  const handleDeptChange = (newDeptCode: string) => {
    setSelectedDeptCode(newDeptCode);
    setSelectedNidhiHead('');
    setSelectedHoaId('');
    setHoaDropdownOpen(false);
  };

  // Select Nidhi first from dropdown
  const handleNidhiSelectChange = (newNidhiHead: string) => {
    setSelectedNidhiHead(newNidhiHead);
    setSelectedHoaId('');
    setHoaDropdownOpen(false);
    setHoaSearchQuery('');
  };

  // Select HoA from searchable dropdown
  const handleSelectHoa = (hoa: MappedHoAMaster) => {
    setSelectedHoaId(hoa.id);
    setSelectedDeptCode(hoa.deptCode);
    setSelectedNidhiHead(hoa.nidhiHead);
    setHoaDropdownOpen(false);
    setHoaSearchQuery('');
  };

  // Load returned request for correction by DDO Creator
  const handleLoadReturnedForEdit = (req: FundTransferRequest) => {
    setSelectedDdoCode(req.ddoCode);
    setSelectedDeptCode(req.deptCode);
    setSelectedNidhiHead(req.nidhiHead);
    setSelectedHoaId(req.hoaId);
    setTransferAmountInput(String(req.transferAmount));
    setRemarksInput(req.remarks);
    setEditingReturnedReqId(req.id);
    setFormSubmitAttempted(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Submit New or Resubmitted Request (DDO Creator)
  const handleCreatorSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormSubmitAttempted(true);

    if (!selectedDeptCode || !activeDepartment) {
      showToast('error', 'Please select a valid 2-digit Department associated with the DDO.');
      return;
    }
    if (!selectedNidhi) {
      showToast('error', 'Please select a Nidhi Head & Description from the dropdown first.');
      return;
    }
    if (!selectedHoa) {
      showToast('error', 'Please select an eligible HoA (Object Head 73, Type 1 Nidhi Mapping).');
      return;
    }
    if (Number.isNaN(parsedAmount) || parsedAmount <= 0) {
      showToast('error', 'Transfer Amount must be greater than zero.');
      return;
    }
    if (parsedAmount > availableHoaBalance) {
      showToast('error', 'Entered Transfer Amount exceeds Available HoA Balance.');
      return;
    }
    if (remarksInput.length > 500) {
      showToast('error', 'Remarks cannot exceed 500 characters.');
      return;
    }

    const nowTs = getCurrentTimestamp();
    const todayDate = getTodayDDMMYYYY();

    if (editingReturnedReqId) {
      setRequests((prev) =>
        prev.map((r) => {
          if (r.id !== editingReturnedReqId) return r;
          return {
            ...r,
            deptCode: activeDepartment.deptCode,
            deptName: activeDepartment.deptName,
            hoaId: selectedHoa.id,
            hoaCode: selectedHoa.hoaCode,
            hoaDescription: selectedHoa.hoaDescription,
            nidhiHead: selectedNidhi.nidhiHead,
            nidhiName: selectedNidhi.nidhiDescription,
            availableBalanceAtSubmission: availableHoaBalance,
            transferAmount: parsedAmount,
            transferDate: todayDate,
            remarks: remarksInput.trim() || 'Resubmitted after corrections.',
            transactionStatus: 'Pending',
            workflowStatus: 'PENDING_DDO_VERIFIER',
            returnedFromRole: undefined,
            returnReason: undefined,
            auditTrail: [
              ...r.auditTrail,
              {
                id: generateAuditId(),
                timestamp: nowTs,
                actorRole: 'DDO Creator',
                actorName: 'Shri R. K. Verma',
                action: 'Corrected & Resubmitted to DDO Verifier',
                remarks: remarksInput.trim() || 'Resubmitted after corrections.',
              },
            ],
          };
        })
      );
      showToast('success', `Request ${editingReturnedReqId} resubmitted to DDO Verifier.`);
      setEditingReturnedReqId(null);
    } else {
      const nextNum = 104 + requests.length;
      const newId = `NTR-2026-0${nextNum}`;
      const newReq: FundTransferRequest = {
        id: newId,
        ddoCode: activeDdo.ddoCode,
        ddoName: activeDdo.ddoName,
        deptCode: activeDepartment.deptCode,
        deptName: activeDepartment.deptName,
        hoaId: selectedHoa.id,
        hoaCode: selectedHoa.hoaCode,
        hoaDescription: selectedHoa.hoaDescription,
        nidhiHead: selectedNidhi.nidhiHead,
        nidhiName: selectedNidhi.nidhiDescription,
        availableBalanceAtSubmission: availableHoaBalance,
        transferAmount: parsedAmount,
        transferDate: todayDate,
        remarks: remarksInput.trim() || 'Fund transfer initiated into mapped Nidhi Fund.',
        transactionRefNo: 'Pending Final FD Approval',
        transactionStatus: 'Pending',
        workflowStatus: 'PENDING_DDO_VERIFIER',
        submittedBy: 'Shri R. K. Verma (DDO Creator)',
        submittedAt: nowTs,
        auditTrail: [
          {
            id: generateAuditId(),
            timestamp: nowTs,
            actorRole: 'DDO Creator',
            actorName: 'Shri R. K. Verma',
            action: 'Request Initiated & Submitted to DDO Verifier',
            remarks: remarksInput.trim() || 'Fund transfer initiated into mapped Nidhi Fund.',
          },
        ],
      };

      setRequests((prev) => [newReq, ...prev]);
      showToast('success', `Nidhi Transfer Request ${newId} created and routed to DDO Verifier.`);
    }

    // Reset form inputs
    setTransferAmountInput('');
    setRemarksInput('');
    setFormSubmitAttempted(false);
  };

  // Dispatch notification to all workflow actors
  const pushNotification = (
    requestId: string,
    title: string,
    message: string,
    severity: WorkflowNotification['severity']
  ) => {
    const notif: WorkflowNotification = {
      id: generateNotifId(),
      requestId,
      title,
      message,
      recipients: [
        'DDO Creator',
        'DDO Verifier',
        'DDO Approver',
        'BCO Verifier',
        'BCO Approver',
        'Admin Dept Verifier',
        'Admin Dept Approver',
        'FD Verifier',
        'FD Approver',
      ],
      severity,
      timestamp: getCurrentTimestamp(),
      read: false,
    };
    setNotifications((prev) => [notif, ...prev]);
  };

  // Execute Verifier / Approver Workflow Decisions (Steps 3 through 11)
  const handleWorkflowDecision = (
    req: FundTransferRequest,
    decision: 'FORWARD_OR_APPROVE' | 'RETURN' | 'REJECT'
  ) => {
    const roleInfo = ROLE_META.find((r) => r.role === activeRole)!;
    const trimmedRemarks = reviewRemarks.trim();

    if ((decision === 'RETURN' || decision === 'REJECT') && !trimmedRemarks) {
      showToast('error', `Remarks are mandatory when ${decision === 'RETURN' ? 'returning' : 'rejecting'} a request.`);
      return;
    }

    const nowTs = getCurrentTimestamp();

    // RETURN -> Back to DDO Creator & notify all actors
    if (decision === 'RETURN') {
      setRequests((prev) =>
        prev.map((r) =>
          r.id !== req.id
            ? r
            : {
              ...r,
              workflowStatus: 'RETURNED_TO_DDO',
              returnedFromRole: roleInfo.label,
              returnReason: trimmedRemarks,
              auditTrail: [
                ...r.auditTrail,
                {
                  id: generateAuditId(),
                  timestamp: nowTs,
                  actorRole: roleInfo.label,
                  actorName: roleInfo.officerName,
                  action: 'Returned to DDO Creator for Corrections',
                  remarks: trimmedRemarks,
                },
              ],
            }
        )
      );
      pushNotification(
        req.id,
        `Request ${req.id} Returned by ${roleInfo.label}`,
        `${roleInfo.label} returned request ${req.id} (${formatINR(req.transferAmount)}) to DDO Creator. Reason: "${trimmedRemarks}". All workflow actors notified.`,
        'warning'
      );
      showToast('warning', `Request ${req.id} returned to DDO Creator. All workflow actors notified.`);
      setReviewRemarks('');
      setSelectedReqId(null);
      return;
    }

    // REJECT -> Close request & notify all actors
    if (decision === 'REJECT') {
      setRequests((prev) =>
        prev.map((r) =>
          r.id !== req.id
            ? r
            : {
              ...r,
              workflowStatus: 'REJECTED',
              transactionStatus: 'Failed',
              rejectionReason: trimmedRemarks,
              auditTrail: [
                ...r.auditTrail,
                {
                  id: generateAuditId(),
                  timestamp: nowTs,
                  actorRole: roleInfo.label,
                  actorName: roleInfo.officerName,
                  action: 'Request Rejected & Closed',
                  remarks: trimmedRemarks,
                },
              ],
            }
        )
      );
      pushNotification(
        req.id,
        `Request ${req.id} Rejected by ${roleInfo.label}`,
        `${roleInfo.label} rejected and closed request ${req.id}. Reason: "${trimmedRemarks}". All workflow actors notified.`,
        'danger'
      );
      showToast('error', `Request ${req.id} rejected and closed. All workflow actors notified.`);
      setReviewRemarks('');
      setSelectedReqId(null);
      return;
    }

    // FORWARD / APPROVE transitions per role
    const defaultNote = trimmedRemarks || `Verified and cleared by ${roleInfo.label}.`;

    if (activeRole === 'DDO_VERIFIER') {
      updateRequestStage(req.id, 'PENDING_DDO_APPROVER', roleInfo, 'Verified & Forwarded to DDO Approver', defaultNote);
      showToast('success', `${req.id} forwarded to DDO Approver.`);
    } else if (activeRole === 'DDO_APPROVER') {
      const sanctionNo = generateSanctionOrderNo();
      const sanctionDate = getTodayDDMMYYYY();
      const updatedReq: FundTransferRequest = {
        ...req,
        sanctionOrderNo: sanctionNo,
        sanctionOrderDate: sanctionDate,
        workflowStatus: 'PENDING_BCO_VERIFIER',
        auditTrail: [
          ...req.auditTrail,
          {
            id: generateAuditId(),
            timestamp: nowTs,
            actorRole: roleInfo.label,
            actorName: roleInfo.officerName,
            action: `Approved & Sanction Order Generated (${sanctionNo})`,
            remarks: defaultNote,
          },
        ],
      };

      setRequests((prev) => prev.map((r) => (r.id === req.id ? updatedReq : r)));

      pushNotification(
        req.id,
        `Sanction Order Generated for ${req.id}`,
        `DDO Approver approved request ${req.id}, generated Sanction Order ${sanctionNo}, and forwarded to BCO Verifier.`,
        'info'
      );
      setSanctionModalReq(updatedReq);
      showToast('success', `Sanction Order ${sanctionNo} generated & forwarded to BCO Verifier.`);
    } else if (activeRole === 'BCO_VERIFIER') {
      updateRequestStage(req.id, 'PENDING_BCO_APPROVER', roleInfo, 'Verified & Forwarded to BCO Approver', defaultNote);
      showToast('success', `${req.id} forwarded to BCO Approver.`);
    } else if (activeRole === 'BCO_APPROVER') {
      updateRequestStage(req.id, 'PENDING_ADMIN_VERIFIER', roleInfo, 'Approved & Forwarded to Admin Dept Verifier', defaultNote);
      showToast('success', `${req.id} forwarded to Admin Department Verifier.`);
    } else if (activeRole === 'ADMIN_VERIFIER') {
      updateRequestStage(req.id, 'PENDING_ADMIN_APPROVER', roleInfo, 'Verified & Forwarded to Admin Dept Approver', defaultNote);
      showToast('success', `${req.id} forwarded to Admin Department Approver.`);
    } else if (activeRole === 'ADMIN_APPROVER') {
      updateRequestStage(req.id, 'PENDING_FD_VERIFIER', roleInfo, 'Approved & Forwarded to FD Verifier', defaultNote);
      showToast('success', `${req.id} forwarded to FD Verifier.`);
    } else if (activeRole === 'FD_VERIFIER') {
      updateRequestStage(req.id, 'PENDING_FD_APPROVER', roleInfo, 'Verified & Forwarded to FD Approver', defaultNote);
      showToast('success', `${req.id} forwarded to FD Approver for final sanction.`);
    } else if (activeRole === 'FD_APPROVER') {
      // STEP 10 & STEP 11: Final Approval + Fund Transfer Processing
      const currentLiveHoaBalance = hoaBalances[req.hoaId] ?? 0;

      if (currentLiveHoaBalance < req.transferAmount) {
        // Insufficient balance at execution time -> Failed transaction
        const failMsg = `Insufficient live HoA balance (${formatINR(currentLiveHoaBalance)}) at final transfer execution.`;
        setRequests((prev) =>
          prev.map((r) =>
            r.id !== req.id
              ? r
              : {
                ...r,
                workflowStatus: 'FAILED',
                transactionStatus: 'Failed',
                transactionRefNo: generateFailedRefNo(),
                auditTrail: [
                  ...r.auditTrail,
                  {
                    id: generateAuditId(),
                    timestamp: nowTs,
                    actorRole: roleInfo.label,
                    actorName: roleInfo.officerName,
                    action: 'Fund Transfer Failed',
                    remarks: failMsg,
                  },
                ],
              }
          )
        );
        pushNotification(req.id, `Transfer Failed for ${req.id}`, failMsg, 'danger');
        showToast('error', failMsg);
      } else {
        // Debit HoA & Credit Nidhi Fund
        const txnRef = generateTransactionRefNo();

        setHoaBalances((prev) => ({
          ...prev,
          [req.hoaId]: (prev[req.hoaId] ?? 0) - req.transferAmount,
        }));

        setNidhiBalances((prev) => ({
          ...prev,
          [req.nidhiHead]: (prev[req.nidhiHead] ?? 0) + req.transferAmount,
        }));

        setRequests((prev) =>
          prev.map((r) =>
            r.id !== req.id
              ? r
              : {
                ...r,
                workflowStatus: 'TRANSFERRED',
                transactionStatus: 'Successful',
                transactionRefNo: txnRef,
                auditTrail: [
                  ...r.auditTrail,
                  {
                    id: generateAuditId(),
                    timestamp: nowTs,
                    actorRole: roleInfo.label,
                    actorName: roleInfo.officerName,
                    action: `Final Approval & Fund Transfer Executed (${txnRef})`,
                    remarks: `${defaultNote} Debited ${formatINR(req.transferAmount)} from HoA ${req.hoaCode} and credited to Nidhi ${req.nidhiHead}.`,
                  },
                ],
              }
          )
        );

        pushNotification(
          req.id,
          `Fund Transfer Successful (${txnRef})`,
          `FD Approver granted final approval for ${req.id}. ${formatINR(req.transferAmount)} debited from HoA ${req.hoaCode} and credited to ${req.nidhiName}.`,
          'success'
        );
        showToast(
          'success',
          `Fund Transfer Successful! Txn Ref: ${txnRef}. HoA debited & Nidhi balance credited.`
        );
      }
    }

    setReviewRemarks('');
    setSelectedReqId(null);
  };

  const updateRequestStage = (
    reqId: string,
    nextStatus: WorkflowStatus,
    roleInfo: (typeof ROLE_META)[number],
    actionText: string,
    remarksText: string
  ) => {
    const nowTs = getCurrentTimestamp();
    setRequests((prev) =>
      prev.map((r) =>
        r.id !== reqId
          ? r
          : {
            ...r,
            workflowStatus: nextStatus,
            auditTrail: [
              ...r.auditTrail,
              {
                id: generateAuditId(),
                timestamp: nowTs,
                actorRole: roleInfo.label,
                actorName: roleInfo.officerName,
                action: actionText,
                remarks: remarksText,
              },
            ],
          }
      )
    );
  };

  // Pending queue for active verifier/approver role
  const activeRoleMeta = ROLE_META.find((r) => r.role === activeRole)!;
  const pendingQueueForRole = useMemo(() => {
    if (!activeRoleMeta.pendingStatus) return [];
    return requests.filter((r) => r.workflowStatus === activeRoleMeta.pendingStatus);
  }, [requests, activeRoleMeta]);

  const selectedReviewRequest = useMemo(
    () => pendingQueueForRole.find((r) => r.id === selectedReqId) || null,
    [pendingQueueForRole, selectedReqId]
  );

  // Returned requests for DDO Creator
  const returnedRequests = useMemo(
    () => requests.filter((r) => r.workflowStatus === 'RETURNED_TO_DDO'),
    [requests]
  );

  const unreadNotifCount = notifications.filter((n) => !n.read).length;

  return (
    <CommentLayer screenId="sprint6-story5-transfer-of-fund-into-nidhi" moduleName="deposit">
      <div className="nidhi-transfer-screen">
        {/* Toast Banner */}
        {toast && (
          <div className={`nt-toast ${toast.type}`}>
            {toast.type === 'success' && <CheckCircle2 size={18} />}
            {toast.type === 'warning' && <AlertCircle size={18} />}
            {toast.type === 'error' && <XCircle size={18} />}
            <span>{toast.message}</span>
          </div>
        )}

        {/* --- HEADER --- */}
        <div className="nt-header-card">
          <div className="nt-header-left">
            <div className="nt-breadcrumb-pill">
              <Layers size={13} />
              <span>IFMIS Next Gen • Deposit Module → Nidhi Transfer (Sprint 6)</span>
            </div>
            <h1 className="nt-title">
              <ArrowRightLeft size={26} color="#7C3AED" />
              <span>Transfer of Fund into Nidhi</span>
            </h1>

          </div>

          <div className="nt-header-right">
            <button
              type="button"
              className="nt-btn nt-btn-outline-purple"
              onClick={() => {
                setShowNotifModal(true);
                setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
              }}
            >
              <Bell size={16} />
              <span>Actor Notifications</span>
              {unreadNotifCount > 0 && <span className="nt-badge-count alert">{unreadNotifCount}</span>}
            </button>
          </div>
        </div>

        {/* --- 9-ACTOR ROLE SWITCHER (COLLAPSIBLE) --- */}
        <div className="nt-role-bar-card">
          <div className="nt-role-bar-top">
            <span className="nt-role-label">
              <UserCheck size={14} /> Active Workflow Actor Simulation ({activeRoleMeta.officerName})
              {!isRoleBarExpanded && (
                <span className="nt-status-chip info" style={{ textTransform: 'none', marginLeft: '6px' }}>
                  {activeRoleMeta.stepNo}. {activeRoleMeta.shortLabel}
                </span>
              )}
            </span>
            <div className="nt-stepper-header-right">
              <span style={{ fontSize: '12px', color: '#64748B', fontWeight: 500 }}>
                Switch roles to test Steps 1–11 end-to-end
              </span>
              <button
                type="button"
                className="nt-stepper-toggle-btn"
                onClick={() => setIsRoleBarExpanded((prev) => !prev)}
                aria-expanded={isRoleBarExpanded}
              >
                {isRoleBarExpanded ? (
                  <>
                    <ChevronUp size={14} /> Collapse
                  </>
                ) : (
                  <>
                    <ChevronDown size={14} /> Expand
                  </>
                )}
              </button>
            </div>
          </div>

          {isRoleBarExpanded && (
            <div className="nt-role-pills">
              {ROLE_META.map((meta) => {
                const count = meta.pendingStatus
                  ? requests.filter((r) => r.workflowStatus === meta.pendingStatus).length
                  : meta.role === 'DDO_CREATOR'
                    ? returnedRequests.length
                    : 0;
                return (
                  <button
                    key={meta.role}
                    type="button"
                    className={`nt-role-btn ${activeRole === meta.role ? 'active' : ''}`}
                    onClick={() => {
                      setActiveRole(meta.role);
                      setSelectedReqId(null);
                      setReviewRemarks('');
                    }}
                  >
                    <span>
                      {meta.stepNo}. {meta.shortLabel}
                    </span>
                    {count > 0 && (
                      <span
                        className={`nt-badge-count ${meta.role === 'DDO_CREATOR' || meta.role === 'FD_APPROVER' ? 'alert' : ''
                          }`}
                      >
                        {count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* ====================================================================
            WORKSPACE VIEW
            ==================================================================== */}
        <>
          {/* --------------------------------------------------------------
                DDO CREATOR VIEW (STEP 1 & STEP 2)
                -------------------------------------------------------------- */}
          {activeRole === 'DDO_CREATOR' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              {/* Returned Requests Alert */}
              {returnedRequests.length > 0 && (
                <div className="nt-returned-banner">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <RotateCcw size={18} />
                    <div>
                      <strong>
                        {returnedRequests.length} Request{returnedRequests.length > 1 ? 's' : ''} Returned for
                        Corrections:
                      </strong>{' '}
                      {returnedRequests.map((r) => `${r.id} (by ${r.returnedFromRole})`).join(', ')}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="nt-btn nt-btn-warning nt-btn-sm"
                    onClick={() => handleLoadReturnedForEdit(returnedRequests[0])}
                  >
                    Load {returnedRequests[0].id} for Correction
                  </button>
                </div>
              )}

              {editingReturnedReqId && (
                <div className="nt-rule-banner" style={{ borderLeftColor: '#D97706', background: '#FFFBEB', color: '#92400E' }}>
                  <AlertCircle size={18} />
                  <div style={{ flex: 1 }}>
                    <strong>Editing Returned Request: {editingReturnedReqId}</strong> — Update transfer details and
                    resubmit to DDO Verifier.
                  </div>
                  <button
                    type="button"
                    className="nt-btn nt-btn-secondary nt-btn-sm"
                    onClick={() => {
                      setEditingReturnedReqId(null);
                      setTransferAmountInput('');
                      setRemarksInput('');
                    }}
                  >
                    Cancel Edit
                  </button>
                </div>
              )}

              <form onSubmit={handleCreatorSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                {/* CARD 1: DDO & DEPARTMENT DETAILS */}
                <div className="nt-card">
                  <div className="nt-card-header">
                    <div className="nt-card-header-title">
                      <Building2 size={17} />
                      <span>1. DDO &amp; Department Master Details</span>
                    </div>
                  </div>

                  <div className="nt-card-body">
                    <div className="nt-grid-3">
                      {/* Field 1: DDO Code */}
                      <div className="nt-field">
                        <label className="nt-label">
                          <span>
                            DDO Code <span className="req">*</span>
                          </span>
                          <span className="nt-label-meta">Auto-populated</span>
                        </label>
                        <input type="text" className="nt-input read-only nt-mono" value={activeDdo.ddoCode} readOnly />
                      </div>

                      {/* Field 2: DDO Name */}
                      <div className="nt-field">
                        <label className="nt-label">
                          <span>
                            DDO Name <span className="req">*</span>
                          </span>
                          <span className="nt-label-meta">Auto-populated</span>
                        </label>
                        <input type="text" className="nt-input read-only" value={activeDdo.ddoName} readOnly />
                      </div>

                      {/* Field 3: Department (2-digit code along with its name) */}
                      <div className="nt-field">
                        <label className="nt-label" htmlFor="nt-dept-select">
                          <span>
                            Department (2-Digit Code &amp; Name) <span className="req">*</span>
                          </span>
                        </label>
                        <select
                          id="nt-dept-select"
                          className="nt-select"
                          value={selectedDeptCode}
                          onChange={(e) => handleDeptChange(e.target.value)}
                        >
                          {activeDdo.departments.map((dept) => (
                            <option key={dept.deptCode} value={dept.deptCode}>
                              {dept.deptCode} — {dept.deptName}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>
                </div>

                {/* CARD 2: SELECT NIDHI FIRST, THEN MAPPED HoA & AUTO-FETCHED BALANCE */}
                <div className="nt-card">
                  <div className="nt-card-header">
                    <div className="nt-card-header-title">
                      <Landmark size={17} />
                      <span>2. Select Nidhi &amp; Source HoA Selection</span>
                    </div>
                  </div>

                  <div className="nt-card-body" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>


                    <div className="nt-grid-3">
                      {/* Step A: Select Nidhi First (Nidhi Head + Nidhi Description in same field) */}
                      <div className="nt-field span-3">
                        <label className="nt-label" htmlFor="nt-nidhi-select">
                          <span>
                            Select Nidhi (Nidhi Head &amp; Nidhi Description) <span className="req">*</span>
                          </span>
                          <span className="nt-label-meta">
                            {availableNidhisForDept.length} Mapped Nidhi{availableNidhisForDept.length !== 1 ? 's' : ''}
                          </span>
                        </label>
                        <select
                          id="nt-nidhi-select"
                          className="nt-select"
                          value={selectedNidhiHead}
                          onChange={(e) => handleNidhiSelectChange(e.target.value)}
                        >
                          <option value="">-- Select Nidhi (Nidhi Head — Nidhi Description) --</option>
                          {availableNidhisForDept.map((n) => (
                            <option key={n.nidhiHead} value={n.nidhiHead}>
                              {n.nidhiHead} — {n.nidhiDescription}
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* Step B: Select Source HoA (Searchable Dropdown) */}
                      <div className="nt-field span-2" ref={dropdownRef}>
                        <label className="nt-label">
                          <span>
                            HoA (Searchable Dropdown — Type 1 &amp; Object Head 73) <span className="req">*</span>
                          </span>
                          <span className="nt-label-meta">
                            {selectedNidhiHead
                              ? `${filteredHoasForDropdown.length} Eligible HoA${filteredHoasForDropdown.length !== 1 ? 's' : ''}`
                              : 'Select Nidhi first'}
                          </span>
                        </label>

                        <div className="nt-searchable-wrap">
                          <button
                            type="button"
                            disabled={!selectedNidhiHead}
                            className={`nt-searchable-trigger ${hoaDropdownOpen ? 'open' : ''}`}
                            style={!selectedNidhiHead ? { backgroundColor: '#F8FAFC', cursor: 'not-allowed', opacity: 0.75 } : undefined}
                            onClick={() => {
                              if (selectedNidhiHead) setHoaDropdownOpen((o) => !o);
                            }}
                          >
                            {selectedHoa ? (
                              <span>
                                <strong className="nt-mono" style={{ color: '#4C1D95' }}>
                                  {selectedHoa.hoaCode}
                                </strong>{' '}
                                — {selectedHoa.hoaDescription}
                              </span>
                            ) : (
                              <span className="placeholder">
                                {selectedNidhiHead
                                  ? 'Search and select source HoA (Object Head 73)...'
                                  : 'Select a Nidhi above first to load mapped HoAs...'}
                              </span>
                            )}
                          </button>
                          <ChevronDown size={16} className="nt-searchable-chevron" />

                          {hoaDropdownOpen && selectedNidhiHead && (
                            <div className="nt-searchable-menu">
                              <div className="nt-searchable-search-box">
                                <Search size={15} color="#7C3AED" />
                                <input
                                  type="text"
                                  placeholder="Type HoA code or description..."
                                  value={hoaSearchQuery}
                                  onChange={(e) => setHoaSearchQuery(e.target.value)}
                                  autoFocus
                                />
                              </div>
                              <div className="nt-searchable-list">
                                {filteredHoasForDropdown.length === 0 ? (
                                  <div style={{ padding: '16px', textAlign: 'center', fontSize: '12.5px', color: '#64748B' }}>
                                    No eligible Object Head 73 HoAs mapped to this Nidhi under Department {selectedDeptCode}.
                                  </div>
                                ) : (
                                  filteredHoasForDropdown.map((h) => {
                                    const liveBal = hoaBalances[h.id] ?? 0;
                                    return (
                                      <div
                                        key={h.id}
                                        className={`nt-searchable-option ${selectedHoaId === h.id ? 'selected' : ''}`}
                                        onClick={() => handleSelectHoa(h)}
                                      >
                                        <div className="nt-opt-top">
                                          <span className="nt-opt-code">{h.hoaCode}</span>
                                          <span className="nt-opt-bal">Avail: {formatINR(liveBal)}</span>
                                        </div>
                                        <div className="nt-opt-desc">{h.hoaDescription}</div>
                                        <div className="nt-opt-meta">
                                          <span>Dept {h.deptCode}</span>
                                          <span>•</span>
                                          <span>Object Head: {h.objectHead}</span>
                                          <span>•</span>
                                          <span>Type 1 Mapping</span>
                                        </div>
                                      </div>
                                    );
                                  })
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Step C: Available HoA Balance (Auto-fetched) */}
                      <div className="nt-field">
                        <label className="nt-label">
                          <span>Available HoA Balance (₹)</span>
                          <span className="nt-label-meta">Auto-fetched</span>
                        </label>
                        <input
                          type="text"
                          className={`nt-input ${selectedHoa ? 'balance-highlight' : 'read-only'}`}
                          value={selectedHoa ? formatINR(availableHoaBalance) : 'Select HoA to fetch balance'}
                          readOnly
                        />
                      </div>

                      {/* HoA Description (Auto-populated) */}
                      <div className="nt-field span-3">
                        <label className="nt-label">
                          <span>HoA Description</span>
                          <span className="nt-label-meta">Auto-populated</span>
                        </label>
                        <input
                          type="text"
                          className="nt-input read-only"
                          value={selectedHoa ? selectedHoa.hoaDescription : ''}
                          placeholder="Automatically fetched based on selected HoA"
                          readOnly
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* CARD 3: TRANSFER DETAILS (Fields 10, 12) */}
                <div className="nt-card">
                  <div className="nt-card-header">
                    <div className="nt-card-header-title">
                      <Wallet size={17} />
                      <span>3. Fund Transfer Amount &amp; Remarks</span>
                    </div>
                  </div>

                  <div className="nt-card-body">
                    <div className="nt-grid-2">
                      {/* Field 10: Transfer Amount */}
                      <div className="nt-field">
                        <label className="nt-label" htmlFor="nt-transfer-amount">
                          <span>
                            Transfer Amount (₹) <span className="req">*</span>
                          </span>
                          <span className="nt-label-meta">≤ Available Balance</span>
                        </label>
                        <input
                          id="nt-transfer-amount"
                          type="number"
                          step="0.01"
                          min="0.01"
                          className={`nt-input ${amountValidationError ? 'invalid' : ''}`}
                          placeholder="Enter amount (e.g. 500000.00)"
                          value={transferAmountInput}
                          onChange={(e) => setTransferAmountInput(e.target.value)}
                        />
                        {amountValidationError ? (
                          <span className="nt-error-text">
                            <AlertCircle size={12} /> {amountValidationError}
                          </span>
                        ) : (
                          <span className="nt-hint-text">
                            Must be &gt; 0 and within {selectedHoa ? formatINR(availableHoaBalance) : 'available HoA balance'}.
                          </span>
                        )}
                      </div>

                      {/* Field 12: Remarks */}
                      <div className="nt-field span-2">
                        <label className="nt-label" htmlFor="nt-remarks">
                          <span>Remarks</span>
                          <span className="nt-label-meta">{remarksInput.length} / 500 chars</span>
                        </label>
                        <textarea
                          id="nt-remarks"
                          className="nt-textarea"
                          rows={3}
                          maxLength={500}
                          placeholder="Enter purpose, scheme reference, or justification for transferring funds into the mapped Nidhi Fund (max 500 characters)..."
                          value={remarksInput}
                          onChange={(e) => setRemarksInput(e.target.value)}
                        />
                      </div>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '18px' }}>
                      <button
                        type="button"
                        className="nt-btn nt-btn-secondary"
                        onClick={() => {
                          setSelectedNidhiHead('');
                          setSelectedHoaId('');
                          setTransferAmountInput('');
                          setRemarksInput('');
                          setEditingReturnedReqId(null);
                          setFormSubmitAttempted(false);
                        }}
                      >
                        <RotateCcw size={15} /> Reset Form
                      </button>
                      <button type="submit" className="nt-btn nt-btn-primary">
                        <Send size={15} />{' '}
                        {editingReturnedReqId ? 'Resubmit to DDO Verifier' : 'Submit Transfer Request to DDO Verifier'}
                      </button>
                    </div>
                  </div>
                </div>
              </form>

              {/* MY SUBMITTED REQUESTS SUMMARY */}
              <div className="nt-card">
                <div className="nt-card-header">
                  <div className="nt-card-header-title">
                    <FileText size={17} />
                    <span>DDO Creator — Recent Requests &amp; Workflow Status</span>
                  </div>
                </div>
                <div className="nt-card-body">
                  <div className="nt-table-wrap">
                    <table className="nt-table">
                      <thead>
                        <tr>
                          <th>Request ID</th>
                          <th>HoA Code</th>
                          <th>Mapped Nidhi</th>
                          <th>Transfer Amount</th>
                          <th>Transfer Date</th>
                          <th>Workflow Stage</th>
                          <th>Txn Status</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {requests.map((r) => (
                          <tr key={r.id}>
                            <td className="nt-mono">{r.id}</td>
                            <td className="nt-mono">{r.hoaCode}</td>
                            <td>{r.nidhiName}</td>
                            <td className="nt-mono">{formatINR(r.transferAmount)}</td>
                            <td>{r.transferDate}</td>
                            <td>
                              <span className={`nt-status-chip ${getStatusChipClass(r.workflowStatus)}`}>
                                {getStatusLabel(r.workflowStatus)}
                              </span>
                            </td>
                            <td>
                              <span
                                className={`nt-status-chip ${r.transactionStatus === 'Successful'
                                  ? 'success'
                                  : r.transactionStatus === 'Failed'
                                    ? 'failed'
                                    : 'pending'
                                  }`}
                              >
                                {r.transactionStatus}
                              </span>
                            </td>
                            <td>
                              <div style={{ display: 'flex', gap: '6px' }}>
                                <button
                                  type="button"
                                  className="nt-btn nt-btn-secondary nt-btn-sm"
                                  onClick={() => setDetailModalReq(r)}
                                >
                                  <Eye size={13} /> Inspect
                                </button>
                                {r.workflowStatus === 'RETURNED_TO_DDO' && (
                                  <button
                                    type="button"
                                    className="nt-btn nt-btn-warning nt-btn-sm"
                                    onClick={() => handleLoadReturnedForEdit(r)}
                                  >
                                    <RotateCcw size={13} /> Fix &amp; Resubmit
                                  </button>
                                )}
                                {r.sanctionOrderNo && (
                                  <button
                                    type="button"
                                    className="nt-btn nt-btn-outline-purple nt-btn-sm"
                                    onClick={() => setSanctionModalReq(r)}
                                  >
                                    <FileCheck2 size={13} /> Sanction
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* --------------------------------------------------------------
                VERIFIER & APPROVER WORKFLOW QUEUE (STEPS 3 TO 11)
                -------------------------------------------------------------- */}
          {activeRole !== 'DDO_CREATOR' && (
            <div className="nt-workflow-grid">
              {/* Left Column: Pending Queue */}
              <div className="nt-card">
                <div className="nt-card-header">
                  <div className="nt-card-header-title">
                    <Layers size={16} />
                    <span>Pending Queue ({pendingQueueForRole.length})</span>
                  </div>
                </div>
                <div className="nt-card-body" style={{ padding: '14px' }}>
                  {pendingQueueForRole.length === 0 ? (
                    <div className="nt-empty-state">
                      No requests currently pending at <strong>{activeRoleMeta.label}</strong> level.
                    </div>
                  ) : (
                    <div className="nt-queue-list">
                      {pendingQueueForRole.map((req) => (
                        <div
                          key={req.id}
                          className={`nt-queue-item ${selectedReqId === req.id ? 'selected' : ''}`}
                          onClick={() => {
                            setSelectedReqId(req.id);
                            setReviewRemarks('');
                          }}
                        >
                          <div className="nt-q-top">
                            <span className="nt-q-id">{req.id}</span>
                            <span className="nt-q-amount">{formatINR(req.transferAmount)}</span>
                          </div>
                          <div className="nt-q-meta">
                            <span>
                              <strong>HoA:</strong> <span className="nt-mono">{req.hoaCode}</span>
                            </span>
                            <span>
                              <strong>Nidhi:</strong> {req.nidhiName}
                            </span>
                            <span>
                              <strong>DDO:</strong> {req.ddoCode} • Dept {req.deptCode}
                            </span>
                            <span>
                              <strong>Date:</strong> {req.transferDate}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Right Column: Review & Decision Panel */}
              <div className="nt-card">
                <div className="nt-card-header">
                  <div className="nt-card-header-title">
                    <ShieldCheck size={16} />
                    <span>{activeRoleMeta.label} — Detailed Review &amp; Action</span>
                  </div>
                </div>
                <div className="nt-card-body">
                  {!selectedReviewRequest ? (
                    <div className="nt-empty-state" style={{ padding: '70px 20px' }}>
                      Select a fund transfer request from the left queue to inspect details, verify balances, and take
                      action.
                    </div>
                  ) : (
                    <div>
                      <div className="nt-detail-header">
                        <div>
                          <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 800, color: '#1E1B4B' }}>
                            Request ID: {selectedReviewRequest.id}
                          </h2>
                          <div style={{ display: 'flex', gap: '8px', marginTop: '6px', flexWrap: 'wrap' }}>
                            <span className="nt-status-chip pending">
                              {getStatusLabel(selectedReviewRequest.workflowStatus)}
                            </span>
                            {selectedReviewRequest.sanctionOrderNo && (
                              <button
                                type="button"
                                className="nt-btn nt-btn-outline-purple nt-btn-sm"
                                onClick={() => setSanctionModalReq(selectedReviewRequest)}
                              >
                                <FileCheck2 size={13} /> View Sanction Order ({selectedReviewRequest.sanctionOrderNo})
                              </button>
                            )}
                          </div>
                        </div>
                        <div style={{ fontSize: '12px', color: '#64748B', textAlign: 'right' }}>
                          <div>Submitted by {selectedReviewRequest.submittedBy}</div>
                          <div>{selectedReviewRequest.submittedAt}</div>
                        </div>
                      </div>

                      {/* Request Details Grid */}
                      <div className="nt-detail-section">
                        <h4>1. DDO, HoA &amp; Nidhi Fund Details</h4>
                        <div className="nt-info-grid">
                          <div className="nt-info-box">
                            <label>DDO Code &amp; Name</label>
                            <span>
                              {selectedReviewRequest.ddoCode} — {selectedReviewRequest.ddoName}
                            </span>
                          </div>
                          <div className="nt-info-box">
                            <label>Department (Code &amp; Name)</label>
                            <span>
                              {selectedReviewRequest.deptCode} — {selectedReviewRequest.deptName}
                            </span>
                          </div>
                          <div className="nt-info-box">
                            <label>Transfer Date</label>
                            <span className="nt-mono">{selectedReviewRequest.transferDate}</span>
                          </div>
                          <div className="nt-info-box">
                            <label>Selected HoA (Object Head 73)</label>
                            <span className="nt-mono">{selectedReviewRequest.hoaCode}</span>
                          </div>
                          <div className="nt-info-box" style={{ gridColumn: 'span 2' }}>
                            <label>HoA Description</label>
                            <span>{selectedReviewRequest.hoaDescription}</span>
                          </div>
                          <div className="nt-info-box">
                            <label>Mapped Nidhi Head</label>
                            <span className="nt-mono">{selectedReviewRequest.nidhiHead}</span>
                          </div>
                          <div className="nt-info-box" style={{ gridColumn: 'span 2' }}>
                            <label>Nidhi Fund Name</label>
                            <span>{selectedReviewRequest.nidhiName}</span>
                          </div>
                          <div className="nt-info-box">
                            <label>Live Available HoA Balance</label>
                            <span className="nt-mono" style={{ color: '#059669' }}>
                              {formatINR(hoaBalances[selectedReviewRequest.hoaId] ?? 0)}
                            </span>
                          </div>
                          <div className="nt-info-box">
                            <label>Requested Transfer Amount</label>
                            <span className="nt-mono" style={{ color: '#6D28D9', fontSize: '15px' }}>
                              {formatINR(selectedReviewRequest.transferAmount)}
                            </span>
                          </div>
                          <div className="nt-info-box">
                            <label>Transaction Status</label>
                            <span>{selectedReviewRequest.transactionStatus}</span>
                          </div>
                        </div>
                      </div>

                      {/* Remarks */}
                      <div className="nt-detail-section">
                        <h4>2. DDO Creator Remarks</h4>
                        <div
                          style={{
                            background: '#FAF5FF',
                            border: '1px solid #E9D5FF',
                            borderRadius: '8px',
                            padding: '10px 14px',
                            fontSize: '13px',
                          }}
                        >
                          {selectedReviewRequest.remarks}
                        </div>
                      </div>

                      {/* Audit Trail */}
                      <div className="nt-detail-section">
                        <h4>3. Workflow Audit Trail</h4>
                        <div className="nt-audit-timeline">
                          {selectedReviewRequest.auditTrail.map((aud) => (
                            <div key={aud.id} className="nt-audit-item">
                              <div className="nt-audit-dot" />
                              <div className="nt-audit-content">
                                <div className="nt-audit-head">
                                  <strong>
                                    {aud.actorRole} ({aud.actorName})
                                  </strong>
                                  <span className="nt-audit-time">{aud.timestamp}</span>
                                </div>
                                <div style={{ fontWeight: 700, color: '#1E293B' }}>{aud.action}</div>
                                <div className="nt-audit-remarks">&ldquo;{aud.remarks}&rdquo;</div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Decision Box */}
                      <div className="nt-action-panel">
                        <h4 style={{ margin: '0 0 10px 0', fontSize: '14px', color: '#4C1D95' }}>
                          Take Decision as {activeRoleMeta.label}
                        </h4>
                        <div className="nt-field">
                          <label className="nt-label">
                            <span>
                              Remarks{' '}
                              {(activeRole === 'DDO_APPROVER' ||
                                activeRole === 'BCO_APPROVER' ||
                                activeRole === 'ADMIN_APPROVER' ||
                                activeRole === 'FD_APPROVER') && (
                                  <span style={{ fontWeight: 500, color: '#64748B' }}>
                                    (Mandatory for Return / Reject)
                                  </span>
                                )}
                            </span>
                          </label>
                          <textarea
                            className="nt-textarea"
                            rows={2}
                            maxLength={500}
                            placeholder="Enter verification / approval / return / rejection remarks..."
                            value={reviewRemarks}
                            onChange={(e) => setReviewRemarks(e.target.value)}
                          />
                        </div>

                        <div className="nt-action-buttons">
                          {/* VERIFIER ROLES: Verify & Forward */}
                          {(activeRole === 'DDO_VERIFIER' ||
                            activeRole === 'BCO_VERIFIER' ||
                            activeRole === 'ADMIN_VERIFIER' ||
                            activeRole === 'FD_VERIFIER') && (
                              <button
                                type="button"
                                className="nt-btn nt-btn-success"
                                onClick={() => handleWorkflowDecision(selectedReviewRequest, 'FORWARD_OR_APPROVE')}
                              >
                                <ArrowRight size={15} />
                                {activeRole === 'DDO_VERIFIER' && 'Verify & Forward to DDO Approver'}
                                {activeRole === 'BCO_VERIFIER' && 'Verify & Forward to BCO Approver'}
                                {activeRole === 'ADMIN_VERIFIER' && 'Verify & Forward to Admin Dept Approver'}
                                {activeRole === 'FD_VERIFIER' && 'Verify & Forward to FD Approver'}
                              </button>
                            )}

                          {/* APPROVER ROLES: Approve / Return / Reject */}
                          {(activeRole === 'DDO_APPROVER' ||
                            activeRole === 'BCO_APPROVER' ||
                            activeRole === 'ADMIN_APPROVER' ||
                            activeRole === 'FD_APPROVER') && (
                              <>
                                <button
                                  type="button"
                                  className="nt-btn nt-btn-success"
                                  onClick={() => handleWorkflowDecision(selectedReviewRequest, 'FORWARD_OR_APPROVE')}
                                >
                                  <CheckCircle2 size={15} />
                                  {activeRole === 'DDO_APPROVER' && 'Approve & Generate Sanction Order'}
                                  {activeRole === 'BCO_APPROVER' && 'Approve & Forward to Admin Dept Verifier'}
                                  {activeRole === 'ADMIN_APPROVER' && 'Approve & Forward to FD Verifier'}
                                  {activeRole === 'FD_APPROVER' && 'Approve & Execute Fund Transfer'}
                                </button>
                                <button
                                  type="button"
                                  className="nt-btn nt-btn-warning"
                                  onClick={() => handleWorkflowDecision(selectedReviewRequest, 'RETURN')}
                                >
                                  <RotateCcw size={15} /> Return to DDO Creator
                                </button>
                                <button
                                  type="button"
                                  className="nt-btn nt-btn-danger"
                                  onClick={() => handleWorkflowDecision(selectedReviewRequest, 'REJECT')}
                                >
                                  <XCircle size={15} /> Reject Request
                                </button>
                              </>
                            )}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </>

        {/* ====================================================================
            MODAL: SANCTION ORDER PREVIEW (STEP 4)
            ==================================================================== */}
        {sanctionModalReq && (
          <div className="nt-modal-overlay" onClick={() => setSanctionModalReq(null)}>
            <div className="nt-modal-box" onClick={(e) => e.stopPropagation()}>
              <div className="nt-modal-header">
                <h3>
                  <FileCheck2 size={18} color="#7C3AED" />
                  <span>Sanction Order Generated</span>
                </h3>
                <button
                  type="button"
                  className="nt-btn nt-btn-secondary nt-btn-sm"
                  onClick={() => setSanctionModalReq(null)}
                >
                  <X size={16} />
                </button>
              </div>
              <div className="nt-modal-body">
                <div className="nt-sanction-doc">
                  <div className="nt-sanction-banner">
                    <div style={{ fontSize: '12px', fontWeight: 700, color: '#475569', textTransform: 'uppercase' }}>
                      Government of Madhya Pradesh • IFMIS Next Gen
                    </div>
                    <h4 style={{ margin: '4px 0', fontSize: '17px', fontWeight: 800, color: '#1E1B4B' }}>
                      SANCTION ORDER FOR FUND TRANSFER INTO NIDHI
                    </h4>
                    <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#6D28D9' }}>
                      Sanction No: {sanctionModalReq.sanctionOrderNo} • Date: {sanctionModalReq.sanctionOrderDate}
                    </div>
                  </div>
                  <p style={{ fontSize: '13px', lineHeight: 1.6, margin: 0 }}>
                    Sanction is hereby accorded by <strong>{sanctionModalReq.ddoName}</strong> ({sanctionModalReq.ddoCode})
                    for the transfer of <strong>{formatINR(sanctionModalReq.transferAmount)}</strong> from Head of Account{' '}
                    <strong className="nt-mono">{sanctionModalReq.hoaCode}</strong> (Department{' '}
                    {sanctionModalReq.deptCode} — {sanctionModalReq.deptName}, Object Head 73) into{' '}
                    <strong>{sanctionModalReq.nidhiName}</strong> (<span className="nt-mono">{sanctionModalReq.nidhiHead}</span>),
                    subject to BCO, Administrative Department, and Finance Department (FD) final authorization.
                  </p>
                  <div className="nt-info-grid">
                    <div className="nt-info-box">
                      <label>Request Reference</label>
                      <span className="nt-mono">{sanctionModalReq.id}</span>
                    </div>
                    <div className="nt-info-box">
                      <label>Sanctioned Amount</label>
                      <span className="nt-mono">{formatINR(sanctionModalReq.transferAmount)}</span>
                    </div>
                    <div className="nt-info-box">
                      <label>Next Stage</label>
                      <span>BCO Verifier</span>
                    </div>
                  </div>
                </div>
              </div>
              <div className="nt-modal-footer">
                <button type="button" className="nt-btn nt-btn-primary" onClick={() => setSanctionModalReq(null)}>
                  Done
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ====================================================================
            MODAL: REQUEST FULL INSPECTION & AUDIT TRAIL
            ==================================================================== */}
        {detailModalReq && (
          <div className="nt-modal-overlay" onClick={() => setDetailModalReq(null)}>
            <div className="nt-modal-box" onClick={(e) => e.stopPropagation()}>
              <div className="nt-modal-header">
                <h3>
                  <FileText size={18} color="#7C3AED" />
                  <span>Transfer Request Details — {detailModalReq.id}</span>
                </h3>
                <button
                  type="button"
                  className="nt-btn nt-btn-secondary nt-btn-sm"
                  onClick={() => setDetailModalReq(null)}
                >
                  <X size={16} />
                </button>
              </div>
              <div className="nt-modal-body">
                <div className="nt-info-grid">
                  <div className="nt-info-box">
                    <label>DDO Code</label>
                    <span className="nt-mono">{detailModalReq.ddoCode}</span>
                  </div>
                  <div className="nt-info-box">
                    <label>Department (Code &amp; Name)</label>
                    <span>
                      {detailModalReq.deptCode} — {detailModalReq.deptName}
                    </span>
                  </div>
                  <div className="nt-info-box">
                    <label>Transfer Date</label>
                    <span className="nt-mono">{detailModalReq.transferDate}</span>
                  </div>
                  <div className="nt-info-box" style={{ gridColumn: 'span 2' }}>
                    <label>HoA Code</label>
                    <span className="nt-mono">{detailModalReq.hoaCode}</span>
                  </div>
                  <div className="nt-info-box">
                    <label>Transfer Amount</label>
                    <span className="nt-mono">{formatINR(detailModalReq.transferAmount)}</span>
                  </div>
                  <div className="nt-info-box">
                    <label>Nidhi Head</label>
                    <span className="nt-mono">{detailModalReq.nidhiHead}</span>
                  </div>
                  <div className="nt-info-box" style={{ gridColumn: 'span 2' }}>
                    <label>Nidhi Name</label>
                    <span>{detailModalReq.nidhiName}</span>
                  </div>
                  <div className="nt-info-box">
                    <label>Transaction Ref. No.</label>
                    <span className="nt-mono">{detailModalReq.transactionRefNo}</span>
                  </div>
                  <div className="nt-info-box">
                    <label>Transaction Status</label>
                    <span>{detailModalReq.transactionStatus}</span>
                  </div>
                  <div className="nt-info-box">
                    <label>Sanction Order</label>
                    <span className="nt-mono">{detailModalReq.sanctionOrderNo || 'Pending DDO Approval'}</span>
                  </div>
                  <div className="nt-info-box">
                    <label>Live HoA Balance</label>
                    <span className="nt-mono" style={{ color: '#047857' }}>
                      {formatINR(hoaBalances[detailModalReq.hoaId] ?? 0)}
                    </span>
                  </div>
                  <div className="nt-info-box">
                    <label>Live Nidhi Fund Balance</label>
                    <span className="nt-mono" style={{ color: '#6D28D9' }}>
                      {formatINR(nidhiBalances[detailModalReq.nidhiHead] ?? 0)}
                    </span>
                  </div>
                </div>

                <div>
                  <h4 style={{ fontSize: '13px', fontWeight: 800, color: '#5B21B6', marginBottom: '8px' }}>
                    Complete Audit Trail
                  </h4>
                  <div className="nt-audit-timeline">
                    {detailModalReq.auditTrail.map((aud) => (
                      <div key={aud.id} className="nt-audit-item">
                        <div className="nt-audit-dot" />
                        <div className="nt-audit-content">
                          <div className="nt-audit-head">
                            <strong>
                              {aud.actorRole} ({aud.actorName})
                            </strong>
                            <span className="nt-audit-time">{aud.timestamp}</span>
                          </div>
                          <div style={{ fontWeight: 700 }}>{aud.action}</div>
                          <div className="nt-audit-remarks">&ldquo;{aud.remarks}&rdquo;</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              <div className="nt-modal-footer">
                <button type="button" className="nt-btn nt-btn-secondary" onClick={() => setDetailModalReq(null)}>
                  Close
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ====================================================================
            MODAL: WORKFLOW NOTIFICATIONS
            ==================================================================== */}
        {showNotifModal && (
          <div className="nt-modal-overlay" onClick={() => setShowNotifModal(false)}>
            <div className="nt-modal-box" onClick={(e) => e.stopPropagation()}>
              <div className="nt-modal-header">
                <h3>
                  <Bell size={18} color="#7C3AED" />
                  <span>Workflow Actor Notifications</span>
                </h3>
                <button
                  type="button"
                  className="nt-btn nt-btn-secondary nt-btn-sm"
                  onClick={() => setShowNotifModal(false)}
                >
                  <X size={16} />
                </button>
              </div>
              <div className="nt-modal-body">
                {notifications.length === 0 ? (
                  <div className="nt-empty-state">No workflow notifications recorded yet.</div>
                ) : (
                  notifications.map((n) => (
                    <div
                      key={n.id}
                      style={{
                        border: '1px solid #E2E8F0',
                        borderLeft: `4px solid ${n.severity === 'success'
                          ? '#059669'
                          : n.severity === 'warning'
                            ? '#D97706'
                            : n.severity === 'danger'
                              ? '#DC2626'
                              : '#4F46E5'
                          }`,
                        borderRadius: '10px',
                        padding: '12px 14px',
                        background: '#F8FAFC',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '4px',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <strong style={{ fontSize: '13.5px', color: '#0F172A' }}>{n.title}</strong>
                        <span style={{ fontSize: '11px', color: '#64748B' }}>{n.timestamp}</span>
                      </div>
                      <p style={{ margin: 0, fontSize: '12.5px', color: '#334155', lineHeight: 1.5 }}>{n.message}</p>
                      <div style={{ fontSize: '11px', color: '#6D28D9', fontWeight: 600, marginTop: '4px' }}>
                        Notified Actors: {n.recipients.join(' • ')}
                      </div>
                    </div>
                  ))
                )}
              </div>
              <div className="nt-modal-footer">
                <button type="button" className="nt-btn nt-btn-primary" onClick={() => setShowNotifModal(false)}>
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </CommentLayer>
  );
}

import React, { useState, useMemo } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Ban,
  Bell,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Layers,
  Power,
  RotateCcw,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  X,
  XCircle,
} from 'lucide-react';
import CommentLayer from '../../components/feedback/CommentLayer';
import './DepositAccountActivationDeactivationScreen.css';

// ============================================================================
// TYPES & INTERFACES
// ============================================================================

export type WorkflowRole = 'TREASURY_CREATOR' | 'TREASURY_VERIFIER' | 'TREASURY_APPROVER';

export type DepositType = 'PD' | 'CCD' | 'CrCD';

export type AccountStatus = 'Active' | 'Inactive';

export type RequestedAction = 'Activate' | 'Deactivate';

export type RequestWorkflowStatus =
  | 'PENDING_VERIFIER'
  | 'PENDING_APPROVER'
  | 'APPROVED'
  | 'RETURNED_TO_CREATOR'
  | 'REJECTED';

export interface PendingClaimItem {
  claimId: string;
  claimType: string;
  submittedDate: string;
  amount: number;
  stage: string;
}

export interface DepositAccountMaster {
  accountNumber: string;
  ddoCode: string;
  ddoName: string;
  depositType: DepositType;
  operatorName: string;
  hoa: string; // Mapped according to Deposit Type (PD/CCD/CrCD)
  hoaMappingNote: string;
  currentBalance: number;
  status: AccountStatus;
  lastActivityDate: string;
  pendingClaims: PendingClaimItem[];
}

export interface AuditTrailEntry {
  id: string;
  timestamp: string;
  actorRole: string;
  actorName: string;
  action: string;
  remarks: string;
}

export interface StatusChangeRequest {
  id: string;
  accountNumber: string;
  ddoCode: string;
  ddoName: string;
  depositType: DepositType;
  operatorName: string;
  hoa: string;
  currentBalance: number;
  currentStatusAtSubmission: AccountStatus;
  requestedAction: RequestedAction;
  reason: string;
  creatorRemarks: string;
  pendingClaimsCount: number;
  pendingClaimsSnapshot: PendingClaimItem[];
  verifierObjectionFlag?: 'WITHOUT_OBJECTION' | 'WITH_OBJECTION';
  verifierRemarks?: string;
  workflowStatus: RequestWorkflowStatus;
  submittedBy: string;
  submittedAt: string;
  returnReason?: string;
  rejectionReason?: string;
  auditTrail: AuditTrailEntry[];
}

export interface OutcomeNotification {
  id: string;
  requestId: string;
  title: string;
  message: string;
  severity: 'success' | 'warning' | 'danger' | 'info';
  timestamp: string;
  read: boolean;
}

// ============================================================================
// CONSTANTS & MOCK MASTER DATA
// ============================================================================

const ROLE_CONFIG: {
  role: WorkflowRole;
  label: string;
  shortLabel: string;
  officerName: string;
}[] = [
    {
      role: 'TREASURY_CREATOR',
      label: 'Treasury Creator',
      shortLabel: 'Treasury Creator',
      officerName: 'Shri M. K. Dubey (Treasury Creator • Bhopal Treasury)',
    },
    {
      role: 'TREASURY_VERIFIER',
      label: 'Treasury Verifier',
      shortLabel: 'Treasury Verifier',
      officerName: 'Smt. R. Sharma (Treasury Verifier)',
    },
    {
      role: 'TREASURY_APPROVER',
      label: 'Treasury Approver',
      shortLabel: 'Treasury Approver',
      officerName: 'Shri D. P. Singh (Treasury Officer / Approver)',
    },
  ];

// HoA is mapped strictly according to Deposit Type:
// PD -> 8443-00-106-XXXX (Personal Deposits)
// CCD -> 8443-00-104-XXXX (Civil Court Deposits)
// CrCD -> 8443-00-105-XXXX (Criminal Court Deposits)
const INITIAL_DEPOSIT_ACCOUNTS: DepositAccountMaster[] = [
  {
    accountNumber: 'PD-8443-106-0501',
    ddoCode: 'DDO-500040',
    ddoName: 'District Agriculture Officer, Bhopal',
    depositType: 'PD',
    operatorName: 'Shri A. K. Sharma',
    hoa: '8443-00-106-0001-00',
    hoaMappingNote: 'Mapped to Personal Deposit (PD) Minor Head 106',
    currentBalance: 0,
    status: 'Active',
    lastActivityDate: '18-03-2021',
    pendingClaims: [],
  },
  {
    accountNumber: 'CCD-8443-104-0214',
    ddoCode: 'DDO-200015',
    ddoName: 'District & Sessions Judge (Civil), Bhopal',
    depositType: 'CCD',
    operatorName: 'Smt. Vandana Joshi',
    hoa: '8443-00-104-0002-00',
    hoaMappingNote: 'Mapped to Civil Court Deposit (CCD) Minor Head 104',
    currentBalance: 0,
    status: 'Active',
    lastActivityDate: '12-09-2022',
    pendingClaims: [
      {
        claimId: 'CLM-2022-0912',
        claimType: 'Refund Bill (Civil Suit #118)',
        submittedDate: '10-09-2022',
        amount: 0,
        stage: 'Pending Treasury Scrutiny',
      },
      {
        claimId: 'CLM-2022-0945',
        claimType: 'By-Transfer Adjustment Claim',
        submittedDate: '12-09-2022',
        amount: 0,
        stage: 'Awaiting DDO Clarification',
      },
    ],
  },
  {
    accountNumber: 'CrCD-8443-105-0309',
    ddoCode: 'DDO-200018',
    ddoName: 'Chief Judicial Magistrate (Criminal), Bhopal',
    depositType: 'CrCD',
    operatorName: 'Shri R. N. Patidar',
    hoa: '8443-00-105-0001-00',
    hoaMappingNote: 'Mapped to Criminal Court Deposit (CrCD) Minor Head 105',
    currentBalance: 145000,
    status: 'Active',
    lastActivityDate: '04-12-2026',
    pendingClaims: [],
  },
  {
    accountNumber: 'PD-8443-106-0118',
    ddoCode: 'DDO-400030',
    ddoName: 'Executive Engineer, PWD Division I',
    depositType: 'PD',
    operatorName: 'Shri S. K. Tiwari',
    hoa: '8443-00-106-0005-00',
    hoaMappingNote: 'Mapped to Personal Deposit (PD) Minor Head 106',
    currentBalance: 0,
    status: 'Inactive',
    lastActivityDate: '31-03-2019',
    pendingClaims: [],
  },
  {
    accountNumber: 'CCD-8443-104-0087',
    ddoCode: 'DDO-200015',
    ddoName: 'District & Sessions Judge (Civil), Bhopal',
    depositType: 'CCD',
    operatorName: 'Smt. Vandana Joshi',
    hoa: '8443-00-104-0001-00',
    hoaMappingNote: 'Mapped to Civil Court Deposit (CCD) Minor Head 104',
    currentBalance: 0,
    status: 'Inactive',
    lastActivityDate: '14-11-2020',
    pendingClaims: [],
  },
  {
    accountNumber: 'CrCD-8443-105-0042',
    ddoCode: 'DDO-200018',
    ddoName: 'Chief Judicial Magistrate (Criminal), Bhopal',
    depositType: 'CrCD',
    operatorName: 'Shri R. N. Patidar',
    hoa: '8443-00-105-0003-00',
    hoaMappingNote: 'Mapped to Criminal Court Deposit (CrCD) Minor Head 105',
    currentBalance: 0,
    status: 'Inactive',
    lastActivityDate: '22-07-2018',
    pendingClaims: [],
  },
];

const INITIAL_REQUESTS: StatusChangeRequest[] = [
  {
    id: 'DAR-2026-001',
    accountNumber: 'PD-8443-106-0118',
    ddoCode: 'DDO-400030',
    ddoName: 'Executive Engineer, PWD Division I',
    depositType: 'PD',
    operatorName: 'Shri S. K. Tiwari',
    hoa: '8443-00-106-0005-00',
    currentBalance: 0,
    currentStatusAtSubmission: 'Inactive',
    requestedAction: 'Activate',
    reason: 'New rural bridge project deposit receipts sanctioned under FD memo dated 01-12-2026; reactivation required.',
    creatorRemarks: 'Verified operator specimen signature and DDO authorization letter.',
    pendingClaimsCount: 0,
    pendingClaimsSnapshot: [],
    workflowStatus: 'PENDING_VERIFIER',
    submittedBy: 'Shri M. K. Dubey (Treasury Creator)',
    submittedAt: '09-12-2026 11:20 AM',
    auditTrail: [
      {
        id: 'aud-da-1',
        timestamp: '09-12-2026 11:20 AM',
        actorRole: 'Treasury Creator',
        actorName: 'Shri M. K. Dubey',
        action: 'Activation Request Submitted',
        remarks: 'New rural bridge project deposit receipts sanctioned; reactivation required.',
      },
    ],
  },
  {
    id: 'DAR-2026-002',
    accountNumber: 'PD-8443-106-0501',
    ddoCode: 'DDO-500040',
    ddoName: 'District Agriculture Officer, Bhopal',
    depositType: 'PD',
    operatorName: 'Shri A. K. Sharma',
    hoa: '8443-00-106-0001-00',
    currentBalance: 0,
    currentStatusAtSubmission: 'Active',
    requestedAction: 'Deactivate',
    reason: 'Account dormant for over 5 years with zero balance and no pending liabilities. Recommended for deactivation.',
    creatorRemarks: 'Zero balance confirmed against Plus-Minus Memo.',
    pendingClaimsCount: 0,
    pendingClaimsSnapshot: [],
    verifierObjectionFlag: 'WITHOUT_OBJECTION',
    verifierRemarks: 'Verified zero balance and absence of pending claims. Forwarded without objection.',
    workflowStatus: 'PENDING_APPROVER',
    submittedBy: 'Shri M. K. Dubey (Treasury Creator)',
    submittedAt: '08-12-2026 03:15 PM',
    auditTrail: [
      {
        id: 'aud-da-2',
        timestamp: '08-12-2026 03:15 PM',
        actorRole: 'Treasury Creator',
        actorName: 'Shri M. K. Dubey',
        action: 'Deactivation Request Submitted',
        remarks: 'Account dormant for over 5 years with zero balance.',
      },
      {
        id: 'aud-da-3',
        timestamp: '09-12-2026 10:05 AM',
        actorRole: 'Treasury Verifier',
        actorName: 'Smt. R. Sharma',
        action: 'Verified & Forwarded (Without Objection)',
        remarks: 'Verified zero balance and absence of pending claims. Forwarded without objection.',
      },
    ],
  },
];

// ============================================================================
// PURE MODULE-LEVEL HELPERS
// ============================================================================

let reqSeq = 2;
let audSeq = 100;
let notifSeq = 10;

function nextRequestId(): string {
  reqSeq += 1;
  return `DAR-2026-${String(reqSeq).padStart(3, '0')}`;
}

function nextAuditId(): string {
  audSeq += 1;
  return `aud-da-${audSeq}`;
}

function nextNotifId(): string {
  notifSeq += 1;
  return `notif-da-${notifSeq}`;
}

function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

function getCurrentTimestamp(): string {
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yyyy = now.getFullYear();
  const time = now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
  return `${dd}-${mm}-${yyyy} ${time}`;
}

function getWorkflowLabel(status: RequestWorkflowStatus): string {
  switch (status) {
    case 'PENDING_VERIFIER':
      return 'Pending Treasury Verifier';
    case 'PENDING_APPROVER':
      return 'Pending Treasury Approver';
    case 'APPROVED':
      return 'Approved & Executed';
    case 'RETURNED_TO_CREATOR':
      return 'Returned to Treasury Creator';
    case 'REJECTED':
      return 'Rejected';
  }
}

// ============================================================================
// MAIN COMPONENT
// ============================================================================

export default function DepositAccountActivationDeactivationScreen() {
  // Active Role & Collapsible Role Switcher
  const [activeRole, setActiveRole] = useState<WorkflowRole>('TREASURY_CREATOR');
  const [isRoleBarExpanded, setIsRoleBarExpanded] = useState<boolean>(true);

  // Master Data State (Live Account Statuses)
  const [accounts, setAccounts] = useState<DepositAccountMaster[]>(INITIAL_DEPOSIT_ACCOUNTS);
  const [requests, setRequests] = useState<StatusChangeRequest[]>(INITIAL_REQUESTS);
  const [notifications, setNotifications] = useState<OutcomeNotification[]>([]);

  // Treasury Creator Filters
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'Active' | 'Inactive'>('ALL');
  const [ddoFilter, setDdoFilter] = useState<string>('ALL');
  const [accountSearch, setAccountSearch] = useState<string>('');

  // Form State (10 Fields)
  const [selectedAccountNumber, setSelectedAccountNumber] = useState<string>('');
  const [requestedAction, setRequestedAction] = useState<RequestedAction | ''>('');
  const [reason, setReason] = useState<string>('');
  const [creatorRemarks, setCreatorRemarks] = useState<string>('');
  const [ackPendingClaims, setAckPendingClaims] = useState<boolean>(false);
  const [editingReturnedReqId, setEditingReturnedReqId] = useState<string | null>(null);
  const [submitAttempted, setSubmitAttempted] = useState<boolean>(false);

  // Verifier / Approver State
  const [selectedReqId, setSelectedReqId] = useState<string | null>(null);
  const [objectionFlag, setObjectionFlag] = useState<'WITHOUT_OBJECTION' | 'WITH_OBJECTION'>('WITHOUT_OBJECTION');
  const [actionRemarks, setActionRemarks] = useState<string>('');

  // Modals & Toast
  const [showNotifModal, setShowNotifModal] = useState<boolean>(false);
  const [toast, setToast] = useState<{ type: 'success' | 'warning' | 'error'; message: string } | null>(null);

  const showToast = (type: 'success' | 'warning' | 'error', message: string) => {
    setToast({ type, message });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 4500);
  };

  // Distinct DDOs for filter dropdown
  const ddoOptions = useMemo(() => {
    const map = new Map<string, string>();
    accounts.forEach((a) => map.set(a.ddoCode, a.ddoName));
    return Array.from(map.entries()).map(([code, name]) => ({ code, name }));
  }, [accounts]);

  // Filtered Deposit Accounts for Deposit Account Number Dropdown
  const filteredAccounts = useMemo(() => {
    const q = accountSearch.trim().toLowerCase();
    return accounts.filter((acc) => {
      const statusOk = statusFilter === 'ALL' || acc.status === statusFilter;
      const ddoOk = ddoFilter === 'ALL' || acc.ddoCode === ddoFilter;
      const searchOk =
        !q ||
        acc.accountNumber.toLowerCase().includes(q) ||
        acc.ddoCode.toLowerCase().includes(q) ||
        acc.operatorName.toLowerCase().includes(q);
      return statusOk && ddoOk && searchOk;
    });
  }, [accounts, statusFilter, ddoFilter, accountSearch]);

  const selectedAccount = useMemo(
    () => accounts.find((a) => a.accountNumber === selectedAccountNumber) || null,
    [accounts, selectedAccountNumber]
  );

  // Select account from table or dropdown
  const handleSelectAccount = (accountNo: string) => {
    setSelectedAccountNumber(accountNo);
    const acc = accounts.find((a) => a.accountNumber === accountNo);
    if (acc) {
      setRequestedAction(acc.status === 'Active' ? 'Deactivate' : 'Activate');
    } else {
      setRequestedAction('');
    }
    setAckPendingClaims(false);
    setSubmitAttempted(false);
  };

  // Balance validation rule: Deactivation allowed ONLY when balance is ₹0.00
  const isNonZeroDeactivationBlocked =
    Boolean(selectedAccount) && requestedAction === 'Deactivate' && (selectedAccount?.currentBalance ?? 0) !== 0;

  const hasPendingClaims = Boolean(selectedAccount && selectedAccount.pendingClaims.length > 0);

  // Load returned request for correction
  const handleLoadReturnedRequest = (req: StatusChangeRequest) => {
    setSelectedAccountNumber(req.accountNumber);
    setRequestedAction(req.requestedAction);
    setReason(req.reason);
    setCreatorRemarks(req.creatorRemarks);
    setAckPendingClaims(false);
    setEditingReturnedReqId(req.id);
    setSubmitAttempted(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Push Notification
  const addNotification = (
    requestId: string,
    title: string,
    message: string,
    severity: OutcomeNotification['severity']
  ) => {
    setNotifications((prev) => [
      {
        id: nextNotifId(),
        requestId,
        title,
        message,
        severity,
        timestamp: getCurrentTimestamp(),
        read: false,
      },
      ...prev,
    ]);
  };

  // Submit Activation / Deactivation Request (Treasury Creator)
  const handleCreatorSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitAttempted(true);

    if (!selectedAccount) {
      showToast('error', 'Please select a valid Deposit Account Number.');
      return;
    }
    if (!requestedAction) {
      showToast('error', 'Please select a valid Requested Action (Activate / Deactivate).');
      return;
    }
    if (selectedAccount.status === 'Active' && requestedAction !== 'Deactivate') {
      showToast('error', 'An Active account can only be requested for Deactivation.');
      return;
    }
    if (selectedAccount.status === 'Inactive' && requestedAction !== 'Activate') {
      showToast('error', 'An Inactive account can only be requested for Activation.');
      return;
    }
    if (requestedAction === 'Deactivate' && selectedAccount.currentBalance !== 0) {
      showToast(
        'error',
        `Deactivation blocked: Deposit Account ${selectedAccount.accountNumber} has balance ${formatINR(
          selectedAccount.currentBalance
        )}. Balance must be ₹0.00.`
      );
      return;
    }
    if (requestedAction === 'Deactivate' && selectedAccount.pendingClaims.length > 0 && !ackPendingClaims) {
      showToast(
        'warning',
        'Please acknowledge the pending claims/bills warning before submitting deactivation.'
      );
      return;
    }
    if (!reason.trim()) {
      showToast('error', 'Reason for Activation/Deactivation is mandatory.');
      return;
    }
    if (reason.length > 500 || creatorRemarks.length > 500) {
      showToast('error', 'Reason and Creator Remarks cannot exceed 500 characters.');
      return;
    }

    const nowTs = getCurrentTimestamp();

    if (editingReturnedReqId) {
      setRequests((prev) =>
        prev.map((r) =>
          r.id !== editingReturnedReqId
            ? r
            : {
              ...r,
              accountNumber: selectedAccount.accountNumber,
              ddoCode: selectedAccount.ddoCode,
              ddoName: selectedAccount.ddoName,
              depositType: selectedAccount.depositType,
              operatorName: selectedAccount.operatorName,
              hoa: selectedAccount.hoa,
              currentBalance: selectedAccount.currentBalance,
              currentStatusAtSubmission: selectedAccount.status,
              requestedAction,
              reason: reason.trim(),
              creatorRemarks: creatorRemarks.trim(),
              pendingClaimsCount: selectedAccount.pendingClaims.length,
              pendingClaimsSnapshot: selectedAccount.pendingClaims,
              workflowStatus: 'PENDING_VERIFIER',
              returnReason: undefined,
              auditTrail: [
                ...r.auditTrail,
                {
                  id: nextAuditId(),
                  timestamp: nowTs,
                  actorRole: 'Treasury Creator',
                  actorName: 'Shri M. K. Dubey',
                  action: 'Corrected & Resubmitted to Treasury Verifier',
                  remarks: reason.trim(),
                },
              ],
            }
        )
      );
      showToast('success', `Request ${editingReturnedReqId} resubmitted to Treasury Verifier.`);
      setEditingReturnedReqId(null);
    } else {
      const newId = nextRequestId();
      const newReq: StatusChangeRequest = {
        id: newId,
        accountNumber: selectedAccount.accountNumber,
        ddoCode: selectedAccount.ddoCode,
        ddoName: selectedAccount.ddoName,
        depositType: selectedAccount.depositType,
        operatorName: selectedAccount.operatorName,
        hoa: selectedAccount.hoa,
        currentBalance: selectedAccount.currentBalance,
        currentStatusAtSubmission: selectedAccount.status,
        requestedAction,
        reason: reason.trim(),
        creatorRemarks: creatorRemarks.trim(),
        pendingClaimsCount: selectedAccount.pendingClaims.length,
        pendingClaimsSnapshot: selectedAccount.pendingClaims,
        workflowStatus: 'PENDING_VERIFIER',
        submittedBy: 'Shri M. K. Dubey (Treasury Creator)',
        submittedAt: nowTs,
        auditTrail: [
          {
            id: nextAuditId(),
            timestamp: nowTs,
            actorRole: 'Treasury Creator',
            actorName: 'Shri M. K. Dubey',
            action: `${requestedAction} Request Submitted to Treasury Verifier`,
            remarks: reason.trim(),
          },
        ],
      };

      setRequests((prev) => [newReq, ...prev]);
      showToast(
        'success',
        `${requestedAction} request ${newId} for ${selectedAccount.accountNumber} submitted to Treasury Verifier.`
      );
    }

    setReason('');
    setCreatorRemarks('');
    setAckPendingClaims(false);
    setSubmitAttempted(false);
  };

  // Treasury Verifier Forward Decision (With or Without Objection)
  const handleVerifierForward = (req: StatusChangeRequest) => {
    const trimmed = actionRemarks.trim();
    if (objectionFlag === 'WITH_OBJECTION' && !trimmed) {
      showToast('error', 'Please enter objection details when forwarding With Objection.');
      return;
    }

    const nowTs = getCurrentTimestamp();
    const flagLabel = objectionFlag === 'WITH_OBJECTION' ? 'With Objection' : 'Without Objection';
    const note = trimmed || `Verified account details and forwarded ${flagLabel.toLowerCase()}.`;

    setRequests((prev) =>
      prev.map((r) =>
        r.id !== req.id
          ? r
          : {
            ...r,
            verifierObjectionFlag: objectionFlag,
            verifierRemarks: note,
            workflowStatus: 'PENDING_APPROVER',
            auditTrail: [
              ...r.auditTrail,
              {
                id: nextAuditId(),
                timestamp: nowTs,
                actorRole: 'Treasury Verifier',
                actorName: 'Smt. R. Sharma',
                action: `Verified & Forwarded to Treasury Approver (${flagLabel})`,
                remarks: note,
              },
            ],
          }
      )
    );

    showToast('success', `Request ${req.id} forwarded to Treasury Approver (${flagLabel}).`);
    setActionRemarks('');
    setObjectionFlag('WITHOUT_OBJECTION');
    setSelectedReqId(null);
  };

  // Treasury Approver Decision (Approve / Return / Reject)
  const handleApproverDecision = (
    req: StatusChangeRequest,
    decision: 'APPROVE' | 'RETURN' | 'REJECT'
  ) => {
    const trimmed = actionRemarks.trim();
    if ((decision === 'RETURN' || decision === 'REJECT') && !trimmed) {
      showToast('error', `Remarks are mandatory when ${decision === 'RETURN' ? 'returning' : 'rejecting'} a request.`);
      return;
    }

    const nowTs = getCurrentTimestamp();

    if (decision === 'RETURN') {
      setRequests((prev) =>
        prev.map((r) =>
          r.id !== req.id
            ? r
            : {
              ...r,
              workflowStatus: 'RETURNED_TO_CREATOR',
              returnReason: trimmed,
              auditTrail: [
                ...r.auditTrail,
                {
                  id: nextAuditId(),
                  timestamp: nowTs,
                  actorRole: 'Treasury Approver',
                  actorName: 'Shri D. P. Singh',
                  action: 'Returned to Treasury Creator for Corrections',
                  remarks: trimmed,
                },
              ],
            }
        )
      );
      addNotification(
        req.id,
        `Request ${req.id} Returned`,
        `Treasury Approver returned ${req.requestedAction} request for ${req.accountNumber} to Treasury Creator. Reason: "${trimmed}".`,
        'warning'
      );
      showToast('warning', `Request ${req.id} returned to Treasury Creator.`);
    } else if (decision === 'REJECT') {
      setRequests((prev) =>
        prev.map((r) =>
          r.id !== req.id
            ? r
            : {
              ...r,
              workflowStatus: 'REJECTED',
              rejectionReason: trimmed,
              auditTrail: [
                ...r.auditTrail,
                {
                  id: nextAuditId(),
                  timestamp: nowTs,
                  actorRole: 'Treasury Approver',
                  actorName: 'Shri D. P. Singh',
                  action: 'Request Rejected',
                  remarks: trimmed,
                },
              ],
            }
        )
      );
      addNotification(
        req.id,
        `Request ${req.id} Rejected`,
        `Treasury Approver rejected ${req.requestedAction} request for ${req.accountNumber}. Account status remains ${req.currentStatusAtSubmission}. Reason: "${trimmed}".`,
        'danger'
      );
      showToast('error', `Request ${req.id} rejected.`);
    } else {
      // APPROVE -> Update Deposit Account Status & freeze pending claims if Deactivated
      const newAccountStatus: AccountStatus = req.requestedAction === 'Deactivate' ? 'Inactive' : 'Active';
      const approvalNote = trimmed || `Approved ${req.requestedAction} for account ${req.accountNumber}.`;

      setAccounts((prev) =>
        prev.map((acc) => {
          if (acc.accountNumber !== req.accountNumber) return acc;
          return {
            ...acc,
            status: newAccountStatus,
            pendingClaims:
              newAccountStatus === 'Inactive'
                ? acc.pendingClaims.map((c) => ({
                  ...c,
                  stage: 'Blocked — Cannot Process (Account Deactivated)',
                }))
                : acc.pendingClaims,
          };
        })
      );

      setRequests((prev) =>
        prev.map((r) =>
          r.id !== req.id
            ? r
            : {
              ...r,
              workflowStatus: 'APPROVED',
              auditTrail: [
                ...r.auditTrail,
                {
                  id: nextAuditId(),
                  timestamp: nowTs,
                  actorRole: 'Treasury Approver',
                  actorName: 'Shri D. P. Singh',
                  action: `Approved — Account Status Updated to ${newAccountStatus}`,
                  remarks: approvalNote,
                },
              ],
            }
        )
      );

      addNotification(
        req.id,
        `Deposit Account ${newAccountStatus} (${req.accountNumber})`,
        `Request ${req.id} approved by Treasury Approver. Deposit Account ${req.accountNumber} (${req.depositType}) is now ${newAccountStatus}.${newAccountStatus === 'Inactive'
          ? ' Cyber Treasury deposits, CF By-Transfers, and withdrawals are now disabled.'
          : ' Account is now active for treasury operations.'
        }`,
        'success'
      );
      showToast('success', `Approved! Account ${req.accountNumber} is now ${newAccountStatus}.`);
    }

    setActionRemarks('');
    setSelectedReqId(null);
  };

  // Pending Queues
  const verifierQueue = useMemo(() => requests.filter((r) => r.workflowStatus === 'PENDING_VERIFIER'), [requests]);
  const approverQueue = useMemo(() => requests.filter((r) => r.workflowStatus === 'PENDING_APPROVER'), [requests]);
  const returnedRequests = useMemo(
    () => requests.filter((r) => r.workflowStatus === 'RETURNED_TO_CREATOR'),
    [requests]
  );

  const activeQueue = useMemo(
    () =>
      activeRole === 'TREASURY_VERIFIER'
        ? verifierQueue
        : activeRole === 'TREASURY_APPROVER'
          ? approverQueue
          : [],
    [activeRole, verifierQueue, approverQueue]
  );
  const selectedReviewRequest = useMemo(
    () => activeQueue.find((r) => r.id === selectedReqId) || null,
    [activeQueue, selectedReqId]
  );

  const activeRoleMeta = ROLE_CONFIG.find((r) => r.role === activeRole)!;
  const unreadNotifs = notifications.filter((n) => !n.read).length;

  return (
    <CommentLayer screenId="sprint6-story6-deposit-account-activation-deactivation" moduleName="deposit">
      <div className="da-status-screen">
        {/* Toast Banner */}
        {toast && (
          <div className={`da-toast ${toast.type}`}>
            {toast.type === 'success' && <CheckCircle2 size={18} />}
            {toast.type === 'warning' && <AlertCircle size={18} />}
            {toast.type === 'error' && <XCircle size={18} />}
            <span>{toast.message}</span>
          </div>
        )}

        {/* --- HEADER --- */}
        <div className="da-header-card">
          <div className="da-header-left">
            <div className="da-breadcrumb-pill">
              <Layers size={13} />
              <span>IFMIS Next Gen • Deposit Management → Account Activation / Deactivation</span>
            </div>
            <h1 className="da-title">
              <Power size={26} color="#7C3AED" />
              <span>Deposit Account Activation / Deactivation</span>
            </h1>
          </div>

          <div className="da-header-right">
            <button
              type="button"
              className="da-btn da-btn-outline-purple"
              onClick={() => {
                setShowNotifModal(true);
                setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
              }}
            >
              <Bell size={16} />
              <span>Outcome Notifications</span>
              {unreadNotifs > 0 && <span className="da-badge-count alert">{unreadNotifs}</span>}
            </button>
          </div>
        </div>

        {/* --- ROLE SWITCHER (COLLAPSIBLE) --- */}
        <div className="da-role-bar-card">
          <div className="da-role-bar-top">
            <span className="da-role-label">
              <UserCheck size={14} /> Active Workflow Role ({activeRoleMeta.officerName})
              {!isRoleBarExpanded && (
                <span className="da-chip info" style={{ textTransform: 'none' }}>
                  {activeRoleMeta.shortLabel}
                </span>
              )}
            </span>
            <div className="da-role-right-controls">
              <span style={{ fontSize: '12px', color: '#64748B', fontWeight: 500 }}>
                Switch role to review &amp; approve
              </span>
              <button
                type="button"
                className="da-toggle-btn"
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
            <div className="da-role-pills">
              {ROLE_CONFIG.map((cfg) => {
                const count =
                  cfg.role === 'TREASURY_CREATOR'
                    ? returnedRequests.length
                    : cfg.role === 'TREASURY_VERIFIER'
                      ? verifierQueue.length
                      : approverQueue.length;
                return (
                  <button
                    key={cfg.role}
                    type="button"
                    className={`da-role-btn ${activeRole === cfg.role ? 'active' : ''}`}
                    onClick={() => {
                      setActiveRole(cfg.role);
                      setSelectedReqId(null);
                      setActionRemarks('');
                      setObjectionFlag('WITHOUT_OBJECTION');
                    }}
                  >
                    <span>{cfg.label}</span>
                    {count > 0 && (
                      <span className={`da-badge-count ${cfg.role === 'TREASURY_APPROVER' ? 'alert' : ''}`}>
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
            VIEW 1: TREASURY CREATOR
            ==================================================================== */}
        {activeRole === 'TREASURY_CREATOR' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            {/* Returned Requests Alert */}
            {returnedRequests.length > 0 && (
              <div className="da-returned-banner">
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <RotateCcw size={18} />
                  <div>
                    <strong>
                      {returnedRequests.length} Returned Request{returnedRequests.length > 1 ? 's' : ''}:
                    </strong>{' '}
                    {returnedRequests.map((r) => `${r.id} (${r.accountNumber})`).join(', ')}
                  </div>
                </div>
                <button
                  type="button"
                  className="da-btn da-btn-warning da-btn-sm"
                  onClick={() => handleLoadReturnedRequest(returnedRequests[0])}
                >
                  Load {returnedRequests[0].id} for Correction
                </button>
              </div>
            )}

            {/* 1. ACTIVATION / DEACTIVATION REQUEST FORM (ALL 10 FIELDS + FILTERS) */}
            <form onSubmit={handleCreatorSubmit} className="da-card">
              <div className="da-card-header">
                <div className="da-card-header-title">
                  <Power size={17} />
                  <span>
                    {editingReturnedReqId
                      ? `Edit Returned Request (${editingReturnedReqId})`
                      : 'Deposit Account Activation / Deactivation Form'}
                  </span>
                </div>
                {editingReturnedReqId && (
                  <button
                    type="button"
                    className="da-btn da-btn-secondary da-btn-sm"
                    onClick={() => {
                      setEditingReturnedReqId(null);
                      setReason('');
                      setCreatorRemarks('');
                    }}
                  >
                    Cancel Edit
                  </button>
                )}
              </div>

              <div className="da-card-body" style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
                {/* Filter Toolbar: Account Status, DDO & Account Search */}
                <div className="da-grid-3">
                  <div className="da-field">
                    <label className="da-label" htmlFor="da-status-filter">
                      <span>Account Status</span>
                    </label>
                    <select
                      id="da-status-filter"
                      className="da-select"
                      value={statusFilter}
                      onChange={(e) => {
                        const nextStatus = e.target.value as 'ALL' | 'Active' | 'Inactive';
                        setStatusFilter(nextStatus);
                        if (
                          selectedAccount &&
                          nextStatus !== 'ALL' &&
                          selectedAccount.status !== nextStatus
                        ) {
                          setSelectedAccountNumber('');
                          setRequestedAction('');
                        }
                      }}
                    >
                      <option value="ALL">All (Active &amp; Inactive)</option>
                      <option value="Active">Active</option>
                      <option value="Inactive">Inactive</option>
                    </select>
                  </div>

                  <div className="da-field">
                    <label className="da-label" htmlFor="da-ddo-filter">
                      <span>Filter by DDO</span>
                    </label>
                    <select
                      id="da-ddo-filter"
                      className="da-select"
                      value={ddoFilter}
                      onChange={(e) => setDdoFilter(e.target.value)}
                    >
                      <option value="ALL">All DDOs</option>
                      {ddoOptions.map((d) => (
                        <option key={d.code} value={d.code}>
                          {d.code} — {d.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="da-field">
                    <label className="da-label" htmlFor="da-acc-search">
                      <span>Search Deposit Account</span>
                    </label>
                    <div style={{ position: 'relative' }}>
                      <Search
                        size={15}
                        style={{
                          position: 'absolute',
                          left: '12px',
                          top: '50%',
                          transform: 'translateY(-50%)',
                          color: '#7C3AED',
                          pointerEvents: 'none',
                        }}
                      />
                      <input
                        id="da-acc-search"
                        type="text"
                        className="da-input"
                        style={{ paddingLeft: '36px' }}
                        placeholder="Search Account No., DDO Code, or Operator..."
                        value={accountSearch}
                        onChange={(e) => setAccountSearch(e.target.value)}
                      />
                    </div>
                  </div>
                </div>

                <div className="da-grid-3">
                  {/* Field 1: Deposit Account Number (Dropdown) */}
                  <div className="da-field">
                    <label className="da-label" htmlFor="da-account-select">
                      <span>
                        Deposit Account Number <span className="req">*</span>
                      </span>
                    </label>
                    <select
                      id="da-account-select"
                      className="da-select"
                      value={selectedAccountNumber}
                      onChange={(e) => handleSelectAccount(e.target.value)}
                    >
                      <option value="">-- Select Deposit Account Number --</option>
                      {filteredAccounts.map((acc) => (
                        <option key={acc.accountNumber} value={acc.accountNumber}>
                          {acc.accountNumber} ({acc.depositType} • {acc.status})
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Field 2: DDO Code (Autofetched Text) */}
                  <div className="da-field">
                    <label className="da-label">
                      <span>DDO Code</span>
                    </label>
                    <input
                      type="text"
                      className="da-input read-only da-mono"
                      value={selectedAccount ? `${selectedAccount.ddoCode} (${selectedAccount.ddoName})` : ''}
                      placeholder="Auto-fetched from account"
                      readOnly
                    />
                  </div>

                  {/* Field 3: Deposit Type (Autofetched PD/CCD/CrCD) */}
                  <div className="da-field">
                    <label className="da-label">
                      <span>Deposit Type</span>
                    </label>
                    <input
                      type="text"
                      className="da-input read-only"
                      value={selectedAccount ? selectedAccount.depositType : ''}
                      placeholder="Auto-fetched (PD/CCD/CrCD)"
                      readOnly
                    />
                  </div>

                  {/* Field 4: Operator Name (Autofetched) */}
                  <div className="da-field">
                    <label className="da-label">
                      <span>Operator Name</span>
                    </label>
                    <input
                      type="text"
                      className="da-input read-only"
                      value={selectedAccount ? selectedAccount.operatorName : ''}
                      placeholder="Auto-fetched from account"
                      readOnly
                    />
                  </div>

                  {/* Field 5: Head of Account (HoA) mapped by Deposit Type */}
                  <div className="da-field">
                    <label className="da-label">
                      <span>Head of Account (HoA)</span>
                    </label>
                    <input
                      type="text"
                      maxLength={50}
                      className="da-input read-only da-mono"
                      value={selectedAccount ? selectedAccount.hoa : ''}
                      placeholder="Mapped according to Deposit Type"
                      readOnly
                    />
                    {selectedAccount && (
                      <span style={{ fontSize: '11px', color: '#6D28D9', fontWeight: 600 }}>
                        {selectedAccount.hoaMappingNote}
                      </span>
                    )}
                  </div>

                  {/* Field 6: Current Balance (Decimal 18,2) */}
                  <div className="da-field">
                    <label className="da-label">
                      <span>Current Balance (₹)</span>
                    </label>
                    <input
                      type="text"
                      className={`da-input read-only da-mono ${selectedAccount
                        ? selectedAccount.currentBalance === 0
                          ? 'balance-zero'
                          : 'balance-nonzero'
                        : ''
                        }`}
                      value={selectedAccount ? formatINR(selectedAccount.currentBalance) : ''}
                      placeholder="Auto-fetched balance"
                      readOnly
                    />
                  </div>
                </div>

                <div className="da-grid-2">
                  {/* Field 7: Current Account Status */}
                  <div className="da-field">
                    <label className="da-label">
                      <span>Current Account Status</span>
                    </label>
                    <input
                      type="text"
                      maxLength={10}
                      className="da-input read-only"
                      value={selectedAccount ? selectedAccount.status : ''}
                      placeholder="Auto-fetched status"
                      readOnly
                    />
                  </div>

                  {/* Field 8: Requested Action (Dropdown) */}
                  <div className="da-field">
                    <label className="da-label" htmlFor="da-requested-action">
                      <span>
                        Request Action <span className="req">*</span>
                      </span>
                    </label>
                    <select
                      id="da-requested-action"
                      className="da-select"
                      value={requestedAction}
                      onChange={(e) => setRequestedAction(e.target.value as RequestedAction | '')}
                    >
                      <option value="">-- Select Action --</option>
                      <option value="Activate">Activate (Inactive → Active)</option>
                      <option value="Deactivate">Deactivate (Active → Inactive)</option>
                    </select>
                  </div>
                </div>

                {/* Status / Action Mismatch Warning */}
                {selectedAccount &&
                  requestedAction &&
                  ((selectedAccount.status === 'Active' && requestedAction === 'Activate') ||
                    (selectedAccount.status === 'Inactive' && requestedAction === 'Deactivate')) && (
                    <div className="da-error-banner">
                      <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
                      <div>
                        <strong>Invalid Action for Current Status:</strong> Account{' '}
                        <span className="da-mono">{selectedAccount.accountNumber}</span> is already{' '}
                        <strong>{selectedAccount.status}</strong>. Please choose{' '}
                        <strong>{selectedAccount.status === 'Active' ? 'Deactivate' : 'Activate'}</strong>.
                      </div>
                    </div>
                  )}

                {/* Rule 6 Validation Error: Non-Zero Balance prevents Deactivation */}
                {isNonZeroDeactivationBlocked && selectedAccount && (
                  <div className="da-error-banner">
                    <Ban size={20} style={{ flexShrink: 0, marginTop: '2px' }} />
                    <div>
                      <strong>Deactivation Not Permitted — Non-Zero Balance:</strong> Deposit Account{' '}
                      <span className="da-mono">{selectedAccount.accountNumber}</span> currently holds a balance of{' '}
                      <strong>{formatINR(selectedAccount.currentBalance)}</strong>. Per Treasury rules, deactivation is
                      allowed <strong>only when Current Balance is ₹0.00</strong>.
                    </div>
                  </div>
                )}

                {/* Pending Claims / Bills Warning shown FIRST before deactivation */}
                {selectedAccount && requestedAction === 'Deactivate' && hasPendingClaims && (
                  <div className="da-warning-banner">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 800 }}>
                      <AlertTriangle size={18} />
                      <span>
                        Pending Claims / Bills Detected ({selectedAccount.pendingClaims.length}) — Review Before
                        Deactivation
                      </span>
                    </div>
                    <p style={{ margin: 0, fontSize: '12.5px', lineHeight: 1.5 }}>
                      The following claims/bills are pending under account{' '}
                      <strong className="da-mono">{selectedAccount.accountNumber}</strong>. If you proceed with
                      deactivation, <strong>these pending claims/bills cannot be processed later</strong>:
                    </p>
                    <div className="da-table-wrap">
                      <table className="da-table">
                        <thead>
                          <tr>
                            <th>Claim / Bill ID</th>
                            <th>Claim Type</th>
                            <th>Submitted Date</th>
                            <th>Amount (₹)</th>
                            <th>Current Stage</th>
                          </tr>
                        </thead>
                        <tbody>
                          {selectedAccount.pendingClaims.map((c) => (
                            <tr key={c.claimId}>
                              <td className="da-mono">{c.claimId}</td>
                              <td>{c.claimType}</td>
                              <td>{c.submittedDate}</td>
                              <td className="da-mono">{formatINR(c.amount)}</td>
                              <td>
                                <span className="da-chip warning">{c.stage}</span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 700, cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={ackPendingClaims}
                        onChange={(e) => setAckPendingClaims(e.target.checked)}
                      />
                      <span>
                        I have reviewed the pending claims/bills above and confirm deactivation (pending claims/bills
                        will no longer be processable).
                      </span>
                    </label>
                  </div>
                )}

                {/* Impact Summary when Deactivate is selected */}
                {selectedAccount && requestedAction === 'Deactivate' && (
                  <div className="da-impact-box">
                    <strong>Impact of Deposit Account Deactivation:</strong>
                    <ul>
                      <li>1. The account will <strong>not</strong> be available at Cyber Treasury for deposit of amount.</li>
                      <li>2. The account will <strong>not</strong> be available for By-Transfer from Consolidated Fund of the State.</li>
                      <li>3. The account will <strong>not</strong> be available for withdrawal or making any By-Transfer from the account.</li>
                      <li>4. Any pending claims/bills in this account <strong>cannot be processed later</strong> once deactivated.</li>
                    </ul>
                  </div>
                )}

                {/* Fields 9 & 10: Reason (Mandatory) & Creator Remarks (Optional) */}
                <div className="da-grid-2">
                  <div className="da-field">
                    <label className="da-label" htmlFor="da-reason">
                      <span>
                        Reason for {requestedAction || 'Activation/Deactivation'} <span className="req">*</span>
                      </span>
                    </label>
                    <textarea
                      id="da-reason"
                      className="da-textarea"
                      rows={3}
                      maxLength={500}
                      placeholder={
                        requestedAction === 'Activate'
                          ? 'Enter suitable justification for reactivating this deposit account (mandatory)...'
                          : 'Enter suitable justification for deactivating this deposit account (mandatory)...'
                      }
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                    />
                    {submitAttempted && !reason.trim() && (
                      <span style={{ color: '#DC2626', fontSize: '12px', fontWeight: 600 }}>
                        Reason is mandatory.
                      </span>
                    )}
                  </div>

                  <div className="da-field">
                    <label className="da-label" htmlFor="da-creator-remarks">
                      <span>Creator Remarks (Optional)</span>
                    </label>
                    <textarea
                      id="da-creator-remarks"
                      className="da-textarea"
                      rows={3}
                      maxLength={500}
                      placeholder="Optional supporting remarks or reference memo details (max 500 characters)..."
                      value={creatorRemarks}
                      onChange={(e) => setCreatorRemarks(e.target.value)}
                    />
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
                  <button
                    type="button"
                    className="da-btn da-btn-secondary"
                    onClick={() => {
                      setSelectedAccountNumber('');
                      setRequestedAction('');
                      setReason('');
                      setCreatorRemarks('');
                      setAckPendingClaims(false);
                      setEditingReturnedReqId(null);
                      setSubmitAttempted(false);
                    }}
                  >
                    <RotateCcw size={15} /> Reset Form
                  </button>
                  <button
                    type="submit"
                    className="da-btn da-btn-primary"
                    disabled={isNonZeroDeactivationBlocked}
                  >
                    <Send size={15} />{' '}
                    {editingReturnedReqId
                      ? 'Resubmit to Treasury Verifier'
                      : 'Submit Request to Treasury Verifier'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        )}

        {/* ====================================================================
            VIEW 2: TREASURY VERIFIER & TREASURY APPROVER
            ==================================================================== */}
        {activeRole !== 'TREASURY_CREATOR' && (
          <div className="da-workflow-grid">
            {/* Left Column: Pending Queue */}
            <div className="da-card">
              <div className="da-card-header">
                <div className="da-card-header-title">
                  <Layers size={16} />
                  <span>Pending Queue ({activeQueue.length})</span>
                </div>
              </div>
              <div className="da-card-body" style={{ padding: '14px' }}>
                {activeQueue.length === 0 ? (
                  <div className="da-empty-state">
                    No requests currently pending at <strong>{activeRoleMeta.label}</strong> level.
                  </div>
                ) : (
                  <div className="da-queue-list">
                    {activeQueue.map((req) => (
                      <div
                        key={req.id}
                        className={`da-queue-item ${selectedReqId === req.id ? 'selected' : ''}`}
                        onClick={() => {
                          setSelectedReqId(req.id);
                          setActionRemarks('');
                          setObjectionFlag('WITHOUT_OBJECTION');
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span className="da-mono" style={{ color: '#5B21B6', fontSize: '13px' }}>
                            {req.id}
                          </span>
                          <span className={`da-chip ${req.requestedAction === 'Activate' ? 'active' : 'inactive'}`}>
                            {req.requestedAction}
                          </span>
                        </div>
                        <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#0F172A' }} className="da-mono">
                          {req.accountNumber}
                        </div>
                        <div style={{ fontSize: '12px', color: '#475569' }}>
                          {req.depositType} • {req.ddoCode} • Bal: {formatINR(req.currentBalance)}
                        </div>
                        {req.verifierObjectionFlag === 'WITH_OBJECTION' && (
                          <span className="da-chip warning" style={{ width: 'fit-content' }}>
                            Verifier Flag: With Objection
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Right Column: Review & Decision Panel */}
            <div className="da-card">
              <div className="da-card-header">
                <div className="da-card-header-title">
                  <ShieldCheck size={16} />
                  <span>{activeRoleMeta.label} — Inspection &amp; Action</span>
                </div>
              </div>
              <div className="da-card-body">
                {!selectedReviewRequest ? (
                  <div className="da-empty-state" style={{ padding: '70px 20px' }}>
                    Select a request from the left queue to inspect account details, verify rules, and take action.
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        gap: '10px',
                        paddingBottom: '12px',
                        borderBottom: '1px solid #E9D5FF',
                      }}
                    >
                      <div>
                        <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 800, color: '#1E1B4B' }}>
                          {selectedReviewRequest.id} — {selectedReviewRequest.requestedAction} Deposit Account
                        </h2>
                        <div style={{ display: 'flex', gap: '8px', marginTop: '6px', flexWrap: 'wrap' }}>
                          <span className="da-chip pending">{getWorkflowLabel(selectedReviewRequest.workflowStatus)}</span>
                          <span
                            className={`da-chip ${selectedReviewRequest.requestedAction === 'Activate' ? 'active' : 'inactive'
                              }`}
                          >
                            {selectedReviewRequest.currentStatusAtSubmission} →{' '}
                            {selectedReviewRequest.requestedAction === 'Activate' ? 'Active' : 'Inactive'}
                          </span>
                        </div>
                      </div>
                      <div style={{ fontSize: '12px', color: '#64748B', textAlign: 'right' }}>
                        <div>{selectedReviewRequest.submittedBy}</div>
                        <div>{selectedReviewRequest.submittedAt}</div>
                      </div>
                    </div>

                    {/* Account Details Grid */}
                    <div className="da-info-grid">
                      <div className="da-info-box">
                        <label>Deposit Account Number</label>
                        <span className="da-mono">{selectedReviewRequest.accountNumber}</span>
                      </div>
                      <div className="da-info-box">
                        <label>DDO Code &amp; Name</label>
                        <span>
                          {selectedReviewRequest.ddoCode} — {selectedReviewRequest.ddoName}
                        </span>
                      </div>
                      <div className="da-info-box">
                        <label>Deposit Type</label>
                        <span>{selectedReviewRequest.depositType}</span>
                      </div>
                      <div className="da-info-box">
                        <label>Operator Name</label>
                        <span>{selectedReviewRequest.operatorName}</span>
                      </div>
                      <div className="da-info-box">
                        <label>Head of Account (HoA)</label>
                        <span className="da-mono">{selectedReviewRequest.hoa}</span>
                      </div>
                      <div className="da-info-box">
                        <label>Current Balance</label>
                        <span className="da-mono" style={{ color: '#047857' }}>
                          {formatINR(selectedReviewRequest.currentBalance)}
                        </span>
                      </div>
                    </div>

                    {/* Pending Claims Warning if any */}
                    {selectedReviewRequest.pendingClaimsCount > 0 && (
                      <div className="da-warning-banner">
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 800 }}>
                          <ShieldAlert size={18} />
                          <span>
                            {selectedReviewRequest.pendingClaimsCount} Pending Claim(s)/Bill(s) Attached to This Account
                          </span>
                        </div>
                        <p style={{ margin: 0, fontSize: '12.5px' }}>
                          Creator has acknowledged that approving deactivation will permanently prevent processing these
                          pending claims/bills later.
                        </p>
                      </div>
                    )}

                    {/* Verifier Objection Banner for Approver */}
                    {activeRole === 'TREASURY_APPROVER' && selectedReviewRequest.verifierObjectionFlag && (
                      <div
                        className={
                          selectedReviewRequest.verifierObjectionFlag === 'WITH_OBJECTION'
                            ? 'da-warning-banner'
                            : 'da-impact-box'
                        }
                      >
                        <strong>
                          Treasury Verifier Finding:{' '}
                          {selectedReviewRequest.verifierObjectionFlag === 'WITH_OBJECTION'
                            ? 'Forwarded WITH OBJECTION'
                            : 'Forwarded WITHOUT OBJECTION'}
                        </strong>
                        <div>&ldquo;{selectedReviewRequest.verifierRemarks}&rdquo;</div>
                      </div>
                    )}

                    {/* Creator Reason & Remarks */}
                    <div className="da-grid-2">
                      <div className="da-info-box">
                        <label>Reason for {selectedReviewRequest.requestedAction}</label>
                        <span>{selectedReviewRequest.reason}</span>
                      </div>
                      <div className="da-info-box">
                        <label>Creator Remarks</label>
                        <span>{selectedReviewRequest.creatorRemarks || '—'}</span>
                      </div>
                    </div>

                    {/* Audit Trail */}
                    <div>
                      <h4 style={{ fontSize: '13px', fontWeight: 800, color: '#5B21B6', marginBottom: '8px' }}>
                        Audit Trail
                      </h4>
                      <div className="da-audit-timeline">
                        {selectedReviewRequest.auditTrail.map((aud) => (
                          <div key={aud.id} className="da-audit-item">
                            <div className="da-audit-dot" />
                            <div className="da-audit-content">
                              <div className="da-audit-head">
                                <strong>
                                  {aud.actorRole} ({aud.actorName})
                                </strong>
                                <span className="da-audit-time">{aud.timestamp}</span>
                              </div>
                              <div style={{ fontWeight: 700, color: '#1E293B' }}>{aud.action}</div>
                              <div style={{ color: '#475569', fontStyle: 'italic' }}>&ldquo;{aud.remarks}&rdquo;</div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Action Panel */}
                    <div className="da-action-panel">
                      <h4 style={{ margin: '0 0 12px 0', fontSize: '14px', color: '#4C1D95' }}>
                        Take Decision as {activeRoleMeta.label}
                      </h4>

                      {activeRole === 'TREASURY_VERIFIER' && (
                        <div className="da-objection-toggle">
                          <label
                            className={`da-radio-pill ${objectionFlag === 'WITHOUT_OBJECTION' ? 'selected-ok' : ''}`}
                          >
                            <input
                              type="radio"
                              name="objectionFlag"
                              checked={objectionFlag === 'WITHOUT_OBJECTION'}
                              onChange={() => setObjectionFlag('WITHOUT_OBJECTION')}
                            />
                            <span>Verify Without Objection</span>
                          </label>
                          <label
                            className={`da-radio-pill ${objectionFlag === 'WITH_OBJECTION' ? 'selected-obj' : ''}`}
                          >
                            <input
                              type="radio"
                              name="objectionFlag"
                              checked={objectionFlag === 'WITH_OBJECTION'}
                              onChange={() => setObjectionFlag('WITH_OBJECTION')}
                            />
                            <span>Verify With Objection</span>
                          </label>
                        </div>
                      )}

                      <div className="da-field">
                        <label className="da-label">
                          <span>
                            {activeRole === 'TREASURY_VERIFIER'
                              ? objectionFlag === 'WITH_OBJECTION'
                                ? 'Objection Details (Mandatory)'
                                : 'Verifier Remarks (Optional)'
                              : 'Approver Remarks (Mandatory for Return / Reject)'}
                          </span>
                        </label>
                        <textarea
                          className="da-textarea"
                          rows={2}
                          maxLength={500}
                          placeholder="Enter verification / approval / return / rejection remarks..."
                          value={actionRemarks}
                          onChange={(e) => setActionRemarks(e.target.value)}
                        />
                      </div>

                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', marginTop: '14px' }}>
                        {activeRole === 'TREASURY_VERIFIER' && (
                          <button
                            type="button"
                            className="da-btn da-btn-success"
                            onClick={() => handleVerifierForward(selectedReviewRequest)}
                          >
                            <ArrowRight size={15} /> Verify &amp; Forward to Treasury Approver (
                            {objectionFlag === 'WITH_OBJECTION' ? 'With Objection' : 'Without Objection'})
                          </button>
                        )}

                        {activeRole === 'TREASURY_APPROVER' && (
                          <>
                            <button
                              type="button"
                              className="da-btn da-btn-success"
                              onClick={() => handleApproverDecision(selectedReviewRequest, 'APPROVE')}
                            >
                              <CheckCircle2 size={15} /> Approve Request (Update Status to{' '}
                              {selectedReviewRequest.requestedAction === 'Activate' ? 'Active' : 'Inactive'})
                            </button>
                            <button
                              type="button"
                              className="da-btn da-btn-warning"
                              onClick={() => handleApproverDecision(selectedReviewRequest, 'RETURN')}
                            >
                              <RotateCcw size={15} /> Return to Treasury Creator
                            </button>
                            <button
                              type="button"
                              className="da-btn da-btn-danger"
                              onClick={() => handleApproverDecision(selectedReviewRequest, 'REJECT')}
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

        {/* ====================================================================
            MODAL: OUTCOME NOTIFICATIONS
            ==================================================================== */}
        {showNotifModal && (
          <div className="da-modal-overlay" onClick={() => setShowNotifModal(false)}>
            <div className="da-modal-box" onClick={(e) => e.stopPropagation()}>
              <div className="da-modal-header">
                <h3>
                  <Bell size={18} color="#7C3AED" />
                  <span>Account Status Outcome Notifications</span>
                </h3>
                <button
                  type="button"
                  className="da-btn da-btn-secondary da-btn-sm"
                  onClick={() => setShowNotifModal(false)}
                >
                  <X size={16} />
                </button>
              </div>
              <div className="da-modal-body">
                {notifications.length === 0 ? (
                  <div className="da-empty-state">
                    No final outcome notifications yet. Approve, return, or reject a request as Treasury Approver to
                    generate notifications.
                  </div>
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
                    </div>
                  ))
                )}
              </div>
              <div className="da-modal-footer">
                <button type="button" className="da-btn da-btn-primary" onClick={() => setShowNotifModal(false)}>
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

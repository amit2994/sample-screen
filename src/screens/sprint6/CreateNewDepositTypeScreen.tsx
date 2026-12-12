import React, { useState, useMemo } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Ban,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Layers,
  PlusCircle,
  RotateCcw,
  Send,
  ShieldCheck,
  UserCheck,
  XCircle,
} from 'lucide-react';
import CommentLayer from '../../components/feedback/CommentLayer';
import './CreateNewDepositTypeScreen.css';

// ============================================================================
// TYPES & INTERFACES
// ============================================================================

export type WorkflowRole = 'DTA_CREATOR' | 'DTA_VERIFIER' | 'DTA_APPROVER';

export type RequestStatus =
  | 'Pending Submission'
  | 'Pending DTA Verifier'
  | 'Pending DTA Approver'
  | 'Approved'
  | 'Returned to DTA Creator'
  | 'Rejected';

export interface ActionHistoryItem {
  id: string;
  timestamp: string;
  actorRole: string;
  actorName: string;
  action: string;
  remarks: string;
}

export interface ExistingDepositType {
  id: string;
  name: string;
  hoaPrefix: string; // Major-SubMajor-Minor
  schemeCode: string;
}

export interface DepositTypeRequest {
  id: string; // Unique Request Number e.g. DTR-2026-0001
  majorHead: string;
  subMajorHead: string;
  minorHead: string;
  schemeCode: string;
  fullHoA: string;
  depositTypeName: string;
  depositTypeShortName: string;
  depositTypeNameHindi: string;
  purposeOfCreation: string;
  status: RequestStatus;
  submittedBy: string;
  submittedAt: string;
  returnOrRejectRemarks?: string;
  actionHistory: ActionHistoryItem[];
}

// ============================================================================
// MASTER DATA & BUSINESS RULES
// ============================================================================

const RESTRICTED_HOA_PREFIXES = ['8443-00-106', '8443-00-104', '8443-00-105'] as const;

const ROLE_CONFIG: {
  role: WorkflowRole;
  label: string;
  officerName: string;
}[] = [
    {
      role: 'DTA_CREATOR',
      label: 'DTA Creator',
      officerName: 'Shri A. K. Tiwari (DTA Creator)',
    },
    {
      role: 'DTA_VERIFIER',
      label: 'DTA Verifier',
      officerName: 'Smt. N. Kulkarni (DTA Verifier)',
    },
    {
      role: 'DTA_APPROVER',
      label: 'DTA Approver',
      officerName: 'Shri R. P. Saxena (Director / DTA Approver)',
    },
  ];

const MAJOR_HEADS = [
  { code: '8443', name: 'Civil Deposits' },
  { code: '8448', name: 'Deposits of Local Funds' },
  { code: '8449', name: 'Other Deposits' },
  { code: '8342', name: 'Other Deposits (Interest Bearing)' },
];

const SUB_MAJOR_HEADS_BY_MAJOR: Record<string, { code: string; name: string }[]> = {
  '8443': [
    { code: '00', name: 'General' },
    { code: '01', name: 'Departmental Reserve Deposits' },
  ],
  '8448': [
    { code: '00', name: 'General' },
    { code: '02', name: 'Municipal & Local Body Funds' },
  ],
  '8449': [{ code: '00', name: 'General' }],
  '8342': [{ code: '00', name: 'General' }],
};

const MINOR_HEADS_BY_MAJOR_SUBMAJOR: Record<string, { code: string; name: string }[]> = {
  '8443-00': [
    { code: '103', name: 'Security Deposits' },
    { code: '104', name: 'Civil Court Deposits' },
    { code: '105', name: 'Criminal Court Deposits' },
    { code: '106', name: 'Personal Deposits' },
    { code: '108', name: 'Public Works Deposits' },
    { code: '109', name: 'Forest Deposits' },
    { code: '111', name: 'Other Departmental Deposits' },
    { code: '800', name: 'Other Deposits' },
  ],
  '8443-01': [
    { code: '101', name: 'State Contingency Deposit' },
    { code: '102', name: 'Special Escrow Deposit' },
  ],
  '8448-00': [
    { code: '101', name: 'District Funds' },
    { code: '102', name: 'Municipal Funds' },
    { code: '109', name: 'Panchayat Bodies Funds' },
  ],
  '8448-02': [{ code: '101', name: 'Urban Development Local Deposits' }],
  '8449-00': [
    { code: '103', name: 'Subventions from Central Road Fund' },
    { code: '120', name: 'Miscellaneous Deposits' },
  ],
  '8342-00': [
    { code: '101', name: 'State Trust Deposits' },
    { code: '120', name: 'Special Interest Bearing Deposits' },
  ],
};

const SCHEME_CODES = [
  { code: '0000', name: 'Non-Scheme / General Deposit' },
  { code: '0101', name: 'State Infrastructure Escrow Scheme' },
  { code: '0205', name: 'District Mineral & Environment Deposit Scheme' },
  { code: '0312', name: 'Public Works Performance Guarantee Scheme' },
  { code: '0418', name: 'e-Procurement Earnest Money Deposit Scheme' },
];

const INITIAL_EXISTING_DEPOSIT_TYPES: ExistingDepositType[] = [
  { id: 'DT-PD', name: 'Personal Deposit (PD)', hoaPrefix: '8443-00-106', schemeCode: '0000' },
  { id: 'DT-CCD', name: 'Civil Court Deposit (CCD)', hoaPrefix: '8443-00-104', schemeCode: '0000' },
  { id: 'DT-CrCD', name: 'Criminal Court Deposit (CrCD)', hoaPrefix: '8443-00-105', schemeCode: '0000' },
];

const INITIAL_REQUESTS: DepositTypeRequest[] = [
  {
    id: 'DTR-2026-0001',
    majorHead: '8443',
    subMajorHead: '00',
    minorHead: '103',
    schemeCode: '0418',
    fullHoA: '8443-00-103-0418',
    depositTypeName: 'e-Procurement EMD Deposit',
    depositTypeShortName: 'EED',
    depositTypeNameHindi: 'ई-प्रोक्योरमेंट ईएमडी निक्षेप',
    purposeOfCreation: 'Centralized handling of contractor earnest money deposits across state tenders.',
    status: 'Pending DTA Verifier',
    submittedBy: 'Shri A. K. Tiwari (DTA Creator)',
    submittedAt: '12-12-2026 10:15 AM',
    actionHistory: [
      {
        id: 'hist-1',
        timestamp: '12-12-2026 10:15 AM',
        actorRole: 'DTA Creator',
        actorName: 'Shri A. K. Tiwari',
        action: 'Request Created & Submitted',
        remarks: 'Initial submission for e-Procurement EMD Deposit type.',
      },
    ],
  },
  {
    id: 'DTR-2026-0002',
    majorHead: '8448',
    subMajorHead: '02',
    minorHead: '101',
    schemeCode: '0101',
    fullHoA: '8448-02-101-0101',
    depositTypeName: 'Urban Civic Infrastructure Escrow',
    depositTypeShortName: 'UCIE',
    depositTypeNameHindi: 'नगरीय नागरिक अधोसंरचना एस्क्रो निक्षेप',
    purposeOfCreation: 'Ring-fenced escrow deposits for municipal urban development matching grants.',
    status: 'Pending DTA Approver',
    submittedBy: 'Shri A. K. Tiwari (DTA Creator)',
    submittedAt: '11-12-2026 03:40 PM',
    actionHistory: [
      {
        id: 'hist-2',
        timestamp: '11-12-2026 03:40 PM',
        actorRole: 'DTA Creator',
        actorName: 'Shri A. K. Tiwari',
        action: 'Request Created & Submitted',
        remarks: 'New deposit type proposed for municipal escrow accounts.',
      },
      {
        id: 'hist-3',
        timestamp: '12-12-2026 09:50 AM',
        actorRole: 'DTA Verifier',
        actorName: 'Smt. N. Kulkarni',
        action: 'Verified & Forwarded to DTA Approver',
        remarks: 'HoA combination 8448-02-101-0101 validated and confirmed non-duplicate.',
      },
    ],
  },
];

// ============================================================================
// MODULE-LEVEL HELPERS
// ============================================================================

let requestSeq = 2;
let historySeq = 100;

function generateRequestNumber(): string {
  requestSeq += 1;
  return `DTR-2026-${String(requestSeq).padStart(4, '0')}`;
}

function generateHistoryId(): string {
  historySeq += 1;
  return `hist-${historySeq}`;
}

function getCurrentTimestamp(): string {
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yyyy = now.getFullYear();
  const time = now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
  return `${dd}-${mm}-${yyyy} ${time}`;
}

function deriveDepositTypeShortName(englishName: string): string {
  return englishName
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.replace(/[^a-zA-Z0-9]/g, '').charAt(0))
    .filter(Boolean)
    .join('')
    .toUpperCase();
}

function getStatusChipClass(status: RequestStatus): string {
  switch (status) {
    case 'Approved':
      return 'approved';
    case 'Returned to DTA Creator':
      return 'returned';
    case 'Rejected':
      return 'rejected';
    default:
      return 'pending';
  }
}

// ============================================================================
// MAIN COMPONENT
// ============================================================================

export default function CreateNewDepositTypeScreen() {
  // Active Role & Collapsible Role Switcher
  const [activeRole, setActiveRole] = useState<WorkflowRole>('DTA_CREATOR');
  const [isRoleBarExpanded, setIsRoleBarExpanded] = useState<boolean>(true);

  // Master & Workflow State
  const [existingTypes, setExistingTypes] = useState<ExistingDepositType[]>(INITIAL_EXISTING_DEPOSIT_TYPES);
  const [requests, setRequests] = useState<DepositTypeRequest[]>(INITIAL_REQUESTS);

  // Creator Form State
  const [majorHead, setMajorHead] = useState<string>('');
  const [subMajorHead, setSubMajorHead] = useState<string>('');
  const [minorHead, setMinorHead] = useState<string>('');
  const [schemeCode, setSchemeCode] = useState<string>('');
  const [depositTypeName, setDepositTypeName] = useState<string>('');
  const [depositTypeShortName, setDepositTypeShortName] = useState<string>('');
  const [isShortNameManuallyEdited, setIsShortNameManuallyEdited] = useState<boolean>(false);
  const [depositTypeNameHindi, setDepositTypeNameHindi] = useState<string>('');
  const [hindiInputWarning, setHindiInputWarning] = useState<boolean>(false);
  const [purposeOfCreation, setPurposeOfCreation] = useState<string>('');
  const [editingRequestId, setEditingRequestId] = useState<string | null>(null);
  const [submitAttempted, setSubmitAttempted] = useState<boolean>(false);

  // Verifier / Approver State
  const [selectedReqId, setSelectedReqId] = useState<string | null>(null);
  const [reviewRemarks, setReviewRemarks] = useState<string>('');

  // Toast
  const [toast, setToast] = useState<{ type: 'success' | 'warning' | 'error'; message: string } | null>(null);

  const showToast = (type: 'success' | 'warning' | 'error', message: string) => {
    setToast({ type, message });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 4500);
  };

  // Dependent Dropdown Options
  const subMajorOptions = useMemo(
    () => (majorHead ? SUB_MAJOR_HEADS_BY_MAJOR[majorHead] || [] : []),
    [majorHead]
  );

  const minorOptions = useMemo(() => {
    if (!majorHead || !subMajorHead) return [];
    return MINOR_HEADS_BY_MAJOR_SUBMAJOR[`${majorHead}-${subMajorHead}`] || [];
  }, [majorHead, subMajorHead]);

  // Restricted HoA Check (8443-00-106, 8443-00-104, 8443-00-105)
  const hoaPrefix = majorHead && subMajorHead && minorHead ? `${majorHead}-${subMajorHead}-${minorHead}` : '';
  const isRestrictedHoA = (RESTRICTED_HOA_PREFIXES as readonly string[]).includes(hoaPrefix);

  // Duplicate Deposit Type Name & HoA Combination Check
  const normalizedName = depositTypeName.trim().toLowerCase();
  const isDuplicateName = useMemo(() => {
    if (!normalizedName) return false;
    const inExisting = existingTypes.some((t) => t.name.trim().toLowerCase() === normalizedName);
    const inActiveRequests = requests.some(
      (r) =>
        r.id !== editingRequestId &&
        r.status !== 'Rejected' &&
        r.depositTypeName.trim().toLowerCase() === normalizedName
    );
    return inExisting || inActiveRequests;
  }, [normalizedName, existingTypes, requests, editingRequestId]);

  const fullHoACombination =
    majorHead && subMajorHead && minorHead && schemeCode
      ? `${majorHead}-${subMajorHead}-${minorHead}-${schemeCode}`
      : '';

  const isDuplicateHoACombo = useMemo(() => {
    if (!fullHoACombination) return false;
    const inExisting = existingTypes.some(
      (t) => `${t.hoaPrefix}-${t.schemeCode}` === fullHoACombination
    );
    const inActiveRequests = requests.some(
      (r) => r.id !== editingRequestId && r.status !== 'Rejected' && r.fullHoA === fullHoACombination
    );
    return inExisting || inActiveRequests;
  }, [fullHoACombination, existingTypes, requests, editingRequestId]);

  const currentEditingRequest = useMemo(
    () => (editingRequestId ? requests.find((r) => r.id === editingRequestId) || null : null),
    [editingRequestId, requests]
  );

  const resetForm = () => {
    setMajorHead('');
    setSubMajorHead('');
    setMinorHead('');
    setSchemeCode('');
    setDepositTypeName('');
    setDepositTypeShortName('');
    setIsShortNameManuallyEdited(false);
    setDepositTypeNameHindi('');
    setHindiInputWarning(false);
    setPurposeOfCreation('');
    setEditingRequestId(null);
    setSubmitAttempted(false);
  };

  // Load returned request into form for correction
  const handleLoadReturnedRequest = (req: DepositTypeRequest) => {
    setMajorHead(req.majorHead);
    setSubMajorHead(req.subMajorHead);
    setMinorHead(req.minorHead);
    setSchemeCode(req.schemeCode);
    setDepositTypeName(req.depositTypeName);
    setDepositTypeShortName(req.depositTypeShortName);
    setIsShortNameManuallyEdited(
      req.depositTypeShortName !== deriveDepositTypeShortName(req.depositTypeName)
    );
    setDepositTypeNameHindi(req.depositTypeNameHindi);
    setHindiInputWarning(false);
    setPurposeOfCreation(req.purposeOfCreation);
    setEditingRequestId(req.id);
    setSubmitAttempted(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Enforce Hindi (Devanagari) script only on Deposit Type Name (Hindi)
  const sanitizeHindiValue = (rawValue: string) => {
    const filtered = rawValue.replace(/[^\u0900-\u097F\s\-/().,]/g, '');
    setHindiInputWarning(filtered !== rawValue);
    setDepositTypeNameHindi(filtered);
  };

  // Submit New or Corrected Request (DTA Creator)
  const handleCreatorSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitAttempted(true);

    if (!majorHead || !subMajorHead || !minorHead || !schemeCode) {
      showToast('error', 'Please select Major Head, Sub-Major Head, Minor Head, and Scheme Code.');
      return;
    }
    if (isRestrictedHoA) {
      showToast(
        'error',
        `HoA ${hoaPrefix} is reserved for existing deposit types (PD/CCD/CrCD) and cannot be selected.`
      );
      return;
    }
    if (!depositTypeName.trim()) {
      showToast('error', 'Deposit Type Name (English) is mandatory.');
      return;
    }
    if (depositTypeName.trim().length > 100) {
      showToast('error', 'Deposit Type Name (English) cannot exceed 100 characters.');
      return;
    }
    if (!depositTypeNameHindi.trim()) {
      showToast('error', 'Deposit Type Name (Hindi) is mandatory.');
      return;
    }
    if (/[A-Za-z]/.test(depositTypeNameHindi) || !/[\u0900-\u097F]/.test(depositTypeNameHindi)) {
      showToast('error', 'Deposit Type Name (Hindi) must contain Hindi (Devanagari) words only, not English.');
      return;
    }
    if (depositTypeNameHindi.trim().length > 100) {
      showToast('error', 'Deposit Type Name (Hindi) cannot exceed 100 characters.');
      return;
    }
    if (isDuplicateName) {
      showToast('error', `Deposit Type "${depositTypeName.trim()}" already exists in the system.`);
      return;
    }
    if (isDuplicateHoACombo) {
      showToast('error', `HoA combination ${fullHoACombination} is already mapped to a deposit type.`);
      return;
    }
    if (!purposeOfCreation.trim()) {
      showToast('error', 'Purpose of Creation is mandatory and cannot be blank.');
      return;
    }
    if (purposeOfCreation.length > 500) {
      showToast('error', 'Purpose of Creation cannot exceed 500 characters.');
      return;
    }

    const nowTs = getCurrentTimestamp();

    if (editingRequestId) {
      setRequests((prev) =>
        prev.map((r) =>
          r.id !== editingRequestId
            ? r
            : {
              ...r,
              majorHead,
              subMajorHead,
              minorHead,
              schemeCode,
              fullHoA: fullHoACombination,
              depositTypeName: depositTypeName.trim(),
              depositTypeShortName: depositTypeShortName.trim(),
              depositTypeShortName: depositTypeShortName.trim(),
              depositTypeNameHindi: depositTypeNameHindi.trim(),
              purposeOfCreation: purposeOfCreation.trim(),
              status: 'Pending DTA Verifier',
              returnOrRejectRemarks: undefined,
              actionHistory: [
                ...r.actionHistory,
                {
                  id: generateHistoryId(),
                  timestamp: nowTs,
                  actorRole: 'DTA Creator',
                  actorName: 'Shri A. K. Tiwari',
                  action: 'Modified & Resubmitted to DTA Verifier',
                  remarks: `Updated HoA ${fullHoACombination} and resubmitted for verification.`,
                },
              ],
            }
        )
      );
      showToast('success', `Request ${editingRequestId} modified and resubmitted to DTA Verifier.`);
      resetForm();
      return;
    }

    const newReqNo = generateRequestNumber();
    const newReq: DepositTypeRequest = {
      id: newReqNo,
      majorHead,
      subMajorHead,
      minorHead,
      schemeCode,
      fullHoA: fullHoACombination,
      depositTypeName: depositTypeName.trim(),
      depositTypeShortName: depositTypeShortName.trim(),
      depositTypeShortName: depositTypeShortName.trim(),
      depositTypeNameHindi: depositTypeNameHindi.trim(),
      purposeOfCreation: purposeOfCreation.trim(),
      status: 'Pending DTA Verifier',
      submittedBy: 'Shri A. K. Tiwari (DTA Creator)',
      submittedAt: nowTs,
      actionHistory: [
        {
          id: generateHistoryId(),
          timestamp: nowTs,
          actorRole: 'DTA Creator',
          actorName: 'Shri A. K. Tiwari',
          action: 'Request Created & Forwarded to DTA Verifier',
          remarks: `Proposed "${depositTypeName.trim()}" under HoA ${fullHoACombination}.`,
        },
      ],
    };

    setRequests((prev) => [newReq, ...prev]);
    showToast('success', `Request ${newReqNo} created and forwarded to DTA Verifier.`);
    resetForm();
  };

  // DTA Verifier Action
  const handleVerifierForward = (req: DepositTypeRequest) => {
    const nowTs = getCurrentTimestamp();
    const note = reviewRemarks.trim() || 'HoA structure, scheme code, and uniqueness verified.';

    setRequests((prev) =>
      prev.map((r) =>
        r.id !== req.id
          ? r
          : {
            ...r,
            status: 'Pending DTA Approver',
            actionHistory: [
              ...r.actionHistory,
              {
                id: generateHistoryId(),
                timestamp: nowTs,
                actorRole: 'DTA Verifier',
                actorName: 'Smt. N. Kulkarni',
                action: 'Verified & Forwarded to DTA Approver',
                remarks: note,
              },
            ],
          }
      )
    );

    showToast('success', `Request ${req.id} verified and forwarded to DTA Approver.`);
    setReviewRemarks('');
    setSelectedReqId(null);
  };

  // DTA Approver Action (Approve / Return / Reject)
  const handleApproverDecision = (req: DepositTypeRequest, decision: 'APPROVE' | 'RETURN' | 'REJECT') => {
    const trimmed = reviewRemarks.trim();

    if ((decision === 'RETURN' || decision === 'REJECT') && !trimmed) {
      showToast('error', `Remarks are mandatory when ${decision === 'RETURN' ? 'returning' : 'rejecting'} a request.`);
      return;
    }
    if (trimmed.length > 500) {
      showToast('error', 'Remarks cannot exceed 500 characters.');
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
              status: 'Returned to DTA Creator',
              returnOrRejectRemarks: trimmed,
              actionHistory: [
                ...r.actionHistory,
                {
                  id: generateHistoryId(),
                  timestamp: nowTs,
                  actorRole: 'DTA Approver',
                  actorName: 'Shri R. P. Saxena',
                  action: 'Returned to DTA Creator for Correction',
                  remarks: trimmed,
                },
              ],
            }
        )
      );
      showToast('warning', `Request ${req.id} returned to DTA Creator.`);
    } else if (decision === 'REJECT') {
      setRequests((prev) =>
        prev.map((r) =>
          r.id !== req.id
            ? r
            : {
              ...r,
              status: 'Rejected',
              returnOrRejectRemarks: trimmed,
              actionHistory: [
                ...r.actionHistory,
                {
                  id: generateHistoryId(),
                  timestamp: nowTs,
                  actorRole: 'DTA Approver',
                  actorName: 'Shri R. P. Saxena',
                  action: 'Request Rejected & Workflow Terminated',
                  remarks: trimmed,
                },
              ],
            }
        )
      );
      showToast('error', `Request ${req.id} rejected and terminated.`);
    } else {
      const approvalNote =
        trimmed || `Approved creation of deposit type "${req.depositTypeName}" (${req.fullHoA}).`;

      setExistingTypes((prev) => [
        ...prev,
        {
          id: `DT-${req.id}`,
          name: req.depositTypeName,
          hoaPrefix: `${req.majorHead}-${req.subMajorHead}-${req.minorHead}`,
          schemeCode: req.schemeCode,
        },
      ]);

      setRequests((prev) =>
        prev.map((r) =>
          r.id !== req.id
            ? r
            : {
              ...r,
              status: 'Approved',
              actionHistory: [
                ...r.actionHistory,
                {
                  id: generateHistoryId(),
                  timestamp: nowTs,
                  actorRole: 'DTA Approver',
                  actorName: 'Shri R. P. Saxena',
                  action: 'Approved — Deposit Type Created in System',
                  remarks: approvalNote,
                },
              ],
            }
        )
      );
      showToast(
        'success',
        `Approved! "${req.depositTypeName}" is now active and available for creating deposit accounts.`
      );
    }

    setReviewRemarks('');
    setSelectedReqId(null);
  };

  // Queues & Counts
  const verifierQueue = useMemo(() => requests.filter((r) => r.status === 'Pending DTA Verifier'), [requests]);
  const approverQueue = useMemo(() => requests.filter((r) => r.status === 'Pending DTA Approver'), [requests]);
  const returnedRequests = useMemo(() => requests.filter((r) => r.status === 'Returned to DTA Creator'), [requests]);

  const activeQueue = useMemo(
    () => (activeRole === 'DTA_VERIFIER' ? verifierQueue : activeRole === 'DTA_APPROVER' ? approverQueue : []),
    [activeRole, verifierQueue, approverQueue]
  );

  const selectedReviewRequest = useMemo(
    () => activeQueue.find((r) => r.id === selectedReqId) || null,
    [activeQueue, selectedReqId]
  );

  const activeRoleMeta = ROLE_CONFIG.find((r) => r.role === activeRole)!;

  return (
    <CommentLayer screenId="sprint6-story7-create-new-deposit-type" moduleName="deposit">
      <div className="cdt-screen">
        {/* Toast Notification */}
        {toast && (
          <div className={`cdt-toast ${toast.type}`}>
            {toast.type === 'success' && <CheckCircle2 size={18} />}
            {toast.type === 'warning' && <AlertCircle size={18} />}
            {toast.type === 'error' && <XCircle size={18} />}
            <span>{toast.message}</span>
          </div>
        )}

        {/* --- HEADER --- */}
        <div className="cdt-header-card">
          <div className="cdt-header-left">
            <div className="cdt-breadcrumb">
              <Layers size={13} />
              <span>IFMIS Next Gen • Deposit Management → Create New Deposit Type</span>
            </div>
            <h1 className="cdt-title">
              <PlusCircle size={26} color="#7C3AED" />
              <span>Create New Deposit Type</span>
            </h1>
            <p className="cdt-subtitle">
              Configure a new deposit classification by specifying HoA details, deposit type name, and purpose
              through DTA Creator → Verifier → Approver workflow.
            </p>
          </div>
        </div>

        {/* --- ROLE SWITCHER (COLLAPSIBLE) --- */}
        <div className="cdt-role-card">
          <div className="cdt-role-top">
            <span className="cdt-role-label">
              <UserCheck size={14} /> Active Workflow Role ({activeRoleMeta.officerName})
              {!isRoleBarExpanded && (
                <span className="cdt-chip info" style={{ textTransform: 'none' }}>
                  {activeRoleMeta.label}
                </span>
              )}
            </span>
            <div className="cdt-role-controls">
              <button
                type="button"
                className="cdt-toggle-btn"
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
            <div className="cdt-role-pills">
              {ROLE_CONFIG.map((cfg) => {
                const count =
                  cfg.role === 'DTA_CREATOR'
                    ? returnedRequests.length
                    : cfg.role === 'DTA_VERIFIER'
                      ? verifierQueue.length
                      : approverQueue.length;
                return (
                  <button
                    key={cfg.role}
                    type="button"
                    className={`cdt-role-btn ${activeRole === cfg.role ? 'active' : ''}`}
                    onClick={() => {
                      setActiveRole(cfg.role);
                      setSelectedReqId(null);
                      setReviewRemarks('');
                    }}
                  >
                    <span>{cfg.label}</span>
                    {count > 0 && (
                      <span className={`cdt-badge-count ${cfg.role === 'DTA_APPROVER' ? 'alert' : ''}`}>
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
            VIEW 1: DTA CREATOR
            ==================================================================== */}
        {activeRole === 'DTA_CREATOR' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            {/* Returned Requests Banner */}
            {returnedRequests.length > 0 && (
              <div className="cdt-returned-banner">
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <RotateCcw size={18} />
                  <div>
                    <strong>
                      {returnedRequests.length} Returned Request{returnedRequests.length > 1 ? 's' : ''}:
                    </strong>{' '}
                    {returnedRequests.map((r) => `${r.id} (${r.depositTypeName})`).join(', ')}
                  </div>
                </div>
                <button
                  type="button"
                  className="cdt-btn cdt-btn-warning cdt-btn-sm"
                  onClick={() => handleLoadReturnedRequest(returnedRequests[0])}
                >
                  Load {returnedRequests[0].id} for Correction
                </button>
              </div>
            )}

            <form onSubmit={handleCreatorSubmit} className="cdt-card">
              <div className="cdt-card-header">
                <div className="cdt-card-title">
                  <PlusCircle size={17} />
                  <span>
                    {editingRequestId
                      ? `Modify Returned Request (${editingRequestId})`
                      : 'New Deposit Type Details'}
                  </span>
                </div>
                {editingRequestId && (
                  <button
                    type="button"
                    className="cdt-btn cdt-btn-secondary cdt-btn-sm"
                    onClick={resetForm}
                  >
                    Cancel Edit
                  </button>
                )}
              </div>

              <div className="cdt-card-body">
                {currentEditingRequest?.returnOrRejectRemarks && (
                  <div className="cdt-returned-banner">
                    <div>
                      <strong>Approver Return Remarks:</strong> &ldquo;{currentEditingRequest.returnOrRejectRemarks}&rdquo;
                    </div>
                  </div>
                )}

                {/* Row 1: Major Head & Sub-Major Head */}
                <div className="cdt-grid-2">
                  <div className="cdt-field">
                    <label className="cdt-label" htmlFor="cdt-major-head">
                      Major Head <span className="req">*</span>
                    </label>
                    <select
                      id="cdt-major-head"
                      className={`cdt-select ${submitAttempted && !majorHead ? 'invalid' : ''}`}
                      value={majorHead}
                      onChange={(e) => {
                        setMajorHead(e.target.value);
                        setSubMajorHead('');
                        setMinorHead('');
                      }}
                    >
                      <option value="">-- Select Major Head --</option>
                      {MAJOR_HEADS.map((m) => (
                        <option key={m.code} value={m.code}>
                          {m.code} — {m.name}
                        </option>
                      ))}
                    </select>
                    {submitAttempted && !majorHead && (
                      <span className="cdt-error-text">Major Head is mandatory.</span>
                    )}
                  </div>

                  <div className="cdt-field">
                    <label className="cdt-label" htmlFor="cdt-sub-major-head">
                      Sub-Major Head <span className="req">*</span>
                    </label>
                    <select
                      id="cdt-sub-major-head"
                      className={`cdt-select ${submitAttempted && !subMajorHead ? 'invalid' : ''}`}
                      value={subMajorHead}
                      disabled={!majorHead}
                      onChange={(e) => {
                        setSubMajorHead(e.target.value);
                        setMinorHead('');
                      }}
                    >
                      <option value="">
                        {majorHead ? '-- Select Sub-Major Head --' : '-- Select Major Head First --'}
                      </option>
                      {subMajorOptions.map((sm) => (
                        <option key={sm.code} value={sm.code}>
                          {sm.code} — {sm.name}
                        </option>
                      ))}
                    </select>
                    {submitAttempted && !subMajorHead && (
                      <span className="cdt-error-text">Sub-Major Head is mandatory.</span>
                    )}
                  </div>
                </div>

                {/* Row 2: Minor Head & Scheme Code */}
                <div className="cdt-grid-2">
                  <div className="cdt-field">
                    <label className="cdt-label" htmlFor="cdt-minor-head">
                      Minor Head <span className="req">*</span>
                    </label>
                    <select
                      id="cdt-minor-head"
                      className={`cdt-select ${(submitAttempted && !minorHead) || isRestrictedHoA ? 'invalid' : ''
                        }`}
                      value={minorHead}
                      disabled={!subMajorHead}
                      onChange={(e) => setMinorHead(e.target.value)}
                    >
                      <option value="">
                        {subMajorHead ? '-- Select Minor Head --' : '-- Select Sub-Major Head First --'}
                      </option>
                      {minorOptions.map((mn) => {
                        const prefix = `${majorHead}-${subMajorHead}-${mn.code}`;
                        const restricted = (RESTRICTED_HOA_PREFIXES as readonly string[]).includes(prefix);
                        return (
                          <option key={mn.code} value={mn.code} disabled={restricted}>
                            {mn.code} — {mn.name}
                            {restricted ? ' (Reserved — Cannot Select)' : ''}
                          </option>
                        );
                      })}
                    </select>
                    {submitAttempted && !minorHead && (
                      <span className="cdt-error-text">Minor Head is mandatory.</span>
                    )}
                  </div>

                  <div className="cdt-field">
                    <label className="cdt-label" htmlFor="cdt-scheme-code">
                      Scheme Code <span className="req">*</span>
                    </label>
                    <select
                      id="cdt-scheme-code"
                      className={`cdt-select ${submitAttempted && !schemeCode ? 'invalid' : ''}`}
                      value={schemeCode}
                      onChange={(e) => setSchemeCode(e.target.value)}
                    >
                      <option value="">-- Select Scheme Code --</option>
                      {SCHEME_CODES.map((sc) => (
                        <option key={sc.code} value={sc.code}>
                          {sc.code} — {sc.name}
                        </option>
                      ))}
                    </select>
                    {submitAttempted && !schemeCode && (
                      <span className="cdt-error-text">Scheme Code is mandatory.</span>
                    )}
                  </div>
                </div>

                {/* Restricted HoA or Duplicate HoA Validation Banner */}
                {isRestrictedHoA && (
                  <div className="cdt-error-banner">
                    <Ban size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
                    <div>
                      <strong>Restricted HoA:</strong> {hoaPrefix} (8443-00-104, 8443-00-105, and 8443-00-106) cannot
                      be selected for creating a new deposit type.
                    </div>
                  </div>
                )}

                {isDuplicateHoACombo && (
                  <div className="cdt-error-banner">
                    <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
                    <div>
                      <strong>Duplicate HoA Combination:</strong> {fullHoACombination} is already mapped to an existing
                      or pending deposit type.
                    </div>
                  </div>
                )}

                {/* Row 3: Deposit Type Name (English) & Deposit Type Name (Hindi) */}
                <div className="cdt-grid-2">
                  <div className="cdt-field">
                    <label className="cdt-label" htmlFor="cdt-type-name">
                      Deposit Type Name (English) <span className="req">*</span>
                    </label>
                    <input
                      id="cdt-type-name"
                      type="text"
                      maxLength={100}
                      className={`cdt-input ${
                        (submitAttempted && !depositTypeName.trim()) || isDuplicateName ? 'invalid' : ''
                      }`}
                      placeholder="Enter Deposit Type (English)"
                      value={depositTypeName}
                      onChange={(e) => {
                        const nextName = e.target.value;
                        setDepositTypeName(nextName);
                        if (!isShortNameManuallyEdited) {
                          setDepositTypeShortName(deriveDepositTypeShortName(nextName));
                        }
                      }}
                    />
                    {isDuplicateName ? (
                      <span className="cdt-error-text">
                        This Deposit Type Name already exists. Please enter a unique name.
                      </span>
                    ) : submitAttempted && !depositTypeName.trim() ? (
                      <span className="cdt-error-text">Deposit Type Name (English) is mandatory.</span>
                    ) : null}
                  </div>

                  <div className="cdt-field">
                    <label className="cdt-label" htmlFor="cdt-type-name-hindi">
                      Deposit Type Name (Hindi) <span className="req">*</span>
                    </label>
                    <input
                      id="cdt-type-name-hindi"
                      type="text"
                      lang="hi"
                      maxLength={100}
                      className={`cdt-input ${
                        (submitAttempted && (!depositTypeNameHindi.trim() || !/[\u0900-\u097F]/.test(depositTypeNameHindi))) ||
                        hindiInputWarning
                          ? 'invalid'
                          : ''
                      }`}
                      placeholder="केवल हिंदी में लिखें (Enter Deposit Type in Hindi)"
                      value={depositTypeNameHindi}
                      onChange={(e) => {
                        const nativeEvt = e.nativeEvent as InputEvent;
                        if (nativeEvt.isComposing) {
                          setDepositTypeNameHindi(e.target.value);
                          return;
                        }
                        sanitizeHindiValue(e.target.value);
                      }}
                      onCompositionEnd={(e) => sanitizeHindiValue(e.currentTarget.value)}
                    />
                    {hindiInputWarning ? (
                      <span className="cdt-error-text">
                        Only Hindi (Devanagari) words are allowed — English letters are not permitted.
                      </span>
                    ) : submitAttempted && !depositTypeNameHindi.trim() ? (
                      <span className="cdt-error-text">Deposit Type Name (Hindi) is mandatory.</span>
                    ) : submitAttempted && !/[\u0900-\u097F]/.test(depositTypeNameHindi) ? (
                      <span className="cdt-error-text">Please enter valid Hindi (Devanagari) words only.</span>
                    ) : null}
                  </div>
                </div>

                {/* Row 4: Deposit Type Short Name & Purpose of Creation */}
                <div className="cdt-grid-2">
                  <div className="cdt-field">
                    <label className="cdt-label" htmlFor="cdt-type-short-name">
                      Deposit Type Short Name
                    </label>
                    <input
                      id="cdt-type-short-name"
                      type="text"
                      maxLength={20}
                      className="cdt-input cdt-mono"
                      placeholder="Auto-filled from English name or enter manually"
                      value={depositTypeShortName}
                      onChange={(e) => {
                        const nextVal = e.target.value;
                        setDepositTypeShortName(nextVal);
                        setIsShortNameManuallyEdited(
                          nextVal.length > 0 || depositTypeName.trim().length > 0
                        );
                      }}
                    />
                  </div>

                  <div className="cdt-field">
                    <label className="cdt-label" htmlFor="cdt-type-short-name">
                      Deposit Type Short Name
                    </label>
                    <input
                      id="cdt-type-short-name"
                      type="text"
                      maxLength={20}
                      className="cdt-input cdt-mono"
                      placeholder="Auto-filled from English name or enter manually"
                      value={depositTypeShortName}
                      onChange={(e) => {
                        const nextVal = e.target.value;
                        setDepositTypeShortName(nextVal);
                        setIsShortNameManuallyEdited(
                          nextVal.length > 0 || depositTypeName.trim().length > 0
                        );
                      }}
                    />
                  </div>

                  <div className="cdt-field">
                    <label className="cdt-label" htmlFor="cdt-purpose">
                      Purpose of Creation <span className="req">*</span>
                    </label>
                    <textarea
                      id="cdt-purpose"
                      className={`cdt-textarea ${submitAttempted && !purposeOfCreation.trim() ? 'invalid' : ''}`}
                      rows={1}
                      style={{ minHeight: '42px', lineHeight: '20px', resize: 'vertical' }}
                      maxLength={500}
                      placeholder="Specify why this new deposit type is required (max 500 characters)..."
                      value={purposeOfCreation}
                      onChange={(e) => setPurposeOfCreation(e.target.value)}
                    />
                    {submitAttempted && !purposeOfCreation.trim() && (
                      <span className="cdt-error-text">Purpose of Creation is mandatory.</span>
                    )}
                  </div>
                </div>

                <div className="cdt-actions-row">
                  <button type="button" className="cdt-btn cdt-btn-secondary" onClick={resetForm}>
                    <RotateCcw size={15} /> Reset Form
                  </button>
                  <button
                    type="submit"
                    className="cdt-btn cdt-btn-primary"
                    disabled={isRestrictedHoA || isDuplicateName || isDuplicateHoACombo}
                  >
                    <Send size={15} />{' '}
                    {editingRequestId ? 'Resubmit to DTA Verifier' : 'Submit Request to DTA Verifier'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        )}

        {/* ====================================================================
            VIEW 2: DTA VERIFIER & DTA APPROVER
            ==================================================================== */}
        {activeRole !== 'DTA_CREATOR' && (
          <div className="cdt-workflow-grid">
            {/* Left Column: Pending Queue */}
            <div className="cdt-card">
              <div className="cdt-card-header">
                <div className="cdt-card-title">
                  <Layers size={16} />
                  <span>Pending Queue ({activeQueue.length})</span>
                </div>
              </div>
              <div className="cdt-card-body" style={{ padding: '14px' }}>
                {activeQueue.length === 0 ? (
                  <div className="cdt-empty-state">
                    No requests currently pending at <strong>{activeRoleMeta.label}</strong> level.
                  </div>
                ) : (
                  <div className="cdt-queue-list">
                    {activeQueue.map((req) => (
                      <div
                        key={req.id}
                        className={`cdt-queue-item ${selectedReqId === req.id ? 'selected' : ''}`}
                        onClick={() => {
                          setSelectedReqId(req.id);
                          setReviewRemarks('');
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span className="cdt-mono" style={{ color: '#5B21B6', fontSize: '13px' }}>
                            {req.id}
                          </span>
                          <span className={`cdt-chip ${getStatusChipClass(req.status)}`}>{req.status}</span>
                        </div>
                        <div style={{ fontSize: '13px', fontWeight: 700, color: '#0F172A' }}>
                          {req.depositTypeName}
                        </div>
                        <div style={{ fontSize: '12px', color: '#475569' }} className="cdt-mono">
                          HoA: {req.fullHoA}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Right Column: Detailed Inspection & Decision */}
            <div className="cdt-card">
              <div className="cdt-card-header">
                <div className="cdt-card-title">
                  <ShieldCheck size={16} />
                  <span>{activeRoleMeta.label} — Review &amp; Decision</span>
                </div>
              </div>
              <div className="cdt-card-body">
                {!selectedReviewRequest ? (
                  <div className="cdt-empty-state" style={{ padding: '70px 20px' }}>
                    Select a deposit type creation request from the left queue to inspect details and take action.
                  </div>
                ) : (
                  <>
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
                          {selectedReviewRequest.id} — {selectedReviewRequest.depositTypeName}
                        </h2>
                        <div style={{ marginTop: '6px' }}>
                          <span className={`cdt-chip ${getStatusChipClass(selectedReviewRequest.status)}`}>
                            {selectedReviewRequest.status}
                          </span>
                        </div>
                      </div>
                      <div style={{ fontSize: '12px', color: '#64748B', textAlign: 'right' }}>
                        <div>{selectedReviewRequest.submittedBy}</div>
                        <div>{selectedReviewRequest.submittedAt}</div>
                      </div>
                    </div>

                    <div className="cdt-info-grid">
                      <div className="cdt-info-box">
                        <label>Major Head</label>
                        <span className="cdt-mono">{selectedReviewRequest.majorHead}</span>
                      </div>
                      <div className="cdt-info-box">
                        <label>Sub-Major Head</label>
                        <span className="cdt-mono">{selectedReviewRequest.subMajorHead}</span>
                      </div>
                      <div className="cdt-info-box">
                        <label>Minor Head</label>
                        <span className="cdt-mono">{selectedReviewRequest.minorHead}</span>
                      </div>
                      <div className="cdt-info-box">
                        <label>Scheme Code</label>
                        <span className="cdt-mono">{selectedReviewRequest.schemeCode}</span>
                      </div>
                      <div className="cdt-info-box">
                        <label>Complete HoA</label>
                        <span className="cdt-mono">{selectedReviewRequest.fullHoA}</span>
                      </div>
                      <div className="cdt-info-box">
                        <label>Deposit Type Name (English)</label>
                        <span>{selectedReviewRequest.depositTypeName}</span>
                      </div>
                      <div className="cdt-info-box">
                        <label>Deposit Type Short Name</label>
                        <span className="cdt-mono">{selectedReviewRequest.depositTypeShortName}</span>
                      </div>
                      <div className="cdt-info-box">
                        <label>Deposit Type Name (Hindi)</label>
                        <span>{selectedReviewRequest.depositTypeNameHindi}</span>
                      </div>
                    </div>

                    <div className="cdt-info-box">
                      <label>Purpose of Creation</label>
                      <span>{selectedReviewRequest.purposeOfCreation}</span>
                    </div>

                    <div>
                      <h4 style={{ fontSize: '13px', fontWeight: 800, color: '#5B21B6', marginBottom: '8px' }}>
                        Action History
                      </h4>
                      <div className="cdt-audit-timeline">
                        {selectedReviewRequest.actionHistory.map((item) => (
                          <div key={item.id} className="cdt-audit-item">
                            <div className="cdt-audit-dot" />
                            <div className="cdt-audit-content">
                              <div className="cdt-audit-head">
                                <strong>
                                  {item.actorRole} ({item.actorName})
                                </strong>
                                <span className="cdt-audit-time">{item.timestamp}</span>
                              </div>
                              <div style={{ fontWeight: 700, color: '#1E293B' }}>{item.action}</div>
                              <div style={{ color: '#475569', fontStyle: 'italic' }}>&ldquo;{item.remarks}&rdquo;</div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="cdt-action-panel">
                      <h4 style={{ margin: '0 0 12px 0', fontSize: '14px', color: '#4C1D95' }}>
                        Decision Panel ({activeRoleMeta.label})
                      </h4>

                      <div className="cdt-field">
                        <label className="cdt-label" htmlFor="cdt-review-remarks">
                          {activeRole === 'DTA_VERIFIER'
                            ? 'Remarks (Optional)'
                            : 'Remarks (Mandatory for Return and Rejection)'}
                        </label>
                        <textarea
                          id="cdt-review-remarks"
                          className="cdt-textarea"
                          rows={2}
                          maxLength={500}
                          placeholder="Enter verification, approval, return, or rejection remarks (max 500 characters)..."
                          value={reviewRemarks}
                          onChange={(e) => setReviewRemarks(e.target.value)}
                        />
                      </div>

                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', marginTop: '14px' }}>
                        {activeRole === 'DTA_VERIFIER' && (
                          <button
                            type="button"
                            className="cdt-btn cdt-btn-success"
                            onClick={() => handleVerifierForward(selectedReviewRequest)}
                          >
                            <ArrowRight size={15} /> Verify &amp; Forward to DTA Approver
                          </button>
                        )}

                        {activeRole === 'DTA_APPROVER' && (
                          <>
                            <button
                              type="button"
                              className="cdt-btn cdt-btn-success"
                              onClick={() => handleApproverDecision(selectedReviewRequest, 'APPROVE')}
                            >
                              <CheckCircle2 size={15} /> Approve &amp; Create Deposit Type
                            </button>
                            <button
                              type="button"
                              className="cdt-btn cdt-btn-warning"
                              onClick={() => handleApproverDecision(selectedReviewRequest, 'RETURN')}
                            >
                              <RotateCcw size={15} /> Return to DTA Creator
                            </button>
                            <button
                              type="button"
                              className="cdt-btn cdt-btn-danger"
                              onClick={() => handleApproverDecision(selectedReviewRequest, 'REJECT')}
                            >
                              <XCircle size={15} /> Reject Request
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </CommentLayer>
  );
}

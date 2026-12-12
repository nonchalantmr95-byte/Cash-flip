import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import { db, auth, handleFirestoreError, OperationType } from './firebase';
import { DEFAULT_SETTINGS, DEFAULT_TASKS_SEED } from './constants';
import type {
  AccountStatus,
  AuditLogEntry,
  DepositRequest,
  EarningTask,
  NotificationItem,
  ReferralRecord,
  ServiceCategory,
  ServiceOrder,
  SupportTicket,
  TaskSubmission,
  TransactionRecord,
  UserAccount,
  Wallet,
  WebsiteSettings,
  WithdrawalRequest,
} from '../types/platform';

function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 9);
  return `${prefix}_${Date.now()}_${rand}`;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function toMillis(ts: unknown): number {
  if (!ts) return 0;
  if (typeof ts === 'number') return ts;
  if (typeof ts === 'object' && ts !== null && 'toMillis' in ts) {
    return (ts as Timestamp).toMillis();
  }
  if (typeof ts === 'string') {
    const parsed = Date.parse(ts);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  return 0;
}

function sortByDateDesc<T extends { createdAt?: unknown; updatedAt?: unknown }>(items: T[]): T[] {
  return [...items].sort((a, b) => toMillis(b.createdAt ?? b.updatedAt) - toMillis(a.createdAt ?? a.updatedAt));
}

export function generateReferralCode(fullName: string, uid: string): string {
  const clean = fullName.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 5) || 'CASH';
  const suffix = uid.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 4);
  return `${clean}${suffix}`;
}

// --- Settings & Tasks Bootstrap ---

export async function fetchWebsiteSettings(): Promise<WebsiteSettings> {
  try {
    const snap = await getDoc(doc(db, 'website_settings', 'global'));
    if (!snap.exists()) {
      return DEFAULT_SETTINGS;
    }
    return { ...DEFAULT_SETTINGS, ...(snap.data() as Partial<WebsiteSettings>) };
  } catch (error) {
    console.warn('Using default website settings:', error);
    return DEFAULT_SETTINGS;
  }
}

export async function fetchTasksCatalog(): Promise<EarningTask[]> {
  try {
    const q = query(collection(db, 'tasks'), limit(100));
    const snap = await getDocs(q);
    if (snap.empty) {
      return DEFAULT_TASKS_SEED.map((t) => ({ ...t, createdAt: null, updatedAt: null }));
    }
    return sortByDateDesc(snap.docs.map((d) => d.data() as EarningTask));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'tasks');
  }
}

export async function seedPlatformDefaultsIfAdmin(): Promise<void> {
  try {
    const settingsRef = doc(db, 'website_settings', 'global');
    const settingsSnap = await getDoc(settingsRef);
    const batch = writeBatch(db);
    let hasWrites = false;

    if (!settingsSnap.exists()) {
      batch.set(settingsRef, {
        ...DEFAULT_SETTINGS,
        updatedAt: serverTimestamp(),
      });
      hasWrites = true;
    }

    const existingTasks = await getDocs(query(collection(db, 'tasks'), limit(5)));
    if (existingTasks.empty) {
      for (const task of DEFAULT_TASKS_SEED) {
        batch.set(doc(db, 'tasks', task.id), {
          ...task,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      hasWrites = true;
    }

    if (hasWrites) {
      await batch.commit();
    }
  } catch (error) {
    console.error('Admin seed check failed:', error);
  }
}

// --- User Onboarding & Profile ---

export async function checkIsAdmin(uid: string, email?: string | null, emailVerified?: boolean): Promise<boolean> {
  if (email === 'nonchalantmr95@gmail.com' && emailVerified) {
    return true;
  }
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function getUserAndWallet(uid: string): Promise<{
  user: UserAccount | null;
  wallet: Wallet | null;
}> {
  try {
    const [userSnap, walletSnap] = await Promise.all([
      getDoc(doc(db, 'users', uid)),
      getDoc(doc(db, 'wallets', uid)),
    ]);
    return {
      user: userSnap.exists() ? (userSnap.data() as UserAccount) : null,
      wallet: walletSnap.exists() ? (walletSnap.data() as Wallet) : null,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${uid}`);
  }
}

export async function createUserOnboarding(params: {
  uid: string;
  fullName: string;
  email: string;
  phoneNumber: string;
  countryCode: string;
  currency: string;
  language: string;
  referredByCode?: string;
}): Promise<void> {
  const { uid, fullName, email, phoneNumber, countryCode, currency, language, referredByCode } = params;
  const referralCode = generateReferralCode(fullName, uid);
  const cleanRefInput = referredByCode?.trim().toUpperCase();

  let referrerUid = '';
  let referrerName = '';

  if (cleanRefInput && cleanRefInput !== referralCode) {
    try {
      const refSnap = await getDoc(doc(db, 'referral_codes', cleanRefInput));
      if (refSnap.exists()) {
        const data = refSnap.data() as { ownerUid: string; ownerName: string };
        if (data.ownerUid && data.ownerUid !== uid) {
          referrerUid = data.ownerUid;
          referrerName = data.ownerName;
        }
      }
    } catch (err) {
      console.warn('Referral lookup skipped:', err);
    }
  }

  const settings = await fetchWebsiteSettings();

  try {
    const batch = writeBatch(db);
    const userPayload: Record<string, unknown> = {
      uid,
      fullName: fullName.trim().slice(0, 120),
      email: email.trim().slice(0, 180),
      phoneNumber: phoneNumber.trim().slice(0, 32),
      countryCode,
      currency,
      language,
      role: 'user',
      status: 'active',
      referralCode,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (referrerUid && cleanRefInput) {
      userPayload.referredByUid = referrerUid;
      userPayload.referredByCode = cleanRefInput;
    }

    batch.set(doc(db, 'users', uid), userPayload);
    batch.set(doc(db, 'profiles', uid), {
      uid,
      displayName: fullName.trim().slice(0, 120),
      referralCode,
      countryCode,
      completedTasksCount: 0,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'referral_codes', referralCode), {
      code: referralCode,
      ownerUid: uid,
      ownerName: fullName.trim().slice(0, 120),
      createdAt: serverTimestamp(),
    });
    batch.set(doc(db, 'wallets', uid), {
      uid,
      availableBalance: 0,
      pendingBalance: 0,
      totalEarnings: 0,
      referralEarnings: 0,
      totalDeposits: 0,
      totalWithdrawals: 0,
      totalTaskRewards: 0,
      qualifyingDepositTotal: 0,
      isWithdrawalEligible: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    if (referrerUid) {
      batch.set(doc(db, 'referrals', uid), {
        id: uid,
        referrerUid,
        referrerName: referrerName || 'CASHFLIP Member',
        referredUid: uid,
        referredName: fullName.trim().slice(0, 120),
        referredEmail: email.trim().slice(0, 180),
        rewardAmount: settings.referralReward,
        status: 'pending',
        eligibilityMet: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }
}

export async function updateUserPreferences(
  uid: string,
  updates: Partial<Pick<UserAccount, 'fullName' | 'phoneNumber' | 'countryCode' | 'currency' | 'language'>>
): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', uid), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

// --- User Data Loaders ---

export async function fetchUserDashboardData(uid: string): Promise<{
  deposits: DepositRequest[];
  withdrawals: WithdrawalRequest[];
  transactions: TransactionRecord[];
  submissions: TaskSubmission[];
  referrals: ReferralRecord[];
  serviceOrders: ServiceOrder[];
  notifications: NotificationItem[];
  tickets: SupportTicket[];
}> {
  try {
    const [depSnap, witSnap, txSnap, subSnap, refSnap, srvSnap, notifSnap, ticSnap] = await Promise.all([
      getDocs(query(collection(db, 'deposits'), where('userId', '==', uid), limit(100))),
      getDocs(query(collection(db, 'withdrawals'), where('userId', '==', uid), limit(100))),
      getDocs(query(collection(db, 'transactions'), where('userId', '==', uid), limit(100))),
      getDocs(query(collection(db, 'task_submissions'), where('userId', '==', uid), limit(100))),
      getDocs(query(collection(db, 'referrals'), where('referrerUid', '==', uid), limit(100))),
      getDocs(query(collection(db, 'service_orders'), where('userId', '==', uid), limit(100))),
      getDocs(query(collection(db, 'notifications'), where('userId', '==', uid), limit(50))),
      getDocs(query(collection(db, 'support_tickets'), where('userId', '==', uid), limit(50))),
    ]);

    return {
      deposits: sortByDateDesc(depSnap.docs.map((d) => d.data() as DepositRequest)),
      withdrawals: sortByDateDesc(witSnap.docs.map((d) => d.data() as WithdrawalRequest)),
      transactions: sortByDateDesc(txSnap.docs.map((d) => d.data() as TransactionRecord)),
      submissions: sortByDateDesc(subSnap.docs.map((d) => d.data() as TaskSubmission)),
      referrals: sortByDateDesc(refSnap.docs.map((d) => d.data() as ReferralRecord)),
      serviceOrders: sortByDateDesc(srvSnap.docs.map((d) => d.data() as ServiceOrder)),
      notifications: sortByDateDesc(notifSnap.docs.map((d) => d.data() as NotificationItem)),
      tickets: sortByDateDesc(ticSnap.docs.map((d) => d.data() as SupportTicket)),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `user_dashboard/${uid}`);
  }
}

// --- Deposits ---

export async function submitDepositRequest(params: {
  user: UserAccount;
  amount: number;
  senderName: string;
  paymentReference: string;
  receiptData: string;
  settings: WebsiteSettings;
}): Promise<void> {
  const { user, amount, senderName, paymentReference, receiptData, settings } = params;
  const depositId = makeId('dep');
  try {
    await setDoc(doc(db, 'deposits', depositId), {
      id: depositId,
      userId: user.uid,
      userName: user.fullName,
      userEmail: user.email,
      amount: round2(amount),
      currency: 'NGN',
      bankName: settings.depositBank,
      accountNumber: settings.depositAccountNumber,
      accountName: settings.depositAccountName,
      senderName: senderName.trim().slice(0, 120),
      paymentReference: paymentReference.trim().slice(0, 120),
      receiptData,
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `deposits/${depositId}`);
  }
}

// --- Withdrawals (Atomic Wallet Debit + Eligibility Check) ---

export async function submitWithdrawalRequest(params: {
  user: UserAccount;
  amount: number;
  bankName: string;
  accountNumber: string;
  accountName: string;
}): Promise<void> {
  const { user, amount, bankName, accountNumber, accountName } = params;
  const roundedAmount = round2(amount);
  const withdrawalId = makeId('wit');
  const txId = makeId('tx');

  try {
    await runTransaction(db, async (tx) => {
      const walletRef = doc(db, 'wallets', user.uid);
      const settingsRef = doc(db, 'website_settings', 'global');
      const [walletSnap, settingsSnap] = await Promise.all([
        tx.get(walletRef),
        tx.get(settingsRef),
      ]);

      if (!walletSnap.exists()) {
        throw new Error('Wallet record not found.');
      }

      const wallet = walletSnap.data() as Wallet;
      const settings = settingsSnap.exists()
        ? { ...DEFAULT_SETTINGS, ...(settingsSnap.data() as Partial<WebsiteSettings>) }
        : DEFAULT_SETTINGS;

      if (!wallet.isWithdrawalEligible || wallet.qualifyingDepositTotal < settings.minQualifyingDeposit) {
        throw new Error(
          `Withdrawal requires a verified qualifying deposit of at least ₦${settings.minQualifyingDeposit.toLocaleString()}.`
        );
      }

      if (roundedAmount < settings.minWithdrawal) {
        throw new Error(`Minimum withdrawal is ₦${settings.minWithdrawal.toLocaleString()}.`);
      }

      if (roundedAmount > wallet.availableBalance) {
        throw new Error('Insufficient available balance for this withdrawal.');
      }

      const nextAvailable = round2(wallet.availableBalance - roundedAmount);
      const nextPending = round2(wallet.pendingBalance + roundedAmount);

      tx.update(walletRef, {
        availableBalance: nextAvailable,
        pendingBalance: nextPending,
        updatedAt: serverTimestamp(),
      });

      tx.set(doc(db, 'withdrawals', withdrawalId), {
        id: withdrawalId,
        userId: user.uid,
        userName: user.fullName,
        userEmail: user.email,
        amount: roundedAmount,
        bankName: bankName.trim().slice(0, 120),
        accountNumber: accountNumber.trim().slice(0, 32),
        accountName: accountName.trim().slice(0, 120),
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      tx.set(doc(db, 'transactions', txId), {
        id: txId,
        userId: user.uid,
        type: 'withdrawal',
        title: `Withdrawal to ${bankName}`,
        description: `Bank payout request to ${accountName} (${accountNumber}) awaiting admin review.`,
        amount: roundedAmount,
        direction: 'debit',
        status: 'pending',
        reference: withdrawalId,
        createdAt: serverTimestamp(),
      });
    });
  } catch (error) {
    if (error instanceof Error && !error.message.includes('permission')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `withdrawals/${withdrawalId}`);
  }
}

// --- Task Submission (Duplicate Prevention via Deterministic ID) ---

export async function submitTaskProof(params: {
  user: UserAccount;
  task: EarningTask;
  proofHandle: string;
  proofNote: string;
  proofImage?: string;
}): Promise<void> {
  const { user, task, proofHandle, proofNote, proofImage } = params;
  const submissionId = `${task.id}_${user.uid}`;
  const subRef = doc(db, 'task_submissions', submissionId);

  try {
    const existingSnap = await getDoc(subRef);
    if (existingSnap.exists()) {
      throw new Error('You have already submitted proof for this task.');
    }

    const payload: Record<string, unknown> = {
      id: submissionId,
      taskId: task.id,
      taskTitle: task.title,
      platform: task.platform,
      userId: user.uid,
      userName: user.fullName,
      userEmail: user.email,
      rewardAmount: task.rewardAmount,
      proofHandle: proofHandle.trim().slice(0, 120),
      proofNote: proofNote.trim().slice(0, 600),
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (proofImage) {
      payload.proofImage = proofImage;
    }

    await setDoc(subRef, payload);
  } catch (error) {
    if (error instanceof Error && error.message.includes('already submitted')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.CREATE, `task_submissions/${submissionId}`);
  }
}

// --- Digital Services Purchase / Airtime-to-Cash ---

export async function createServiceOrder(params: {
  user: UserAccount;
  serviceType: ServiceCategory;
  provider: string;
  recipient: string;
  planName: string;
  amount: number;
  payableAmount: number;
  countryCode: string;
  currency: string;
}): Promise<ServiceOrder> {
  const {
    user,
    serviceType,
    provider,
    recipient,
    planName,
    amount,
    payableAmount,
    countryCode,
    currency,
  } = params;

  const orderId = makeId('srv');
  const txId = makeId('tx');
  const reference = `CF-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
  const isConversion = serviceType === 'airtime_to_cash';
  const generatedToken =
    serviceType === 'electricity'
      ? `${Math.floor(1000 + Math.random() * 9000)}-${Math.floor(1000 + Math.random() * 9000)}-${Math.floor(1000 + Math.random() * 9000)}-${Math.floor(1000 + Math.random() * 9000)}`
      : serviceType === 'gift_card'
        ? `GC-${Math.random().toString(36).slice(2, 6).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`
        : '';

  const orderPayload: Record<string, unknown> = {
    id: orderId,
    userId: user.uid,
    userEmail: user.email,
    serviceType,
    provider,
    recipient: recipient.trim().slice(0, 160),
    planName: planName.trim().slice(0, 160),
    amount: round2(amount),
    payableAmount: round2(payableAmount),
    countryCode,
    currency,
    status: isConversion ? 'pending' : 'completed',
    reference,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (generatedToken) {
    orderPayload.tokenOrPin = generatedToken;
  }

  try {
    if (isConversion) {
      const batch = writeBatch(db);
      batch.set(doc(db, 'service_orders', orderId), orderPayload);
      batch.set(doc(db, 'transactions', txId), {
        id: txId,
        userId: user.uid,
        type: 'airtime_to_cash',
        title: `Airtime-to-Cash (${provider})`,
        description: `Converting ₦${round2(amount).toLocaleString()} airtime from ${recipient} for ₦${round2(payableAmount).toLocaleString()} wallet payout.`,
        amount: round2(payableAmount),
        direction: 'credit',
        status: 'pending',
        reference,
        createdAt: serverTimestamp(),
      });
      await batch.commit();
    } else {
      await runTransaction(db, async (tx) => {
        const walletRef = doc(db, 'wallets', user.uid);
        const walletSnap = await tx.get(walletRef);
        if (!walletSnap.exists()) {
          throw new Error('Wallet not found.');
        }
        const wallet = walletSnap.data() as Wallet;
        if (wallet.availableBalance < payableAmount) {
          throw new Error('Insufficient wallet balance. Please fund your wallet first.');
        }

        tx.update(walletRef, {
          availableBalance: round2(wallet.availableBalance - payableAmount),
          updatedAt: serverTimestamp(),
        });
        tx.set(doc(db, 'service_orders', orderId), orderPayload);
        tx.set(doc(db, 'transactions', txId), {
          id: txId,
          userId: user.uid,
          type: 'service_purchase',
          title: `${provider} · ${planName}`,
          description: `Digital service order for ${recipient} (${reference})${generatedToken ? ` · Code: ${generatedToken}` : ''}`,
          amount: round2(payableAmount),
          direction: 'debit',
          status: 'completed',
          reference,
          createdAt: serverTimestamp(),
        });
      });
    }

    return orderPayload as unknown as ServiceOrder;
  } catch (error) {
    if (error instanceof Error && error.message.includes('Insufficient wallet balance')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `service_orders/${orderId}`);
  }
}

// --- Notifications & Support ---

export async function markNotificationRead(notificationId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'notifications', notificationId), { isRead: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `notifications/${notificationId}`);
  }
}

export async function createSupportTicket(params: {
  user: UserAccount;
  subject: string;
  category: string;
  message: string;
}): Promise<void> {
  const ticketId = makeId('tkt');
  try {
    await setDoc(doc(db, 'support_tickets', ticketId), {
      id: ticketId,
      userId: params.user.uid,
      userName: params.user.fullName,
      userEmail: params.user.email,
      subject: params.subject.trim().slice(0, 180),
      category: params.category.trim().slice(0, 60),
      message: params.message.trim().slice(0, 2000),
      status: 'open',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `support_tickets/${ticketId}`);
  }
}

// --- ADMIN OPERATIONS ---

export async function fetchAdminDashboardData(): Promise<{
  users: UserAccount[];
  wallets: Wallet[];
  deposits: DepositRequest[];
  withdrawals: WithdrawalRequest[];
  transactions: TransactionRecord[];
  tasks: EarningTask[];
  submissions: TaskSubmission[];
  referrals: ReferralRecord[];
  serviceOrders: ServiceOrder[];
  tickets: SupportTicket[];
  auditLogs: AuditLogEntry[];
}> {
  try {
    const [
      usersSnap,
      walletsSnap,
      depSnap,
      witSnap,
      txSnap,
      tasksSnap,
      subSnap,
      refSnap,
      srvSnap,
      ticSnap,
      logSnap,
    ] = await Promise.all([
      getDocs(query(collection(db, 'users'), limit(200))),
      getDocs(query(collection(db, 'wallets'), limit(200))),
      getDocs(query(collection(db, 'deposits'), orderBy('createdAt', 'desc'), limit(100))),
      getDocs(query(collection(db, 'withdrawals'), orderBy('createdAt', 'desc'), limit(100))),
      getDocs(query(collection(db, 'transactions'), orderBy('createdAt', 'desc'), limit(150))),
      getDocs(query(collection(db, 'tasks'), limit(100))),
      getDocs(query(collection(db, 'task_submissions'), orderBy('createdAt', 'desc'), limit(150))),
      getDocs(query(collection(db, 'referrals'), orderBy('createdAt', 'desc'), limit(150))),
      getDocs(query(collection(db, 'service_orders'), orderBy('createdAt', 'desc'), limit(100))),
      getDocs(query(collection(db, 'support_tickets'), orderBy('createdAt', 'desc'), limit(100))),
      getDocs(query(collection(db, 'audit_logs'), orderBy('createdAt', 'desc'), limit(100))),
    ]);

    return {
      users: sortByDateDesc(usersSnap.docs.map((d) => d.data() as UserAccount)),
      wallets: walletsSnap.docs.map((d) => d.data() as Wallet),
      deposits: depSnap.docs.map((d) => d.data() as DepositRequest),
      withdrawals: witSnap.docs.map((d) => d.data() as WithdrawalRequest),
      transactions: txSnap.docs.map((d) => d.data() as TransactionRecord),
      tasks: sortByDateDesc(tasksSnap.docs.map((d) => d.data() as EarningTask)),
      submissions: subSnap.docs.map((d) => d.data() as TaskSubmission),
      referrals: refSnap.docs.map((d) => d.data() as ReferralRecord),
      serviceOrders: srvSnap.docs.map((d) => d.data() as ServiceOrder),
      tickets: ticSnap.docs.map((d) => d.data() as SupportTicket),
      auditLogs: logSnap.docs.map((d) => d.data() as AuditLogEntry),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'admin_dashboard');
  }
}

export async function adminToggleUserStatus(
  targetUid: string,
  nextStatus: AccountStatus,
  adminEmail: string
): Promise<void> {
  const adminUid = auth.currentUser?.uid ?? 'admin';
  const logId = makeId('log');
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', targetUid), {
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'audit_logs', logId), {
      id: logId,
      adminUid,
      adminEmail,
      action: nextStatus === 'suspended' ? 'SUSPEND_USER' : 'ACTIVATE_USER',
      targetType: 'user',
      targetId: targetUid,
      details: `Changed user status to ${nextStatus}`,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${targetUid}`);
  }
}

export async function adminProcessDeposit(params: {
  depositId: string;
  decision: 'approved' | 'rejected';
  adminNote: string;
  adminEmail: string;
}): Promise<void> {
  const { depositId, decision, adminNote, adminEmail } = params;
  const adminUid = auth.currentUser?.uid ?? 'admin';
  const txId = makeId('tx');
  const notifId = makeId('ntf');
  const logId = makeId('log');
  const refTxId = makeId('tx');
  const refNotifId = makeId('ntf');

  try {
    await runTransaction(db, async (tx) => {
      const depRef = doc(db, 'deposits', depositId);
      const depSnap = await tx.get(depRef);
      if (!depSnap.exists()) throw new Error('Deposit not found.');
      const dep = depSnap.data() as DepositRequest;
      if (dep.status !== 'pending') throw new Error('Deposit has already been processed.');

      const walletRef = doc(db, 'wallets', dep.userId);
      const settingsRef = doc(db, 'website_settings', 'global');
      const referralRef = doc(db, 'referrals', dep.userId);

      const [walletSnap, settingsSnap, referralSnap] = await Promise.all([
        tx.get(walletRef),
        tx.get(settingsRef),
        tx.get(referralRef),
      ]);

      const settings = settingsSnap.exists()
        ? { ...DEFAULT_SETTINGS, ...(settingsSnap.data() as Partial<WebsiteSettings>) }
        : DEFAULT_SETTINGS;

      let referrerWalletSnap = null;
      if (decision === 'approved' && referralSnap.exists()) {
        const refData = referralSnap.data() as ReferralRecord;
        if (refData.status === 'pending') {
          referrerWalletSnap = await tx.get(doc(db, 'wallets', refData.referrerUid));
        }
      }

      tx.update(depRef, {
        status: decision,
        adminNote: adminNote.trim().slice(0, 500),
        reviewedBy: adminEmail,
        updatedAt: serverTimestamp(),
      });

      if (decision === 'approved' && walletSnap.exists()) {
        const wallet = walletSnap.data() as Wallet;
        const newQualifyingTotal = round2(wallet.qualifyingDepositTotal + dep.amount);
        const eligible = newQualifyingTotal >= settings.minQualifyingDeposit;

        tx.update(walletRef, {
          availableBalance: round2(wallet.availableBalance + dep.amount),
          totalDeposits: round2(wallet.totalDeposits + dep.amount),
          qualifyingDepositTotal: newQualifyingTotal,
          isWithdrawalEligible: eligible,
          updatedAt: serverTimestamp(),
        });

        tx.set(doc(db, 'transactions', txId), {
          id: txId,
          userId: dep.userId,
          type: 'deposit',
          title: `Deposit Approved (${dep.bankName})`,
          description: `Verified deposit of ₦${dep.amount.toLocaleString()} · Ref: ${dep.paymentReference}`,
          amount: dep.amount,
          direction: 'credit',
          status: 'completed',
          reference: dep.id,
          createdAt: serverTimestamp(),
        });

        tx.set(doc(db, 'notifications', notifId), {
          id: notifId,
          userId: dep.userId,
          title: 'Deposit Approved',
          message: `Your deposit of ₦${dep.amount.toLocaleString()} has been verified and credited to your wallet.${eligible ? ' Your account is now eligible for withdrawals.' : ''}`,
          type: 'deposit',
          isRead: false,
          createdAt: serverTimestamp(),
        });

        // Unlock referral reward if qualifying deposit threshold reached
        if (eligible && referralSnap.exists() && referrerWalletSnap?.exists()) {
          const refData = referralSnap.data() as ReferralRecord;
          if (refData.status === 'pending') {
            const refWallet = referrerWalletSnap.data() as Wallet;
            const bonus = settings.referralReward;
            tx.update(referralRef, {
              status: 'credited',
              eligibilityMet: true,
              rewardAmount: bonus,
              updatedAt: serverTimestamp(),
            });
            tx.update(doc(db, 'wallets', refData.referrerUid), {
              availableBalance: round2(refWallet.availableBalance + bonus),
              totalEarnings: round2(refWallet.totalEarnings + bonus),
              referralEarnings: round2(refWallet.referralEarnings + bonus),
              updatedAt: serverTimestamp(),
            });
            tx.set(doc(db, 'transactions', refTxId), {
              id: refTxId,
              userId: refData.referrerUid,
              type: 'referral_reward',
              title: `Referral Bonus (${refData.referredName})`,
              description: `₦${bonus.toLocaleString()} credited after ${refData.referredName} met eligibility.`,
              amount: bonus,
              direction: 'credit',
              status: 'completed',
              reference: refData.id,
              createdAt: serverTimestamp(),
            });
            tx.set(doc(db, 'notifications', refNotifId), {
              id: refNotifId,
              userId: refData.referrerUid,
              title: 'Referral Reward Credited',
              message: `₦${bonus.toLocaleString()} referral bonus has been credited for inviting ${refData.referredName}.`,
              type: 'referral',
              isRead: false,
              createdAt: serverTimestamp(),
            });
          }
        }
      } else {
        tx.set(doc(db, 'transactions', txId), {
          id: txId,
          userId: dep.userId,
          type: 'deposit',
          title: 'Deposit Rejected',
          description: adminNote || `Deposit ${dep.paymentReference} could not be verified.`,
          amount: dep.amount,
          direction: 'credit',
          status: 'rejected',
          reference: dep.id,
          createdAt: serverTimestamp(),
        });

        tx.set(doc(db, 'notifications', notifId), {
          id: notifId,
          userId: dep.userId,
          title: 'Deposit Rejected',
          message: `Your deposit of ₦${dep.amount.toLocaleString()} was rejected. Reason: ${adminNote || 'Payment could not be confirmed.'}`,
          type: 'deposit',
          isRead: false,
          createdAt: serverTimestamp(),
        });
      }

      tx.set(doc(db, 'audit_logs', logId), {
        id: logId,
        adminUid,
        adminEmail,
        action: `DEPOSIT_${decision.toUpperCase()}`,
        targetType: 'deposit',
        targetId: dep.id,
        details: `${decision} ₦${dep.amount} deposit for ${dep.userEmail}. ${adminNote}`,
        createdAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `deposits/${depositId}`);
  }
}

export async function adminProcessWithdrawal(params: {
  withdrawalId: string;
  decision: 'approved' | 'completed' | 'rejected';
  adminNote: string;
  adminEmail: string;
}): Promise<void> {
  const { withdrawalId, decision, adminNote, adminEmail } = params;
  const adminUid = auth.currentUser?.uid ?? 'admin';
  const txId = makeId('tx');
  const notifId = makeId('ntf');
  const logId = makeId('log');

  try {
    await runTransaction(db, async (tx) => {
      const witRef = doc(db, 'withdrawals', withdrawalId);
      const witSnap = await tx.get(witRef);
      if (!witSnap.exists()) throw new Error('Withdrawal not found.');
      const wit = witSnap.data() as WithdrawalRequest;

      if (wit.status === 'rejected' || wit.status === 'completed') {
        throw new Error('Withdrawal is already finalized.');
      }

      const walletRef = doc(db, 'wallets', wit.userId);
      const walletSnap = await tx.get(walletRef);
      if (!walletSnap.exists()) throw new Error('User wallet not found.');
      const wallet = walletSnap.data() as Wallet;

      tx.update(witRef, {
        status: decision,
        adminNote: adminNote.trim().slice(0, 500),
        reviewedBy: adminEmail,
        updatedAt: serverTimestamp(),
      });

      if (decision === 'completed' || (decision === 'approved' && wit.status === 'pending')) {
        if (decision === 'completed') {
          tx.update(walletRef, {
            pendingBalance: Math.max(0, round2(wallet.pendingBalance - wit.amount)),
            totalWithdrawals: round2(wallet.totalWithdrawals + wit.amount),
            updatedAt: serverTimestamp(),
          });
          tx.set(doc(db, 'transactions', txId), {
            id: txId,
            userId: wit.userId,
            type: 'withdrawal',
            title: `Payout Sent (${wit.bankName})`,
            description: `₦${wit.amount.toLocaleString()} transferred to ${wit.accountName} (${wit.accountNumber}).`,
            amount: wit.amount,
            direction: 'debit',
            status: 'completed',
            reference: wit.id,
            createdAt: serverTimestamp(),
          });
        }

        tx.set(doc(db, 'notifications', notifId), {
          id: notifId,
          userId: wit.userId,
          title: decision === 'completed' ? 'Withdrawal Completed' : 'Withdrawal Approved',
          message:
            decision === 'completed'
              ? `₦${wit.amount.toLocaleString()} has been sent to ${wit.bankName} (${wit.accountNumber}).`
              : `Your withdrawal request of ₦${wit.amount.toLocaleString()} has been approved and queued for payout.`,
          type: 'withdrawal',
          isRead: false,
          createdAt: serverTimestamp(),
        });
      } else if (decision === 'rejected') {
        // Refund pending amount back to available balance
        tx.update(walletRef, {
          availableBalance: round2(wallet.availableBalance + wit.amount),
          pendingBalance: Math.max(0, round2(wallet.pendingBalance - wit.amount)),
          updatedAt: serverTimestamp(),
        });

        tx.set(doc(db, 'transactions', txId), {
          id: txId,
          userId: wit.userId,
          type: 'withdrawal_refund',
          title: 'Withdrawal Refunded',
          description: `₦${wit.amount.toLocaleString()} returned to available balance. ${adminNote}`,
          amount: wit.amount,
          direction: 'credit',
          status: 'completed',
          reference: wit.id,
          createdAt: serverTimestamp(),
        });

        tx.set(doc(db, 'notifications', notifId), {
          id: notifId,
          userId: wit.userId,
          title: 'Withdrawal Rejected',
          message: `Your withdrawal of ₦${wit.amount.toLocaleString()} was rejected and returned to your available balance. Reason: ${adminNote || 'Verification failed.'}`,
          type: 'withdrawal',
          isRead: false,
          createdAt: serverTimestamp(),
        });
      }

      tx.set(doc(db, 'audit_logs', logId), {
        id: logId,
        adminUid,
        adminEmail,
        action: `WITHDRAWAL_${decision.toUpperCase()}`,
        targetType: 'withdrawal',
        targetId: wit.id,
        details: `Marked withdrawal ${wit.id} (₦${wit.amount}) as ${decision}. ${adminNote}`,
        createdAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `withdrawals/${withdrawalId}`);
  }
}

export async function adminProcessTaskSubmission(params: {
  submissionId: string;
  decision: 'approved' | 'rejected';
  adminNote: string;
  adminEmail: string;
}): Promise<void> {
  const { submissionId, decision, adminNote, adminEmail } = params;
  const adminUid = auth.currentUser?.uid ?? 'admin';
  const txId = makeId('tx');
  const notifId = makeId('ntf');
  const logId = makeId('log');

  try {
    await runTransaction(db, async (tx) => {
      const subRef = doc(db, 'task_submissions', submissionId);
      const subSnap = await tx.get(subRef);
      if (!subSnap.exists()) throw new Error('Submission not found.');
      const sub = subSnap.data() as TaskSubmission;
      if (sub.status !== 'pending') throw new Error('Submission already reviewed.');

      const walletRef = doc(db, 'wallets', sub.userId);
      const taskRef = doc(db, 'tasks', sub.taskId);
      const profileRef = doc(db, 'profiles', sub.userId);

      const [walletSnap, taskSnap, profileSnap] = await Promise.all([
        tx.get(walletRef),
        tx.get(taskRef),
        tx.get(profileRef),
      ]);

      tx.update(subRef, {
        status: decision,
        adminNote: adminNote.trim().slice(0, 500),
        reviewedBy: adminEmail,
        updatedAt: serverTimestamp(),
      });

      if (decision === 'approved' && walletSnap.exists()) {
        const wallet = walletSnap.data() as Wallet;
        tx.update(walletRef, {
          availableBalance: round2(wallet.availableBalance + sub.rewardAmount),
          totalEarnings: round2(wallet.totalEarnings + sub.rewardAmount),
          totalTaskRewards: round2(wallet.totalTaskRewards + sub.rewardAmount),
          updatedAt: serverTimestamp(),
        });

        if (taskSnap.exists()) {
          const taskData = taskSnap.data() as EarningTask;
          tx.update(taskRef, {
            completionCount: (taskData.completionCount || 0) + 1,
            updatedAt: serverTimestamp(),
          });
        }

        if (profileSnap.exists()) {
          const prof = profileSnap.data() as { completedTasksCount?: number };
          tx.update(profileRef, {
            completedTasksCount: (prof.completedTasksCount || 0) + 1,
            updatedAt: serverTimestamp(),
          });
        }

        tx.set(doc(db, 'transactions', txId), {
          id: txId,
          userId: sub.userId,
          type: 'task_reward',
          title: `Task Reward: ${sub.taskTitle}`,
          description: `Approved ${sub.platform} proof (@${sub.proofHandle})`,
          amount: sub.rewardAmount,
          direction: 'credit',
          status: 'completed',
          reference: sub.id,
          createdAt: serverTimestamp(),
        });

        tx.set(doc(db, 'notifications', notifId), {
          id: notifId,
          userId: sub.userId,
          title: 'Task Approved',
          message: `You earned ₦${sub.rewardAmount.toLocaleString()} for completing "${sub.taskTitle}".`,
          type: 'task',
          isRead: false,
          createdAt: serverTimestamp(),
        });
      } else {
        tx.set(doc(db, 'notifications', notifId), {
          id: notifId,
          userId: sub.userId,
          title: 'Task Rejected',
          message: `Your submission for "${sub.taskTitle}" was rejected. Reason: ${adminNote || 'Proof did not match instructions.'}`,
          type: 'task',
          isRead: false,
          createdAt: serverTimestamp(),
        });
      }

      tx.set(doc(db, 'audit_logs', logId), {
        id: logId,
        adminUid,
        adminEmail,
        action: `TASK_SUBMISSION_${decision.toUpperCase()}`,
        targetType: 'task_submission',
        targetId: sub.id,
        details: `${decision} task submission for ${sub.userEmail} (₦${sub.rewardAmount}). ${adminNote}`,
        createdAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `task_submissions/${submissionId}`);
  }
}

export async function adminSaveTask(
  task: Omit<EarningTask, 'id' | 'createdAt' | 'updatedAt' | 'completionCount'> & { id?: string; completionCount?: number },
  adminEmail: string
): Promise<void> {
  const adminUid = auth.currentUser?.uid ?? 'admin';
  const taskId = task.id || makeId('task');
  const isNew = !task.id;
  const logId = makeId('log');

  try {
    const batch = writeBatch(db);
    if (isNew) {
      batch.set(doc(db, 'tasks', taskId), {
        id: taskId,
        title: task.title.trim().slice(0, 160),
        platform: task.platform,
        taskType: task.taskType,
        instructions: task.instructions.trim().slice(0, 1200),
        rewardAmount: round2(task.rewardAmount),
        socialLink: task.socialLink.trim().slice(0, 500),
        status: task.status,
        completionCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.update(doc(db, 'tasks', taskId), {
        title: task.title.trim().slice(0, 160),
        platform: task.platform,
        taskType: task.taskType,
        instructions: task.instructions.trim().slice(0, 1200),
        rewardAmount: round2(task.rewardAmount),
        socialLink: task.socialLink.trim().slice(0, 500),
        status: task.status,
        updatedAt: serverTimestamp(),
      });
    }

    batch.set(doc(db, 'audit_logs', logId), {
      id: logId,
      adminUid,
      adminEmail,
      action: isNew ? 'CREATE_TASK' : 'UPDATE_TASK',
      targetType: 'task',
      targetId: taskId,
      details: `${isNew ? 'Created' : 'Updated'} task "${task.title}" (₦${task.rewardAmount})`,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `tasks/${taskId}`);
  }
}

export async function adminDeleteTask(taskId: string, adminEmail: string): Promise<void> {
  const adminUid = auth.currentUser?.uid ?? 'admin';
  const logId = makeId('log');
  try {
    await deleteDoc(doc(db, 'tasks', taskId));
    await setDoc(doc(db, 'audit_logs', logId), {
      id: logId,
      adminUid,
      adminEmail,
      action: 'DELETE_TASK',
      targetType: 'task',
      targetId: taskId,
      details: `Deleted task ${taskId}`,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `tasks/${taskId}`);
  }
}

export async function adminProcessReferral(params: {
  referralId: string;
  action: 'credited' | 'flagged' | 'rejected';
  reason: string;
  adminEmail: string;
}): Promise<void> {
  const { referralId, action, reason, adminEmail } = params;
  const adminUid = auth.currentUser?.uid ?? 'admin';
  const txId = makeId('tx');
  const notifId = makeId('ntf');
  const logId = makeId('log');

  try {
    await runTransaction(db, async (tx) => {
      const refDocRef = doc(db, 'referrals', referralId);
      const refSnap = await tx.get(refDocRef);
      if (!refSnap.exists()) throw new Error('Referral record not found.');
      const ref = refSnap.data() as ReferralRecord;

      const settingsSnap = await tx.get(doc(db, 'website_settings', 'global'));
      const settings = settingsSnap.exists()
        ? { ...DEFAULT_SETTINGS, ...(settingsSnap.data() as Partial<WebsiteSettings>) }
        : DEFAULT_SETTINGS;

      const referrerWalletRef = doc(db, 'wallets', ref.referrerUid);
      const referrerWalletSnap = await tx.get(referrerWalletRef);

      tx.update(refDocRef, {
        status: action,
        eligibilityMet: action === 'credited' ? true : ref.eligibilityMet,
        suspiciousReason: reason.trim().slice(0, 300),
        updatedAt: serverTimestamp(),
      });

      if (action === 'credited' && ref.status !== 'credited' && referrerWalletSnap.exists()) {
        const w = referrerWalletSnap.data() as Wallet;
        const reward = ref.rewardAmount || settings.referralReward;
        tx.update(referrerWalletRef, {
          availableBalance: round2(w.availableBalance + reward),
          totalEarnings: round2(w.totalEarnings + reward),
          referralEarnings: round2(w.referralEarnings + reward),
          updatedAt: serverTimestamp(),
        });
        tx.set(doc(db, 'transactions', txId), {
          id: txId,
          userId: ref.referrerUid,
          type: 'referral_reward',
          title: `Referral Bonus (${ref.referredName})`,
          description: `Admin verified referral payout for ${ref.referredEmail}`,
          amount: reward,
          direction: 'credit',
          status: 'completed',
          reference: ref.id,
          createdAt: serverTimestamp(),
        });
        tx.set(doc(db, 'notifications', notifId), {
          id: notifId,
          userId: ref.referrerUid,
          title: 'Referral Reward Credited',
          message: `₦${reward.toLocaleString()} referral reward has been credited to your wallet.`,
          type: 'referral',
          isRead: false,
          createdAt: serverTimestamp(),
        });
      }

      tx.set(doc(db, 'audit_logs', logId), {
        id: logId,
        adminUid,
        adminEmail,
        action: `REFERRAL_${action.toUpperCase()}`,
        targetType: 'referral',
        targetId: referralId,
        details: `Updated referral ${referralId} to ${action}. ${reason}`,
        createdAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `referrals/${referralId}`);
  }
}

export async function adminAdjustWallet(params: {
  targetUid: string;
  direction: 'credit' | 'debit';
  amount: number;
  reason: string;
  adminEmail: string;
}): Promise<void> {
  const { targetUid, direction, amount, reason, adminEmail } = params;
  const adminUid = auth.currentUser?.uid ?? 'admin';
  const roundedAmount = round2(amount);
  const txId = makeId('tx');
  const logId = makeId('log');

  try {
    await runTransaction(db, async (tx) => {
      const walletRef = doc(db, 'wallets', targetUid);
      const walletSnap = await tx.get(walletRef);
      if (!walletSnap.exists()) throw new Error('Wallet not found.');
      const wallet = walletSnap.data() as Wallet;

      const nextBalance =
        direction === 'credit'
          ? round2(wallet.availableBalance + roundedAmount)
          : round2(wallet.availableBalance - roundedAmount);

      if (nextBalance < 0) {
        throw new Error('Adjustment would result in a negative wallet balance.');
      }

      tx.update(walletRef, {
        availableBalance: nextBalance,
        updatedAt: serverTimestamp(),
      });

      tx.set(doc(db, 'transactions', txId), {
        id: txId,
        userId: targetUid,
        type: 'admin_adjustment',
        title: `Wallet ${direction === 'credit' ? 'Credit' : 'Debit'} Adjustment`,
        description: reason.trim().slice(0, 400),
        amount: roundedAmount,
        direction,
        status: 'completed',
        reference: logId,
        createdAt: serverTimestamp(),
      });

      tx.set(doc(db, 'audit_logs', logId), {
        id: logId,
        adminUid,
        adminEmail,
        action: `WALLET_${direction.toUpperCase()}_ADJUSTMENT`,
        targetType: 'wallet',
        targetId: targetUid,
        details: `${direction} ₦${roundedAmount} on wallet ${targetUid}. Reason: ${reason}`,
        createdAt: serverTimestamp(),
      });
    });
  } catch (error) {
    if (error instanceof Error && error.message.includes('negative')) throw error;
    handleFirestoreError(error, OperationType.UPDATE, `wallets/${targetUid}`);
  }
}

export async function adminSettleAirtimeToCash(params: {
  orderId: string;
  decision: 'completed' | 'failed';
  adminEmail: string;
}): Promise<void> {
  const { orderId, decision, adminEmail } = params;
  const adminUid = auth.currentUser?.uid ?? 'admin';
  const txId = makeId('tx');
  const notifId = makeId('ntf');
  const logId = makeId('log');

  try {
    await runTransaction(db, async (tx) => {
      const orderRef = doc(db, 'service_orders', orderId);
      const orderSnap = await tx.get(orderRef);
      if (!orderSnap.exists()) throw new Error('Order not found.');
      const order = orderSnap.data() as ServiceOrder;
      if (order.status !== 'pending') throw new Error('Order already processed.');

      const walletRef = doc(db, 'wallets', order.userId);
      const walletSnap = await tx.get(walletRef);

      tx.update(orderRef, {
        status: decision,
        updatedAt: serverTimestamp(),
      });

      if (decision === 'completed' && walletSnap.exists()) {
        const w = walletSnap.data() as Wallet;
        tx.update(walletRef, {
          availableBalance: round2(w.availableBalance + order.payableAmount),
          updatedAt: serverTimestamp(),
        });
        tx.set(doc(db, 'transactions', txId), {
          id: txId,
          userId: order.userId,
          type: 'airtime_to_cash',
          title: `Airtime-to-Cash Credited (${order.provider})`,
          description: `Settled ₦${order.payableAmount.toLocaleString()} for ${order.reference}`,
          amount: order.payableAmount,
          direction: 'credit',
          status: 'completed',
          reference: order.reference,
          createdAt: serverTimestamp(),
        });
        tx.set(doc(db, 'notifications', notifId), {
          id: notifId,
          userId: order.userId,
          title: 'Airtime Conversion Credited',
          message: `₦${order.payableAmount.toLocaleString()} from your ${order.provider} airtime conversion has been added to your wallet.`,
          type: 'deposit',
          isRead: false,
          createdAt: serverTimestamp(),
        });
      }

      tx.set(doc(db, 'audit_logs', logId), {
        id: logId,
        adminUid,
        adminEmail,
        action: `AIRTIME_TO_CASH_${decision.toUpperCase()}`,
        targetType: 'service_order',
        targetId: orderId,
        details: `Settled airtime conversion ${order.reference} as ${decision}`,
        createdAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `service_orders/${orderId}`);
  }
}

export async function adminSaveWebsiteSettings(
  settings: WebsiteSettings,
  adminEmail: string
): Promise<void> {
  const adminUid = auth.currentUser?.uid ?? 'admin';
  const logId = makeId('log');
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'website_settings', 'global'), {
      ...settings,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'audit_logs', logId), {
      id: logId,
      adminUid,
      adminEmail,
      action: 'UPDATE_WEBSITE_SETTINGS',
      targetType: 'website_settings',
      targetId: 'global',
      details: `Updated platform settings (${settings.siteName}, min withdrawal ₦${settings.minWithdrawal})`,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'website_settings/global');
  }
}

export async function adminBroadcastAnnouncement(
  title: string,
  message: string,
  userIds: string[],
  adminEmail: string
): Promise<void> {
  const adminUid = auth.currentUser?.uid ?? 'admin';
  const logId = makeId('log');
  try {
    const batch = writeBatch(db);
    for (const uid of userIds.slice(0, 100)) {
      const notifId = makeId('ntf');
      batch.set(doc(db, 'notifications', notifId), {
        id: notifId,
        userId: uid,
        title: title.trim().slice(0, 160),
        message: message.trim().slice(0, 600),
        type: 'announcement',
        isRead: false,
        createdAt: serverTimestamp(),
      });
    }
    batch.set(doc(db, 'audit_logs', logId), {
      id: logId,
      adminUid,
      adminEmail,
      action: 'BROADCAST_ANNOUNCEMENT',
      targetType: 'notifications',
      targetId: 'broadcast',
      details: `Sent "${title}" to ${Math.min(userIds.length, 100)} users`,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'notifications');
  }
}

export async function adminReplyTicket(params: {
  ticketId: string;
  userId: string;
  status: 'in_progress' | 'resolved';
  adminReply: string;
  adminEmail: string;
}): Promise<void> {
  const { ticketId, userId, status, adminReply, adminEmail } = params;
  const adminUid = auth.currentUser?.uid ?? 'admin';
  const notifId = makeId('ntf');
  const logId = makeId('log');
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'support_tickets', ticketId), {
      status,
      adminReply: adminReply.trim().slice(0, 2000),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'notifications', notifId), {
      id: notifId,
      userId,
      title: 'Support Ticket Updated',
      message: `Support responded to your ticket: "${adminReply.trim().slice(0, 140)}"`,
      type: 'support',
      isRead: false,
      createdAt: serverTimestamp(),
    });
    batch.set(doc(db, 'audit_logs', logId), {
      id: logId,
      adminUid,
      adminEmail,
      action: 'REPLY_SUPPORT_TICKET',
      targetType: 'support_tickets',
      targetId: ticketId,
      details: `Updated ticket ${ticketId} to ${status}`,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `support_tickets/${ticketId}`);
  }
}

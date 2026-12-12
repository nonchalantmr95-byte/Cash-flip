# CASHFLIP Security Specification

## 1. Data Invariants
1. **Strict Ownership & PII Isolation**: User documents (`/users/{uid}`), wallets (`/wallets/{uid}`), deposits, withdrawals, transactions, service orders, notifications, and support tickets are readable only by the owning user (`uid == request.auth.uid`) or an authorized administrator (`isAdmin()`).
2. **Wallet Immutability Against Direct Self-Crediting**: Non-admin users may create their initial wallet ONLY with zeroed balances (`availableBalance == 0`, `pendingBalance == 0`, `totalEarnings == 0`, `referralEarnings == 0`, `totalDeposits == 0`, `totalWithdrawals == 0`, `totalTaskRewards == 0`, `qualifyingDepositTotal == 0`, `isWithdrawalEligible == false`). Non-admin updates to `/wallets/{uid}` can ONLY decrement `availableBalance` (never increment `availableBalance`, `totalEarnings`, `referralEarnings`, `totalDeposits`, or `qualifyingDepositTotal`) and MUST be accompanied atomically (`getAfter`) by a valid `/withdrawals/{id}` or `/service_orders/{id}` record.
3. **Deposit Verification Gate**: Deposits can only be created with `status == 'pending'`. Only admins can transition a deposit to `approved` or `rejected`.
4. **Duplicate Task Submission Prevention**: `/task_submissions/{submissionId}` uses deterministic IDs (`${taskId}_${userId}`) and enforces `submissionId == incoming().taskId + '_' + request.auth.uid`, blocking duplicate submissions at the database boundary.
5. **Terminal State Locking**: Approved/rejected deposits, approved/rejected task submissions, credited/rejected referrals, and completed/rejected withdrawals cannot be re-processed by non-admins.
6. **Admin Bootstrap & RBAC**: Admin access requires verified email (`request.auth.token.email_verified == true` for email-based bootstrap `nonchalantmr95@gmail.com`) or membership in `/admins/{request.auth.uid}`. Users cannot self-assign `role: 'admin'` in `/users/{uid}`.

## 2. Dirty Dozen Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Self-Credit Wallet**: Authenticated user attempts `updateDoc(doc(db, 'wallets', uid), { availableBalance: 999999 })`.
2. **Self-Promote to Admin**: User creates `/users/{uid}` with `role: 'admin'`.
3. **Cross-User PII Read**: User A attempts `getDoc(doc(db, 'users', userB_uid))`.
4. **Auto-Approve Own Deposit**: User creates `/deposits/{id}` with `status: 'approved'`.
5. **Approve Own Task Submission**: User updates `/task_submissions/{id}` changing `status` from `'pending'` to `'approved'`.
6. **Duplicate Task Submission**: User creates `/task_submissions/other_id` not matching `${taskId}_${uid}` or attempts to overwrite an existing submission.
7. **Overdraw Wallet**: User attempts wallet update leaving `availableBalance < 0`.
8. **Forge Timestamp**: User creates a deposit with backdated `createdAt` not equal to `request.time`.
9. **Modify Website Settings as Non-Admin**: Standard user attempts to update `/website_settings/global` (`minWithdrawal: 0`).
10. **Shadow Field Injection**: User creates `/support_tickets/{id}` with extra shadow field `isAdminVerified: true`.
11. **Unbounded ID Poisoning**: User attempts to write document with 500-char ID or invalid characters (`../admin`).
12. **Blanket List Scraping**: User attempts `getDocs(collection(db, 'transactions'))` without `where('userId', '==', uid)`.

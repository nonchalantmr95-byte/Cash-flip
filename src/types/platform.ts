export type UserRole = 'user' | 'admin';
export type AccountStatus = 'active' | 'suspended';

export interface UserAccount {
  uid: string;
  fullName: string;
  email: string;
  phoneNumber: string;
  countryCode: string;
  currency: string;
  language: string;
  role: UserRole;
  status: AccountStatus;
  referralCode: string;
  referredByUid?: string;
  referredByCode?: string;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface Wallet {
  uid: string;
  availableBalance: number;
  pendingBalance: number;
  totalEarnings: number;
  referralEarnings: number;
  totalDeposits: number;
  totalWithdrawals: number;
  totalTaskRewards: number;
  qualifyingDepositTotal: number;
  isWithdrawalEligible: boolean;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface DepositRequest {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  amount: number;
  currency: string;
  bankName: string;
  accountNumber: string;
  accountName: string;
  senderName: string;
  paymentReference: string;
  receiptData: string;
  status: 'pending' | 'approved' | 'rejected';
  adminNote?: string;
  reviewedBy?: string;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface WithdrawalRequest {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  amount: number;
  bankName: string;
  accountNumber: string;
  accountName: string;
  status: 'pending' | 'approved' | 'rejected' | 'completed';
  adminNote?: string;
  reviewedBy?: string;
  createdAt: unknown;
  updatedAt: unknown;
}

export type TransactionType =
  | 'deposit'
  | 'withdrawal'
  | 'withdrawal_refund'
  | 'task_reward'
  | 'referral_reward'
  | 'service_purchase'
  | 'airtime_to_cash'
  | 'admin_adjustment';

export interface TransactionRecord {
  id: string;
  userId: string;
  type: TransactionType;
  title: string;
  description: string;
  amount: number;
  direction: 'credit' | 'debit';
  status: 'pending' | 'completed' | 'failed' | 'rejected';
  reference: string;
  createdAt: unknown;
}

export type TaskPlatform = 'tiktok' | 'instagram' | 'facebook' | 'other';
export type TaskType = 'follow' | 'like' | 'other';

export interface EarningTask {
  id: string;
  title: string;
  platform: TaskPlatform;
  taskType: TaskType;
  instructions: string;
  rewardAmount: number;
  socialLink: string;
  status: 'active' | 'paused';
  completionCount: number;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface TaskSubmission {
  id: string;
  taskId: string;
  taskTitle: string;
  platform: TaskPlatform;
  userId: string;
  userName: string;
  userEmail: string;
  rewardAmount: number;
  proofHandle: string;
  proofNote: string;
  proofImage?: string;
  status: 'pending' | 'approved' | 'rejected';
  adminNote?: string;
  reviewedBy?: string;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface ReferralRecord {
  id: string;
  referrerUid: string;
  referrerName: string;
  referredUid: string;
  referredName: string;
  referredEmail: string;
  rewardAmount: number;
  status: 'pending' | 'credited' | 'flagged' | 'rejected';
  eligibilityMet: boolean;
  suspiciousReason?: string;
  createdAt: unknown;
  updatedAt: unknown;
}

export type ServiceCategory =
  | 'airtime'
  | 'data'
  | 'airtime_to_cash'
  | 'electricity'
  | 'cable_tv'
  | 'gift_card';

export interface ServiceOrder {
  id: string;
  userId: string;
  userEmail: string;
  serviceType: ServiceCategory;
  provider: string;
  recipient: string;
  planName: string;
  amount: number;
  payableAmount: number;
  countryCode: string;
  currency: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  reference: string;
  tokenOrPin?: string;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface NotificationItem {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: 'deposit' | 'withdrawal' | 'task' | 'referral' | 'announcement' | 'support';
  isRead: boolean;
  createdAt: unknown;
}

export interface SupportTicket {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  subject: string;
  category: string;
  message: string;
  status: 'open' | 'in_progress' | 'resolved';
  adminReply?: string;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface WebsiteSettings {
  siteName: string;
  logoUrl?: string;
  primaryColor: string;
  accentColor: string;
  minWithdrawal: number;
  minQualifyingDeposit: number;
  referralReward: number;
  tiktokFollowReward: number;
  tiktokLikeReward: number;
  instagramFollowReward: number;
  instagramLikeReward: number;
  facebookFollowReward: number;
  facebookLikeReward: number;
  otherFollowReward: number;
  announcementBanner?: string;
  whatsappNumber?: string;
  depositBank: string;
  depositAccountNumber: string;
  depositAccountName: string;
  updatedAt?: unknown;
}

export interface AuditLogEntry {
  id: string;
  adminUid: string;
  adminEmail: string;
  action: string;
  targetType: string;
  targetId: string;
  details: string;
  createdAt: unknown;
}

export interface CountryConfig {
  code: string;
  name: string;
  flag: string;
  currency: string;
  symbol: string;
  rateFromNgn: number;
  supportedServices: ServiceCategory[];
  providerNote: string;
}

export type LanguageCode = 'en' | 'fr' | 'es' | 'ar' | 'pt' | 'yo';

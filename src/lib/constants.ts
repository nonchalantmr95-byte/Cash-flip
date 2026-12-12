import type { EarningTask, WebsiteSettings } from '../types/platform';

export const BOOTSTRAP_ADMIN_EMAIL = 'nonchalantmr95@gmail.com';

export const DEFAULT_SETTINGS: WebsiteSettings = {
  siteName: 'CASHFLIP',
  logoUrl: '',
  primaryColor: '#059669',
  accentColor: '#10b981',
  minWithdrawal: 1000,
  minQualifyingDeposit: 500,
  referralReward: 500,
  tiktokFollowReward: 1000,
  tiktokLikeReward: 500,
  instagramFollowReward: 1000,
  instagramLikeReward: 500,
  facebookFollowReward: 1000,
  facebookLikeReward: 500,
  otherFollowReward: 2000,
  announcementBanner: 'Welcome to CASHFLIP. Complete verified social tasks and qualify for withdrawals with a minimum deposit of ₦500.',
  whatsappNumber: '2347013282319',
  depositBank: 'PALMPAY',
  depositAccountNumber: '7013282319',
  depositAccountName: 'JAMES GABRIEL',
};

export const DEFAULT_TASKS_SEED: Omit<EarningTask, 'createdAt' | 'updatedAt'>[] = [
  {
    id: 'task_tiktok_follow_official',
    title: 'Follow Official TikTok Account',
    platform: 'tiktok',
    taskType: 'follow',
    instructions: 'Open the TikTok profile link, follow the account, stay subscribed for verification, and submit your TikTok @username plus screenshot proof.',
    rewardAmount: 1000,
    socialLink: 'https://www.tiktok.com/@cashflip.official',
    status: 'active',
    completionCount: 0,
  },
  {
    id: 'task_tiktok_like_launch',
    title: 'Like Pinned TikTok Campaign Video',
    platform: 'tiktok',
    taskType: 'like',
    instructions: 'Watch the pinned campaign video for at least 15 seconds, tap Like, and submit your TikTok handle for admin review.',
    rewardAmount: 500,
    socialLink: 'https://www.tiktok.com/@cashflip.official',
    status: 'active',
    completionCount: 0,
  },
  {
    id: 'task_ig_follow_brand',
    title: 'Follow Official Instagram Page',
    platform: 'instagram',
    taskType: 'follow',
    instructions: 'Follow our verified Instagram page, leave your @handle in the proof form, and attach a screenshot showing Followed status.',
    rewardAmount: 1000,
    socialLink: 'https://www.instagram.com/cashflip.ng',
    status: 'active',
    completionCount: 0,
  },
  {
    id: 'task_ig_like_reel',
    title: 'Like Featured Instagram Post',
    platform: 'instagram',
    taskType: 'like',
    instructions: 'Open the featured Instagram post, tap the heart icon, and submit your Instagram username so our team can verify.',
    rewardAmount: 500,
    socialLink: 'https://www.instagram.com/cashflip.ng',
    status: 'active',
    completionCount: 0,
  },
  {
    id: 'task_fb_follow_community',
    title: 'Follow Facebook Community Page',
    platform: 'facebook',
    taskType: 'follow',
    instructions: 'Visit our official Facebook community page, click Follow / Like Page, and submit your Facebook profile name.',
    rewardAmount: 1000,
    socialLink: 'https://www.facebook.com/cashflip.official',
    status: 'active',
    completionCount: 0,
  },
  {
    id: 'task_fb_like_update',
    title: 'Like Facebook Partner Announcement',
    platform: 'facebook',
    taskType: 'like',
    instructions: 'Open the latest Facebook partner announcement post, react with Like, and submit your Facebook display name.',
    rewardAmount: 500,
    socialLink: 'https://www.facebook.com/cashflip.official',
    status: 'active',
    completionCount: 0,
  },
  {
    id: 'task_other_social_bundle',
    title: 'Follow Partner Social Media Channels (X & YouTube)',
    platform: 'other',
    taskType: 'other',
    instructions: 'Follow the partner X (Twitter) and YouTube channel linked below, then submit your handles and confirmation screenshot for the ₦2,000 bonus reward.',
    rewardAmount: 2000,
    socialLink: 'https://x.com/cashflip_ng',
    status: 'active',
    completionCount: 0,
  },
];

export const NIGERIAN_BANKS = [
  'PalmPay',
  'OPay',
  'Kuda Bank',
  'Moniepoint MFB',
  'Access Bank',
  'GTBank (Guaranty Trust)',
  'Zenith Bank',
  'UBA (United Bank for Africa)',
  'First Bank of Nigeria',
  'Fidelity Bank',
  'Sterling Bank',
  'Wema Bank',
  'Stanbic IBTC',
  'Union Bank',
  'Polaris Bank',
];

export const TELECOM_PROVIDERS: Record<string, string[]> = {
  NG: ['MTN Nigeria', 'Airtel Nigeria', 'Glo', '9mobile'],
  GH: ['MTN Ghana', 'Telecel Ghana', 'AirtelTigo'],
  KE: ['Safaricom', 'Airtel Kenya'],
  ZA: ['Vodacom SA', 'MTN South Africa'],
};

export const DATA_PLANS: Record<string, { id: string; label: string; price: number }[]> = {
  'MTN Nigeria': [
    { id: 'mtn_1gb', label: '1GB SME Data · 30 Days', price: 320 },
    { id: 'mtn_2gb', label: '2GB SME Data · 30 Days', price: 640 },
    { id: 'mtn_5gb', label: '5GB Corporate Data · 30 Days', price: 1550 },
    { id: 'mtn_10gb', label: '10GB Corporate Data · 30 Days', price: 3000 },
  ],
  'Airtel Nigeria': [
    { id: 'airtel_1gb', label: '1GB CG Data · 30 Days', price: 340 },
    { id: 'airtel_2gb', label: '2GB CG Data · 30 Days', price: 680 },
    { id: 'airtel_5gb', label: '5GB CG Data · 30 Days', price: 1650 },
    { id: 'airtel_10gb', label: '10GB CG Data · 30 Days', price: 3200 },
  ],
  Glo: [
    { id: 'glo_1_5gb', label: '1.5GB CG Data · 30 Days', price: 420 },
    { id: 'glo_3_9gb', label: '3.9GB CG Data · 30 Days', price: 980 },
    { id: 'glo_7_5gb', label: '7.5GB CG Data · 30 Days', price: 1950 },
  ],
  '9mobile': [
    { id: '9mob_1_5gb', label: '1.5GB Data · 30 Days', price: 450 },
    { id: '9mob_4_5gb', label: '4.5GB Data · 30 Days', price: 1350 },
  ],
  'MTN Ghana': [
    { id: 'mtn_gh_1gb', label: '1GB Flexi Bundle · 30 Days', price: 1100 },
    { id: 'mtn_gh_5gb', label: '5GB Data Bundle · 30 Days', price: 4500 },
  ],
  'Telecel Ghana': [
    { id: 'tel_gh_2gb', label: '2GB Data Bundle · 30 Days', price: 1900 },
  ],
  AirtelTigo: [
    { id: 'at_gh_2gb', label: '2GB BigTime · No Expiry', price: 1850 },
  ],
  Safaricom: [
    { id: 'saf_1gb', label: '1.5GB Monthly Bundle', price: 1400 },
    { id: 'saf_5gb', label: '5GB Monthly Bundle', price: 4200 },
  ],
  'Airtel Kenya': [
    { id: 'air_ke_2gb', label: '2GB Data · 30 Days', price: 1500 },
  ],
  'Vodacom SA': [
    { id: 'vod_za_2gb', label: '2GB Data · 30 Days', price: 2400 },
  ],
  'MTN South Africa': [
    { id: 'mtn_za_2gb', label: '2GB Data · 30 Days', price: 2300 },
  ],
};

export const ELECTRICITY_PROVIDERS = [
  'IKEDC (Ikeja Electric)',
  'EKEDC (Eko Electric)',
  'AEDC (Abuja Electric)',
  'IBEDC (Ibadan Electric)',
  'EEDC (Enugu Electric)',
  'PHED (Port Harcourt Electric)',
];

export const CABLE_PROVIDERS: Record<string, { id: string; label: string; price: number }[]> = {
  DStv: [
    { id: 'dstv_padi', label: 'DStv Padi · 1 Month', price: 3600 },
    { id: 'dstv_yanga', label: 'DStv Yanga · 1 Month', price: 5100 },
    { id: 'dstv_confam', label: 'DStv Confam · 1 Month', price: 9300 },
    { id: 'dstv_compact', label: 'DStv Compact · 1 Month', price: 15700 },
  ],
  GOtv: [
    { id: 'gotv_smallie', label: 'GOtv Smallie · 1 Month', price: 1575 },
    { id: 'gotv_jinja', label: 'GOtv Jinja · 1 Month', price: 3300 },
    { id: 'gotv_jolli', label: 'GOtv Jolli · 1 Month', price: 4850 },
    { id: 'gotv_max', label: 'GOtv Max · 1 Month', price: 7200 },
  ],
  Startimes: [
    { id: 'st_nova', label: 'Startimes Nova · 1 Month', price: 1700 },
    { id: 'st_basic', label: 'Startimes Basic · 1 Month', price: 3300 },
    { id: 'st_smart', label: 'Startimes Smart · 1 Month', price: 4200 },
  ],
};

export const GIFT_CARD_CATALOG = [
  { id: 'gc_apple', provider: 'Apple App Store & iTunes', denominations: [5000, 10000, 25000, 50000] },
  { id: 'gc_amazon', provider: 'Amazon Gift Card', denominations: [5000, 15000, 30000, 60000] },
  { id: 'gc_steam', provider: 'Steam Wallet Voucher', denominations: [5000, 10000, 20000] },
  { id: 'gc_playstation', provider: 'PlayStation Store', denominations: [10000, 25000, 50000] },
];

export const FAQ_ITEMS = [
  {
    q: 'How do I qualify to withdraw my task earnings?',
    a: 'Every account must complete at least a ₦500 qualifying deposit (verified by admin) and reach the minimum withdrawal threshold of ₦1,000 before submitting a bank withdrawal request.',
  },
  {
    q: 'How long does PalmPay deposit verification take?',
    a: 'Transfers to the official PalmPay account (7013282319 · JAMES GABRIEL) with a clear payment receipt are reviewed manually by our verification team and credited promptly upon confirmation.',
  },
  {
    q: 'Can I submit the same social media task twice?',
    a: 'No. Each task permits one verified submission per account. Duplicate or fraudulent submissions are automatically blocked and flagged.',
  },
  {
    q: 'When is my ₦500 referral reward credited?',
    a: 'Referral bonuses are credited automatically once your invited friend registers using your link and meets the platform eligibility requirement (completing their qualifying deposit or having their first task approved).',
  },
  {
    q: 'How does Airtime-to-Cash conversion work?',
    a: 'Select your network (MTN, Airtel, Glo, or 9mobile), enter the airtime amount and sender number, and transfer the airtime to the displayed conversion line. Once verified, 80%–85% cash value is credited to your wallet.',
  },
];

export async function compressImageToDataUrl(file: File, maxWidth = 840, quality = 0.68): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width);
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Could not initialize image canvas.'));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        if (dataUrl.length > 240000) {
          resolve(canvas.toDataURL('image/jpeg', 0.45));
        } else {
          resolve(dataUrl);
        }
      };
      img.onerror = () => reject(new Error('Failed to load uploaded image.'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Failed to read file.'));
    reader.readAsDataURL(file);
  });
}

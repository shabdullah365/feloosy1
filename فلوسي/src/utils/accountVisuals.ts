import type {
  Account,
  AccountIssuerCategory,
  AccountPurpose,
  AccountType,
  AccountVisualGroup,
  CardNetworkType,
  CardPatternStyle,
} from '../types/finance';

export interface CardGradientPreset {
  id: string;
  label: string;
  primaryColor: string;
  secondaryColor: string;
  isLight?: boolean;
}

export const CARD_GRADIENT_PRESETS: CardGradientPreset[] = [
  {
    id: 'royal_blue',
    label: 'أزرق ملكي',
    primaryColor: '#1d4ed8',
    secondaryColor: '#0f172a',
  },
  {
    id: 'emerald',
    label: 'أخضر زمردي',
    primaryColor: '#047857',
    secondaryColor: '#064e3b',
  },
  {
    id: 'matte_black',
    label: 'أسود مطفي',
    primaryColor: '#1e293b',
    secondaryColor: '#020617',
  },
  {
    id: 'gold',
    label: 'ذهبي فاخر',
    primaryColor: '#b45309',
    secondaryColor: '#451a03',
  },
  {
    id: 'purple',
    label: 'بنفسجي',
    primaryColor: '#6d28d9',
    secondaryColor: '#2e1065',
  },
  {
    id: 'silver',
    label: 'فضي / رمادي',
    primaryColor: '#e2e8f0',
    secondaryColor: '#94a3b8',
    isLight: true,
  },
  {
    id: 'crimson',
    label: 'أحمر ياقوتي',
    primaryColor: '#dc2626',
    secondaryColor: '#7f1d1d',
  },
  {
    id: 'warm_beige',
    label: 'بيج دافي',
    primaryColor: '#e7d7c1',
    secondaryColor: '#bfa480',
    isLight: true,
  },
];

export const CARD_PATTERN_OPTIONS: Array<{ id: CardPatternStyle; label: string }> = [
  { id: 'waves', label: 'أمواج هندسية' },
  { id: 'gradient', label: 'تدرج عصري' },
  { id: 'metallic', label: 'كلاسيك معدني' },
  { id: 'matte', label: 'مطفي هادي' },
];

export const ACCOUNT_PURPOSE_LABELS: Record<AccountPurpose, string> = {
  daily: 'استخدام يومي / مصاريف',
  savings: 'ادخار',
  investment: 'استثمار',
};

export const ACCOUNT_PURPOSE_SHORT: Record<AccountPurpose, string> = {
  daily: 'يومي',
  savings: 'ادخار',
  investment: 'استثمار',
};

export const VISUAL_GROUP_META: Array<{
  id: AccountVisualGroup;
  title: string;
  subtitle: string;
}> = [
  {
    id: 'cash',
    title: 'الكاش والفلوس اللي في إيدك',
    subtitle: 'المحفظة الكاش وصناديق البيت النقدية',
  },
  {
    id: 'bank_post',
    title: 'الحسابات البنكية والبريد المصري',
    subtitle: 'حسابات المرتب والتوفير والبريد المصري',
  },
  {
    id: 'cards',
    title: 'الفيزا والكروت البنكية',
    subtitle: 'كروت الخصم والائتمان والمسبقة الدفع وكروت الادخار',
  },
  {
    id: 'wallets',
    title: 'محافظ خطوط التليفون والمحافظ الإلكترونية',
    subtitle: 'فودافون كاش، أورنج، اتصالات، WE Pay، إنستاباي، بايبال',
  },
];

export const BANK_ISSUER_PRESETS = [
  'البنك الأهلي المصري',
  'بنك مصر',
  'البنك التجاري الدولي (CIB)',
  'بنك QNB مصر',
  'بنك القاهرة',
  'بنك الإسكندرية',
  'مصرف أبوظبي الإسلامي',
  'بنك فيصل الإسلامي',
  'البنك العربي الأفريقي',
];

export const TELECOM_WALLET_PRESETS = [
  'فودافون كاش',
  'أورنج كاش',
  'اتصالات كاش (e&)',
  'WE Pay',
];

export const EWALLET_PRESETS = [
  'InstaPay (إنستاباي)',
  'PayPal (بايبال)',
  'Telda (تيلدا)',
  'Klivvr (كليفر)',
  'Yalla (يلا باي)',
];

export const CARD_NETWORK_LABELS: Record<CardNetworkType, string> = {
  none: 'بدون نوع محدد',
  visa: 'Visa',
  mastercard: 'Mastercard',
  meeza: 'ميزة (Meeza)',
  prepaid: 'مسبقة الدفع',
  debit: 'Debit (خصم مباشر)',
  credit: 'Credit (ائتمان)',
};

export function inferVisualGroup(acc: Pick<Account, 'type' | 'visualGroup' | 'issuerCategory'>): AccountVisualGroup {
  if (acc.visualGroup) return acc.visualGroup;
  if (acc.issuerCategory === 'egypt_post' || acc.issuerCategory === 'bank') {
    return acc.type === 'credit_card' ? 'cards' : 'bank_post';
  }
  if (acc.issuerCategory === 'telecom_wallet' || acc.issuerCategory === 'ewallet') {
    return 'wallets';
  }
  switch (acc.type) {
    case 'cash':
      return 'cash';
    case 'bank':
      return 'bank_post';
    case 'credit_card':
      return 'cards';
    case 'ewallet':
    case 'custom':
    default:
      return 'wallets';
  }
}

export function mapVisualGroupToAccountType(
  group: AccountVisualGroup,
  customTypeName?: string
): AccountType {
  if (customTypeName) return 'custom';
  switch (group) {
    case 'cash':
      return 'cash';
    case 'bank_post':
      return 'bank';
    case 'cards':
      return 'credit_card';
    case 'wallets':
      return 'ewallet';
  }
}

export function isHexColorLight(hex: string): boolean {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.65;
}

export function darkenHex(hex: string, factor = 0.45): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '#0f172a';
  const r = Math.max(0, Math.round(parseInt(clean.slice(0, 2), 16) * factor));
  const g = Math.max(0, Math.round(parseInt(clean.slice(2, 4), 16) * factor));
  const b = Math.max(0, Math.round(parseInt(clean.slice(4, 6), 16) * factor));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b
    .toString(16)
    .padStart(2, '0')}`;
}

export function formatAccountOptionLabel(acc: Account): string {
  const digits = acc.last4Digits ? ` (x${acc.last4Digits})` : '';
  const issuer = acc.issuerName && !acc.name.includes(acc.issuerName) ? ` · ${acc.issuerName}` : '';
  return `${acc.name}${digits}${issuer}`;
}

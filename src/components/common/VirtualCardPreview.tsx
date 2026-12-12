import React from 'react';
import {
  ACCOUNT_PURPOSE_SHORT,
  CARD_GRADIENT_PRESETS,
  CARD_NETWORK_LABELS,
  darkenHex,
  inferVisualGroup,
  isHexColorLight,
} from '../../utils/accountVisuals';
import { Lock } from 'lucide-react';
import { formatDisplayPiastres } from '../../utils/currency';
import type { Account, Piastres } from '../../types/finance';
import { AppIcon } from './Icons';

interface VirtualCardPreviewProps {
  account: Pick<
    Account,
    | 'name'
    | 'type'
    | 'color'
    | 'icon'
    | 'visualGroup'
    | 'purpose'
    | 'issuerCategory'
    | 'issuerName'
    | 'phoneNumber'
    | 'cardNetwork'
    | 'last4Digits'
    | 'cardGradientId'
    | 'cardCustomColor'
    | 'cardPattern'
    | 'customTypeName'
  >;
  balance: Piastres;
  compact?: boolean;
  masked?: boolean;
  locked?: boolean;
}

export const VirtualCardPreview: React.FC<VirtualCardPreviewProps> = ({
  account,
  balance,
  compact = false,
  masked = false,
  locked = false,
}) => {
  const group = inferVisualGroup(account);
  const pattern = account.cardPattern || 'waves';
  const preset = CARD_GRADIENT_PRESETS.find((p) => p.id === account.cardGradientId);

  const primary =
    account.cardGradientId === 'custom' && account.cardCustomColor
      ? account.cardCustomColor
      : preset?.primaryColor || account.color || '#0f766e';

  const secondary =
    account.cardGradientId === 'custom' && account.cardCustomColor
      ? darkenHex(account.cardCustomColor, 0.48)
      : preset?.secondaryColor || darkenHex(primary, 0.5);

  const isLight =
    account.cardGradientId === 'custom' && account.cardCustomColor
      ? isHexColorLight(account.cardCustomColor)
      : Boolean(preset?.isLight);

  const textMain = isLight ? 'text-slate-900' : 'text-white';
  const textSub = isLight ? 'text-slate-700' : 'text-white/80';
  const borderChip = isLight ? 'border-slate-900/20' : 'border-white/25';

  const backgroundStyle = (() => {
    if (pattern === 'matte') {
      return { backgroundColor: primary };
    }
    if (pattern === 'metallic') {
      return {
        backgroundImage: `linear-gradient(125deg, ${primary} 0%, ${secondary} 52%, ${primary} 100%)`,
      };
    }
    return {
      backgroundImage: `linear-gradient(135deg, ${primary} 0%, ${secondary} 100%)`,
    };
  })();

  const networkLabel =
    account.cardNetwork && account.cardNetwork !== 'none'
      ? CARD_NETWORK_LABELS[account.cardNetwork]
      : null;

  const issuerLabel =
    account.issuerName ||
    (account.type === 'custom' && account.customTypeName) ||
    (group === 'cash'
      ? 'كاش في الإيد'
      : group === 'bank_post'
        ? 'حساب بنكي / البريد'
        : group === 'cards'
          ? 'كارت بنكي'
          : 'محفظة إلكترونية');

  const purposeLabel = account.purpose ? ACCOUNT_PURPOSE_SHORT[account.purpose] : 'يومي';
  const hideAmount = masked || locked;

  return (
    <div
      style={backgroundStyle}
      className={`relative overflow-hidden rounded-2xl ${
        compact ? 'p-4 min-h-[168px]' : 'p-5 min-h-[188px]'
      } ${textMain} flex flex-col justify-between shadow-sm select-none`}
    >
      {/* Pattern Decorative Layer */}
      {pattern === 'waves' && (
        <svg
          aria-hidden="true"
          viewBox="0 0 400 220"
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full pointer-events-none opacity-20"
        >
          <path
            d="M0,145 C90,95 190,195 400,115 L400,220 L0,220 Z"
            fill={isLight ? '#0f172a' : '#ffffff'}
          />
          <path
            d="M0,175 C140,125 260,215 400,155 L400,220 L0,220 Z"
            fill={isLight ? '#0f172a' : '#ffffff'}
            opacity="0.55"
          />
        </svg>
      )}
      {pattern === 'metallic' && (
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none opacity-25"
          style={{
            backgroundImage:
              'repeating-linear-gradient(110deg, rgba(255,255,255,0.14) 0px, rgba(255,255,255,0.14) 1px, transparent 1px, transparent 6px)',
          }}
        />
      )}
      {pattern === 'gradient' && (
        <div
          aria-hidden="true"
          className="absolute -left-10 -top-10 w-40 h-40 rounded-full pointer-events-none opacity-25"
          style={{
            background: isLight
              ? 'radial-gradient(circle, rgba(15,23,42,0.22) 0%, transparent 70%)'
              : 'radial-gradient(circle, rgba(255,255,255,0.45) 0%, transparent 70%)',
          }}
        />
      )}

      {/* Top Row: Name + Issuer & Purpose */}
      <div className="relative z-10 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className={`text-[11px] font-medium ${textSub} truncate`}>
            {issuerLabel}
            <span aria-hidden="true"> · </span>
            <span>{purposeLabel}</span>
          </p>
          <h3 className="text-base font-bold truncate mt-0.5">{account.name || 'كارت / حساب جديد'}</h3>
        </div>

        <span
          className={`w-10 h-10 rounded-xl border ${borderChip} flex items-center justify-center shrink-0 backdrop-blur-xs`}
        >
          {locked ? (
            <Lock className="w-5 h-5" />
          ) : (
            <AppIcon name={account.icon || 'credit-card'} className="w-5 h-5" />
          )}
        </span>
      </div>

      {/* Middle: Prominent Balance */}
      <div className="relative z-10 my-2">
        <p className={`text-[11px] ${textSub}`}>
          {locked ? 'حساب محمي — اضغط لفتح القفل' : 'الرصيد الحالي'}
        </p>
        <p
          className={`text-2xl font-bold tabular-nums tracking-tight mt-0.5 ${
            !hideAmount && balance < 0 ? (isLight ? 'text-rose-700' : 'text-rose-200') : ''
          }`}
        >
          {formatDisplayPiastres(balance, hideAmount)}
        </p>
      </div>

      {/* Bottom Row: Chip + Last 4 Digits / Phone + Card Network */}
      <div className="relative z-10 flex items-center justify-between gap-2 pt-2 border-t border-current/15 text-xs">
        <div className="flex items-center gap-2.5 min-w-0">
          {(group === 'cards' || group === 'bank_post') && (
            <svg
              aria-hidden="true"
              width="28"
              height="20"
              viewBox="0 0 28 20"
              className="shrink-0 opacity-85"
            >
              <rect
                x="0.75"
                y="0.75"
                width="26.5"
                height="18.5"
                rx="3.5"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.2"
              />
              <line x1="9" y1="1" x2="9" y2="19" stroke="currentColor" strokeWidth="1" />
              <line x1="19" y1="1" x2="19" y2="19" stroke="currentColor" strokeWidth="1" />
              <line x1="1" y1="10" x2="27" y2="10" stroke="currentColor" strokeWidth="1" />
            </svg>
          )}
          {account.last4Digits ? (
            <span className="font-mono tabular-nums tracking-wider font-semibold" dir="ltr">
              •••• {account.last4Digits}
            </span>
          ) : account.phoneNumber ? (
            <span className="font-mono tabular-nums text-[11px] truncate" dir="ltr">
              {account.phoneNumber}
            </span>
          ) : (
            <span className={`text-[11px] ${textSub}`}>حساب محلي بالجنيه</span>
          )}
        </div>

        {networkLabel && (
          <span className="font-bold tracking-tight text-xs shrink-0" dir="ltr">
            {networkLabel}
          </span>
        )}
      </div>
    </div>
  );
};

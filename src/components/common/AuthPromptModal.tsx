import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, Fingerprint, Lock, ShieldAlert } from 'lucide-react';
import { useFinanceStore } from '../../hooks/useFinanceStore';
import { authenticateLocalBiometric, verifyPasswordHash } from '../../utils/security';
import { ModalSheet } from './ModalSheet';

export const AuthPromptModal: React.FC = () => {
  const { authPrompt, closeAuthPrompt, snapshot, playSound } = useFinanceStore();
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const hasBiometric = Boolean(
    snapshot.preferences.biometricEnabled && snapshot.preferences.biometricCredentialId
  );

  useEffect(() => {
    if (authPrompt) {
      setPassword('');
      setShowPassword(false);
      setError(null);
      setBusy(false);
    }
  }, [authPrompt]);

  if (!authPrompt) return null;

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password) {
      setError('اكتب كلمة المرور الأول.');
      return;
    }
    const storedHash = snapshot.preferences.passwordHash;
    const storedSalt = snapshot.preferences.passwordSalt;
    if (!storedHash || !storedSalt) {
      closeAuthPrompt(true);
      return;
    }
    setBusy(true);
    setError(null);
    const ok = await verifyPasswordHash(password, storedHash, storedSalt);
    setBusy(false);
    if (ok) {
      playSound('save');
      closeAuthPrompt(true);
    } else {
      playSound('error');
      setError('كلمة المرور مش صح، راجعها وجرب تاني.');
    }
  };

  const handleBiometric = async () => {
    const credId = snapshot.preferences.biometricCredentialId;
    if (!credId) return;
    setBusy(true);
    setError(null);
    const ok = await authenticateLocalBiometric(credId);
    setBusy(false);
    if (ok) {
      playSound('save');
      closeAuthPrompt(true);
    } else {
      playSound('error');
      setError('مقدرناش نتحقق بالبصمة دلوقتي — تقدر تكتب كلمة المرور.');
    }
  };

  return (
    <ModalSheet
      open={Boolean(authPrompt)}
      onClose={() => closeAuthPrompt(false)}
      title="تأكيد الهوية والحماية"
      maxWidth="max-w-sm"
    >
      <div className="space-y-4">
        <div className="rounded-2xl tint-indigo border p-3.5 flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-600/15 text-indigo-700 dark:text-indigo-300 flex items-center justify-center shrink-0">
            <Lock className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-primary">مطلوب التحقق للمتابعة</p>
            <p className="text-xs text-secondary mt-0.5 leading-relaxed">{authPrompt.reason}</p>
          </div>
        </div>

        {hasBiometric && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleBiometric()}
            className="w-full min-h-[46px] rounded-xl bg-accent text-white text-sm font-semibold flex items-center justify-center gap-2 transition-opacity disabled:opacity-60"
          >
            <Fingerprint className="w-5 h-5" />
            <span>{busy ? 'ثواني بنتحقق...' : 'فتح ببصمة الجهاز / Face ID'}</span>
          </button>
        )}

        <form onSubmit={(e) => void handlePasswordSubmit(e)} className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-primary mb-1.5">
              {hasBiometric ? 'أو اكتب كلمة المرور' : 'اكتب كلمة المرور'}
            </label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="أرقام أو حروف عربية أو إنجليزية أو رموز"
                autoFocus={!hasBiometric}
                className="w-full min-h-[44px] rounded-xl border border-hairline bg-canvas pl-11 pr-3 text-sm text-primary"
              />
              <button
                type="button"
                onClick={() => setShowPassword((p) => !p)}
                aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                className="absolute left-1 top-1/2 -translate-y-1/2 min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-muted hover:text-primary"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {error && (
            <div className="rounded-xl tint-rose border px-3 py-2 flex items-center gap-2 text-xs text-rose-700 dark:text-rose-300">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex gap-2 pt-1">
            <button
              type="submit"
              disabled={busy}
              className={`flex-1 min-h-[44px] rounded-xl text-sm font-semibold transition-colors disabled:opacity-60 ${
                hasBiometric
                  ? 'border border-hairline bg-subtle text-primary hover:bg-canvas'
                  : 'bg-accent text-white'
              }`}
            >
              تأكيد ودخول
            </button>
            <button
              type="button"
              onClick={() => closeAuthPrompt(false)}
              className="px-4 min-h-[44px] rounded-xl border border-hairline text-secondary text-sm font-medium hover:bg-subtle"
            >
              إلغاء
            </button>
          </div>
        </form>
      </div>
    </ModalSheet>
  );
};

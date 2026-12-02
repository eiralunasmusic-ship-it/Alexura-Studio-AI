import React, { useState } from 'react';
import { StudioImage } from '../components/StudioImage';
import { LanguageSwitcher } from '../components/navigation/LanguageSwitcher';
import { useStudio } from '../context/StudioContext';
import { STUDIO_IMAGES } from '../data/studioMockData';
import { formatMessage } from '../i18n/translations';

export function WelcomeAuthView() {
  const {
    signInWithCredentials,
    registerAccount,
    signInDemo,
    signInWithGoogle,
    pushToast,
    language,
    setLanguage,
    t,
  } = useStudio();

  const [authTab, setAuthTab] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('elena@alexura.cinema');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('Elena Rostova');
  const [studioName, setStudioName] = useState('Rostova Cinema Lab');
  const [showPassword, setShowPassword] = useState(false);
  const [trustEnclave, setTrustEnclave] = useState(true);
  const [loadingMethod, setLoadingMethod] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const handleDemoAccess = async (method: string, target: 'dashboard' | 'onboarding') => {
    setAuthError(null);
    setLoadingMethod(method);
    try {
      if (method === 'google') {
        await signInWithGoogle(target);
      } else {
        await signInDemo(target, email);
      }
      const resolvedName =
        method === 'demo' && email.trim().toLowerCase() === 'elena@alexura.cinema'
          ? 'Elena Rostova'
          : email || 'Elena Rostova';
      pushToast(
        t.toasts.signedInTitle,
        formatMessage(t.toasts.signedInSub, { name: resolvedName }),
        'success'
      );
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : t.auth.authErrorDefault);
    } finally {
      setLoadingMethod(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setLoadingMethod('credentials');
    try {
      if (authTab === 'signup') {
        await registerAccount({
          email,
          password,
          name: fullName,
          studioName,
        });
        pushToast(
          t.toasts.accountCreatedTitle,
          formatMessage(t.toasts.accountCreatedSub, { studio: studioName }),
          'success'
        );
      } else {
        await signInWithCredentials(email, password, 'dashboard');
        pushToast(
          t.toasts.signedInTitle,
          formatMessage(t.toasts.signedInSub, { name: email }),
          'success'
        );
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : t.auth.authErrorDefault);
    } finally {
      setLoadingMethod(null);
    }
  };

  return (
    <div
      data-auth-screen="true"
      className="min-h-screen bg-surface text-on-surface relative overflow-hidden flex flex-col justify-between"
    >
      {/* Subtle Ambient Radial Backlights */}
      <div
        className="pointer-events-none fixed inset-0 opacity-60"
        style={{
          backgroundImage:
            'radial-gradient(circle at 18% 22%, rgba(171,199,255,0.12), transparent 45%), radial-gradient(circle at 82% 72%, rgba(205,189,255,0.12), transparent 45%)',
        }}
      />

      {/* Top Minimal Brand Strip */}
      <header className="relative z-10 max-w-6xl w-full mx-auto px-6 pt-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-primary/15 border border-primary/40 flex items-center justify-center text-primary shadow-[0_0_16px_rgba(171,199,255,0.22)] shrink-0">
            <span className="material-symbols-outlined text-[21px]">movie_filter</span>
          </div>
          <div className="min-w-0">
            <div className="text-[15px] font-extrabold tracking-[0.16em] text-on-surface truncate">
              {t.appBrand}
            </div>
            <div className="font-label-code-sm text-[10px] tracking-[0.18em] text-primary truncate">
              {t.appSubbrand}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <LanguageSwitcher
            variant="segmented"
            language={language}
            onChange={(lang) => void setLanguage(lang)}
            label={t.topbar.languageLabel}
          />

          <button
            type="button"
            disabled={loadingMethod !== null}
            onClick={() => void handleDemoAccess('tour', 'onboarding')}
            className="px-3.5 py-1.5 rounded-lg bg-surface-container hover:bg-surface-container-high border border-outline-variant/30 font-body-medium text-[12.5px] text-on-surface cursor-pointer transition-colors"
          >
            {t.auth.tourBtn}
          </button>
        </div>
      </header>

      {/* Main Split Workspace */}
      <main className="relative z-10 max-w-6xl w-full mx-auto px-6 py-8 lg:py-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* Left Auth Panel */}
        <section className="lg:col-span-5 bg-surface-container-low/95 backdrop-blur-md border border-outline-variant/25 rounded-2xl p-6 sm:p-8 shadow-[0_24px_64px_rgba(0,0,0,0.65)]">
          <div className="mb-6">
            <div className="font-label-caps text-[10px] text-primary mb-2">
              {t.auth.badge}
            </div>
            <h1 className="font-headline-lg text-on-surface tracking-tight">
              {t.auth.headline}
            </h1>
            <p className="font-body-sm text-on-surface-variant mt-1.5">
              {t.auth.subheadline}
            </p>
          </div>

          {/* Auth Tabs */}
          <div className="grid grid-cols-2 p-1 rounded-xl bg-surface-container-lowest border border-outline-variant/20 mb-5">
            <button
              type="button"
              onClick={() => {
                setAuthTab('signin');
                setAuthError(null);
                if (!email.trim()) setEmail('elena@alexura.cinema');
              }}
              className={`py-2 px-2 rounded-lg font-body-medium text-[13px] transition-all cursor-pointer truncate ${
                authTab === 'signin'
                  ? 'bg-surface-container-high text-primary shadow-sm'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              {t.auth.signIn}
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthTab('signup');
                setAuthError(null);
                if (email === 'elena@alexura.cinema') setEmail('');
                if (fullName === 'Elena Rostova') setFullName('');
                if (studioName === 'Rostova Cinema Lab') setStudioName('');
              }}
              className={`py-2 px-2 rounded-lg font-body-medium text-[13px] transition-all cursor-pointer truncate ${
                authTab === 'signup'
                  ? 'bg-surface-container-high text-primary shadow-sm'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              {t.auth.createAccount}
            </button>
          </div>

          {authError && (
            <div role="alert" className="mb-4 p-3 rounded-xl bg-error-container/30 border border-error/40 text-[12px] text-error">
              {authError}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {authTab === 'signup' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="font-label-caps text-[10px] text-on-surface-variant">
                    {t.auth.fullNameLabel}
                  </label>
                  <input
                    type="text"
                    value={fullName}
                    placeholder={t.auth.fullNamePlaceholder}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-surface-container border border-outline-variant/30 text-[13px] text-on-surface focus:outline-none focus:border-primary"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="font-label-caps text-[10px] text-on-surface-variant">
                    {t.auth.studioNameLabel}
                  </label>
                  <input
                    type="text"
                    value={studioName}
                    placeholder={t.auth.studioNamePlaceholder}
                    onChange={(e) => setStudioName(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-surface-container border border-outline-variant/30 text-[13px] text-on-surface focus:outline-none focus:border-primary"
                    required
                  />
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <label className="font-label-caps text-[10px] text-on-surface-variant">
                {t.auth.emailLabel}
              </label>
              <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-surface-container border border-outline-variant/30 focus-within:border-primary">
                <span className="material-symbols-outlined text-[18px] text-on-surface-variant">
                  alternate_email
                </span>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full bg-transparent text-[13.5px] text-on-surface focus:outline-none"
                  placeholder={t.auth.emailPlaceholder}
                  required
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label className="font-label-caps text-[10px] text-on-surface-variant">
                  {t.auth.passwordLabel}
                </label>
                <span className="font-label-code-sm text-[10.5px] text-tertiary">
                  Scrypt + HMAC-SHA256
                </span>
              </div>
              <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-surface-container border border-outline-variant/30 focus-within:border-primary">
                <span className="material-symbols-outlined text-[18px] text-on-surface-variant">
                  key
                </span>
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={t.auth.passwordPlaceholder}
                  minLength={authTab === 'signup' ? 6 : 1}
                  className="w-full bg-transparent text-[13.5px] text-on-surface focus:outline-none"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="text-on-surface-variant hover:text-on-surface cursor-pointer"
                  aria-label="Toggle password"
                >
                  <span className="material-symbols-outlined text-[18px]">
                    {showPassword ? 'visibility_off' : 'visibility'}
                  </span>
                </button>
              </div>
            </div>

            <label className="flex items-center justify-between gap-2 text-[12px] text-on-surface-variant cursor-pointer pt-1">
              <span className="flex items-center gap-2 min-w-0">
                <input
                  type="checkbox"
                  checked={trustEnclave}
                  onChange={(e) => setTrustEnclave(e.target.checked)}
                  className="accent-primary rounded shrink-0"
                />
                <span className="truncate">FIDO2 / Touch ID</span>
              </span>
              <span className="font-label-code-sm text-[10.5px] text-primary shrink-0">
                AES-256-GCM
              </span>
            </label>

            <button
              type="submit"
              disabled={loadingMethod !== null}
              className="w-full py-3 px-4 rounded-xl bg-primary hover:bg-primary-container text-on-primary font-headline-sm text-[14px] flex items-center justify-center gap-2 shadow-[0_0_24px_rgba(171,199,255,0.3)] transition-all cursor-pointer disabled:opacity-60"
            >
              <span className="material-symbols-outlined text-[19px]">
                {loadingMethod === 'credentials' ? 'sync' : 'login'}
              </span>
              <span>
                {loadingMethod === 'credentials'
                  ? t.common.loading
                  : authTab === 'signin'
                    ? t.auth.enterStudio
                    : t.auth.createStudioTour}
              </span>
            </button>
          </form>

          <div className="mt-3">
            <button
              type="button"
              disabled={loadingMethod !== null}
              onClick={() => void handleDemoAccess('demo', 'dashboard')}
              className="w-full py-2.5 px-4 rounded-xl bg-tertiary/15 hover:bg-tertiary/25 border border-tertiary/35 text-tertiary font-headline-sm text-[13px] flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <span className="material-symbols-outlined text-[18px]">bolt</span>
              <span>{t.auth.quickDemo}</span>
            </button>
            <p className="font-body-sm text-[11px] text-on-surface-variant text-center mt-2">
              {t.auth.demoNote}
            </p>
          </div>

          <div className="my-5 flex items-center gap-3">
            <div className="h-px flex-1 bg-outline-variant/25" />
            <span className="font-label-caps text-[9.5px] text-on-surface-variant text-center">
              {t.auth.orContinueWith}
            </span>
            <div className="h-px flex-1 bg-outline-variant/25" />
          </div>

          <div className="grid grid-cols-3 gap-2">
            {[
              { id: 'google', label: 'Google', icon: 'verified_user', title: t.auth.ssoGoogle },
              { id: 'apple', label: 'Apple ID', icon: 'fingerprint', title: t.auth.ssoApple },
              { id: 'okta', label: 'Okta', icon: 'terminal', title: t.auth.ssoOkta },
            ].map((sso) => (
              <button
                key={sso.id}
                type="button"
                title={sso.title}
                disabled={loadingMethod !== null}
                onClick={() =>
                  void handleDemoAccess(
                    sso.id,
                    authTab === 'signup' ? 'onboarding' : 'dashboard'
                  )
                }
                className="flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-xl bg-surface-container hover:bg-surface-container-high border border-outline-variant/25 text-[12px] font-medium text-on-surface cursor-pointer transition-colors"
              >
                <span className="material-symbols-outlined text-[17px] text-primary shrink-0">
                  {sso.icon}
                </span>
                <span className="truncate">{sso.label}</span>
              </button>
            ))}
          </div>
        </section>

        {/* Right Showcase Reel Card */}
        <section className="lg:col-span-7 flex flex-col gap-5">
          <div className="relative rounded-2xl overflow-hidden bg-surface-container-low border border-outline-variant/25 shadow-[0_24px_64px_rgba(0,0,0,0.65)] group">
            <div className="aspect-[16/10] relative overflow-hidden">
              <StudioImage
                src={STUDIO_IMAGES.authShowcase}
                alt={t.auth.showcaseTitle}
                className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-700"
                fallbackLabel={t.auth.showcaseTitle}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-surface-container-lowest via-surface-container-lowest/25 to-transparent" />

              <div className="absolute top-4 left-4 right-4 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-surface-container-lowest/85 backdrop-blur-md border border-outline-variant/30 font-label-code-sm text-[11px] text-primary">
                  <span className="w-2 h-2 rounded-full bg-tertiary animate-pulse" />
                  <span>REEL 04 • NEON HORIZON</span>
                </span>
                <span className="px-2.5 py-1 rounded-md bg-surface-container-lowest/85 backdrop-blur-md border border-outline-variant/30 font-label-code-sm text-[11px] text-on-surface">
                  2.39:1 • 23.976 FPS • ACEScct
                </span>
              </div>

              <div className="absolute bottom-4 left-4 right-4 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div className="min-w-0">
                  <div className="font-label-caps text-[10px] text-secondary mb-1">
                    {t.auth.showcaseEyebrow}
                  </div>
                  <h2 className="font-headline-lg text-on-surface">
                    {t.auth.showcaseTitle}
                  </h2>
                </div>

                <div className="flex items-end gap-1 h-10 px-3 py-2 rounded-lg bg-surface-container-lowest/85 border border-outline-variant/25 shrink-0">
                  {[35, 72, 54, 92, 64, 88, 42, 78, 96, 52, 68, 40].map((h, i) => (
                    <div
                      key={i}
                      className="w-1.5 rounded-full bg-gradient-to-t from-primary to-tertiary"
                      style={{ height: `${Math.max(22, h)}%` }}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-outline-variant/20 bg-surface-container">
              <div className="p-4 flex items-start gap-3">
                <span className="material-symbols-outlined text-primary text-[20px] mt-0.5 shrink-0">
                  graphic_eq
                </span>
                <div className="min-w-0">
                  <div className="font-body-medium text-on-surface">
                    {t.auth.showcaseMetric1Label}
                  </div>
                  <div className="font-body-sm text-on-surface-variant">
                    {t.auth.showcaseMetric1Value}
                  </div>
                </div>
              </div>
              <div className="p-4 flex items-start gap-3">
                <span className="material-symbols-outlined text-secondary text-[20px] mt-0.5 shrink-0">
                  auto_awesome
                </span>
                <div className="min-w-0">
                  <div className="font-body-medium text-on-surface">
                    {t.auth.showcaseMetric2Label}
                  </div>
                  <div className="font-body-sm text-on-surface-variant">
                    {t.auth.showcaseMetric2Value}
                  </div>
                </div>
              </div>
              <div className="p-4 flex items-start gap-3">
                <span className="material-symbols-outlined text-tertiary text-[20px] mt-0.5 shrink-0">
                  verified_user
                </span>
                <div className="min-w-0">
                  <div className="font-body-medium text-on-surface">
                    {t.auth.showcaseMetric3Label}
                  </div>
                  <div className="font-body-sm text-on-surface-variant">
                    {t.auth.showcaseMetric3Value}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="relative z-10 max-w-6xl w-full mx-auto px-6 pb-5 flex flex-wrap items-center justify-between gap-3 text-[11px] font-label-code-sm text-on-surface-variant">
        <span>{t.auth.footerSecurity}</span>
        <span>ALEXURA • FR / EN / 中文</span>
      </footer>
    </div>
  );
}

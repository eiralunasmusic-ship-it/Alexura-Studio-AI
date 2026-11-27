import React, { useState } from 'react';
import { StudioImage } from '../components/StudioImage';
import { useStudio } from '../context/StudioContext';
import { STUDIO_IMAGES } from '../data/studioMockData';

export function WelcomeAuthView() {
  const { signIn, pushToast } = useStudio();
  const [authTab, setAuthTab] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('elena@alexura.cinema');
  const [password, setPassword] = useState('••••••••••••');
  const [studioName, setStudioName] = useState('Rostova Cinema Lab');
  const [showPassword, setShowPassword] = useState(false);
  const [trustEnclave, setTrustEnclave] = useState(true);
  const [loadingMethod, setLoadingMethod] = useState<string | null>(null);

  const handleEnter = (method: string, target: 'dashboard' | 'onboarding') => {
    setLoadingMethod(method);
    window.setTimeout(() => {
      setLoadingMethod(null);
      signIn(target);
      pushToast(
        target === 'onboarding'
          ? 'Studio Provisioned — Tour Ready'
          : 'Authenticated via Hardware Enclave',
        `Welcome back, Elena Rostova (${email})`,
        'success'
      );
    }, 350);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleEnter('credentials', authTab === 'signup' ? 'onboarding' : 'dashboard');
  };

  return (
    <div className="min-h-screen bg-surface text-on-surface relative overflow-hidden flex flex-col justify-between">
      {/* Subtle Ambient Radial Backlights */}
      <div
        className="pointer-events-none fixed inset-0 opacity-60"
        style={{
          backgroundImage:
            'radial-gradient(circle at 18% 22%, rgba(171,199,255,0.12), transparent 45%), radial-gradient(circle at 82% 72%, rgba(205,189,255,0.12), transparent 45%)',
        }}
      />

      {/* Top Minimal Brand Strip */}
      <header className="relative z-10 max-w-6xl w-full mx-auto px-6 pt-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-primary/15 border border-primary/40 flex items-center justify-center text-primary shadow-[0_0_16px_rgba(171,199,255,0.22)]">
            <span className="material-symbols-outlined text-[21px]">movie_filter</span>
          </div>
          <div>
            <div className="text-[15px] font-extrabold tracking-[0.16em] text-on-surface">
              ALEXURA
            </div>
            <div className="font-label-code-sm text-[10px] tracking-[0.18em] text-primary">
              MOTION STUDIO AI • v4.2
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-container-low border border-outline-variant/25 font-label-code-sm text-[11px] text-tertiary">
            <span className="w-2 h-2 rounded-full bg-tertiary animate-pulse" />
            <span>METAL 3 PIPELINE ONLINE</span>
          </span>
          <button
            type="button"
            onClick={() => handleEnter('tour', 'onboarding')}
            className="px-3.5 py-1.5 rounded-lg bg-surface-container hover:bg-surface-container-high border border-outline-variant/30 font-body-medium text-[12.5px] text-on-surface cursor-pointer transition-colors"
          >
            Interactive Tour
          </button>
        </div>
      </header>

      {/* Main Split Workspace */}
      <main className="relative z-10 max-w-6xl w-full mx-auto px-6 py-8 lg:py-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* Left Auth Panel */}
        <section className="lg:col-span-5 bg-surface-container-low/95 backdrop-blur-md border border-outline-variant/25 rounded-2xl p-6 sm:p-8 shadow-[0_24px_64px_rgba(0,0,0,0.65)]">
          <div className="mb-6">
            <div className="font-label-caps text-[10px] text-primary mb-2">
              From Sound to Cinema
            </div>
            <h1 className="font-headline-lg text-on-surface tracking-tight">
              {authTab === 'signin'
                ? 'Director Console Access'
                : 'Initialize Studio Workspace'}
            </h1>
            <p className="font-body-sm text-on-surface-variant mt-1.5">
              Authenticate with your Alexura workspace passkey or hardware FIDO2 enclave to mount active 4K timelines.
            </p>
          </div>

          {/* Auth Tabs */}
          <div className="grid grid-cols-2 p-1 rounded-xl bg-surface-container-lowest border border-outline-variant/20 mb-6">
            <button
              type="button"
              onClick={() => setAuthTab('signin')}
              className={`py-2 rounded-lg font-body-medium text-[13px] transition-all cursor-pointer ${
                authTab === 'signin'
                  ? 'bg-surface-container-high text-primary shadow-sm'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => setAuthTab('signup')}
              className={`py-2 rounded-lg font-body-medium text-[13px] transition-all cursor-pointer ${
                authTab === 'signup'
                  ? 'bg-surface-container-high text-primary shadow-sm'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              Create Account
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {authTab === 'signup' && (
              <div className="space-y-1.5">
                <label className="font-label-caps text-[10px] text-on-surface-variant">
                  Production House / Studio Label
                </label>
                <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-surface-container border border-outline-variant/30 focus-within:border-primary">
                  <span className="material-symbols-outlined text-[18px] text-on-surface-variant">
                    apartment
                  </span>
                  <input
                    type="text"
                    value={studioName}
                    onChange={(e) => setStudioName(e.target.value)}
                    className="w-full bg-transparent text-[13.5px] text-on-surface focus:outline-none"
                    placeholder="Your Cinema Studio"
                    required
                  />
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <label className="font-label-caps text-[10px] text-on-surface-variant">
                Studio Email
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
                  placeholder="director@studio.cinema"
                  required
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="font-label-caps text-[10px] text-on-surface-variant">
                  Passkey / Vault Password
                </label>
                <span className="font-label-code-sm text-[10.5px] text-tertiary">
                  Ed25519-SK Ready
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
                  className="w-full bg-transparent text-[13.5px] text-on-surface focus:outline-none"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="text-on-surface-variant hover:text-on-surface cursor-pointer"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  <span className="material-symbols-outlined text-[18px]">
                    {showPassword ? 'visibility_off' : 'visibility'}
                  </span>
                </button>
              </div>
            </div>

            <label className="flex items-center justify-between text-[12px] text-on-surface-variant cursor-pointer pt-1">
              <span className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={trustEnclave}
                  onChange={(e) => setTrustEnclave(e.target.checked)}
                  className="accent-primary rounded"
                />
                <span>Bind local YubiKey / Touch ID enclave</span>
              </span>
              <span className="font-label-code-sm text-[10.5px] text-primary">
                256-bit TLS
              </span>
            </label>

            <button
              type="submit"
              disabled={loadingMethod !== null}
              className="w-full py-3 rounded-xl bg-primary hover:bg-primary-container text-on-primary font-headline-sm text-[14px] flex items-center justify-center gap-2 shadow-[0_0_24px_rgba(171,199,255,0.3)] transition-all cursor-pointer disabled:opacity-60"
            >
              <span className="material-symbols-outlined text-[19px]">
                {loadingMethod === 'credentials' ? 'sync' : 'login'}
              </span>
              <span>
                {loadingMethod === 'credentials'
                  ? 'Mounting NVMe Workspaces...'
                  : authTab === 'signin'
                    ? 'Enter Motion Studio'
                    : 'Create Studio & Start Tour'}
              </span>
            </button>
          </form>

          <div className="my-5 flex items-center gap-3">
            <div className="h-px flex-1 bg-outline-variant/25" />
            <span className="font-label-caps text-[9.5px] text-on-surface-variant">
              Workspace SSO & Hardware
            </span>
            <div className="h-px flex-1 bg-outline-variant/25" />
          </div>

          <div className="grid grid-cols-3 gap-2">
            {[
              { id: 'google', label: 'Google', icon: 'verified_user' },
              { id: 'apple', label: 'Enclave', icon: 'fingerprint' },
              { id: 'github', label: 'GitHub', icon: 'terminal' },
            ].map((sso) => (
              <button
                key={sso.id}
                type="button"
                onClick={() =>
                  handleEnter(sso.id, authTab === 'signup' ? 'onboarding' : 'dashboard')
                }
                className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-surface-container hover:bg-surface-container-high border border-outline-variant/25 text-[12px] font-medium text-on-surface cursor-pointer transition-colors"
              >
                <span className="material-symbols-outlined text-[17px] text-primary">
                  {sso.icon}
                </span>
                <span>{sso.label}</span>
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
                alt="Neon Horizon Director's Cut 4K Showcase"
                className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-700"
                fallbackLabel="NEON HORIZON • 4K HDR MASTER"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-surface-container-lowest via-surface-container-lowest/25 to-transparent" />

              {/* Top Overlay Telemetry */}
              <div className="absolute top-4 left-4 right-4 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-surface-container-lowest/85 backdrop-blur-md border border-outline-variant/30 font-label-code-sm text-[11px] text-primary">
                  <span className="w-2 h-2 rounded-full bg-tertiary animate-pulse" />
                  <span>REEL 04 • NEON HORIZON</span>
                </span>
                <span className="px-2.5 py-1 rounded-md bg-surface-container-lowest/85 backdrop-blur-md border border-outline-variant/30 font-label-code-sm text-[11px] text-on-surface">
                  2.39:1 • 23.976 FPS • ACEScct
                </span>
              </div>

              {/* Bottom Caption + Waveform */}
              <div className="absolute bottom-4 left-4 right-4 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                  <div className="font-label-caps text-[10px] text-secondary mb-1">
                    Active Generative Cinema Pipeline
                  </div>
                  <h2 className="font-headline-lg text-on-surface">
                    Sound-Synchronized 4K Direction
                  </h2>
                  <p className="font-body-sm text-on-surface-variant max-w-md mt-1">
                    Extract lossless stems, lock beat transients to anamorphic camera rigs, and render ProRes 4444 masters in one unified console.
                  </p>
                </div>

                {/* Live Spectrum Visualizer Bars */}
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

            {/* Bottom Spec Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-outline-variant/20 bg-surface-container">
              <div className="p-4 flex items-start gap-3">
                <span className="material-symbols-outlined text-primary text-[20px] mt-0.5">
                  graphic_eq
                </span>
                <div>
                  <div className="font-body-medium text-on-surface">
                    Acoustic Stem Telemetry
                  </div>
                  <div className="font-body-sm text-on-surface-variant">
                    96kHz transient lock & LUFS meter
                  </div>
                </div>
              </div>
              <div className="p-4 flex items-start gap-3">
                <span className="material-symbols-outlined text-secondary text-[20px] mt-0.5">
                  auto_awesome
                </span>
                <div>
                  <div className="font-body-medium text-on-surface">
                    Gemini AI Director
                  </div>
                  <div className="font-body-sm text-on-surface-variant">
                    Cue-locked camera & grade passes
                  </div>
                </div>
              </div>
              <div className="p-4 flex items-start gap-3">
                <span className="material-symbols-outlined text-tertiary text-[20px] mt-0.5">
                  verified_user
                </span>
                <div>
                  <div className="font-body-medium text-on-surface">
                    Obsidian Vault Quorum
                  </div>
                  <div className="font-body-sm text-on-surface-variant">
                    FIDO2-signed cold archive ledger
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="relative z-10 max-w-6xl w-full mx-auto px-6 pb-5 flex flex-wrap items-center justify-between gap-3 text-[11px] font-label-code-sm text-on-surface-variant">
        <span>ALEXURA MOTION STUDIO AI • WORKSTATION NODE US-WEST-04</span>
        <span>HARDWARE ACCELERATED • ACESCCT 16-BIT HDR</span>
      </footer>
    </div>
  );
}

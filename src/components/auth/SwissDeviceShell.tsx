import React, { type ReactNode } from 'react';
import { ArrowLeft, Monitor, Terminal } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import {
  SWISS_THEME_ORDER,
  XENO_LAYOUT_ORDER,
  useXenoAuthAppearance,
} from './SwissAuthShell';
import './swiss-auth-forms.css';

export type DeviceStepState = 'pending' | 'active' | 'done';

export interface SwissDeviceShellProps {
  clientName: string;
  clientSubtitle: string;
  clientKind: 'cli' | 'device';
  step1State: DeviceStepState;
  step2State: DeviceStepState;
  step3State: DeviceStepState;
  step2Label?: string;
  accountLabel: string;
  onSwitchAccount?: () => void;
  phase: 'code' | 'consent' | 'active' | 'declined';
  backTo?: string;
  backLabel?: string;
  children: ReactNode;
}

const XenoBrandMark: React.FC = () => (
  <svg width="18" height="18" viewBox="0 0 1082 1082" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <path d="M489.1 219.763L323.457 39.7072L101.649 30.4597C51.6926 28.3769 39.5494 67.5718 39.7224 87.4296L30.4124 310.735L347.816 655.757L475.833 537.987L241.73 283.514C207.644 246.462 222.019 240.156 233.467 241.634L455.275 250.881L489.1 219.763Z" fill="currentColor" />
    <path d="M861.765 489.52L1041.69 323.704L1050.94 101.684C1053.03 51.6793 1013.87 39.5273 994.024 39.7019L770.9 30.3995L426.135 348.133L543.8 476.263L798.083 241.917C835.108 207.796 841.408 222.184 839.931 233.644L830.674 455.664L861.765 489.52Z" fill="currentColor" />
    <path d="M592.871 862.143L758.514 1042.2L980.322 1051.45C1030.28 1053.53 1042.42 1014.33 1042.25 994.477L1051.56 771.171L734.155 426.15L606.138 543.919L840.241 798.392C874.327 835.444 859.952 841.751 848.504 840.272L626.696 831.025L592.871 862.143Z" fill="currentColor" />
    <path d="M220.763 592.907L40.7063 758.55L31.4588 980.358C29.3761 1030.31 68.5709 1042.46 88.4287 1042.28L311.735 1051.59L656.756 734.191L538.986 606.174L284.514 840.277C247.462 874.363 241.155 859.988 242.633 848.54L251.881 626.733L220.763 592.907Z" fill="currentColor" />
  </svg>
);

/**
 * Barless 460px Portrait Pairing Instrument for RFC 8628 device authorization
 * (/device, /activate, /auth/:app/device). Adapts natively across all 3 XENO design systems
 * (Grid, Platform, Swiss) × all 3 color modes (Dark, Dim, Light) with zero full-width
 * header or footer chrome.
 */
export const SwissDeviceShell: React.FC<SwissDeviceShellProps> = ({
  clientName,
  clientSubtitle,
  clientKind,
  step1State,
  step2State,
  step3State,
  step2Label = '02 Consent',
  accountLabel,
  onSwitchAccount,
  phase,
  backTo = '/',
  backLabel = 'Home',
  children,
}) => {
  const location = useLocation();
  const { theme, selectTheme, designLayout, selectDesignLayout } = useXenoAuthAppearance(location.search);

  return (
    <div
      className="xeno xc-di-root"
      data-layout={designLayout}
      data-theme={theme}
      data-device-instrument="true"
      data-device-phase={phase}
    >
      <main className="xc-di-stage">
        <div className="xc-di-column">
          {/* Quiet barless utility row flush above the 460px portrait instrument */}
          <div className="xc-di-top">
            <Link to="/" className="xc-di-brand" aria-label="XENO home">
              <XenoBrandMark />
              <span className="xc-di-brand__word">XENO</span>
            </Link>

            <div className="xc-di-controls">
              <div role="group" aria-label="Design layout" className="xc-di-seg">
                {XENO_LAYOUT_ORDER.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => selectDesignLayout(opt)}
                    aria-pressed={designLayout === opt}
                    aria-label={`Switch to ${opt} layout`}
                    title={`Switch to ${opt} layout`}
                    data-active={designLayout === opt ? 'true' : 'false'}
                  >
                    {opt}
                  </button>
                ))}
              </div>

              <div role="group" aria-label="Theme" className="xc-di-seg">
                {SWISS_THEME_ORDER.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => selectTheme(opt)}
                    aria-pressed={theme === opt}
                    aria-label={`Switch to ${opt} theme`}
                    title={`Switch to ${opt} theme`}
                    data-active={theme === opt ? 'true' : 'false'}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* 460px Portrait Instrument Frame */}
          <section className="xc-di-frame" aria-label="Device authorization">
            {designLayout === 'swiss' && (
              <>
                <span className="xc-di-cross xc-di-cross--tl" aria-hidden="true" />
                <span className="xc-di-cross xc-di-cross--tr" aria-hidden="true" />
                <span className="xc-di-cross xc-di-cross--bl" aria-hidden="true" />
                <span className="xc-di-cross xc-di-cross--br" aria-hidden="true" />
              </>
            )}

            {/* Band 1: Client mark + 3-step monochrome bar (hidden once signed in so the client name never repeats) */}
            {phase !== 'active' && (
              <div className="xc-di-head">
                <div className="xc-di-client">
                  <div className="xc-di-client__mark" aria-hidden="true">
                    {clientKind === 'cli' ? <Terminal size={15} /> : <Monitor size={15} />}
                  </div>
                  <div className="xc-di-client__meta">
                    <div className="xc-di-client__name">{clientName}</div>
                    <div className="xc-di-client__sub">{clientSubtitle}</div>
                  </div>
                </div>

                {phase !== 'declined' && (
                  <div className="xc-di-stepper" aria-label="Authorization steps">
                    <div className="xc-di-step" data-state={step1State}>
                      <span className="xc-di-step__sq" aria-hidden="true" />
                      <span>01 Code</span>
                    </div>
                    <span className="xc-di-step__sep" aria-hidden="true" />
                    <div className="xc-di-step" data-state={step2State}>
                      <span className="xc-di-step__sq" aria-hidden="true" />
                      <span>{step2Label}</span>
                    </div>
                    <span className="xc-di-step__sep" aria-hidden="true" />
                    <div className="xc-di-step" data-state={step3State}>
                      <span className="xc-di-step__sq" aria-hidden="true" />
                      <span>03 Active</span>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Band 2: Interactive portrait chamber */}
            <div className="xc-di-body">{children}</div>

            {/* Band 3: Contextual account & security strip */}
            <div className="xc-di-foot">
              {phase === 'active' ? (
                <div className="xc-di-foot__row">
                  <span className="xc-di-foot__account">
                    Signed in as <b>{accountLabel}</b>
                  </span>
                  <Link to="/account" className="xc-di-foot__link">
                    Manage sessions
                  </Link>
                </div>
              ) : phase === 'declined' ? (
                <div className="xc-di-foot__row">
                  <span className="xc-di-foot__account">No access was granted</span>
                  <Link to="/" className="xc-di-foot__link">
                    Return home
                  </Link>
                </div>
              ) : phase === 'consent' ? (
                <div className="xc-di-foot__row">
                  <span className="xc-di-foot__account">Device sign-in</span>
                  <span className="xc-di-foot__note">Match the code on your device.</span>
                </div>
              ) : (
                <>
                  <div className="xc-di-foot__row">
                    <span className="xc-di-foot__account">
                      Signing in as <b>{accountLabel}</b>
                    </span>
                    {onSwitchAccount && (
                      <button type="button" className="xc-di-switch" onClick={onSwitchAccount}>
                        Switch
                      </button>
                    )}
                  </div>
                  <div className="xc-di-foot__hint">Single-use code. Never share it with anyone.</div>
                </>
              )}
            </div>
          </section>

          {/* Quiet barless micro-links flush below the 460px portrait instrument */}
          <div className="xc-di-below">
            <nav className="xc-di-below__links" aria-label="Legal and navigation">
              <Link to={backTo} className="xc-di-below__home">
                <ArrowLeft size={12} />
                <span>{backLabel}</span>
              </Link>
              <Link to="/privacy">Privacy</Link>
              <Link to="/terms">Terms</Link>
              <Link to="/support">Help</Link>
            </nav>
            <span className="xc-di-below__proto">XENO Account</span>
          </div>
        </div>
      </main>
    </div>
  );
};

export default SwissDeviceShell;

import React, { useEffect, useRef } from 'react';
import { Button } from '@xenosystem/elements-react';
import { formatUserCode, type DeviceCodeStatus } from '@xenosystem/components/auth';

export interface DeviceCodeSlotsProps {
  code: string;
  onChange: (formattedCode: string) => void;
  onSubmit: () => void;
  status: DeviceCodeStatus;
  labels: {
    codeLabel?: string;
    submit: string;
    busy: string;
    connectedTitle: string;
    connectedBody: string;
  };
}

const SLOT_COUNT = 8;

function cleanChars(raw: string): string[] {
  const clean = raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, SLOT_COUNT);
  return Array.from({ length: SLOT_COUNT }, (_, i) => clean[i] ?? '');
}

/**
 * 8-slot RFC 8628 one-time device code instrument (`XXXX — XXXX`).
 *
 * Replaces the single wide text input inside `SwissDeviceShell` with tactile,
 * individual alphanumeric slots split cleanly 4–4:
 *  - Auto-advances across the center dash while typing
 *  - Full-code or partial paste (`ABCD-EFGH` / `abcdefgh`) into any slot
 *  - Backspace clears current slot or steps back and clears previous slot
 *  - ArrowLeft / ArrowRight / Home / End navigation + Enter submit
 *  - Preserves the exact flush `xc-device__done` confirmation surface when connected
 */
export const DeviceCodeSlots: React.FC<DeviceCodeSlotsProps> = ({
  code,
  onChange,
  onSubmit,
  status,
  labels,
}) => {
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const chars = cleanChars(code);
  const verifying = status === 'verifying';
  const connected = status === 'connected';
  const error = typeof status === 'object' ? status.error : null;

  useEffect(() => {
    if (connected) return;
    const firstEmpty = chars.findIndex((c) => !c);
    const targetIdx = firstEmpty === -1 ? SLOT_COUNT - 1 : firstEmpty;
    // Focus first empty slot on initial mount when code is empty or prefilled partially
    if (document.activeElement === document.body) {
      inputRefs.current[targetIdx]?.focus();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const focusSlot = (idx: number) => {
    const clamped = Math.max(0, Math.min(SLOT_COUNT - 1, idx));
    const el = inputRefs.current[clamped];
    if (el) {
      el.focus();
    }
  };

  const commitChars = (next: string[]) => {
    onChange(formatUserCode(next.join('')));
  };

  const handleSlotChange = (index: number, rawValue: string) => {
    if (verifying || connected) return;
    const cleaned = rawValue.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!cleaned) {
      const next = [...chars];
      next[index] = '';
      commitChars(next);
      return;
    }

    // Handle multi-character input (autocomplete, mobile keyboard autofill, or paste)
    if (cleaned.length > 1) {
      const start = cleaned.length >= 6 ? 0 : index;
      const next = [...chars];
      for (let i = 0; i < cleaned.length && start + i < SLOT_COUNT; i++) {
        next[start + i] = cleaned[i];
      }
      commitChars(next);
      focusSlot(Math.min(start + cleaned.length, SLOT_COUNT - 1));
      return;
    }

    const next = [...chars];
    next[index] = cleaned[0];
    commitChars(next);
    if (index < SLOT_COUNT - 1) {
      focusSlot(index + 1);
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (verifying || connected) return;

    if (e.key === 'Backspace') {
      e.preventDefault();
      const next = [...chars];
      if (next[index]) {
        next[index] = '';
        commitChars(next);
      } else if (index > 0) {
        next[index - 1] = '';
        commitChars(next);
        focusSlot(index - 1);
      }
      return;
    }

    if (e.key === 'Delete') {
      e.preventDefault();
      if (chars[index]) {
        const next = [...chars];
        next[index] = '';
        commitChars(next);
      }
      return;
    }

    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      if (index > 0) focusSlot(index - 1);
      return;
    }

    if (e.key === 'ArrowRight') {
      e.preventDefault();
      if (index < SLOT_COUNT - 1) focusSlot(index + 1);
      return;
    }

    if (e.key === 'Home') {
      e.preventDefault();
      focusSlot(0);
      return;
    }

    if (e.key === 'End') {
      e.preventDefault();
      focusSlot(SLOT_COUNT - 1);
      return;
    }

    // Overtype a filled slot directly without requiring a native blue text selection highlight
    if (!e.ctrlKey && !e.metaKey && !e.altKey && /^[a-zA-Z0-9]$/.test(e.key)) {
      e.preventDefault();
      const next = [...chars];
      next[index] = e.key.toUpperCase();
      commitChars(next);
      if (index < SLOT_COUNT - 1) focusSlot(index + 1);
    }
  };

  const handlePaste = (index: number, e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    if (verifying || connected) return;
    const text = e.clipboardData.getData('text');
    const cleaned = text.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, SLOT_COUNT);
    if (!cleaned) return;
    const start = cleaned.length >= 6 ? 0 : index;
    const next = start === 0 ? Array(SLOT_COUNT).fill('') : [...chars];
    for (let i = 0; i < cleaned.length && start + i < SLOT_COUNT; i++) {
      next[start + i] = cleaned[i];
    }
    commitChars(next);
    const nextEmpty = next.findIndex((c) => !c);
    focusSlot(nextEmpty === -1 ? SLOT_COUNT - 1 : nextEmpty);
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!verifying && !connected) onSubmit();
  };

  const renderSlot = (i: number) => (
    <input
      key={i}
      ref={(el) => {
        inputRefs.current[i] = el;
      }}
      type="text"
      inputMode="text"
      autoComplete={i === 0 ? 'one-time-code' : 'off'}
      autoCapitalize="characters"
      autoCorrect="off"
      spellCheck={false}
      maxLength={SLOT_COUNT}
      value={chars[i]}
      disabled={verifying}
      aria-label={`Code character ${i + 1} of ${SLOT_COUNT}`}
      aria-invalid={Boolean(error)}
      data-otp-slot={i}
      data-filled={chars[i] ? 'true' : 'false'}
      className="xc-di-otp__slot"
      onChange={(e) => handleSlotChange(i, e.target.value)}
      onKeyDown={(e) => handleKeyDown(i, e)}
      onPaste={(e) => handlePaste(i, e)}
    />
  );

  return (
    <form
      className="xc-device"
      data-xc="device-code-form"
      data-otp-mode="slots"
      data-status={typeof status === 'string' ? status : 'error'}
      onSubmit={submit}
      noValidate
    >
      {connected ? (
        <div className="xc-device__done" role="status">
          <div className="xc-device__doneTitle">
            <svg className="xc-device__check" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M3.5 8.5l3 3 6-6" fill="none" stroke="currentColor" strokeWidth="1.6" />
            </svg>
            {labels.connectedTitle}
          </div>
          <p className="xc-device__doneBody">{labels.connectedBody}</p>
        </div>
      ) : (
        <>
          <div className="xc-cred__field">
            <span className="xc-cred__label" id="xc-di-otp-label">
              {labels.codeLabel || 'One-time code'}
            </span>
            <div
              className="xc-di-otp"
              role="group"
              aria-labelledby="xc-di-otp-label"
              data-invalid={error ? 'true' : 'false'}
            >
              {renderSlot(0)}
              {renderSlot(1)}
              {renderSlot(2)}
              {renderSlot(3)}
              <span className="xc-di-otp__dash" aria-hidden="true">—</span>
              {renderSlot(4)}
              {renderSlot(5)}
              {renderSlot(6)}
              {renderSlot(7)}
            </div>
            {error && (
              <span className="xc-cred__error" role="alert">
                {error}
              </span>
            )}
          </div>
          <div className="xc-form__actions">
            <Button
              type="submit"
              variant="primary"
              size="lg"
              busy={verifying}
              data-intent="submit"
            >
              {verifying ? labels.busy : labels.submit}
            </Button>
          </div>
        </>
      )}
    </form>
  );
};

export default DeviceCodeSlots;

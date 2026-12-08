import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { VerifyEmailNotice, type VerifyEmailStatus } from '@xenosystem/components/auth';
import SwissAuthShell from '../components/auth/SwissAuthShell';
import { getAccessToken } from '../lib/authSession';

const VerifyEmail = () => {
  const [status, setStatus] = useState<VerifyEmailStatus>('pending');
  const [message, setMessage] = useState('');

  // Resend flow (only available when a JWT is present in storage)
  const hasToken = typeof window !== 'undefined' && !!getAccessToken();
  const [resending, setResending] = useState(false);
  const [resend, setResend] = useState<{ ok: boolean; message: string } | undefined>(undefined);

  // Guard so the verify request fires exactly once (React 18 StrictMode in dev
  // double-invokes effects; the token is single-use so we must not POST twice).
  const verifiedRef = useRef(false);

  useEffect(() => {
    if (verifiedRef.current) return;
    verifiedRef.current = true;

    const token = new URLSearchParams(window.location.search).get('token') || '';
    if (!token) {
      setStatus('failed');
      setMessage('This verification link is missing or malformed.');
      return;
    }

    (async () => {
      try {
        const response = await fetch('/api/auth/verify-email', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token }),
        });
        const data = await response.json().catch(() => ({}));

        if (response.ok && data.success) {
          setStatus('verified');
          setMessage(data.message || 'Your email address has been verified.');
        } else {
          setStatus('failed');
          setMessage(data.error || 'This verification link is invalid or has expired.');
        }
      } catch (err) {
        console.error('Verify-email error:', err);
        setStatus('failed');
        setMessage('Network error. Please try again.');
      }
    })();
  }, []);

  const handleResend = async () => {
    const jwt = getAccessToken();
    if (!jwt || resending) return;
    setResending(true);
    setResend(undefined);
    try {
      const response = await fetch('/api/auth/resend-verification', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${jwt}`,
        },
      });
      const data = await response.json().catch(() => ({}));
      if (response.ok && data.success) {
        setResend({ ok: true, message: data.message || 'A new verification email is on its way.' });
      } else {
        setResend({ ok: false, message: data.error || 'Could not resend the verification email.' });
      }
    } catch (err) {
      console.error('Resend-verification error:', err);
      setResend({ ok: false, message: 'Network error. Please try again.' });
    } finally {
      setResending(false);
    }
  };

  return (
    <SwissAuthShell
      hostMeta="AUTH.XENOSYSTEM.AI · EMAIL VERIFICATION"
      eyebrow="XENO IDENTITY · ADDRESS CONFIRMATION"
      headline={
        <>
          Verify your
          <br />
          email address.
        </>
      }
      lead="Confirming your address activates your XENO account across web workspace, desktop apps, and billing notifications."
      specLedger={[
        { key: 'TOKEN', value: 'Single-use verification link', tag: 'ONE-SHOT' },
        { key: 'STATUS', value: status === 'verified' ? 'Address confirmed' : status === 'failed' ? 'Link invalid or expired' : 'Checking token…', tag: status.toUpperCase() },
        { key: 'ACCESS', value: 'Web, Hub, Storage, Compute, CLI', tag: '1 ACCOUNT' },
      ]}
    >
      <VerifyEmailNotice
        status={status}
        message={message || undefined}
        onResend={status === 'failed' && hasToken ? () => { void handleResend(); } : undefined}
        resending={resending}
        resend={resend}
        after={
          status === 'verified' ? (
            <a href="/workspace">Open your workspace</a>
          ) : status === 'failed' && !hasToken ? (
            <Link to="/login">Sign in</Link>
          ) : undefined
        }
      />
    </SwissAuthShell>
  );
};

export default VerifyEmail;

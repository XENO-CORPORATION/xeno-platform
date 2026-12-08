import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { PasswordResetForm } from '@xenosystem/components/auth';
import SwissAuthShell from '../components/auth/SwissAuthShell';

const ForgotPassword = () => {
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const validateEmail = (value: string): boolean => {
    const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return re.test(value);
  };

  const submit = async () => {
    if (isSubmitting) return;
    setEmailError('');

    if (!validateEmail(email)) {
      setEmailError('Please enter a valid email address');
      return;
    }

    setIsSubmitting(true);

    try {
      // Fire the request. The backend ALWAYS responds { success: true } and never
      // reveals whether the account exists — so we show the same generic
      // confirmation regardless of the response body/status.
      await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim().toLowerCase() }),
      });
      setSubmitted(true);
    } catch (error) {
      // Only a true network failure (request never completed) surfaces an error —
      // this leaks nothing about account existence and lets the user retry.
      console.error('Forgot-password error:', error);
      setEmailError('Network error. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <SwissAuthShell
      hostMeta="AUTH.XENOSYSTEM.AI · ACCOUNT RECOVERY"
      backTo="/login"
      backLabel="Back to sign in"
      eyebrow="XENO IDENTITY · PASSWORD RECOVERY"
      headline={
        <>
          Reset your
          <br />
          access key.
        </>
      }
      lead="Enter the email address associated with your XENO account. If a matching account exists, we will send a single-use reset link."
      specLedger={[
        { key: 'DELIVERY', value: 'Single-use expiring reset token', tag: 'EMAIL' },
        { key: 'PRIVACY', value: 'Zero account-enumeration responses', tag: 'HARDENED' },
        { key: 'SESSION', value: 'Existing sessions revoked on reset', tag: 'ROTATED' },
      ]}
    >
      <PasswordResetForm
        mode="request"
        values={{ email, password: '', confirm: '' }}
        onChange={(v) => setEmail(v.email)}
        onSubmit={() => { void submit(); }}
        phase={submitted ? 'sent' : isSubmitting ? 'submitting' : 'idle'}
        errors={{ email: emailError || undefined }}
        onRetry={() => { setSubmitted(false); setEmailError(''); }}
        after={
          submitted ? (
            <Link to="/login">Back to sign in</Link>
          ) : (
            <>
              Remembered it? <Link to="/login">Sign in</Link>
            </>
          )
        }
      />
    </SwissAuthShell>
  );
};

export default ForgotPassword;

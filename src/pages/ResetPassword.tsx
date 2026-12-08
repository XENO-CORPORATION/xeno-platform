import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { PasswordResetForm } from '@xenosystem/components/auth';
import SwissAuthShell from '../components/auth/SwissAuthShell';

const ResetPassword = () => {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';

  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  const submit = async () => {
    if (isSubmitting) return;
    setError('');

    if (password.length < 6) {
      setError('Password must be at least 6 characters');
      return;
    }
    if (password !== confirm) {
      setError('Passwords do not match');
      return;
    }

    setIsSubmitting(true);

    try {
      const response = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password }),
      });
      const data = await response.json().catch(() => ({}));

      if (response.ok && data.success) {
        setDone(true);
      } else {
        setError(data.error || 'This reset link is invalid or has expired.');
      }
    } catch (err) {
      console.error('Reset-password error:', err);
      setError('Network error. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const phase = !token ? 'invalid' : done ? 'done' : isSubmitting ? 'submitting' : 'idle';

  return (
    <SwissAuthShell
      hostMeta="AUTH.XENOSYSTEM.AI · SET PASSWORD"
      backTo="/login"
      backLabel="Back to sign in"
      eyebrow="XENO IDENTITY · CREDENTIAL UPDATE"
      headline={
        <>
          Set a new
          <br />
          password.
        </>
      }
      lead="Choose a strong password for your XENOsystem account. Once updated, you can sign back in across web, desktop, and CLI."
      specLedger={[
        { key: 'TOKEN', value: 'Single-use signed reset link', tag: 'VERIFIED' },
        { key: 'STORAGE', value: 'Argon2 / salted credential hash', tag: 'ZERO PLAINTEXT' },
        { key: 'SCOPE', value: 'Applies across all XENO surfaces', tag: '1 ACCOUNT' },
      ]}
    >
      <PasswordResetForm
        mode="reset"
        values={{ email: '', password, confirm }}
        onChange={(v) => { setPassword(v.password); setConfirm(v.confirm); }}
        onSubmit={() => { void submit(); }}
        phase={phase}
        errors={{ form: error || undefined }}
        after={
          !token ? (
            <Link to="/forgot-password">Request a new link</Link>
          ) : done ? (
            <Link to="/login">Sign in</Link>
          ) : (
            <>
              Link expired? <Link to="/forgot-password">Request a new one</Link>
            </>
          )
        }
      />
    </SwissAuthShell>
  );
};

export default ResetPassword;

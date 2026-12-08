import React from 'react';
import { useLocation } from 'react-router-dom';
import { Check, X as Cross, Clock, AlertTriangle, ShieldAlert } from 'lucide-react';
import SwissAuthShell from '../components/auth/SwissAuthShell';

/* /account/connected — the ONE page every XENO flow lands on after a third party (Google, Meta, LinkedIn, X…) sends the
 * person back (owner, 2026-10-18: "one that is reused properly"). XENO Connect finishes its callback, then answers 303
 * here with the outcome.
 *
 * It only DISPLAYS. Every value it shows comes from a closed vocabulary below: the query string chooses among fixed
 * strings and is never rendered itself, so a crafted link cannot put words on this page. No token, code or id is read,
 * shown or logged. It sits outside the site gate (nginx), because people arrive here straight from the provider.
 *
 *   ?result=completed|scope_not_granted|denied|expired|failed   (anything else → failed)
 *   &provider=google|meta|linkedin|x                             (anything else → "the service")
 *   &service=drive|…                                             (must belong to the provider, else omitted)
 *   &app=storage|post|hub|…                                      (anything else → "XENO")
 */

import { connectedView, type Result } from '../lib/accountConnected';

const ICON: Record<Result, React.ReactNode> = {
  completed: <Check size={18} />, scope_not_granted: <ShieldAlert size={18} />, denied: <Cross size={18} />,
  expired: <Clock size={18} />, failed: <AlertTriangle size={18} />,
};

const AccountConnected: React.FC = () => {
  const { search } = useLocation();
  const v = connectedView(search);
  const ok = v.result === 'completed';
  return (
    <SwissAuthShell
      hostMeta="XENOSYSTEM.AI/ACCOUNT/CONNECTED · OAUTH"
      eyebrow="XENO CONNECT · EXTERNAL ACCOUNT"
      headline={
        ok ? (
          <>
            Connection
            <br />
            complete.
          </>
        ) : (
          <>
            Connection
            <br />
            status.
          </>
        )
      }
      lead="XENO Connect completed the provider callback. No credentials or tokens are displayed on this confirmation page."
      specLedger={[
        { key: 'RESULT', value: v.title, tag: v.result.toUpperCase() },
        { key: 'TOKENS', value: 'Stored server-side in XENO Connect', tag: 'ZERO CLIENT LEAK' },
        { key: 'NEXT', value: 'You can close this tab and return to XENO', tag: 'SAFE TO CLOSE' },
      ]}
    >
      <div className="xc-connected-card" data-connected-result={v.result} role="status" aria-live="polite">
        <div className="xc-connected-icon" data-ok={ok ? 'true' : 'false'}>
          {ICON[v.result]}
        </div>
        <h1 className="xc-connected-title">{v.title}</h1>
        <p className="xc-connected-body">{v.body}</p>
      </div>
    </SwissAuthShell>
  );
};

export default AccountConnected;

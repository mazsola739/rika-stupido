import { useEffect, useState, type Ref } from 'react';
import { NICK_MAX, checkNickname, nickKey, nickMessage, nickProblem, type NickProblem } from '../nickname';
import '../styles/nick.css';

// Nickname input + live validation, shared by Beállítások and Belépés.

export type NickStatus =
  | { state: 'same' }                                // unchanged: your current name
  | { state: 'invalid'; problem: NickProblem }
  | { state: 'checking' }
  | { state: 'free' };

/** Live nickname validation: sync rules at once, then a debounced "server" check for new names. */
// eslint-disable-next-line react-refresh/only-export-components
export function useNickCheck(name: string, current: string | null, delay = 400): NickStatus {
  const n = name.trim();
  const same = !!current && n === current;
  const sync = same ? null : nickProblem(n, current);
  const ownVariant = !same && !sync && !!current && nickKey(n) === nickKey(current); // e.g. new capitals
  const needsCheck = !same && !sync && !ownVariant;
  const [result, setResult] = useState<{ name: string; problem: NickProblem | null } | null>(null);

  useEffect(() => {
    if (!needsCheck) return;
    let live = true;
    const t = window.setTimeout(() => {
      checkNickname(n, current).then(problem => { if (live) setResult({ name: n, problem }); });
    }, delay);
    return () => { live = false; window.clearTimeout(t); };
  }, [n, current, needsCheck, delay]);

  if (same) return { state: 'same' };
  if (sync) return { state: 'invalid', problem: sync };
  if (ownVariant) return { state: 'free' };
  if (!result || result.name !== n) return { state: 'checking' };
  return result.problem ? { state: 'invalid', problem: result.problem } : { state: 'free' };
}

type NickFieldProps = {
  id: string;
  value: string;
  onChange: (v: string) => void;
  status: NickStatus;
  help: string;              // shown when there is nothing else to say
  showErrors?: boolean;      // login: hidden until the first edit or submit
  inputRef?: Ref<HTMLInputElement>;
  autoFocus?: boolean;
  hideLabel?: boolean;       // when a heading above already says "Becenév"
  className?: string;
};

/** Nickname input with counter and a live (polite) message line. */
export function NickField({ id, value, onChange, status, help, showErrors = true, inputRef, autoFocus, hideLabel, className = '' }: NickFieldProps) {
  const len = [...value.trim()].length;
  const invalid = status.state === 'invalid' && showErrors;
  let msg = help;
  let cls = 'field-help';
  if (status.state === 'invalid' && showErrors) { msg = nickMessage(status.problem, value); cls = 'field-error'; }
  else if (status.state === 'checking') { msg = 'Ellenőrzés…'; cls = 'field-help is-checking'; }
  else if (status.state === 'free') { msg = 'Szabad ✓'; cls = 'field-ok'; }

  return (
    <div className={`field nick-field ${className}`}>
      <label className={hideLabel ? 'sr-only' : 'field-label'} htmlFor={id}>Becenév</label>
      <input
        id={id}
        ref={inputRef}
        className="input nick-input"
        value={value}
        onChange={e => onChange(e.target.value)}
        autoFocus={autoFocus}
        autoComplete="nickname"
        autoCapitalize="off"
        spellCheck={false}
        aria-invalid={invalid}
        aria-describedby={`${id}-msg ${id}-count`}
      />
      <div className="nick-foot">
        <p id={`${id}-msg`} className={`nick-msg ${cls}`} aria-live="polite">{msg}</p>
        <span id={`${id}-count`} className={`nick-count ${len > NICK_MAX ? 'is-over' : ''}`}>{len}/{NICK_MAX}</span>
      </div>
    </div>
  );
}

export function DiceIcon() {
  return (
    <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden>
      <rect x="2.5" y="2.5" width="15" height="15" rx="3.6" fill="none" stroke="currentColor" strokeWidth="1.7" />
      <circle cx="6.8" cy="6.8" r="1.35" fill="currentColor" />
      <circle cx="13.2" cy="6.8" r="1.35" fill="currentColor" />
      <circle cx="10" cy="10" r="1.35" fill="currentColor" />
      <circle cx="6.8" cy="13.2" r="1.35" fill="currentColor" />
      <circle cx="13.2" cy="13.2" r="1.35" fill="currentColor" />
    </svg>
  );
}

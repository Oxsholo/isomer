'use client';

import { useRef, useState } from 'react';
import { CheckIc, CopyIc } from './icons';

// The async clipboard exists only on HTTPS and localhost. Anywhere else (a build served on a LAN address) the old
// select-and-copy route still works inside a click, so use it rather than failing silently.
function legacyCopy(text: string): boolean {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;pointer-events:none';
  const focused = document.activeElement as HTMLElement | null;
  document.body.appendChild(ta);
  ta.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch { ok = false; }
  ta.remove();
  focused?.focus?.({ preventScroll: true });
  return ok;
}

export async function copyText(text: string): Promise<boolean> {
  if (typeof navigator.clipboard?.writeText === "function" && window.isSecureContext) {
    try { await navigator.clipboard.writeText(text); return true; } catch { /* fall through */ }
  }
  return legacyCopy(text);
}

function useCopy() {
  const [done, setDone] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const copy = (text: string) => {
    // The legacy route must run inside the click, so it is tried synchronously when the async API is missing.
    const result = typeof navigator.clipboard?.writeText === "function" && window.isSecureContext ? copyText(text) : Promise.resolve(legacyCopy(text));
    result.then((ok) => {
      if (!ok) return;
      setDone(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setDone(false), 1400);
    });
  };
  return { done, copy };
}

// A flag and its value (`--web .`, `--swift MyApp`) never break apart: on a narrow screen the command wraps before
// the flag, so a reader copying it by hand cannot lose the value on the next line.
function keepFlags(s: string) {
  return s.split(/(--[\w-]+ (?!--)\S+)/).map((part, k) => (k % 2 ? <span key={k} className="nw">{part}</span> : part));
}

// A command with a copy button, in mono: `$ npx shadcn add ...`. `bold` is the part drawn in the text colour,
// `label` a word in front of it (React, SwiftUI).
export function CommandBar({ cmd, shown, bold, label, prompt = '$', className = '' }: { cmd: string; shown?: string; bold?: string; label?: string; prompt?: string; className?: string }) {
  const { done, copy } = useCopy();
  const text = shown ?? cmd;
  const i = bold ? text.lastIndexOf(bold) : -1;
  return (
    <button type="button" className={`cmd ${className}`} data-copy={cmd} onClick={() => copy(cmd)} aria-label={`Copy: ${cmd}`}>
      {label && <span className="lbl">{label}</span>}
      <span className="txt">
        {prompt && <span className="prompt">{prompt}</span>}
        {i >= 0 ? (<>{keepFlags(text.slice(0, i))}<b>{bold}</b>{keepFlags(text.slice(i + bold!.length))}</>) : keepFlags(text)}
      </span>
      <span className={`copy${done ? ' done' : ''}`}>{done ? <CheckIc /> : <CopyIc />}</span>
    </button>
  );
}

// A small copy button for panel heads.
export function CopyIcon({ text, label = 'Copy', className = 'copy' }: { text: string; label?: string; className?: string }) {
  const { done, copy } = useCopy();
  return (
    <button type="button" className={`${className}${done ? ' done' : ''}`} data-copy={text} onClick={() => copy(text)} aria-label={label}>
      {done ? <CheckIc /> : <CopyIc />}
    </button>
  );
}

export function useCopyState() {
  return useCopy();
}

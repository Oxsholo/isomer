'use client';

import { useEffect, useRef, useState } from 'react';
import { CopyIcon } from './Copy';
import { CheckIc, ChevronDown } from './icons';

// html is the code already highlighted on the server; code is what the copy button copies.
export type CodeFile = { key: string; label: string; path: string; code: string; html: string };
type File = CodeFile;

export const COLLAPSED_LINES = 30;

// The effect's source, one file at a time: a picker at the right, a copy button, the code collapsed to about
// 30 lines with a fade and Expand. Long lines wrap; the panel never scrolls inside itself.
export default function CodePanel({ files }: { files: CodeFile[] }) {
  const [key, setKey] = useState(files[0]?.key ?? '');
  const [expanded, setExpanded] = useState(false);
  const file = files.find((f) => f.key === key) ?? files[0];
  if (!file) return null;
  const long = file.code.split('\n').length > COLLAPSED_LINES;
  const collapsed = long && !expanded;
  return (
    <div className="panel codepanel" data-code={file.key} data-collapsed={collapsed}>
      <div className="panel-head">
        <span className="file" data-code-path>{file.path}</span>
        <span className="spacer" />
        <Picker files={files} value={file.key} onChange={(k) => { setKey(k); setExpanded(false); }} />
        <CopyIcon text={file.code} label={`Copy ${file.path}`} />
      </div>
      <div className="panel-body">
        <pre className="code" dangerouslySetInnerHTML={{ __html: file.html }} />
        {long && (
          <div className="fade">
            <button type="button" className="btn btn-quiet btn-sm" onClick={() => setExpanded((x) => !x)} data-expand aria-expanded={expanded}>
              {expanded ? 'Collapse snippet' : 'Expand snippet'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function Picker({ files, value, onChange }: { files: File[]; value: string; onChange: (k: string) => void }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    addEventListener('pointerdown', down);
    addEventListener('keydown', key);
    return () => { removeEventListener('pointerdown', down); removeEventListener('keydown', key); };
  }, [open]);
  const current = files.find((f) => f.key === value)!;
  return (
    <div className="dd" ref={root}>
      <button type="button" className="dd-btn" aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen((o) => !o)} data-picker>
        {current.label}<ChevronDown />
      </button>
      {open && (
        <ul className="dd-list" role="listbox" aria-label="File">
          {files.map((f) => (
            <li key={f.key}>
              <button type="button" role="option" aria-selected={f.key === value} data-active={f.key === value} data-pick={f.key} onClick={() => { onChange(f.key); setOpen(false); }}>
                {f.label}{f.key === value && <CheckIc />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

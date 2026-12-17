'use client';

import { Arrow } from './icons';

// Opens the parity badge's sheet for this effect (ParityBadge listens with `proof`).
export default function ProofButton({ name }: { name: string }) {
  return (
    <button type="button" className="more" onClick={(e) => { e.stopPropagation(); dispatchEvent(new CustomEvent('isomer:proof', { detail: name })); }} data-proof={name}>
      See the proof <Arrow className="" />
    </button>
  );
}

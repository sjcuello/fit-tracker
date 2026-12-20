import type { ReactNode } from 'react';

export const MISSING = 'Sin datos';

export function Tile(props: {
  label: ReactNode;
  value?: string;
  detail?: string;
}) {
  return (
    <div className="tile">
      <dt>{props.label}</dt>
      <dd>
        {props.value ?? '—'}
        <small>{props.value === undefined ? MISSING : props.detail}</small>
      </dd>
    </div>
  );
}

export const MissingKey = () => (
  <span className="key">
    <i className="swatch" /> {MISSING}
  </span>
);

import type { ReactNode } from 'react';

export const MISSING = 'Sin datos';

/** The numbers of a value stay large; units and words between them ("h", "lpm", "–") go smaller. */
const emphasize = (value: string) =>
  /\d/.test(value)
    ? value.split(/([\d.,]+)/).map((part, i) =>
        i % 2 ? part : part.trim() && <span key={i} className="unit">{part}</span>,
      )
    : value;

export function Tile(props: {
  label: ReactNode;
  value?: string;
  detail?: string;
}) {
  return (
    <div className="tile">
      <dt>{props.label}</dt>
      <dd>
        <span className="value">{props.value === undefined ? '—' : emphasize(props.value)}</span>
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

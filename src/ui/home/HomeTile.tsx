import type { ReactNode } from 'react';
import { ArrowIcon } from '../icons';

/** A big card on the main menu (T23): what it is, a line of detail, and where it goes. */
export default function HomeTile({
  kicker,
  title,
  detail,
  action,
  onClick,
  children,
}: {
  kicker: string;
  title: string;
  detail: string;
  action: string;
  onClick: () => void;
  children?: ReactNode;
}) {
  return (
    <button type="button" className="tile" onClick={onClick}>
      <span className="tile-kicker">{kicker}</span>
      <span className="tile-title">{title}</span>
      <span className="tile-detail">{detail}</span>
      {children}
      <span className="tile-action">
        {action} <ArrowIcon size={16} />
      </span>
    </button>
  );
}

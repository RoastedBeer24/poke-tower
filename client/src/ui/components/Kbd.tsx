// A small key-cap shown before a button label on PC (hidden on touch screens), so it never covers the text.
export function Kbd({ k }: { k: string }) {
  return <kbd className="kbd" aria-hidden="true">{k}</kbd>;
}

import { koType } from '../../../game/dex';
import { TYPE_CSS } from './look';
export const TypeTag = ({ t }: { t: string }) => <span style={{ background: TYPE_CSS[t] ?? '#888', color: '#fff', borderRadius: 5, padding: '2px 6px', fontSize: 11.5, fontWeight: 700, textShadow: '0 1px 1px rgba(0,0,0,.4)' }}>{koType(t)}</span>;

import { ProductStatus, STATUS_META } from '@/lib/productStatus';
import styles from './Bands.module.css';

/** Shared wording from lib/productStatus.ts: filled when there is something
 *  real behind it, outlined when it is still a plan. */
export default function StatusTag({ status }: { status: ProductStatus }) {
    const meta = STATUS_META[status];
    return <span className={meta.accent ? styles.tagSolid : styles.tag}>{meta.label}</span>;
}

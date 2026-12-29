import Link from 'next/link';
import { isAccountAreaEnabled } from '@/lib/features';
import band from './Bands.module.css';
import theme from './Theme.module.css';

/** The way into the Sandbox. Signing in on the way there comes back to it. */
export default function SandboxBand() {
    if (!isAccountAreaEnabled()) return null;
    return (
        <section className={band.band} id="sandbox">
            <div className={`${band.block} ${band.coral} ${band.offer} ${theme.fixed}`}>
                <div>
                    <h2 className={band.title}>See where your agent wastes tokens</h2>
                    <p className={band.lede}>
                        Bring a real chat, or pick a template. The Sandbox replays it with and without OpenLoft, and shows the
                        tokens each way uses and whether the answers are still right.
                    </p>
                </div>
                <Link href="/memory/sandbox" className="btn-primary">Try Sandbox</Link>
            </div>
        </section>
    );
}

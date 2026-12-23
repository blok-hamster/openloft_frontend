'use client';

import { useEffect, useRef } from 'react';
import { startBrain } from './brainEngine';
import styles from './Story.module.css';

/** The one canvas behind the whole story. Decorative: every chapter says in
 *  words what the dots are doing, so assistive tech skips it. */
export default function BrainCanvas() {
    const ref = useRef<HTMLCanvasElement>(null);

    useEffect(() => {
        const canvas = ref.current;
        const story = canvas?.closest<HTMLElement>('[data-story]');
        if (!canvas || !story) return;
        try {
            return startBrain(canvas, story);
        } catch (err) {
            // No WebGL2: the page reads as text on the brand canvas.
            console.warn('[landing] Particle brain unavailable.', err);
        }
    }, []);

    return (
        <div className={styles.stage} aria-hidden="true">
            <canvas ref={ref} className={styles.canvas} />
        </div>
    );
}

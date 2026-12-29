'use client';

import { useState } from 'react';
import { DATA_FORMATS } from '@/lib/sandbox/formats';
import styles from './Sandbox.module.css';

/** What a dataset has to look like, with a file to copy from. */
export default function DataFormat() {
    const [picked, setPicked] = useState(0);
    const { example, file, about, type } = DATA_FORMATS[picked];

    return (
        <section className={styles.format} aria-labelledby="data-format">
            <h3 id="data-format">How to lay out your data</h3>
            <p className={styles.note}>Each message needs two things: who said it, and what they said. Keep them in order, oldest first.</p>
            <div className={styles.formats} role="group" aria-label="File type">
                {DATA_FORMATS.map(({ name }, i) => (
                    <button key={name} type="button" aria-pressed={i === picked} onClick={() => setPicked(i)}>{name}</button>
                ))}
            </div>
            <pre>{example}</pre>
            <p className={styles.note}>
                {about} <a href={`data:${type};charset=utf-8,${encodeURIComponent(example)}`} download={file}>Download this example</a>
            </p>
            <p className={styles.note}>
                Exports from ChatGPT, Claude and WhatsApp work as they are. Files can be up to 100 MB, and a run reads the first 200 messages
                of one chat. Nothing leaves your browser until you run it.
            </p>
        </section>
    );
}

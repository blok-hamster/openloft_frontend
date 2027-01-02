'use client';

import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { Upload } from 'lucide-react';
import { chatMemory, eraseConversation, recallMemory, rememberMemory } from '@/lib/api';
import { guessRoles, parseChats, toMessages, MAX_MESSAGES, type Role } from '@/lib/sandbox/parse';
import { eraseRun, runCost, runSandbox, type Answer, type Measured, type MemoryClient } from '@/lib/sandbox/run';
import { TEMPLATES } from '@/lib/sandbox/templates';
import { memoryErrorMessage } from '@/components/memory/memoryFormat';
import MemoryStatePanel from '@/components/memory/MemoryStatePanel';
import PlaygroundTabs from '@/components/memory/PlaygroundTabs';
import DataFormat from '@/components/sandbox/DataFormat';
import Results from '@/components/sandbox/Results';
import Button from '@/components/ui/Button';
import page from '@/components/memory/Memory.module.css';
import steps from '@/components/ui/Steps.module.css';
import ui from '@/components/ui/UI.module.css';
import styles from '@/components/sandbox/Sandbox.module.css';

const client: MemoryClient = { recall: recallMemory, remember: rememberMemory, chat: chatMemory, erase: eraseConversation };
const MAX_QUESTIONS = 3;
const MAX_FILE = 100_000_000;
/** Longer text than this makes the box slow. The file is still read. */
const MAX_SHOWN = 200_000;

/** Runs not erased yet, so that a closed tab leaves nothing behind for good. */
const LEFT_KEY = 'openloft_sandbox_runs';
/** Another tab may still be using a younger one. */
const LEFT_AFTER = 30 * 60_000;

const readLeft = (): Record<string, number> => {
    try {
        return JSON.parse(localStorage.getItem(LEFT_KEY) ?? '{}');
    } catch {
        return {};
    }
};
const saveLeft = (change: (runs: Record<string, number>) => void) => {
    const runs = readLeft();
    change(runs);
    localStorage.setItem(LEFT_KEY, JSON.stringify(runs));
};
async function erase(runId: string) {
    await eraseRun(client, runId, MAX_QUESTIONS);
    saveLeft((runs) => delete runs[runId]);
}

export default function SandboxPage() {
    const [source, setSource] = useState({ text: '', name: '' });
    const [picked, setPicked] = useState(0);
    const [corrected, setCorrected] = useState<Record<string, Role>>({});
    const [questions, setQuestions] = useState<string[]>(Array(MAX_QUESTIONS).fill(''));
    const [fileError, setFileError] = useState('');

    const [running, setRunning] = useState(false);
    const [turns, setTurns] = useState<Measured[]>([]);
    const [answers, setAnswers] = useState<Answer[]>([]);
    const [error, setError] = useState('');
    const [kept, setKept] = useState(false);
    const stop = useRef<AbortController | null>(null);

    useEffect(() => {
        for (const [runId, at] of Object.entries(readLeft())) {
            /* It stays on the list if this fails, and is tried again next time. */
            if (Date.now() - at > LEFT_AFTER) erase(runId).catch(() => {});
        }
        return () => stop.current?.abort();
    }, []);

    const chats = useMemo(() => parseChats(source.text), [source.text]);
    const chat = chats[picked];
    const template = TEMPLATES.find((t) => t.chat === source.text);
    const roles = useMemo(() => (chat ? { ...guessRoles(chat), ...corrected } : {}), [chat, corrected]);
    const { messages, total } = useMemo(() => (chat ? toMessages(chat, roles) : { messages: [], total: 0 }), [chat, roles]);
    const asked = questions.map((q) => q.trim()).filter(Boolean);
    const count = messages.filter((m) => m.role === 'user').length;

    const load = (text: string, name = '', ask: string[] = []) => {
        setSource({ text, name });
        setPicked(0);
        setCorrected({});
        setQuestions(Array.from({ length: MAX_QUESTIONS }, (_, i) => ask[i] ?? ''));
        setFileError('');
        setTurns([]);
        setAnswers([]);
        setError('');
    };

    const upload = async (e: ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file) return;
        if (file.size > MAX_FILE) setFileError('That file is over 100 MB. Export fewer chats and try again.');
        else load(await file.text(), file.name);
    };

    const run = async () => {
        const runId = `run-${crypto.randomUUID()}`;
        const control = new AbortController();
        stop.current = control;
        setRunning(true);
        setTurns([]);
        setAnswers([]);
        setError('');
        setKept(false);
        saveLeft((runs) => (runs[runId] = Date.now()));
        try {
            await runSandbox({
                runId,
                messages,
                questions: asked,
                client,
                signal: control.signal,
                onMeasured: (t) => setTurns((all) => [...all, t]),
                onAnswer: (a) => setAnswers((all) => [...all, a]),
            });
        } catch (err) {
            setError(memoryErrorMessage(err));
        }
        await erase(runId).catch(() => setKept(true));
        setRunning(false);
    };

    const long = source.text.length > MAX_SHOWN;
    const done = turns.length + answers.length;

    return (
        <div className={page.page}>
            <header className={page.pageHead}>
                <h1 className={page.pageTitle}>Playground</h1>
                <PlaygroundTabs current="Sandbox" />
            </header>
            <p className={styles.lead}>
                Bring a real chat and see what OpenLoft would have saved on it, and whether the answers are still right.
            </p>

            <ol className={`${steps.steps} ${styles.flow}`}>
                <li>
                    <h2>Add a chat</h2>
                    <fieldset className={styles.setup} disabled={running}>
                    <div className={styles.sources}>
                        <label className={styles.upload}>
                            <Upload size={16} aria-hidden="true" />
                            Upload dataset
                            <input type="file" accept=".json,.jsonl,.ndjson,.csv,.tsv,.txt,.md" onChange={upload} />
                        </label>
                        <select
                            className={ui.selectField}
                            aria-label="Try a template"
                            value=""
                            onChange={(e) => {
                                const { chat, questions } = TEMPLATES[Number(e.target.value)];
                                load(chat, '', questions);
                            }}
                        >
                            <option value="" disabled>{template ? template.name : 'Try a template'}</option>
                            {TEMPLATES.map((t, i) => (
                                <option key={t.name} value={i}>{t.name}: {t.about.toLowerCase()} ({t.chat.split('\n').length} messages)</option>
                            ))}
                        </select>
                    </div>
                    <textarea
                        className={ui.inputField}
                        aria-label="Chat"
                        rows={8}
                        spellCheck={false}
                        value={long ? '' : source.text}
                        onChange={(e) => load(e.target.value, '', questions)}
                        placeholder={long ? `${source.name || 'Your text'} is loaded. It is too long to show here.` : 'User: My name is Ada\nAgent: Hello Ada'}
                    />
                    {fileError && <p role="alert">{fileError}</p>}
                    {source.text.trim() && !chat && (
                        <MemoryStatePanel
                            tone="error"
                            title="No chat found"
                            body="Each message needs a speaker and some text. Start every line with a name, like “User: hello”, or copy one of the layouts below."
                        />
                    )}
                    {!chat && <DataFormat />}
                    </fieldset>
                </li>

                <li className={chat ? undefined : styles.later}>
                    <h2>Check who is speaking</h2>
                    {!chat && <p className={styles.note}>You will see each speaker here, and can correct them.</p>}
                    {chat && (
                    <fieldset className={styles.setup} disabled={running}>
                        {chats.length > 1 && (
                            <label className={styles.field}>
                                Chat
                                <select
                                    className={ui.selectField}
                                    value={picked}
                                    onChange={(e) => {
                                        setPicked(Number(e.target.value));
                                        setCorrected({});
                                    }}
                                >
                                    {chats.slice(0, 300).map((c, i) => (
                                        <option key={i} value={i}>{c.title} ({c.turns.length} messages)</option>
                                    ))}
                                </select>
                            </label>
                        )}
                        <div className={styles.speakers}>
                            {Object.entries(roles).slice(0, 12).map(([name, role]) => (
                                <label key={name} className={styles.field}>
                                    {name} is
                                    <select
                                        className={ui.selectField}
                                        value={role}
                                        onChange={(e) => setCorrected((all) => ({ ...all, [name]: e.target.value as Role }))}
                                    >
                                        <option value="user">the user</option>
                                        <option value="assistant">the agent</option>
                                        <option value="skip">left out</option>
                                    </select>
                                </label>
                            ))}
                        </div>
                        <ol className={styles.preview} tabIndex={0} aria-label="First messages">
                            {messages.slice(0, 6).map((m, i) => (
                                <li key={i}><b>{m.role === 'user' ? 'User' : 'Agent'}</b> {m.content.slice(0, 220)}{m.content.length > 220 && '…'}</li>
                            ))}
                        </ol>
                        <p className={styles.note}>
                            {total} messages.
                            {messages.length < total && ` The run uses the first ${messages.length}. It takes at most ${MAX_MESSAGES}, or fewer when they are long.`}
                        </p>
                    </fieldset>
                    )}
                </li>

                <li className={chat ? undefined : styles.later}>
                    <h2>Ask up to three questions</h2>
                    {!chat && <p className={styles.note}>Things the agent should know from the chat.</p>}
                    {chat && (
                    <fieldset className={styles.setup} disabled={running}>
                        <p className={styles.note}>
                            Ask things the agent should know from the chat. Each is answered twice, with the whole chat and with OpenLoft.
                        </p>
                        {questions.map((q, i) => (
                            <input
                                key={i}
                                className={ui.inputField}
                                aria-label={`Question ${i + 1}`}
                                placeholder={i === 0 ? 'Where do I live now?' : 'Optional'}
                                maxLength={500}
                                value={q}
                                onChange={(e) => setQuestions((all) => all.map((old, n) => (n === i ? e.target.value : old)))}
                            />
                        ))}
                    </fieldset>
                    )}
                </li>

                <li className={chat ? undefined : styles.later}>
                    <h2>Run it</h2>
                    {!chat && <p className={styles.note}>It plays the chat twice: once sending everything, once with OpenLoft.</p>}
            {chat && (
                <div className={styles.run}>
                    {running ? (
                        <>
                            <progress max={count + asked.length} value={done} aria-label="Progress" />
                            <p role="status">
                                {done < count
                                    ? `Playing message ${turns.length + 1} of ${count}`
                                    : done < count + asked.length
                                      ? `Answering question ${answers.length + 1} of ${asked.length}`
                                      : 'Erasing the chat from memory'}
                            </p>
                            <Button variant="ghost" onClick={() => stop.current?.abort()}>Stop</Button>
                        </>
                    ) : (
                        <>
                            <Button variant="primary" onClick={run} disabled={count === 0}>Run</Button>
                            <p>
                                {count === 0
                                    ? 'Choose which speaker is the user.'
                                    : `Uses about ${runCost(messages, asked).toLocaleString('en-GB')} tokens of your plan or credit. The chat is sent to OpenLoft and its AI model, kept apart from your other memories, and erased from memory when the run ends.`}
                            </p>
                        </>
                    )}
                </div>
            )}

            {error && <MemoryStatePanel tone="error" title="The run stopped" body={error} />}
            {kept && <MemoryStatePanel tone="error" title="The chat is not erased yet" body="OpenLoft did not answer. It will be erased the next time you open this page, after half an hour." />}
                </li>

                <li className={turns.length > 0 ? undefined : styles.later}>
                    <h2>See the results</h2>
                    {turns.length > 0
                        ? <Results turns={turns} answers={answers} messages={turns.length < count ? 0 : messages.length} />
                        : <p className={styles.note}>The tokens each way used, and both answers to each question.</p>}
                </li>
            </ol>
        </div>
    );
}

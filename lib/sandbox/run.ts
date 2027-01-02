import type { Message } from './parse';

/**
 * Replays a chat twice: once the usual way, sending everything said so far
 * with each message, and once with OpenLoft, sending what it recalls and the
 * messages it has not saved yet.
 *
 * OpenLoft saves ten messages at a time. Its AI model reads about 2,500 tokens
 * of instructions with every save, so ten small saves cost far more than one.
 * Until a message is saved it is still sent whole, and nothing is forgotten.
 */

/** Messages in one save. */
export const BATCH = 10;
/** Kept word for word beside the memory, at the least. */
export const RECENT = 6;
/** The memory service takes no longer query. */
const MAX_QUERY = 8_000;
/** OpenLoft's own instructions to the AI, and roughly what it writes for each fact. */
export const INSTRUCTIONS = 2_500;
const PER_FACT = 50;

/** About four letters to a token. Used for both sides. */
export const tokensOf = (text: string) => Math.ceil(text.length / 4);
const sum = (messages: Message[]) => messages.reduce((n, m) => n + tokensOf(m.content), 0);

export interface Measured {
    /** Input tokens to answer this message by sending the whole chat. */
    without: number;
    /** By sending the unsaved messages and the recalled facts. */
    withMemory: number;
    /** Everything OpenLoft's AI model read and wrote to save messages, its instructions included. */
    reading: number;
    /** `reading` is worked out here, because the service did not report it. */
    estimated?: boolean;
    /** This save was too slow, so its messages were still sent whole. */
    missed?: boolean;
}

interface Saved {
    updates_ingested?: number;
    usage?: { input_tokens: number; output_tokens: number } | null;
}

export interface Answer {
    question: string;
    without: { reply: string; tokens: number };
    withMemory: { reply: string; tokens: number };
}

export interface MemoryClient {
    recall(input: { query: string; conversationId: string; agentId: string }): Promise<{ context: string }>;
    remember(input: { messages: Message[]; conversationId: string; agentId: string }): Promise<Saved>;
    chat(input: { message: string; history: Message[]; conversationId: string; agentId: string }): Promise<{ reply: string }>;
    erase(input: { conversationId: string; agentId: string }): Promise<unknown>;
}

export const AGENT_ID = 'sandbox';

/** Every conversation a run writes to, so that all of them can be erased. */
export const conversationsOf = (runId: string, questions: number) => [
    runId,
    ...Array.from({ length: questions }, (_, i) => `${runId}-full-${i}`),
];

/** This many slow saves in a row, and the service is down rather than slow. */
const MAX_MISSED = 3;
const isRetryable = (err: unknown) =>
    (err as { response?: { data?: { retryable?: boolean } } })?.response?.data?.retryable === true;

/** The AI provider turned the request away before reading it, so it cost nothing. Free models do this often. */
const isRateLimited = (err: unknown) => (err as { response?: { status?: number } })?.response?.status === 429;
const PAUSE = 20_000;
/** Resolves early when stopped. */
const pause = (signal: AbortSignal) =>
    new Promise<void>((resolve) => {
        const timer = setTimeout(resolve, PAUSE);
        signal.addEventListener('abort', () => (clearTimeout(timer), resolve()), { once: true });
    });
/** Asks again after a pause while the provider says "too many requests", up to three times. */
async function patiently<T>(signal: AbortSignal, ask: () => Promise<T>, isWorthIt = isRateLimited): Promise<T> {
    for (let left = 3; ; left--) {
        try {
            return await ask();
        } catch (err) {
            if (!isWorthIt(err) || left === 0 || signal.aborted) throw err;
            await pause(signal);
            if (signal.aborted) throw err;
        }
    }
}

/** Told as one message: the service saves facts only from the last one it is given. */
const transcript = (messages: Message[]) =>
    messages.map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`).join('\n');

/** The service reads only the last 100 messages of history, and drops the rest without a word. */
const MAX_HISTORY = 100;
/** The whole chat in no more than that, with the earliest messages put together in pairs. */
export function wholeHistory(messages: Message[]): Message[] {
    const pairs = Math.max(0, messages.length - MAX_HISTORY);
    return [
        ...Array.from({ length: pairs }, (_, i): Message => ({ role: 'user', content: transcript(messages.slice(2 * i, 2 * i + 2)) })),
        ...messages.slice(2 * pairs),
    ];
}

/** How many messages are saved in all. The rest are few enough to send whole. */
const savedCount = (length: number, questions: number) => {
    const full = Math.floor(length / BATCH) * BATCH;
    return full === length && questions === 0 ? Math.max(0, full - BATCH) : full;
};

/** Tokens a run is billed for, before the replies. */
export function runCost(messages: Message[], questions: string[]): number {
    const saved = savedCount(messages.length, questions.length);
    const reading = sum(messages.slice(0, saved)) + (saved / BATCH) * (INSTRUCTIONS + 4 * PER_FACT);
    const each = sum(messages) + sum(messages.slice(Math.min(saved, messages.length - RECENT))) + 2 * INSTRUCTIONS;
    return reading + questions.reduce((n, q) => n + each + 2 * tokensOf(q), 0);
}

export async function eraseRun(client: MemoryClient, runId: string, questions: number): Promise<void> {
    for (const conversationId of conversationsOf(runId, questions)) await client.erase({ conversationId, agentId: AGENT_ID });
}

interface Options {
    runId: string;
    messages: Message[];
    questions: string[];
    client: MemoryClient;
    signal: AbortSignal;
    onMeasured: (turn: Measured) => void;
    onAnswer: (answer: Answer) => void;
}

/** Resolves early when stopped. Erasing is up to the caller. */
export async function runSandbox({ runId, messages, questions, client, signal, onMeasured, onAnswer }: Options): Promise<void> {
    const scope = { conversationId: runId, agentId: AGENT_ID };
    const recall = async (query: string) => tokensOf((await client.recall({ query: query.slice(0, MAX_QUERY), ...scope })).context);
    const toSave = savedCount(messages.length, questions.length);

    let saved = 0;
    let missed = 0;
    let size = BATCH;
    /** What is sent word for word up to message `end`: all that is not saved, and a few before it. */
    const unsaved = (end: number) => messages.slice(Math.max(0, Math.min(saved, end - RECENT)), end);

    for (let from = 0; from < messages.length; from += BATCH) {
        if (signal.aborted) return;
        const to = Math.min(from + BATCH, messages.length);
        const asked = messages.slice(from, to).flatMap((m, n) => (m.role === 'user' ? [from + n] : []));
        /* Nothing is saved between these, so they can be looked up together. */
        const turns = await Promise.all(asked.map(async (i): Promise<Measured> => {
            const recalled = await recall(messages[i].content);
            return { without: sum(messages.slice(0, i + 1)), withMemory: recalled + sum(unsaved(i + 1)), reading: 0 };
        }));
        const last = turns.pop();
        turns.forEach(onMeasured);
        if (!last) continue;
        if (to > toSave) {
            onMeasured(last);
            continue;
        }

        /* Oldest first, and never more than one save can hold, also when an earlier one failed. */
        const read: Measured = { ...last };
        while (saved < to) {
            if (signal.aborted) return;
            const end = Math.min(saved + size, to);
            const text = transcript(messages.slice(saved, end));
            try {
                const { usage, updates_ingested: facts = 0 } = await patiently(signal, () =>
                    client.remember({ messages: [{ role: 'user', content: text }], ...scope }));
                saved = end;
                missed = 0;
                /* Small saves cost the most, so go back to full ones as soon as they work. */
                size = Math.min(BATCH, size * 2);
                if (usage) read.reading += usage.input_tokens + usage.output_tokens;
                else {
                    read.reading += INSTRUCTIONS + tokensOf(text) + PER_FACT * facts;
                    read.estimated = true;
                }
            } catch (err) {
                if (signal.aborted) return;
                /* One slow save must not throw away the run. Its messages are sent whole until a smaller one works. */
                if (!isRetryable(err) || ++missed === MAX_MISSED) throw err;
                size = Math.ceil(size / 2);
                read.reading += INSTRUCTIONS + tokensOf(text);
                read.estimated = true;
                read.missed = true;
                break;
            }
        }
        onMeasured(read);
    }

    /* By now the whole chat has played, so one slow answer must not end the run. */
    const answer = (input: Parameters<MemoryClient['chat']>[0]) =>
        patiently(signal, () => client.chat(input), (err) => isRateLimited(err) || isRetryable(err));

    const recent = unsaved(messages.length);
    for (const [i, question] of questions.entries()) {
        if (signal.aborted) return;
        const recalled = await recall(question);
        const [full, short] = await Promise.all([
            /* A conversation of its own, with no memory to help it. */
            answer({ message: question, history: wholeHistory(messages), conversationId: `${runId}-full-${i}`, agentId: AGENT_ID }),
            answer({ message: question, history: recent, ...scope }),
        ]);
        onAnswer({
            question,
            without: { reply: full.reply, tokens: sum(messages) + tokensOf(question) },
            withMemory: { reply: short.reply, tokens: recalled + sum(recent) + tokensOf(question) },
        });
    }
}

export interface Totals {
    without: number;
    withMemory: number;
    reading: number;
    /** Share of tokens saved, after everything OpenLoft used. Negative when it cost more. */
    saved: number;
}

export function totalsOf(turns: Measured[]): Totals {
    const add = (key: 'without' | 'withMemory' | 'reading') => turns.reduce((n, t) => n + t[key], 0);
    const without = add('without');
    const withMemory = add('withMemory');
    const reading = add('reading');
    return { without, withMemory, reading, saved: without === 0 ? 0 : 1 - (withMemory + reading) / without };
}

/** No chat is worth guessing about beyond this. */
const FURTHEST = 2_000;

/**
 * Where OpenLoft would start to cost less if the chat went on like this, in
 * messages. Null when it already does, or when that is too early or too far off to say.
 *
 * Sending the whole chat costs more with every message. What OpenLoft sends
 * stays about the same, so the last few turns stand for the ones to come.
 */
export function paysOffAt(turns: Measured[], messages: number): number | null {
    const { without, withMemory, reading } = totalsOf(turns);
    let behind = withMemory + reading - without;
    if (behind <= 0 || !messages || turns.length < BATCH) return null;
    const perTurn = messages / turns.length;
    const growth = turns[turns.length - 1].without / turns.length;
    const late = turns.slice(-BATCH);
    const sent = late.reduce((n, t) => n + t.withMemory, 0) / late.length;
    const saving = reading / turns.length;
    for (let turn = turns.length + 1; turn * perTurn <= FURTHEST; turn++) {
        behind += sent + saving - growth * turn;
        if (behind <= 0) return Math.ceil((turn * perTurn) / 10) * 10;
    }
    return null;
}

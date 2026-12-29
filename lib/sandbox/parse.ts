/**
 * Turns whatever someone brings into chats: exports from ChatGPT, Claude and
 * most tools, OpenAI or ShareGPT training files, JSON Lines, spreadsheets, and
 * pasted text. It runs in the browser, so nothing is sent while they look.
 */

export type Role = 'user' | 'assistant' | 'skip';

export interface Turn {
    speaker: string;
    content: string;
}

export interface Chat {
    title: string;
    turns: Turn[];
}

export interface Message {
    role: 'user' | 'assistant';
    content: string;
}

type Row = Record<string, unknown>;
const isRow = (v: unknown): v is Row => typeof v === 'object' && v !== null && !Array.isArray(v);

const USER = /^(?:user|human|customer|client|person|me|you|prompter|visitor|student|patient|caller|question|prompt|q)$/i;
const ASSISTANT = /^(?:assistant|ai|bot|chatbot|gpt|chatgpt|claude|gemini|model|agent|support|advisor|answer|response|completion|a)$/i;
const SKIP = /^(?:system|developer|tool|tools|function|observation|ipython)$/i;

const SPEAKER_KEYS = ['role', 'sender', 'from', 'speaker', 'author', 'name', 'participant', 'user_type', 'type'];
const TEXT_KEYS = ['content', 'text', 'value', 'message', 'body', 'utterance', 'msg', 'parts'];
const ASKED_KEYS = ['prompt', 'question', 'input', 'instruction', 'query', 'user', 'user_message'];
const ANSWERED_KEYS = ['completion', 'answer', 'output', 'response', 'assistant', 'reply', 'assistant_message'];
const CHAT_KEY = /^(?:conversation|thread|session|chat|dialogue|dialog|ticket)[ _-]?(?:id|uuid|number)?$/i;

/** The words in a message, however deep the export put them. */
function textOf(value: unknown): string {
    if (typeof value === 'string') return value.trim();
    if (Array.isArray(value)) return value.map(textOf).filter(Boolean).join('\n');
    if (!isRow(value)) return '';
    return textOf(value.text ?? value.parts ?? value.content ?? value.value);
}

const lookup = (row: Row, keys: string[]) => {
    const names = Object.keys(row);
    for (const key of keys) {
        const name = names.find((n) => n.trim().toLowerCase().replace(/[ -]/g, '_') === key);
        if (name !== undefined && row[name] !== null && row[name] !== '') return row[name];
    }
    return undefined;
};

/** One row is one message, or a question with its answer. */
function readRow(row: Row): Turn[] {
    const inner = isRow(row.message) ? { ...row, ...row.message } : row;
    const who = lookup(inner, SPEAKER_KEYS);
    const speaker = isRow(who) ? String(who.role ?? who.name ?? '') : typeof who === 'string' ? who.trim() : '';
    const said = textOf(lookup(inner, TEXT_KEYS));
    if (speaker && said) return [{ speaker, content: said }];

    const asked = textOf(lookup(inner, ASKED_KEYS));
    const answered = textOf(lookup(inner, ANSWERED_KEYS));
    if (asked && answered) {
        return [
            { speaker: 'user', content: asked },
            { speaker: 'assistant', content: answered },
        ];
    }
    return [];
}

/** Columns we do not know by name: the longest text is the message, a repeating short one the speaker. */
function guessColumns(rows: Row[]): Turn[] {
    const sample = rows.slice(0, 200);
    const columns = Object.keys(sample[0] ?? {}).map((key) => {
        const values = sample.map((r) => (typeof r[key] === 'string' ? (r[key] as string).trim() : '')).filter(Boolean);
        return {
            key,
            filled: values.length / sample.length,
            length: values.reduce((sum, v) => sum + v.length, 0) / (values.length || 1),
            kinds: new Set(values).size,
        };
    });
    const text = columns.filter((c) => c.filled >= 0.5 && c.length > 8).sort((a, b) => b.length - a.length)[0];
    if (!text) return [];
    const speaker = columns.find(
        (c) => c !== text && c.filled > 0.9 && c.length < 30 && c.kinds >= 2 && c.kinds <= Math.min(6, sample.length / 2),
    );
    return rows
        .map((r) => ({ speaker: speaker ? String(r[speaker.key]).trim() : 'user', content: textOf(r[text.key]) }))
        .filter((t) => t.content);
}

/** Rows into chats, split where a column says which chat they belong to. */
function fromRows(rows: Row[], title: string): Chat[] {
    const chatKey = Object.keys(rows[0] ?? {}).find((key) => CHAT_KEY.test(key.trim()) && !isRow(rows[0][key]) && !Array.isArray(rows[0][key]));
    const groups = new Map<string, Row[]>();
    for (const row of rows) {
        const id = chatKey ? String(row[chatKey]) : '';
        groups.set(id, [...(groups.get(id) ?? []), row]);
    }
    return [...groups].map(([id, group]) => {
        const known = group.flatMap(readRow);
        return { title: id ? `${title} ${id}` : title, turns: known.length >= group.length / 2 ? known : guessColumns(group) };
    });
}

/** ChatGPT keeps every edit as a tree. Follow the branch they ended on. */
function fromTree(mapping: Row, current: unknown): Turn[] {
    let id = typeof current === 'string' ? current : undefined;
    if (!id) id = Object.keys(mapping).find((k) => isRow(mapping[k]) && !(mapping[k] as { children?: unknown[] }).children?.length);
    const turns: Turn[] = [];
    const seen = new Set<string>();
    while (id && isRow(mapping[id]) && !seen.has(id)) {
        seen.add(id);
        const node = mapping[id] as Row;
        if (isRow(node.message)) turns.unshift(...readRow(node.message));
        id = typeof node.parent === 'string' ? node.parent : undefined;
    }
    return turns;
}

function fromJson(value: unknown, title: string, depth = 0): Chat[] {
    if (depth > 6) return [];
    if (Array.isArray(value)) {
        const rows = value.filter(isRow);
        if (rows.length === 0) return value.flatMap((v) => fromJson(v, title, depth + 1));
        const nested = rows.flatMap((row) => fromJson(row, title, depth + 1));
        if (nested.length > 0) return nested;
        return fromRows(rows, title);
    }
    if (!isRow(value)) return [];
    const name = [value.title, value.name].find((v): v is string => typeof v === 'string' && v.trim() !== '') ?? title;
    if (isRow(value.mapping)) return [{ title: name, turns: fromTree(value.mapping, value.current_node) }];
    return Object.entries(value).flatMap(([key, v]) =>
        /* The parts of one message are not a chat. */
        (Array.isArray(v) && v.some(isRow) && !TEXT_KEYS.includes(key)) || (depth === 0 && isRow(v)) ? fromJson(v, name, depth + 1) : [],
    );
}

function fromJsonLines(text: string): Chat[] | null {
    const lines = text.split(/\r?\n/).filter((l) => l.trim());
    if (lines.length < 2 || !lines[0].trim().startsWith('{')) return null;
    const rows: Row[] = [];
    for (const line of lines) {
        try {
            const row: unknown = JSON.parse(line);
            if (isRow(row)) rows.push(row);
        } catch {
            /* One broken line does not spoil a log. */
        }
    }
    return rows.length > lines.length / 2 ? fromJson(rows, 'Chat') : null;
}

export function parseCsv(text: string, delimiter: string): string[][] {
    const rows: string[][] = [];
    let row: string[] = [];
    let cell = '';
    let quoted = false;
    for (let i = 0; i < text.length; i++) {
        const c = text[i];
        if (quoted) {
            if (c !== '"') cell += c;
            else if (text[i + 1] === '"') cell += text[++i];
            else quoted = false;
        } else if (c === '"' && cell === '') quoted = true;
        else if (c === delimiter) {
            row.push(cell);
            cell = '';
        } else if (c === '\n' || c === '\r') {
            if (c === '\r' && text[i + 1] === '\n') i++;
            rows.push([...row, cell]);
            row = [];
            cell = '';
        } else cell += c;
    }
    if (cell || row.length) rows.push([...row, cell]);
    return rows.filter((r) => r.some((v) => v.trim()));
}

function fromTable(text: string): Chat[] | null {
    const header = text.slice(0, text.search(/[\r\n]/));
    const delimiter = [',', '\t', ';'].sort((a, b) => header.split(b).length - header.split(a).length)[0];
    const [names, ...lines] = parseCsv(text, delimiter);
    if (!names || names.length < 2 || lines.length < 2) return null;
    /* Prose has commas too. A table has the same number of columns all the way down. */
    if (names.some((n) => n.trim().length > 40) || lines.filter((l) => l.length === names.length).length < lines.length * 0.8) return null;
    const rows = lines.map((line) => Object.fromEntries(names.map((name, i) => [name.trim(), line[i] ?? ''])));
    return fromRows(rows, 'Chat');
}

/** `Ada: hello`, with or without WhatsApp's date in front, or Markdown's stars. */
const LINE = /^\s*(?:\[?\d{1,4}[/.-]\d{1,2}[/.-]\d{1,4},?\s+\d{1,2}:\d{2}(?::\d{2})?(?:\s?[ap]m)?\]?\s*(?:-\s*)?)?[*_#>\s]*([\p{L}\p{N}][\p{L}\p{N} .'_-]{0,29}?)[*_\s]*:[*_]*(?:\s+(.*))?$/iu;

function fromText(text: string): Chat[] {
    const lines = text.split(/\r?\n/).map((line) => ({ line, match: LINE.exec(line) }));
    const count = new Map<string, number>();
    for (const { match } of lines) if (match) count.set(match[1], (count.get(match[1]) ?? 0) + 1);
    /* "Note: …" inside a message is not a person. */
    const speaks = (name: string) => USER.test(name) || ASSISTANT.test(name) || SKIP.test(name) || (count.get(name) ?? 0) >= 2;

    const turns: Turn[] = [];
    for (const { line, match } of lines) {
        if (match && speaks(match[1])) turns.push({ speaker: match[1], content: match[2] ?? '' });
        else if (turns.length > 0) turns[turns.length - 1].content += `\n${line}`;
    }
    return [{ title: 'Chat', turns: turns.map((t) => ({ ...t, content: t.content.trim() })).filter((t) => t.content) }];
}

/** The chats found, longest first. Empty when there are none. */
export function parseChats(raw: string): Chat[] {
    const text = raw.replace(/^\uFEFF/, '').trim();
    if (!text) return [];
    let chats: Chat[] | null = null;
    if (/^[[{]/.test(text)) {
        try {
            chats = fromJson(JSON.parse(text), 'Chat');
        } catch {
            chats = fromJsonLines(text);
        }
    }
    /* WhatsApp puts a comma in every date, which looks like a table. */
    const lines = text.split(/\r?\n/).filter((l) => l.trim());
    const spoken = lines.filter((l) => LINE.test(l)).length > lines.length / 2;
    chats ??= (spoken ? null : fromTable(text)) ?? fromText(text);
    return chats.filter((c) => c.turns.length >= 2).sort((a, b) => b.turns.length - a.turns.length);
}

/** Who is the person and who is the agent. A name we do not know is a person if nobody else is. */
export function guessRoles(chat: Chat): Record<string, Role> {
    const roles: Record<string, Role> = {};
    const unknown: string[] = [];
    for (const { speaker } of chat.turns) {
        if (speaker in roles || unknown.includes(speaker)) continue;
        if (USER.test(speaker)) roles[speaker] = 'user';
        else if (ASSISTANT.test(speaker)) roles[speaker] = 'assistant';
        else if (SKIP.test(speaker)) roles[speaker] = 'skip';
        else unknown.push(speaker);
    }
    for (const name of unknown) roles[name] = Object.values(roles).includes('user') ? 'assistant' : 'user';
    return roles;
}

/** What one run may cost. The server also takes at most 100 messages of history. */
export const MAX_MESSAGES = 100;
const MAX_CHARS = 200_000;
const MAX_MESSAGE_CHARS = 30_000;

/** The messages a run uses, from the start of the chat. */
export function toMessages(chat: Chat, roles: Record<string, Role>): { messages: Message[]; total: number } {
    const all = chat.turns.flatMap(({ speaker, content }): Message[] => {
        const role = roles[speaker];
        return role === 'user' || role === 'assistant' ? [{ role, content: content.slice(0, MAX_MESSAGE_CHARS) }] : [];
    });
    let chars = 0;
    const messages = all.slice(0, MAX_MESSAGES).filter((m) => (chars += m.content.length) <= MAX_CHARS);
    return { messages, total: all.length };
}

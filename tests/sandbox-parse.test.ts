import { describe, expect, it, vi } from 'vitest';
import { DATA_FORMATS } from '@/lib/sandbox/formats';
import { guessRoles, parseChats, toMessages } from '@/lib/sandbox/parse';
import type { Message } from '@/lib/sandbox/parse';
import { INSTRUCTIONS, paysOffAt, runSandbox, totalsOf, wholeHistory, type Measured, type MemoryClient } from '@/lib/sandbox/run';

/* People bring whatever they have. Each case is a real export's shape. */

const messagesOf = (raw: string) => {
    const [chat] = parseChats(raw);
    return chat ? toMessages(chat, guessRoles(chat)).messages : [];
};
const HELLO = [
    { role: 'user', content: 'My name is Ada' },
    { role: 'assistant', content: 'Hello Ada' },
];
const json = (value: unknown) => JSON.stringify(value);

describe('reads', () => {
    it.each(DATA_FORMATS)('the $name layout we show people', ({ name, example }) => {
        const chats = parseChats(example);
        expect(chats).toHaveLength(name === 'Text' ? 1 : 2);
        expect(messagesOf(example).slice(0, 2)).toEqual([
            { role: 'user', content: 'My name is Ada, and I live in Bristol.' },
            { role: 'assistant', content: 'Hello Ada. How can I help?' },
        ]);
    });

    it.each<[string, string]>([
        ['OpenAI messages', json(HELLO)],
        ['a request body', json({ model: 'm', messages: [{ role: 'system', content: 'Be kind' }, ...HELLO] })],
        ['content parts', json(HELLO.map((m) => ({ role: m.role, content: [{ type: 'text', text: m.content }] })))],
        ['ShareGPT', json([{ id: 'a', conversations: [{ from: 'human', value: 'My name is Ada' }, { from: 'gpt', value: 'Hello Ada' }] }])],
        ['a Claude export', json([{ name: 'Hi', chat_messages: [{ sender: 'human', text: 'My name is Ada', content: [{ type: 'text', text: 'My name is Ada' }] }, { sender: 'assistant', text: 'Hello Ada' }] }])],
        ['JSON Lines, one message each', HELLO.map(json).join('\n')],
        ['JSON Lines, one chat each', [{ messages: HELLO }, { messages: HELLO.slice(0, 1) }].map(json).join('\n')],
        ['questions with answers', json([{ prompt: 'My name is Ada', completion: 'Hello Ada' }])],
        ['a spreadsheet', 'Role,Content\nuser,My name is Ada\nassistant,Hello Ada\n'],
        ['a spreadsheet with other names', 'when;who;what they wrote\n1;visitor;My name is Ada\n2;bot;Hello Ada\n3;visitor;\n4;bot;\n'],
        ['pasted text', 'User: My name is Ada\nAssistant: Hello Ada'],
        ['Markdown', '**User:** My name is Ada\n\n**Assistant:** Hello Ada'],
        ['WhatsApp', '25/12/2026, 10:01 - Ada: My name is Ada\n25/12/2026, 10:02 - Shop: Hello Ada\n25/12/2026, 10:03 - Ada: \n25/12/2026, 10:04 - Shop: '],
    ])('%s', (_, raw) => {
        expect(messagesOf(raw)).toEqual(HELLO);
    });

    it('a ChatGPT export, along the branch they ended on', () => {
        const node = (parent: string | null, role?: string, text?: string) => ({
            parent,
            message: role ? { author: { role }, content: { content_type: 'text', parts: [text] } } : null,
        });
        const mapping = { root: node(null), a: node('root', 'user', 'My name is Ada'), old: node('a', 'assistant', 'Edited away'), b: node('a', 'assistant', 'Hello Ada') };
        const raw = json([{ title: 'Names', mapping, current_node: 'b' }]);
        expect(parseChats(raw)[0].title).toBe('Names');
        expect(messagesOf(raw)).toEqual(HELLO);
    });

    it('commas, quotes and new lines inside a spreadsheet cell', () => {
        expect(messagesOf('role,text\nuser,"Hi, I said ""yes""\nand left"\nassistant,ok')[0].content).toBe('Hi, I said "yes"\nand left');
    });

    it('a colon inside a message as part of it', () => {
        const [first, second] = messagesOf('User: Here it is\nNote: keep this\nAssistant: ok');
        expect(first.content).toBe('Here it is\nNote: keep this');
        expect(second.content).toBe('ok');
    });

    it('several chats in one table, longest first', () => {
        const chats = parseChats('conversation_id,role,content\n1,user,a\n1,assistant,b\n2,user,c\n2,assistant,d\n2,user,e');
        expect(chats.map((c) => [c.title, c.turns.length])).toEqual([['Chat 2', 3], ['Chat 1', 2]]);
    });

    it.each(['', 'hello', '{"a":1}', '[1,2]', '{broken', 'Dear team, we met, we talked, we left.\nAll was well, mostly, I think.'])(
        'nothing in %j',
        (raw) => expect(parseChats(raw)).toEqual([]),
    );
});

it('uses the first 200 messages of a long chat, and says how many there were', () => {
    const chat = { title: '', turns: Array.from({ length: 280 }, (_, i) => ({ speaker: i % 2 ? 'assistant' : 'user', content: 'x' })) };
    const { messages, total } = toMessages(chat, guessRoles(chat));
    expect([messages.length, total]).toEqual([200, 280]);
});

describe('the comparison', () => {
    /* 40 letters is 10 tokens. */
    const chat = (length: number): Message[] =>
        Array.from({ length }, (_, i) => ({ role: i % 2 ? 'assistant' : 'user', content: String(i).padEnd(40, '.') }));
    const service = (over: Partial<MemoryClient> = {}) => {
        const saves: string[] = [];
        const chats: { history: Message[]; conversationId: string }[] = [];
        const client: MemoryClient = {
            recall: async () => ({ context: saves.length ? 'x'.repeat(80) : '' }),
            remember: async ({ messages }) => {
                saves.push(messages[0].content);
                return { updates_ingested: 2 };
            },
            chat: async (input) => {
                chats.push(input);
                return { reply: 'Ada' };
            },
            erase: async () => {},
            ...over,
        };
        return { client, saves, chats };
    };
    const run = async (client: MemoryClient, messages: Message[], questions: string[] = [], control = new AbortController(), stopAt = Infinity) => {
        const turns: Measured[] = [];
        await runSandbox({
            runId: 'r', messages, questions, client, signal: control.signal, onAnswer: () => {},
            onMeasured: (t) => {
                turns.push(t);
                if (turns.length === stopAt) control.abort();
            },
        });
        return turns;
    };

    it('saves ten messages at a time, all of them, and sends the rest whole', async () => {
        const { client, saves, chats } = service();
        const turns = await run(client, chat(26), ['Who?']);
        expect(turns).toHaveLength(13);
        expect(saves).toHaveLength(2);
        expect(saves[0].split('\n')).toHaveLength(10);
        expect(saves[1]).toMatch(/^User: 10\./);
        /* Message 10 is the first after a save: it, the five before it, and the recalled facts. */
        expect(turns[5]).toMatchObject({ without: 110, withMemory: 20 + 60 });
        /* The question gets what is not saved, and the usual way gets everything. */
        expect(chats.map((c) => c.history.length)).toEqual([26, 6]);
    });

    it('counts OpenLoft’s own instructions in every save', async () => {
        const turns = await run(service().client, chat(26));
        expect(turns.filter((t) => t.reading > 0)).toHaveLength(2);
        expect(turns[4].reading).toBeGreaterThan(INSTRUCTIONS + 100);
        expect(turns[4].estimated).toBe(true);
    });

    it('uses the count from the AI model when the service reports one', async () => {
        const { client } = service({ remember: async () => ({ usage: { input_tokens: 2800, output_tokens: 210 } }) });
        expect((await run(client, chat(12)))[4]).toMatchObject({ reading: 3010 });
        expect((await run(client, chat(12)))[4].estimated).toBeUndefined();
    });

    it('does not save what nothing will ask about', async () => {
        const { client, saves } = service();
        await run(client, chat(10));
        expect(saves).toHaveLength(0);
        await run(client, chat(10), ['Who?']);
        expect(saves).toHaveLength(1);
    });

    it('says so when a short chat costs more, and from where it would not', async () => {
        const turns = await run(service().client, chat(40));
        expect(totalsOf(turns).saved).toBeLessThan(0);
        const at = paysOffAt(turns, 40)!;
        const longer = async (length: number) => totalsOf(await run(service().client, chat(length))).saved;
        expect(at).toBeGreaterThan(40);
        expect(await longer(at - 40)).toBeLessThan(0);
        expect(await longer(at + 40)).toBeGreaterThan(0);
        expect(paysOffAt(await run(service().client, chat(at + 40)), at + 40)).toBeNull();
    });

    it('sends a slow save’s messages whole and saves them in smaller parts, and gives up when the service is down', async () => {
        const slow = { response: { data: { retryable: true } } };
        let calls = 0;
        const sent: string[] = [];
        const { client } = service({
            remember: async ({ messages }) => {
                if (++calls === 1) throw slow;
                sent.push(messages[0].content);
                return {};
            },
        });
        const turns = await run(client, chat(24));
        expect(turns[4].missed).toBe(true);
        expect(turns[5].withMemory).toBe(110);
        expect(sent.map((text) => text.split('\n').length)).toEqual([5, 10, 5]);
        await expect(run(service({ remember: async () => { throw slow; } }).client, chat(60))).rejects.toBe(slow);
    });

    it('sends a very long chat in full, in no more messages than the service reads', () => {
        const long = chat(180);
        const history = wholeHistory(long);
        expect(history).toHaveLength(100);
        const text = history.map((m) => m.content).join('\n');
        for (const m of long) expect(text).toContain(m.content);
        expect(history.at(-1)).toEqual(long.at(-1));
        expect(wholeHistory(chat(30))).toEqual(chat(30));
    });

    it('waits and asks again when the AI provider is busy, and counts nothing for it', async () => {
        vi.useFakeTimers();
        try {
            const usage = { input_tokens: 2800, output_tokens: 200 };
            const remember = vi.fn().mockRejectedValueOnce({ response: { status: 429 } }).mockResolvedValue({ usage });
            const running = run(service({ remember }).client, chat(12));
            await vi.runAllTimersAsync();
            const turns = await running;
            expect(remember).toHaveBeenCalledTimes(2);
            expect(turns[4]).toMatchObject({ reading: 3000 });
            expect(turns[4].missed).toBeUndefined();
        } finally {
            vi.useRealTimers();
        }
    });

    it('asks a question again when the answer was too slow', async () => {
        vi.useFakeTimers();
        try {
            const reply = vi.fn().mockRejectedValueOnce({ response: { data: { retryable: true } } }).mockResolvedValue({ reply: 'Ada' });
            const onAnswer = vi.fn();
            const running = runSandbox({
                runId: 'r', messages: chat(12), questions: ['Who?'], client: service({ chat: reply }).client,
                signal: new AbortController().signal, onMeasured: () => {}, onAnswer,
            });
            await vi.runAllTimersAsync();
            await running;
            expect(reply).toHaveBeenCalledTimes(3);
            expect(onAnswer).toHaveBeenCalledOnce();
        } finally {
            vi.useRealTimers();
        }
    });

    it('stops when asked', async () => {
        const { client, chats } = service();
        await run(client, chat(26), ['Who?'], new AbortController(), 5);
        expect(chats).toHaveLength(0);
    });
});

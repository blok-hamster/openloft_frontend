import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const api = vi.hoisted(() => ({ recallMemory: vi.fn(), rememberMemory: vi.fn(), chatMemory: vi.fn(), eraseConversation: vi.fn() }));
vi.mock('@/lib/api', async (original) => ({ ...(await original<object>()), ...api }));

import SandboxPage from '@/app/memory/sandbox/page';
import { guessRoles, parseChats, toMessages } from '@/lib/sandbox/parse';
import { TEMPLATES } from '@/lib/sandbox/templates';

const LEFT = 'openloft_sandbox_runs';
const stored = new Map<string, string>();
vi.stubGlobal('localStorage', {
    getItem: (k: string) => stored.get(k) ?? null,
    setItem: (k: string, v: string) => void stored.set(k, v),
    removeItem: (k: string) => void stored.delete(k),
});
const left = () => Object.keys(JSON.parse(stored.get(LEFT) ?? '{}'));

beforeEach(() => {
    vi.resetAllMocks();
    stored.clear();
    api.recallMemory.mockResolvedValue({ context: 'Lives in Bristol' });
    api.rememberMemory.mockResolvedValue({});
    api.chatMemory.mockResolvedValue({ reply: 'Bristol' });
    api.eraseConversation.mockResolvedValue(undefined);
});

describe('the Sandbox', () => {
    it('is a tab of the Playground', () => {
        render(<SandboxPage />);
        const tabs = within(screen.getByRole('navigation', { name: 'Playground' }));
        expect(tabs.getByRole('link', { name: 'Sandbox' })).toHaveAttribute('aria-current', 'page');
        expect(tabs.getByRole('link', { name: 'Chat' })).toHaveAttribute('href', '/memory/playground');
    });

    const start = async () => {
        const user = userEvent.setup();
        render(<SandboxPage />);
        await user.selectOptions(screen.getByLabelText('Try a template'), 'Customer support: an order, a gift, and an address that changes (132 messages)');
        /* Every step is there from the start. */
        expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
            'Add a chat', 'Check who is speaking', 'Ask up to three questions', 'Run it', 'See the results',
        ]);
        /* Looking at a chat sends nothing. */
        expect(api.rememberMemory).not.toHaveBeenCalled();
        await user.click(screen.getByRole('button', { name: 'Run' }));
        return user;
    };

    it('replays an example, shows both answers, and erases every conversation it wrote', async () => {
        await start();
        expect(await screen.findByText(/fewer tokens with OpenLoft/)).toBeInTheDocument();
        await waitFor(() => expect(screen.getAllByText('Bristol')).toHaveLength(6));
        await waitFor(() => expect(left()).toEqual([]));
        const written = new Set([...api.rememberMemory.mock.calls, ...api.chatMemory.mock.calls].map(([c]) => c.conversationId));
        const erased = api.eraseConversation.mock.calls.map(([c]) => c.conversationId);
        expect(written.size).toBe(4);
        for (const id of written) expect(erased).toContain(id);
        /* The rest of someone's memory is another scope. */
        for (const [call] of api.rememberMemory.mock.calls) expect(call.agentId).toBe('sandbox');
    });

    it('wins on the long template, with every token counted', async () => {
        const user = userEvent.setup();
        render(<SandboxPage />);
        await user.selectOptions(screen.getByLabelText('Try a template'), 'Home planner: a kitchen over many weeks, with a budget and dates that move (200 messages)');
        /* As much as it recalled late in a real run: about 1,500 tokens. */
        api.recallMemory.mockResolvedValue({ context: 'x'.repeat(6_000) });
        await user.click(screen.getByRole('button', { name: 'Run' }));
        expect(await screen.findByText(/fewer tokens with OpenLoft/)).toBeInTheDocument();
    });

    it('keeps what it measured and still erases when the service fails', async () => {
        api.rememberMemory.mockResolvedValueOnce({}).mockRejectedValue({ response: { status: 402, data: { error: 'Out of credits' } } });
        await start();
        expect(await screen.findByText('Out of credits')).toBeInTheDocument();
        expect(screen.getByLabelText('Results')).toBeInTheDocument();
        await waitFor(() => expect(left()).toEqual([]));
    });

    it('says when a chat is not erased, and erases it on a later visit', async () => {
        api.eraseConversation.mockRejectedValue(new Error('down'));
        await start();
        expect(await screen.findByText('The chat is not erased yet')).toBeInTheDocument();
        const [run] = left();
        stored.set(LEFT, JSON.stringify({ [run]: Date.now() - 3_600_000 }));
        api.eraseConversation.mockResolvedValue(undefined);
        render(<SandboxPage />);
        await waitFor(() => expect(left()).toEqual([]));
    });

    it('says where a short chat of their own would start to pay off', async () => {
        const user = userEvent.setup();
        render(<SandboxPage />);
        await user.click(screen.getByLabelText('Chat'));
        await user.paste(Array.from({ length: 15 }, (_, i) => `User: ${'question '.repeat(8)}${i}\nAgent: ${'answer '.repeat(40)}${i}`).join('\n'));
        await user.click(screen.getByRole('button', { name: 'Run' }));
        expect(await screen.findByText(/where OpenLoft starts to use less/)).toBeInTheDocument();
    });

    it('lets them correct who is who', async () => {
        const user = userEvent.setup();
        render(<SandboxPage />);
        await user.click(screen.getByLabelText('Chat'));
        await user.paste('Kim: hello\nLee: hi there\nKim: how are you\nLee: well');
        await user.selectOptions(screen.getByLabelText('Kim is'), 'the agent');
        await user.selectOptions(screen.getByLabelText('Lee is'), 'the user');
        expect(screen.getByLabelText('First messages')).toHaveTextContent('Agent hello');
    });

    it('explains a text with no chat in it', async () => {
        const user = userEvent.setup();
        render(<SandboxPage />);
        await user.click(screen.getByLabelText('Chat'));
        await user.paste('just some words');
        expect(screen.getByText('No chat found')).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Run' })).toBeNull();
    });

    it.each(TEMPLATES)('$name is read whole, with the right speakers', ({ chat, questions }) => {
        const [read, ...others] = parseChats(chat);
        const { messages, total } = toMessages(read, guessRoles(read));
        expect(others).toHaveLength(0);
        expect(total).toBe(chat.split('\n').length);
        expect(messages).toHaveLength(total);
        messages.forEach((m, i) => expect(m.role).toBe(i % 2 ? 'assistant' : 'user'));
        expect(questions).toHaveLength(3);
        /* Shorter than this, OpenLoft uses more tokens than it saves. */
        expect(total).toBeGreaterThanOrEqual(100);
    });
});

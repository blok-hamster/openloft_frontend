import { KITCHEN } from './chats/kitchen';
import { SUPPORT } from './chats/support';
import { CODING } from './chats/coding';
import { COACH } from './chats/coach';
import { CALL } from './chats/call';
import { SALES } from './chats/sales';
import { TRAVEL } from './chats/travel';
import { TUTOR } from './chats/tutor';
import { RECRUITER } from './chats/recruiter';

/** Made-up chats, each with facts that change on the way and questions that depend on them. */
export interface Template {
    name: string;
    about: string;
    questions: string[];
    chat: string;
}

export const TEMPLATES: Template[] = [
    {
        name: 'Home planner',
        about: 'A kitchen over many weeks, with a budget and dates that move',
        questions: ['On what date did the old kitchen come out, and on what date do my parents arrive?', 'What is my budget now, and what did we leave out to keep to it?', 'What did we choose for the worktop, the floor and the tiles?'],
        chat: KITCHEN,
    },
    {
        name: 'Customer support',
        about: 'An order, a gift, and an address that changes',
        questions: ['Where do my parcels go, and where do my letters go?', 'How may you contact me, and what for?', 'What did I keep, in which sizes, and what did I send my brother?'],
        chat: SUPPORT,
    },
    {
        name: 'Coding assistant',
        about: 'Decisions on a project, some of them reversed',
        questions: ['Which database, host and payment services are we using now?', 'What naming rule do I follow in the code?', 'When do we launch, and what is still left to do?'],
        chat: CODING,
    },
    {
        name: 'Personal coach',
        about: 'Health, habits and a goal that moves',
        questions: ['What am I training for, and on what date is it?', 'Suggest a dinner that suits me, and say what you left out.', 'Which days do I train on now, and what must I do on the hill?'],
        chat: COACH,
    },
    {
        name: 'Call assistant',
        about: 'A dental clinic answering the phone over some weeks',
        questions: ['When is my next appointment, with whom, and what is it for?', 'What am I allergic to, and which blood pressure tablets do I take now?', 'When may you ring me, and what do I pay each month?'],
        chat: CALL,
    },
    {
        name: 'Sales assistant',
        about: 'A deal where the budget, the size and the buyer change',
        questions: ['How many drivers do we have, at what price each, and what is our monthly budget?', 'Who signs the contract, and on what date?', 'What would stop us from buying?'],
        chat: SALES,
    },
    {
        name: 'Travel planner',
        about: 'A family trip that moves, shrinks and gains a guest',
        questions: ['Where are we going, on which dates, and who is coming?', 'What do you need to know when you book food for us?', 'What is planned for the birthday, and at what times?'],
        chat: TRAVEL,
    },
    {
        name: 'Language tutor',
        about: 'A learner whose goal and weak spots shift',
        questions: ['When do I start my job, and where will I live?', 'Which mistakes do I still need to practise?', 'When are our lessons in Madrid, and what is my next goal?'],
        chat: TUTOR,
    },
    {
        name: 'Recruiter',
        about: 'A candidate whose terms change during hiring',
        questions: ['What salary did I agree to, and when do I start?', 'Which role did I take, and what is my first project?', 'Which days do I work from home, and until what time?'],
        chat: RECRUITER,
    },
];

import { BATCH, paysOffAt, totalsOf, type Answer, type Measured } from '@/lib/sandbox/run';
import TokenChart from './TokenChart';
import styles from './Sandbox.module.css';

const number = (n: number) => n.toLocaleString('en-GB');

/** The first message from which the running total stays below sending the whole chat. */
function paidOffAt(turns: Measured[]): number | null {
    let ahead = 0;
    let since: number | null = null;
    turns.forEach((t, i) => {
        ahead += t.without - t.withMemory - t.reading;
        if (ahead <= 0) since = null;
        else since ??= i + 1;
    });
    return since;
}

/** `messages` is how many the chat has, or 0 until all of them are played: a verdict waits for that. */
export default function Results({ turns, answers, messages }: { turns: Measured[]; answers: Answer[]; messages: number }) {
    const { without, withMemory, reading, saved } = totalsOf(turns);
    const percent = Math.round(Math.abs(saved) * 100);
    const since = paidOffAt(turns);

    const missed = turns.filter((t) => t.missed).length;
    const total = withMemory + reading;
    const later = paysOffAt(turns, messages);
    const estimated = turns.some((t) => t.estimated);

    return (
        <section className={styles.results} aria-label="Results">
            <p className={styles.headline}>
                {messages === 0 ? 'Counting every token as the chat plays' : later ? <><strong>{later}</strong> messages is about where OpenLoft starts to use less</> : percent === 0 ? <><strong>Same</strong> tokens either way</> : <><strong>{percent}%</strong> {saved > 0 ? 'fewer' : 'more'} tokens with OpenLoft</>}
            </p>
            <div className={styles.tableScroll}>
                <table>
                    <thead>
                        <tr><th scope="col">Tokens</th><th scope="col">Whole chat</th><th scope="col">With OpenLoft</th></tr>
                    </thead>
                    <tbody>
                        <tr><th scope="row">Sent to the AI</th><td>{number(without)}</td><td>{number(withMemory)}</td></tr>
                        <tr><th scope="row">Used by OpenLoft to save the chat</th><td>0</td><td>{number(reading)}</td></tr>
                        <tr className={styles.total}><th scope="row">Total</th><td>{number(without)}</td><td>{number(total)}</td></tr>
                    </tbody>
                </table>
            </div>
            {messages > 0 && (
                <p className={styles.sum}>
                    {reading === 0
                        ? `OpenLoft saves ${BATCH} messages at a time, so a chat this short is sent whole.`
                        : since === null
                          ? `At ${messages} messages, OpenLoft used ${percent}% more. ${later ? 'The message where that turns around is an estimate, for a chat that goes on like this one.' : 'It pays off as a chat gets long.'}`
                          : since > 1
                            ? `OpenLoft uses more at first, and less in all from user message ${since} on.`
                            : 'OpenLoft uses less from the first message.'}
                </p>
            )}
            {reading > 0 && (
                <p className={styles.sum}>
                    {estimated
                        ? 'What OpenLoft used is an estimate, with about 2,500 tokens of its own instructions in every save.'
                        : 'What OpenLoft used is the count from its AI model, instructions and answers included.'}
                </p>
            )}
            {messages > 0 && (
                <p className={styles.sum}>
                    This counts tokens, not money. AI providers charge less for text they have just seen, which makes resending a chat cheaper.
                </p>
            )}
            {missed > 0 && (
                <p className={styles.sum} role="status">
{missed} {missed === 1 ? 'save was' : 'saves were'} too slow, so those messages were sent whole for longer.
                </p>
            )}
            {turns.length > 1 && <TokenChart turns={turns} />}
            {answers.length > 0 && (
                <div className={styles.answers}>
                    <h3>Are the answers still right?</h3>
                    {answers.map((a, i) => (
                        <article key={a.question}>
                            <h4>{i + 1}. {a.question}</h4>
                            <div>
                                <section>
                                    <h5>Whole chat <span>{number(a.without.tokens)} tokens</span></h5>
                                    <p>{a.without.reply || 'No answer.'}</p>
                                </section>
                                <section>
                                    <h5>With OpenLoft <span>{number(a.withMemory.tokens)} tokens</span></h5>
                                    <p>{a.withMemory.reply || 'No answer.'}</p>
                                </section>
                            </div>
                        </article>
                    ))}
                </div>
            )}
        </section>
    );
}

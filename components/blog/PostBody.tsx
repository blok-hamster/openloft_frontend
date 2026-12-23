import { Fragment, ReactNode } from 'react';
import { RichMark, RichNode, safeHref, safeImageSrc } from '@/lib/blog';
import styles from './Prose.module.css';

function withMark(mark: RichMark, children: ReactNode): ReactNode {
    switch (mark.type) {
        case 'bold':
            return <strong>{children}</strong>;
        case 'italic':
            return <em>{children}</em>;
        case 'underline':
            return <u>{children}</u>;
        case 'strike':
            return <s>{children}</s>;
        case 'code':
            return <code>{children}</code>;
        case 'link': {
            const href = safeHref(mark.attrs?.href);
            if (!href) return children;
            const external = /^https?:/i.test(href);
            return (
                <a href={href} {...(external ? { target: '_blank', rel: 'noreferrer noopener' } : {})}>
                    {children}
                </a>
            );
        }
        default:
            return children;
    }
}

function render(node: RichNode): ReactNode {
    if (node.type === 'text') {
        return (node.marks ?? []).reduce<ReactNode>((inner, mark) => withMark(mark, inner), node.text);
    }
    const children = node.content?.map((child, i) => <Fragment key={i}>{render(child)}</Fragment>);
    switch (node.type) {
        case 'paragraph':
            return <p>{children}</p>;
        case 'heading':
            return node.attrs?.level === 3 ? <h3>{children}</h3> : <h2>{children}</h2>;
        case 'bulletList':
            return <ul>{children}</ul>;
        case 'orderedList':
            return <ol start={Number(node.attrs?.start) || 1}>{children}</ol>;
        case 'listItem':
            return <li>{children}</li>;
        case 'blockquote':
            return <blockquote>{children}</blockquote>;
        case 'codeBlock':
            return (
                <pre>
                    <code>{children}</code>
                </pre>
            );
        case 'horizontalRule':
            return <hr />;
        case 'hardBreak':
            return <br />;
        case 'image': {
            const src = safeImageSrc(node.attrs?.src);
            if (!src) return null;
            const alt = typeof node.attrs?.alt === 'string' ? node.attrs.alt : '';
            // eslint-disable-next-line @next/next/no-img-element -- any https host; next/image needs a fixed list
            return <img src={src} alt={alt} loading="lazy" />;
        }
        default:
            return children;
    }
}

export default function PostBody({ doc }: { doc: RichNode }) {
    return <div className={styles.prose}>{render(doc)}</div>;
}

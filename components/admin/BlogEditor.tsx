'use client';

import { useEffect, useState } from 'react';
import { EditorContent, useEditor, useEditorState } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Image from '@tiptap/extension-image';
import {
    ArrowLeft, Bold, Code, Heading2, Heading3, ImagePlus, Italic, Link2, List, ListOrdered,
    Quote, Redo2, SquareCode, Undo2,
} from 'lucide-react';
import PostBody from '@/components/blog/PostBody';
import prose from '@/components/blog/Prose.module.css';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import Modal from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import { BlogPost, BlogStatus, EMPTY_DOC, RichNode, docText, safeHref, safeImageSrc, slugify } from '@/lib/blog';
import { adminCreatePost, adminUpdatePost, blogErrorMessage } from '@/lib/blogAdmin';
import styles from './BlogEditor.module.css';

interface BlogEditorProps {
    /** null starts a new post. */
    post: BlogPost | null;
    onSaved: (post: BlogPost) => void;
    onClose: () => void;
}

type Asking = null | 'link' | 'image';

export default function BlogEditor({ post, onSaved, onClose }: BlogEditorProps) {
    const { toast } = useToast();
    const [saved, setSaved] = useState(post);
    const [title, setTitle] = useState(post?.title ?? '');
    const [slug, setSlug] = useState(post?.slug ?? '');
    /* The address follows the title until someone types one or it is saved:
       changing it later would break links people already have. */
    const [slugOwned, setSlugOwned] = useState(post !== null);
    const [excerpt, setExcerpt] = useState(post?.excerpt ?? '');
    const [cover, setCover] = useState(post?.coverImageUrl ?? '');
    const [dirty, setDirty] = useState(false);
    const [saving, setSaving] = useState<BlogStatus | null>(null);
    const [preview, setPreview] = useState<RichNode | null>(null);
    const [leaving, setLeaving] = useState(false);
    const [errors, setErrors] = useState<{ title?: string; slug?: string; cover?: string }>({});
    const [asking, setAsking] = useState<Asking>(null);
    const [url, setUrl] = useState('');
    const [alt, setAlt] = useState('');
    const [urlError, setUrlError] = useState('');

    const editor = useEditor({
        immediatelyRender: false,
        extensions: [
            StarterKit.configure({
                heading: { levels: [2, 3] },
                link: { openOnClick: false, isAllowedUri: (value) => safeHref(value) !== null },
            }),
            Image,
        ],
        content: post?.content ?? EMPTY_DOC,
        editorProps: {
            attributes: { role: 'textbox', 'aria-multiline': 'true', 'aria-label': 'Post body' },
        },
        onUpdate: () => setDirty(true),
    });

    const active = useEditorState({
        editor,
        selector: ({ editor: e }) => ({
            bold: e?.isActive('bold') ?? false,
            italic: e?.isActive('italic') ?? false,
            code: e?.isActive('code') ?? false,
            h2: e?.isActive('heading', { level: 2 }) ?? false,
            h3: e?.isActive('heading', { level: 3 }) ?? false,
            bullets: e?.isActive('bulletList') ?? false,
            numbers: e?.isActive('orderedList') ?? false,
            quote: e?.isActive('blockquote') ?? false,
            block: e?.isActive('codeBlock') ?? false,
            link: e?.isActive('link') ?? false,
        }),
    });

    useEffect(() => {
        if (!dirty) return;
        const warn = (event: BeforeUnloadEvent) => event.preventDefault();
        window.addEventListener('beforeunload', warn);
        return () => window.removeEventListener('beforeunload', warn);
    }, [dirty]);

    const published = saved?.status === 'published';

    const save = async (status: BlogStatus) => {
        if (!editor) return;
        const content = editor.getJSON() as RichNode;
        const found: typeof errors = {};
        if (!title.trim()) found.title = 'Give the post a title.';
        const address = slugify(slug || title);
        if (!address && title.trim()) found.slug = 'Use letters or numbers in the web address.';
        if (cover.trim() && !safeImageSrc(cover)) found.cover = 'Use an image address that starts with https://';
        setErrors(found);
        if (Object.keys(found).length > 0) return;
        if (status === 'published' && !docText(content).trim()) {
            toast('Write something before publishing', 'error');
            return;
        }

        setSaving(status);
        try {
            const input = {
                title: title.trim(),
                slug: address,
                excerpt: excerpt.trim(),
                coverImageUrl: cover.trim() || null,
                content,
                status,
            };
            const next = saved ? await adminUpdatePost(saved.id, input) : await adminCreatePost(input);
            const wasPublished = published;
            setSaved(next);
            setSlug(next.slug);
            setSlugOwned(true);
            /* Typing is still possible while a save is in flight. */
            setDirty(JSON.stringify(editor.getJSON()) !== JSON.stringify(content));
            onSaved(next);
            toast(
                status === 'published'
                    ? wasPublished ? 'Post updated' : 'Post published'
                    : wasPublished ? 'Post unpublished' : 'Draft saved',
                'success',
            );
        } catch (error) {
            toast(blogErrorMessage(error, 'The post was not saved. Your text is still here.'), 'error');
        } finally {
            setSaving(null);
        }
    };

    const ask = (kind: 'link' | 'image') => {
        setUrl(kind === 'link' ? String(editor?.getAttributes('link').href ?? '') : '');
        setAlt('');
        setUrlError('');
        setAsking(kind);
    };

    const applyUrl = () => {
        if (!editor) return;
        if (asking === 'image') {
            const src = safeImageSrc(url);
            if (!src) return setUrlError('Use an image address that starts with https://');
            editor.chain().focus().setImage({ src, alt: alt.trim() }).run();
        } else if (!url.trim()) {
            editor.chain().focus().extendMarkRange('link').unsetLink().run();
        } else {
            const href = safeHref(url);
            if (!href) return setUrlError('Use an address that starts with https://');
            if (editor.state.selection.empty && !editor.isActive('link')) {
                editor
                    .chain()
                    .focus()
                    .insertContent({ type: 'text', text: href, marks: [{ type: 'link', attrs: { href } }] })
                    .run();
            } else {
                editor.chain().focus().extendMarkRange('link').setLink({ href }).run();
            }
        }
        setAsking(null);
    };

    const chain = () => editor!.chain().focus();
    const tools = [
        { label: 'Heading', icon: Heading2, on: active?.h2, run: () => chain().toggleHeading({ level: 2 }).run() },
        { label: 'Subheading', icon: Heading3, on: active?.h3, run: () => chain().toggleHeading({ level: 3 }).run() },
        { label: 'Bold', icon: Bold, on: active?.bold, run: () => chain().toggleBold().run() },
        { label: 'Italic', icon: Italic, on: active?.italic, run: () => chain().toggleItalic().run() },
        { label: 'Bulleted list', icon: List, on: active?.bullets, run: () => chain().toggleBulletList().run() },
        { label: 'Numbered list', icon: ListOrdered, on: active?.numbers, run: () => chain().toggleOrderedList().run() },
        { label: 'Quote', icon: Quote, on: active?.quote, run: () => chain().toggleBlockquote().run() },
        { label: 'Inline code', icon: Code, on: active?.code, run: () => chain().toggleCode().run() },
        { label: 'Code block', icon: SquareCode, on: active?.block, run: () => chain().toggleCodeBlock().run() },
        { label: 'Link', icon: Link2, on: active?.link, run: () => ask('link') },
        { label: 'Image', icon: ImagePlus, run: () => ask('image') },
        { label: 'Undo', icon: Undo2, run: () => chain().undo().run() },
        { label: 'Redo', icon: Redo2, run: () => chain().redo().run() },
    ];

    const edit = (set: (value: string) => void) => (event: { target: { value: string } }) => {
        set(event.target.value);
        setDirty(true);
    };

    return (
        <div className={styles.editor}>
            <div className={styles.bar}>
                <button
                    type="button"
                    className={styles.back}
                    onClick={() => (dirty ? setLeaving(true) : onClose())}
                >
                    <ArrowLeft size={16} aria-hidden /> All posts
                </button>
                <span className={styles.state} role="status">
                    {dirty ? 'Unsaved changes' : saved ? (published ? 'Published' : 'Draft saved') : 'New post'}
                </span>
                <div className={styles.actions}>
                    {published && !dirty && (
                        <a className={styles.view} href={`/blog/${saved.slug}`} target="_blank" rel="noreferrer">
                            View post
                        </a>
                    )}
                    <Button
                        variant="ghost"
                        size="sm"
                        aria-pressed={preview !== null}
                        onClick={() => setPreview(preview ? null : ((editor?.getJSON() as RichNode) ?? null))}
                    >
                        {preview ? 'Keep writing' : 'Preview'}
                    </Button>
                    <Button
                        variant="secondary"
                        size="sm"
                        loading={saving === 'draft'}
                        disabled={saving !== null}
                        onClick={() => save('draft')}
                    >
                        {published ? 'Unpublish' : 'Save draft'}
                    </Button>
                    <Button
                        size="sm"
                        loading={saving === 'published'}
                        disabled={saving !== null}
                        onClick={() => save('published')}
                    >
                        {published ? 'Update' : 'Publish'}
                    </Button>
                </div>
            </div>

            {preview ? (
                <div className={styles.preview}>
                    <h2 className={styles.previewTitle}>{title || 'Untitled'}</h2>
                    <PostBody doc={preview} />
                </div>
            ) : (
                <>
                    <Input
                        label="Title"
                        value={title}
                        error={errors.title}
                        onChange={(event) => {
                            edit(setTitle)(event);
                            if (!slugOwned) setSlug(slugify(event.target.value));
                        }}
                    />
                    <div className={styles.fields}>
                        <Input
                            label="Web address (/blog/…)"
                            value={slug}
                            error={errors.slug}
                            onChange={(event) => {
                                edit(setSlug)(event);
                                setSlugOwned(event.target.value !== '');
                            }}
                            onBlur={() => setSlug(slugify(slug || title))}
                        />
                        <Input
                            label="Cover image address (optional)"
                            placeholder="https://"
                            value={cover}
                            error={errors.cover}
                            onChange={edit(setCover)}
                        />
                    </div>
                    <Input
                        label="Summary (shown in the list and in search results)"
                        maxLength={200}
                        value={excerpt}
                        onChange={edit(setExcerpt)}
                    />

                    <div className={styles.box}>
                        <div className={styles.tools} role="toolbar" aria-label="Formatting">
                            {tools.map(({ label, icon: Icon, on, run }) => (
                                <button
                                    key={label}
                                    type="button"
                                    className={on ? styles.toolOn : styles.tool}
                                    aria-label={label}
                                    aria-pressed={on}
                                    title={label}
                                    disabled={!editor}
                                    /* Keep the selection in the text. */
                                    onMouseDown={(event) => event.preventDefault()}
                                    onClick={run}
                                >
                                    <Icon size={17} aria-hidden />
                                </button>
                            ))}
                        </div>
                        <EditorContent editor={editor} className={`${prose.prose} ${styles.body}`} />
                    </div>
                </>
            )}

            <Modal
                open={asking !== null}
                onClose={() => setAsking(null)}
                title={asking === 'image' ? 'Add an image' : 'Add a link'}
            >
                <form
                    className={styles.form}
                    onSubmit={(event) => {
                        event.preventDefault();
                        applyUrl();
                    }}
                >
                    <Input
                        autoFocus
                        label={asking === 'image' ? 'Image address' : 'Web address (leave empty to remove the link)'}
                        placeholder="https://"
                        value={url}
                        error={urlError || undefined}
                        onChange={(event) => setUrl(event.target.value)}
                    />
                    {asking === 'image' && (
                        <Input
                            label="Describe the image, for people who can't see it"
                            value={alt}
                            onChange={(event) => setAlt(event.target.value)}
                        />
                    )}
                    <div className={styles.formActions}>
                        <Button type="button" variant="ghost" onClick={() => setAsking(null)}>Cancel</Button>
                        <Button type="submit">{asking === 'image' ? 'Add image' : 'Save link'}</Button>
                    </div>
                </form>
            </Modal>

            <Modal open={leaving} onClose={() => setLeaving(false)} title="Leave without saving?">
                <p className={styles.note}>Your latest changes to this post will be lost.</p>
                <div className={styles.formActions}>
                    <Button variant="ghost" onClick={() => setLeaving(false)}>Keep writing</Button>
                    <Button variant="danger" onClick={onClose}>Discard changes</Button>
                </div>
            </Modal>
        </div>
    );
}

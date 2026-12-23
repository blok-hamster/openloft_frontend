# Blog API

What the backend needs for `/blog` and the Blog tab in `/admin`. Paths are
relative to the API base (`NEXT_PUBLIC_API_URL`, which ends in `/api`).
The client side is `lib/blog.ts` and `lib/blogAdmin.ts`.

## Post

```ts
{
  id: string;
  slug: string;                 // unique, matches ^[a-z0-9]+(-[a-z0-9]+)*$, max 80
  title: string;
  excerpt: string;              // max 200, may be empty
  coverImageUrl: string | null; // https URL or a path on the site
  status: 'draft' | 'published';
  publishedAt: string | null;   // ISO 8601
  updatedAt: string;            // ISO 8601
  content: object;              // Tiptap JSON document; left out of lists
}
```

## Public, no login

| Request | Response |
| --- | --- |
| `GET /blog/posts` | `{ posts: Post[] }` without `content`, newest `publishedAt` first |
| `GET /blog/posts/:slug` | `Post`, or 404 |

Never return a draft from these, in the list or by slug: answer 404.

## Admin

Require a `platform_admin` or `admin` session on every route. The check in the
browser only hides the page.

| Request | Response |
| --- | --- |
| `GET /admin/blog/posts` | `{ posts: Post[] }` without `content`, drafts included, newest `updatedAt` first |
| `GET /admin/blog/posts/:id` | `Post` |
| `POST /admin/blog/posts` | 201, `Post` |
| `PATCH /admin/blog/posts/:id` | `Post` |
| `DELETE /admin/blog/posts/:id` | 204 |

`POST` and `PATCH` send `title`, `slug`, `excerpt`, `coverImageUrl`, `content`
and `status`. The server sets the other fields.

- Set `publishedAt` the first time a post is published and keep it afterwards.
- Answer 409 when another post has the slug, and 400 with `{ error: string }`
  for invalid input. The editor shows that message.
- Store `content` as JSON, and cap the request size (1 MB is plenty). The site
  draws it from a fixed list of elements, so do not turn it into HTML.

The public pages ask for posts on every visit, so changes show at once. If
traffic grows, cache the two public routes on the server.

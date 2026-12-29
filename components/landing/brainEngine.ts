/**
 * The particle brain.
 *
 * One WebGL2 draw call of flat dots, no 3D library. Every dot has a home on
 * the brain (public/brain/brain.bin, baked by scripts/bake-brain.py) and the
 * page's scroll position decides what the dots are doing: assembling, taking
 * in new facts, thinning by lifespan, falling into the archive, pulsing on
 * recall, or standing in for prompt tokens one for one.
 *
 * It is one brain for the whole page: same place, same orange.
 * Chapters may change what it does, never what it looks like.
 *
 * The shading is a stipple. Dots are always one flat colour; darker areas are
 * bigger dots. That is what keeps a 3D form inside a brand that has no
 * gradients and no shadows.
 */

const STRIDE = 12;
const TRAIL = 10;

/** Milliseconds between frames. Left alone the brain only sways, which needs
 *  half as many. Fast screens would otherwise draw 120 or more a second. */
const FRAME = 1000 / 60;
const FRAME_AT_REST = 1000 / 30;

/** Mean retrieved context per question, NMAFC paper, Table 1. One dot each. */
export const TOKENS_RAG = 1461;
export const TOKENS_NMAFC = 963;
/** Dots per row in both blocks, so height alone carries the comparison. */
const TOKEN_COLS = 27;
const TOKEN_ROWS = Math.ceil(TOKENS_RAG / TOKEN_COLS);

type RGB = [number, number, number];
const hex = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as RGB;

const CORAL = hex('#F47A4A');

const VERT = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNor;
layout(location=2) in float aFold;
layout(location=3) in float aRegion;
uniform vec2 uRes, uCenter;
uniform mat3 uRot;
uniform float uScale, uDot, uTime, uAssemble, uStream, uSort, uFade, uRecall, uTokens, uCell, uReach, uFrom;
uniform vec4 uArchive, uTokenAt;
uniform vec3 uTrail[${TRAIL}];
uniform vec3 uInk, uCoral;
out vec3 vColor;

vec4 hash(float n) {
  vec4 p = fract(vec4(n) * vec4(.1031, .1030, .0973, .1099));
  p += dot(p, p.wzxy + 33.33);
  return fract((p.xxyz + p.yzzw) * p.zywx);
}
float ease(float t) { t = clamp(t, 0., 1.); return t * t * (3. - 2. * t); }

void main() {
  float id = float(gl_VertexID);
  vec4 h = hash(id + 1.);
  vec3 at0 = aPos * 1.25;
  vec3 p = uRot * at0, n = uRot * aNor;
  vec2 home = uCenter + p.xy * uScale / (1. - p.z * .14);

  float lit = clamp(dot(n, vec3(-.45, .7, .55)) * .6 + .4, 0., 1.);
  // Folds are drawn and grooves left bare. Dots shrink towards the rim, where
  // the surface turns away and they would otherwise clump.
  float crown = clamp((aFold - .1) / .5, 0., 1.);
  float ink = crown * (.95 - .25 * lit) * (.12 + .88 * clamp(n.z, 0., 1.));
  float vis = smoothstep(-.02, .1, n.z) * smoothstep(.02, .1, crown);
  vec2 q = home;

  // Page load: dust across the viewport gathers into the form.
  float a = ease(uAssemble * 1.7 - h.x * .7);
  vec2 dust = h.yz * uRes;
  vec2 arc = vec2(-(home - dust).y, (home - dust).x) * sin(a * 3.14159) * .18;
  q = mix(dust, home, a) + arc;
  vis = mix(step(h.w, .3), vis, a);
  ink = mix(.12, ink, a);

  // Writing: one dot in fourteen keeps arriving from the text side.
  if (h.w < .07 && uStream > 0.) {
    float t = fract(uTime * .13 + h.x);
    vec2 from = vec2(uFrom, uCenter.y + (h.y - .5) * 1.1 * uScale);
    vec2 at = mix(from, home, ease(t));
    at.y += sin(t * 6.283 + h.z * 6.283) * uScale * .05 * (1. - t);
    q = mix(q, at, uStream);
    vis = mix(vis, smoothstep(0., .12, t) * mix(1., vis, smoothstep(.85, 1., t)), uStream);
    ink = mix(ink, .75, uStream);
  }

  // Forgetting: everything ephemeral and a little of the active context
  // drops into the archive strip.
  float leaves = aRegion < .5 ? 1. : (aRegion < 1.5 ? step(h.z, .2) : 0.);
  float f = clamp(uFade * 1.7 - h.x * .7, 0., 1.) * leaves;
  vec2 shelf = uArchive.xy + vec2(h.y, h.w) * uArchive.zw;
  q = vec2(mix(q.x, shelf.x, ease(f)), mix(q.y, shelf.y, f * f));
  vis = mix(vis, 1., ease(f * 3.));
  if (aRegion > 3.5) vis *= 1. - ease(uFade * 2.);
  ink = mix(ink, .35, ease(f));

  // Recall: a wavefront leaves the temporal lobe.
  float d = distance(vec3(abs(at0.x), at0.yz), vec3(.5, -.2, .25));
  float front = fract(uTime * .24) * 2.3;
  float w = exp(-pow((d - front) / .11, 2.)) * uRecall * (1. - front / 2.6);
  q += n.xy * w * uScale * .09;
  ink = clamp(ink + w * .9, 0., 1.4);

  vec3 color = uCoral;

  // Three lifespans: the shorter a memory lasts, the lighter it is drawn.
  float hold = aRegion < .5 ? .5 : (aRegion < 1.5 ? .78 : 1.15);
  ink *= mix(1., hold, uSort * (1. - ease(f)));

  float size = uDot * (.16 + ink) * vis;

  // Tokens: ids are shuffled in the file, so both blocks draw from all over.
  if (uTokens > 0.) {
    float k = ease(uTokens * 1.8 - h.x * .8);
    bool rag = id < ${TOKENS_RAG}.;
    bool ours = !rag && id < ${TOKENS_RAG + TOKENS_NMAFC}.;
    float i = rag ? id : id - ${TOKENS_RAG}.;
    vec2 cell = vec2(mod(i, ${TOKEN_COLS}.), floor(i / ${TOKEN_COLS}.)) + .5;
    vec2 at = vec2(rag ? uTokenAt.x : uTokenAt.z, uTokenAt.y) + cell * uCell;
    if (rag || ours) {
      q = mix(q, at, k);
      size = mix(size, uCell * .74, k);
      color = mix(color, rag ? uInk : uCoral, k);
    } else {
      size *= 1. - ease(uTokens * 2.4);
    }
  }

  // The cursor parts the dots; the trail decays, so they close up behind it.
  vec2 shove = vec2(0.);
  for (int i = 0; i < ${TRAIL}; i++) {
    vec2 v = q - uTrail[i].xy;
    float r = length(v) + .001;
    shove += v / r * uTrail[i].z * smoothstep(uReach, 0., r);
  }
  float force = length(shove) + .001;
  q += shove / force * min(force, 1.) * uReach * (.2 + .5 * h.y);

  vColor = color;
  gl_Position = vec4(q / uRes * 2. - 1., 0., 1.);
  gl_PointSize = size + 1.;
  if (size < .35) gl_Position = vec4(2., 2., 0., 1.);
}`;

const FRAG = `#version 300 es
precision mediump float;
in vec3 vColor;
out vec4 o;
void main() {
  float r = length(gl_PointCoord - .5) * 2.;
  float a = 1. - smoothstep(1. - fwidth(r) * 1.5, 1., r);
  o = vec4(vColor * a, a);
}`;

/** What the brain is doing in each chapter, in page order. Each value is an
 *  amount from 0 to 1, except the two angles, which only drift. */
interface Pose {
    yaw: number;
    pitch: number;
    stream: number;
    sort: number;
    fade: number;
    recall: number;
    tokens: number;
}

const REST: Pose = { yaw: 1.08, pitch: 0.16, stream: 0, sort: 0, fade: 0, recall: 0, tokens: 0 };

const POSES: Pose[] = [
    REST,
    { ...REST, yaw: 1.2, pitch: 0.12, stream: 1 },
    { ...REST, yaw: 1.32, pitch: 0.12, sort: 1 },
    { ...REST, yaw: 1.38, pitch: 0.1, sort: 1, fade: 1 },
    { ...REST, yaw: 1.26, pitch: 0.14, recall: 1 },
    { ...REST, yaw: 1.4, tokens: 1 },
];

/** Rough extent of the brain in its own units, for fitting it to a space. */
const TALL = 1.66;
const WIDTH = 1.86;

const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (t: number) => t * t * (3 - 2 * t);

function program(gl: WebGL2RenderingContext, vert: string, frag: string): WebGLProgram {
    const p = gl.createProgram()!;
    for (const [type, src] of [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]] as const) {
        const s = gl.createShader(type)!;
        gl.shaderSource(s, src);
        gl.compileShader(s);
        gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
        const log = [gl.getProgramInfoLog(p), ...(gl.getAttachedShaders(p) ?? []).map((s) => gl.getShaderInfoLog(s))];
        throw new Error(`Brain shader failed: ${log.filter(Boolean).join('\n')}`);
    }
    return p;
}

function uniforms(gl: WebGL2RenderingContext, p: WebGLProgram) {
    const cache = new Map<string, WebGLUniformLocation | null>();
    return (name: string) => {
        if (!cache.has(name)) cache.set(name, gl.getUniformLocation(p, name));
        return cache.get(name)!;
    };
}

/**
 * Starts the brain on `canvas`, driven by the `[data-chapter]` panels inside
 * `story`. Each panel is sticky and one viewport tall, so its own offset from
 * the top of the screen says how far the story has moved past it.
 *
 * Returns a cleanup function. Throws if WebGL2 is missing; the caller leaves
 * the page as plain text on canvas in that case.
 */
export function startBrain(canvas: HTMLCanvasElement, story: HTMLElement): () => void {
    const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, premultipliedAlpha: true });
    if (!gl) throw new Error('WebGL2 unavailable');

    const dots = program(gl, VERT, FRAG);
    const u = uniforms(gl, dots);

    const panels = Array.from(story.querySelectorAll<HTMLElement>('[data-chapter]'));
    const archive = story.querySelector<HTMLElement>('[data-archive]');
    const tokens = story.querySelector<HTMLElement>('[data-tokens]');
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
    const compact = window.matchMedia('(max-width: 480px)');

    const vao = gl.createVertexArray();
    const buffer = gl.createBuffer();
    let count = 0;
    let assemble = 0;
    let raf = 0;
    let onScreen = true;
    let disposed = false;
    let last = 0;
    let time = 0;
    /** When the reader last scrolled or moved the cursor. */
    let touched = 0;
    /** Something moved on the page, so positions have to be read again. */
    let stale = true;
    /** Drops on a device that cannot keep up. Fewer pixels, same drawing. */
    let sharpest = 2;
    let slow = 0;

    const pointer = { x: -9999, y: -9999, live: false, nx: 0, ny: 0 };
    const tilt = { x: 0, y: 0 };
    const trail = Array.from({ length: TRAIL }, () => ({ x: -9999, y: -9999, power: 0 }));

    let width = 0;
    let height = 0;
    let dpr = 1;
    /** The page's text colour, which is light when the page is dark. */
    let ink = [0.1, 0.1, 0.1];
    /** Where the brain lives, in CSS pixels from the bottom left. One place for
     *  every chapter, so it is worked out on resize and not on scroll. */
    const place = { unit: 1, x: 0, y: 0 };
    /** Phones only: a second, larger spot for the hero, whose text is short. */
    const lead = { ...place };
    const settle = () => {
        if (!compact.matches) {
            place.unit = Math.min(width * 0.255, height * 0.5);
            place.x = width * 0.715;
            place.y = height * 0.5;
            Object.assign(lead, place);
            return;
        }
        // Stacked layout: the space the text leaves free. The chapters share
        // one spot, sized for the longest of them.
        const header = 72;
        const fit = (spot: typeof place, group: HTMLElement[]) => {
            const text = Math.max(...group.map((p) => (p.firstElementChild as HTMLElement).offsetHeight));
            const free = Math.max(height * 0.2, height - header - text - 40);
            spot.unit = Math.min((width * 0.9) / WIDTH, free / TALL);
            // Tall phones have room to spare: half goes round the brain, half
            // under the words.
            const area = (free + spot.unit * TALL) / 2;
            spot.x = width * 0.49;
            spot.y = height - header - 8 - (area - spot.unit * TALL) / 2 - spot.unit * 0.82;
            return area;
        };
        fit(lead, panels.slice(0, 1));
        // Every chapter's words start right under the brain, on one line.
        story.style.setProperty('--brain', `${Math.round(fit(place, panels.slice(1)))}px`);
    };
    const resize = () => {
        dpr = Math.min(window.devicePixelRatio || 1, sharpest);
        width = canvas.clientWidth;
        height = canvas.clientHeight;
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
        ink = (getComputedStyle(canvas).color.match(/[\d.]+/g) ?? []).slice(0, 3).map((v) => Number(v) / 255);
        settle();
        stale = true;
        request();
    };

    /** Where the story is: a chapter index plus a fraction towards the next. */
    const locate = () => {
        // Measured on the sections, because a held panel no longer moves.
        const tops = panels.map((p) => {
            const r = (p.parentElement as HTMLElement).getBoundingClientRect();
            return (r.top > 0 ? r.top : Math.min(0, r.bottom - height)) / height;
        });
        let at = 0;
        tops.forEach((top, i) => {
            if (top < 1) at = Math.min(i, i - top);
        });
        tops.forEach((top, i) => {
            const shown = clamp(1 - (Math.abs(top) - 0.06) / 0.4);
            const opacity = shown.toFixed(3);
            if (panels[i].style.getPropertyValue('--shown') !== opacity) panels[i].style.setProperty('--shown', opacity);
            // Phones: words cross-fade in place under the brain instead of
            // scrolling over it. The two ends of the story still scroll.
            const entering = top > 0 && top < 1 && i > 0;
            const leaving = top < 0 && top > -1 && i < panels.length - 1;
            if (compact.matches && (entering || leaving)) {
                panels[i].dataset.held = shown > 0.5 ? 'shown' : 'hidden';
            } else {
                delete panels[i].dataset.held;
            }
        });
        return clamp(at, 0, panels.length - 1);
    };

    /** How far through its own pinned stretch a chapter is, 0 to 1. */
    const progress = (panel: HTMLElement | undefined) => {
        const section = panel?.parentElement;
        if (!section) return 1;
        const r = section.getBoundingClientRect();
        const room = r.height - height;
        return room > 0 ? clamp(-r.top / room) : 1;
    };

    const box = (el: HTMLElement | null) => {
        const c = canvas.getBoundingClientRect();
        const r = el?.getBoundingClientRect();
        return r ? { x: (r.left - c.left) * dpr, y: canvas.height - (r.bottom - c.top) * dpr, w: r.width * dpr, h: r.height * dpr } : { x: 0, y: 0, w: 0, h: 0 };
    };

    /** Everything a frame needs to know about the page. Reading it is the slow
     *  part, so it happens only after a scroll or a change of size. */
    const measure = () => ({ at: locate(), drained: progress(panels[3]), shelf: box(archive), stage: box(tokens) });
    let page = { at: 0, drained: 0, shelf: box(null), stage: box(null) };

    const draw = (now: number) => {
        raf = 0;
        if (disposed || !width || !height) return;
        const i0 = Math.min(Math.round(page.at), POSES.length - 1);
        const resting = assemble === 1 && now - touched > 1000 && !POSES[i0].stream && !POSES[i0].recall;
        const gap = now - last;
        // Screens tick a little early or late, hence the slack.
        if (last && !stale && gap < (resting ? FRAME_AT_REST : FRAME) - 3) return request();
        if (last && !resting && gap < 250) {
            slow = gap > 28 ? slow + 1 : Math.max(0, slow - 1);
            if (slow > 30 && dpr > 1) {
                sharpest = Math.max(1, dpr * 0.75);
                slow = 0;
                resize();
            }
        }
        const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
        last = now;
        const still = calm.matches;
        if (!still) time += dt;
        assemble = still ? 1 : Math.min(1, assemble + dt / 2.1);

        if (stale) page = measure();
        stale = false;
        const { at, shelf, stage } = page;
        const i = Math.min(Math.floor(at), POSES.length - 1);
        const from = POSES[i];
        const to = POSES[Math.min(i + 1, POSES.length - 1)];
        const t = still ? Math.round(at - i) : smooth(at - i);
        const pose = { ...from };
        for (const k of Object.keys(pose) as (keyof Pose)[]) pose[k] = lerp(from[k], to[k], t);

        // Dots leave while the reader scrolls through the chapter about leaving.
        const drained = still ? 1 : 0.12 + 0.88 * smooth(page.drained);
        const fade = pose.fade * (i >= 3 ? (i === 3 && t === 0 ? drained : drained * (1 - t)) : 0.12);

        const ease = 1 - Math.exp(-dt * 5);
        tilt.x += ((pointer.live && !still ? pointer.nx : 0) - tilt.x) * ease;
        tilt.y += ((pointer.live && !still ? pointer.ny : 0) - tilt.y) * ease;
        const yaw = pose.yaw + Math.sin(time * 0.35) * 0.09 + tilt.x * 0.16;
        const pitch = pose.pitch + Math.sin(time * 0.27 + 1) * 0.03 + tilt.y * 0.1;

        // The first trail point chases the cursor, each next one chases the last.
        const chase = 1 - Math.exp(-dt * 26);
        trail.forEach((s, k) => {
            const lead = k === 0 ? pointer : trail[k - 1];
            if (s.x < -9000 || (k === 0 && !pointer.live)) {
                s.x = lead.x;
                s.y = lead.y;
            }
            const speed = Math.hypot(lead.x - s.x, lead.y - s.y);
            s.x += (lead.x - s.x) * chase;
            s.y += (lead.y - s.y) * chase;
            const goal = pointer.live && !still ? clamp(speed / 24) * 0.5 : 0;
            s.power += (goal - s.power) * (1 - Math.exp(-dt * (goal > s.power ? 14 : 3)));
        });

        const W = canvas.width;
        const H = canvas.height;
        const onward = smooth(clamp(at));
        const unit = lerp(lead.unit, place.unit, onward);
        const x = lerp(lead.x, place.x, onward);
        const y = lerp(lead.y, place.y, onward);
        const scale = unit * dpr;
        const [cy, sy, cp, sp] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch)];
        const cell = Math.min(stage.h / TOKEN_ROWS, stage.w / (TOKEN_COLS * 2 + 4));

        gl.viewport(0, 0, W, H);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

        if (count) {
            const shown = compact.matches ? Math.min(count, 14000) : count;
            gl.useProgram(dots);
            gl.bindVertexArray(vao);
            gl.uniform2f(u('uRes'), W, H);
            gl.uniform2f(u('uCenter'), x * dpr, y * dpr);
            gl.uniformMatrix3fv(u('uRot'), false, [cy, -sp * sy, cp * sy, 0, cp, sp, -sy, -sp * cy, cp * cy]);
            gl.uniform1f(u('uScale'), scale);
            gl.uniform1f(u('uDot'), scale * 0.0148 * Math.sqrt(count / shown));
            gl.uniform1f(u('uTime'), time);
            gl.uniform1f(u('uAssemble'), assemble);
            gl.uniform1f(u('uStream'), still ? 0 : pose.stream);
            gl.uniform1f(u('uSort'), pose.sort);
            gl.uniform1f(u('uFade'), fade);
            gl.uniform1f(u('uRecall'), still ? 0 : pose.recall);
            gl.uniform1f(u('uTokens'), pose.tokens);
            // New facts set off from the edge of the text, never through it.
            gl.uniform1f(u('uFrom'), compact.matches ? 0 : W * 0.46);
            gl.uniform1f(u('uCell'), cell);
            gl.uniform1f(u('uReach'), unit * 0.2 * dpr * (1 - pose.tokens * 0.6));
            gl.uniform4f(u('uArchive'), shelf.x, shelf.y, shelf.w, shelf.h);
            gl.uniform4f(u('uTokenAt'), stage.x, stage.y, stage.x + stage.w / 2, 0);
            gl.uniform3fv(u('uTrail'), trail.flatMap((s) => [s.x * dpr, H - s.y * dpr, s.power]));
            gl.uniform3fv(u('uInk'), ink);
            gl.uniform3fv(u('uCoral'), CORAL);
            gl.drawArrays(gl.POINTS, 0, shown);
        }

        // Reduced motion draws only when the page moves.
        if (!still) request();
    };

    function request() {
        if (!raf && onScreen && !disposed && !document.hidden) raf = requestAnimationFrame(draw);
    }

    const onMove = (e: PointerEvent) => {
        if (e.pointerType === 'touch') return;
        const r = canvas.getBoundingClientRect();
        pointer.x = e.clientX - r.left;
        pointer.y = e.clientY - r.top;
        pointer.nx = (pointer.x / width) * 2 - 1;
        pointer.ny = (pointer.y / height) * 2 - 1;
        pointer.live = true;
        touched = performance.now();
    };
    const onLeave = () => {
        pointer.live = false;
    };
    const wake = () => {
        last = 0;
        stale = true;
        request();
    };
    const onLost = (e: Event) => {
        e.preventDefault();
        disposed = true;
    };

    const onScroll = () => {
        touched = performance.now();
        stale = true;
        request();
    };

    const sizes = new ResizeObserver(resize);
    sizes.observe(canvas);
    // A late font moves the words without changing the canvas.
    sizes.observe(story);
    const sight = new IntersectionObserver(([entry]) => {
        onScreen = entry.isIntersecting;
        if (onScreen) wake();
    });
    sight.observe(canvas);
    story.addEventListener('pointermove', onMove);
    story.addEventListener('pointerleave', onLeave);
    window.addEventListener('scroll', onScroll, { passive: true });
    document.addEventListener('visibilitychange', wake);
    calm.addEventListener('change', wake);
    const theme = new MutationObserver(resize);
    theme.observe(document.documentElement, { attributeFilter: ['data-theme'] });
    canvas.addEventListener('webglcontextlost', onLost);

    const loading = new AbortController();
    fetch('/brain/brain.bin', { signal: loading.signal })
        .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`brain.bin: ${r.status}`))))
        .then((data) => {
            if (disposed) return;
            gl.bindVertexArray(vao);
            gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
            gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
            gl.enableVertexAttribArray(0);
            gl.vertexAttribPointer(0, 3, gl.SHORT, true, STRIDE, 0);
            gl.enableVertexAttribArray(1);
            gl.vertexAttribPointer(1, 3, gl.BYTE, true, STRIDE, 6);
            gl.enableVertexAttribArray(2);
            gl.vertexAttribPointer(2, 1, gl.UNSIGNED_BYTE, true, STRIDE, 9);
            gl.enableVertexAttribArray(3);
            gl.vertexAttribPointer(3, 1, gl.UNSIGNED_BYTE, false, STRIDE, 10);
            gl.bindVertexArray(null);
            count = data.byteLength / STRIDE;
            assemble = 0;
            wake();
        })
        .catch((err: unknown) => {
            // The page is complete without the drawing, so this is not fatal.
            if (!disposed) console.warn('[landing] Particle brain did not load.', err);
        });

    return () => {
        disposed = true;
        loading.abort();
        cancelAnimationFrame(raf);
        sizes.disconnect();
        sight.disconnect();
        story.removeEventListener('pointermove', onMove);
        story.removeEventListener('pointerleave', onLeave);
        window.removeEventListener('scroll', onScroll);
        document.removeEventListener('visibilitychange', wake);
        calm.removeEventListener('change', wake);
        theme.disconnect();
        canvas.removeEventListener('webglcontextlost', onLost);
        gl.deleteBuffer(buffer);
        gl.deleteVertexArray(vao);
        gl.deleteProgram(dots);
    };
}

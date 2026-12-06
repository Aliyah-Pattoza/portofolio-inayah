/* ==========================================================================
   docs-gallery.js: "Website Documentation" galleries on the project pages.
   - filter tabs with a sliding indicator and counts, cards re-flow smoothly
   - cards enter in a stagger, tilt toward the pointer, and show a "View"
     label that follows the cursor
   - lightbox with zoom + drag-to-pan, thumbnails, swipe and keyboard control
   Plain JS, no dependencies. Respects prefers-reduced-motion.
   ========================================================================== */
(() => {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const finePointer = window.matchMedia('(pointer: fine)').matches;
    const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';
    const clamp01 = (n) => Math.min(1, Math.max(0, n));

    /* ---------------------------------------------------------------- Lightbox */
    function createLightbox() {
        const root = document.getElementById('docsLightbox');
        if (!root) return null;

        const $ = (id) => document.getElementById(id);
        const el = {
            dialog: root.querySelector('.docs-lightbox-dialog'),
            viewport: $('docsLightboxViewport'),
            image: $('docsLightboxImage'),
            title: $('docsLightboxTitle'),
            desc: $('docsLightboxDesc'),
            counter: $('docsLightboxCounter'),
            prev: $('docsLightboxPrev'),
            next: $('docsLightboxNext'),
            zoom: $('docsLightboxZoom'),
            thumbs: $('docsLightboxThumbs')
        };

        let gallery = null;
        let index = 0;
        let opener = null;
        let zoomed = false;
        let closeTimer = null;

        const visible = () => (gallery ? gallery.visibleIndexes() : []);

        function setZoom(on, point) {
            zoomed = on;
            el.viewport.classList.toggle('is-zoomed', on);
            el.zoom.setAttribute('aria-pressed', String(on));
            el.zoom.setAttribute('aria-label', on ? 'Fit to screen' : 'Zoom to full size');
            el.zoom.querySelector('i').className = on ? 'bx bx-collapse-alt' : 'bx bx-expand-alt';
            if (on) {
                requestAnimationFrame(() => {
                    const v = el.viewport;
                    v.scrollLeft = (v.scrollWidth - v.clientWidth) * (point ? point.fx : 0.5);
                    v.scrollTop = (v.scrollHeight - v.clientHeight) * (point ? point.fy : 0);
                });
            } else {
                el.viewport.scrollTo(0, 0);
            }
        }

        function show(i, dir = 0) {
            const slide = gallery.slides[i];
            index = i;
            setZoom(false);

            el.image.src = slide.src;
            el.image.alt = slide.alt;
            el.title.textContent = slide.title;
            el.desc.textContent = slide.desc;

            const list = visible();
            const pos = list.indexOf(i);
            el.counter.textContent = list.length ? `${pos + 1} / ${list.length}` : '';
            el.prev.hidden = el.next.hidden = list.length < 2;

            [...el.thumbs.children].forEach((thumb) => {
                const active = Number(thumb.dataset.index) === i;
                thumb.classList.toggle('active', active);
                thumb.setAttribute('aria-selected', String(active));
                if (active) {
                    el.thumbs.scrollTo({
                        left: thumb.offsetLeft - (el.thumbs.clientWidth - thumb.offsetWidth) / 2,
                        behavior: reduceMotion ? 'auto' : 'smooth'
                    });
                }
            });

            if (dir && !reduceMotion) {
                el.image.animate(
                    [{ opacity: 0, transform: `translateX(${dir * 32}px)` }, { opacity: 1, transform: 'none' }],
                    { duration: 340, easing: EASE }
                );
            }

            // Warm the cache for the neighbours so next/previous feels instant.
            [list[(pos + 1) % list.length], list[(pos - 1 + list.length) % list.length]].forEach((n) => {
                if (n != null) new Image().src = gallery.slides[n].src;
            });
        }

        function step(dir) {
            const list = visible();
            if (list.length < 2) return;
            const pos = list.indexOf(index);
            show(list[(pos + dir + list.length) % list.length], dir);
        }

        function buildThumbs() {
            el.thumbs.textContent = '';
            const list = visible();
            el.thumbs.hidden = list.length < 2;
            list.forEach((idx) => {
                const slide = gallery.slides[idx];
                const thumb = document.createElement('button');
                thumb.type = 'button';
                thumb.className = 'docs-thumb';
                thumb.dataset.index = idx;
                thumb.setAttribute('role', 'tab');
                thumb.setAttribute('aria-label', slide.title);
                const img = document.createElement('img');
                img.src = slide.src;
                img.alt = '';
                img.loading = 'lazy';
                thumb.appendChild(img);
                thumb.addEventListener('click', () => {
                    const l = visible();
                    show(idx, Math.sign(l.indexOf(idx) - l.indexOf(index)));
                });
                el.thumbs.appendChild(thumb);
            });
        }

        function open(g, i, trigger) {
            clearTimeout(closeTimer);
            gallery = g;
            opener = trigger;
            buildThumbs();
            root.hidden = false;
            root.setAttribute('aria-hidden', 'false');
            root.classList.remove('is-closing');
            document.body.classList.add('lightbox-open');
            window.__lenis?.stop();
            show(i);
            root.querySelector('.docs-tool[data-lightbox-close]')?.focus({ preventScroll: true });
        }

        function close() {
            if (root.hidden || root.classList.contains('is-closing')) return;
            const done = () => {
                root.hidden = true;
                root.setAttribute('aria-hidden', 'true');
                root.classList.remove('is-closing');
                document.body.classList.remove('lightbox-open');
                window.__lenis?.start();
                setZoom(false);
                opener?.focus({ preventScroll: true });
                gallery = null;
            };
            if (reduceMotion) return done();
            root.classList.add('is-closing');
            closeTimer = setTimeout(done, 220);
        }

        /* controls */
        root.querySelectorAll('[data-lightbox-close]').forEach((n) => n.addEventListener('click', close));
        el.prev.addEventListener('click', () => step(-1));
        el.next.addEventListener('click', () => step(1));
        el.zoom.addEventListener('click', () => setZoom(!zoomed));

        document.addEventListener('keydown', (event) => {
            if (root.hidden) return;
            switch (event.key) {
                case 'Escape': close(); break;
                case 'ArrowLeft': step(-1); break;
                case 'ArrowRight': step(1); break;
                case 'Home': show(visible()[0]); break;
                case 'End': show(visible().slice(-1)[0]); break;
                case 'z': case 'Z': setZoom(!zoomed); break;
                case 'Tab': {
                    // keep focus inside the dialog
                    const focusable = [...root.querySelectorAll('button:not([hidden])')];
                    const first = focusable[0];
                    const last = focusable[focusable.length - 1];
                    if (event.shiftKey && document.activeElement === first) { last.focus(); event.preventDefault(); }
                    else if (!event.shiftKey && document.activeElement === last) { first.focus(); event.preventDefault(); }
                    return;
                }
                default: return;
            }
            if (event.key !== 'Tab') event.preventDefault();
        });

        /* pointer: click to zoom, drag to pan (mouse), swipe to navigate (fit mode) */
        let drag = null;
        el.viewport.addEventListener('pointerdown', (e) => {
            if (e.button !== 0) return;
            drag = { x: e.clientX, y: e.clientY, sl: el.viewport.scrollLeft, st: el.viewport.scrollTop, moved: false, type: e.pointerType };
            if (!zoomed || e.pointerType === 'mouse') el.viewport.setPointerCapture(e.pointerId);
            if (zoomed && e.pointerType === 'mouse') el.viewport.classList.add('is-panning');
        });
        el.viewport.addEventListener('pointermove', (e) => {
            if (!drag) return;
            const dx = e.clientX - drag.x;
            const dy = e.clientY - drag.y;
            if (Math.hypot(dx, dy) > 5) drag.moved = true;
            if (zoomed && drag.type === 'mouse') {
                el.viewport.scrollLeft = drag.sl - dx;
                el.viewport.scrollTop = drag.st - dy;
            }
        });
        el.viewport.addEventListener('pointerup', (e) => {
            if (!drag) return;
            const d = drag;
            drag = null;
            el.viewport.classList.remove('is-panning');
            const dx = e.clientX - d.x;
            const dy = e.clientY - d.y;
            if (!zoomed && Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.4) {
                step(dx < 0 ? 1 : -1);
            } else if (!d.moved) {
                if (zoomed) setZoom(false);
                else {
                    const r = el.image.getBoundingClientRect();
                    setZoom(true, { fx: clamp01((e.clientX - r.left) / r.width), fy: clamp01((e.clientY - r.top) / r.height) });
                }
            }
        });
        el.viewport.addEventListener('pointercancel', () => {
            drag = null;
            el.viewport.classList.remove('is-panning');
        });

        return { open };
    }

    /* ----------------------------------------------------------------- Gallery */
    function initGallery(section, lightbox) {
        section.querySelectorAll('.docs-card-media img').forEach(function (img) {
            var mark = function () { img.parentElement.classList.add('is-missing'); };
            if (img.complete && img.naturalWidth === 0) mark();
            img.addEventListener('error', mark, { once: true });
        });
        const cards = [...section.querySelectorAll('.docs-card')];
        if (!cards.length) return;

        const slides = cards.map((card) => {
            const img = card.querySelector('img');
            const title = card.querySelector('h4')?.textContent.trim() || '';
            return {
                src: img?.getAttribute('src') || '',
                alt: img?.getAttribute('alt') || title,
                title,
                desc: card.querySelector('p')?.textContent.trim() || '',
                category: card.dataset.category || 'all'
            };
        });

        const state = { active: 'all' };
        const gallery = {
            slides,
            visibleIndexes: () => slides.map((_, i) => i).filter((i) => state.active === 'all' || slides[i].category === state.active)
        };

        /* -- filter tabs: counts, sliding indicator, arrow keys -- */
        const filtersWrap = section.querySelector('.docs-filters');
        const filterButtons = [...section.querySelectorAll('.docs-filter')];
        const pill = document.createElement('span');
        pill.className = 'docs-filter-pill';
        pill.setAttribute('aria-hidden', 'true');
        let pillPlaced = false;

        function movePill() {
            const active = filterButtons.find((b) => b.classList.contains('active'));
            if (!active || !active.offsetWidth) return; // gallery is on a hidden page
            if (!pillPlaced) {
                pill.style.transition = 'none';
                requestAnimationFrame(() => { pill.style.transition = ''; });
                pillPlaced = true;
            }
            pill.style.width = `${active.offsetWidth}px`;
            pill.style.transform = `translateX(${active.offsetLeft}px)`;
        }

        if (filtersWrap) {
            filtersWrap.prepend(pill);
            filterButtons.forEach((button) => {
                const key = button.dataset.filter || 'all';
                const count = key === 'all' ? cards.length : slides.filter((s) => s.category === key).length;
                const badge = document.createElement('span');
                badge.className = 'docs-count';
                badge.textContent = count;
                button.appendChild(badge);
                button.addEventListener('click', () => applyFilter(key));
            });
            filtersWrap.addEventListener('keydown', (event) => {
                if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
                const i = filterButtons.indexOf(document.activeElement);
                if (i < 0) return;
                const next = filterButtons[(i + (event.key === 'ArrowRight' ? 1 : -1) + filterButtons.length) % filterButtons.length];
                next.focus();
                next.click();
                event.preventDefault();
            });
            // The page starts hidden, so measure when it becomes visible and when sizes change.
            if ('ResizeObserver' in window) new ResizeObserver(movePill).observe(filtersWrap);
            document.fonts?.ready.then(movePill);
        }

        /* -- filtering: leaving cards fade out, the rest glide to their new place (FLIP) -- */
        function applyFilter(key) {
            if (key === state.active) return;
            state.active = key;
            filterButtons.forEach((b) => {
                const on = (b.dataset.filter || 'all') === key;
                b.classList.toggle('active', on);
                b.setAttribute('aria-selected', String(on));
            });
            movePill();

            const matches = (i) => key === 'all' || slides[i].category === key;
            const show = cards.filter((_, i) => matches(i));
            const hide = cards.filter((c, i) => !matches(i) && !c.classList.contains('is-hidden'));

            if (reduceMotion) {
                cards.forEach((c, i) => c.classList.toggle('is-hidden', !matches(i)));
                return;
            }

            const staying = show.filter((c) => !c.classList.contains('is-hidden'));
            const first = new Map(staying.map((c) => [c, c.getBoundingClientRect()]));

            hide.forEach((c) => c.animate(
                [{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(0.94)' }],
                { duration: 180, easing: 'ease-in', fill: 'forwards' }
            ));

            setTimeout(() => {
                hide.forEach((c) => {
                    c.classList.add('is-hidden');
                    c.getAnimations().forEach((a) => a.cancel());
                });
                const entering = show.filter((c) => c.classList.contains('is-hidden'));
                entering.forEach((c) => c.classList.remove('is-hidden'));

                staying.forEach((c) => {
                    const from = first.get(c);
                    const to = c.getBoundingClientRect();
                    const dx = from.left - to.left;
                    const dy = from.top - to.top;
                    if (dx || dy) {
                        c.animate(
                            [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }],
                            { duration: 520, easing: EASE }
                        );
                    }
                });
                entering.forEach((c, i) => c.animate(
                    [{ opacity: 0, transform: 'translateY(24px) scale(0.96)' }, { opacity: 1, transform: 'none' }],
                    { duration: 520, delay: 80 + i * 70, easing: EASE, fill: 'backwards' }
                ));
            }, hide.length ? 180 : 0);
        }

        /* -- entrance: cards rise in, staggered per batch -- */
        section.classList.add('docs-ready');
        if (!reduceMotion && 'IntersectionObserver' in window) {
            let batch = 0;
            let resetQueued = false;
            const observer = new IntersectionObserver((entries) => {
                entries.forEach((entry) => {
                    if (!entry.isIntersecting) return;
                    const card = entry.target;
                    card.style.setProperty('--i', Math.min(batch++, 6));
                    if (!resetQueued) {
                        resetQueued = true;
                        requestAnimationFrame(() => { batch = 0; resetQueued = false; });
                    }
                    requestAnimationFrame(() => card.classList.add('is-in'));
                    observer.unobserve(card);
                });
            }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
            cards.forEach((c) => observer.observe(c));
        } else {
            cards.forEach((c) => c.classList.add('is-in'));
        }

        /* -- per-card: affordance, open, tilt, cursor label -- */
        cards.forEach((card, cardIndex) => {
            const button = card.querySelector('.docs-card-btn');
            const body = card.querySelector('.docs-card-body');
            const overlay = card.querySelector('.docs-card-overlay');
            const featured = card.classList.contains('docs-card--featured');
            if (!button) return;

            const hint = document.createElement('span');
            if (featured) {
                hint.className = 'docs-cta';
                hint.innerHTML = "View full size <i class='bx bx-right-arrow-alt'></i>";
            } else {
                hint.className = 'docs-arrow';
                hint.innerHTML = "<i class='bx bx-expand-alt'></i>";
            }
            body?.appendChild(hint);

            button.addEventListener('click', () => lightbox?.open(gallery, cardIndex, button));

            if (!finePointer || reduceMotion) return;
            const tilt = featured ? 2.5 : 6;
            button.addEventListener('pointermove', (e) => {
                const r = button.getBoundingClientRect();
                const x = e.clientX - r.left;
                const y = e.clientY - r.top;
                button.style.setProperty('--mx', `${x}px`);
                button.style.setProperty('--my', `${y}px`);
                button.style.setProperty('--ry', `${((x / r.width) - 0.5) * tilt}deg`);
                button.style.setProperty('--rx', `${-((y / r.height) - 0.5) * tilt}deg`);
                if (overlay) {
                    const o = overlay.getBoundingClientRect();
                    button.style.setProperty('--vx', `${e.clientX - o.left}px`);
                    button.style.setProperty('--vy', `${e.clientY - o.top}px`);
                }
            });
            button.addEventListener('pointerleave', () => {
                ['--rx', '--ry', '--vx', '--vy'].forEach((p) => button.style.removeProperty(p));
            });
        });
    }

    document.addEventListener('DOMContentLoaded', () => {
        const lightbox = createLightbox();
        document.querySelectorAll('.project-docs').forEach((section) => initGallery(section, lightbox));
    });
})();

/* ==========================================================================
   main.js: page behaviour (typing, nav, forms, cursor, rails, detail pages).
   Scroll-driven animation lives in site-motion.js (GSAP, Lenis, Motion).
   ========================================================================== */

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = window.matchMedia('(pointer: fine)').matches;

document.addEventListener('DOMContentLoaded', () => {
    // Each init runs on its own, so an error in one cannot stop the others.
    // (A skipped initReveal would leave every .reveal block invisible.)
    [
        initTyped,
        initSmoothAnchors,
        initActiveNav,
        initNavbarState,
        initScrollProgress,
        initReveal,
        initWorkRails,
        initCustomCursor,
        initPortraitSpark,
        initContactForm,
        initBackToTop,
        initFooterYear
    ].forEach((init) => {
        try {
            init();
        } catch (error) {
            console.error(`[main] ${init.name} failed`, error);
        }
    });
});

function initFooterYear() {
    const year = document.getElementById('yearNow');
    if (year) year.textContent = new Date().getFullYear();
}

/* ---------- Hero typing line ---------- */
function initTyped() {
    const el = document.querySelector('.text-typing');
    if (!el || typeof Typed === 'undefined') return;
    if (reduceMotion) {
        el.textContent = 'Web Developer';
        return;
    }
    new Typed(el, {
        strings: [
            'Web Developer',
            'Full-Stack Developer',
            'ITS Graduate, Cum Laude',
            'Accessible Tech Enthusiast',
            'Problem Solver'
        ],
        typeSpeed: 70,
        backSpeed: 45,
        backDelay: 1400,
        loop: true
    });
}

/* ---------- Anchor links (Lenis when available, native otherwise) ---------- */
function scrollToTarget(target, immediate = false) {
    if (window.__lenis) {
        window.__lenis.scrollTo(target, { offset: -80, immediate });
    } else {
        target.scrollIntoView({ behavior: immediate || reduceMotion ? 'auto' : 'smooth', block: 'start' });
    }
}

function initSmoothAnchors() {
    document.querySelectorAll('a[href^="#"]').forEach((link) => {
        link.addEventListener('click', (event) => {
            const id = link.getAttribute('href');
            if (!id || id === '#') return;
            const target = document.querySelector(id);
            if (!target) return;

            event.preventDefault();
            scrollToTarget(target);

            const collapse = document.querySelector('.navbar-collapse.show');
            if (collapse && window.bootstrap) bootstrap.Collapse.getInstance(collapse)?.hide();
        });
    });
}

/* ---------- Active nav link follows the section in view ---------- */
function initActiveNav() {
    const links = [...document.querySelectorAll('.navbar-nav .nav-link')];
    const sections = links
        .map((link) => document.querySelector(link.getAttribute('href')))
        .filter(Boolean);
    if (!sections.length) return;

    let ticking = false;
    const update = () => {
        ticking = false;
        if (document.querySelector('.main-content.hidden')) {
            // a project detail page is open: no section is "current"
            links.forEach((link) => { link.classList.remove('active'); link.removeAttribute('aria-current'); });
            return;
        }
        const probe = window.scrollY + window.innerHeight * 0.35;
        let current = sections[0].id;
        sections.forEach((section) => {
            if (section.offsetTop <= probe) current = section.id;
        });
        links.forEach((link) => {
            const active = link.getAttribute('href') === `#${current}`;
            link.classList.toggle('active', active);
            if (active) link.setAttribute('aria-current', 'true');
            else link.removeAttribute('aria-current');
        });
    };

    window.addEventListener('scroll', () => {
        if (!ticking) {
            ticking = true;
            requestAnimationFrame(update);
        }
    }, { passive: true });
    update();
}

function initNavbarState() {
    const nav = document.getElementById('mainNav');
    if (!nav) return;
    const update = () => nav.classList.toggle('scrolled', window.scrollY > 24);
    window.addEventListener('scroll', update, { passive: true });
    update();
}

function initScrollProgress() {
    const bar = document.getElementById('scrollProgress');
    if (!bar) return;
    const update = () => {
        const max = document.documentElement.scrollHeight - document.documentElement.clientHeight;
        bar.style.width = `${max > 0 ? (window.scrollY / max) * 100 : 0}%`;
    };
    window.addEventListener('scroll', update, { passive: true });
    update();
}

/* ---------- Simple fade-up for text blocks (cards are handled by Motion) ---------- */
function initReveal() {
    const items = document.querySelectorAll('.reveal:not(.hero-name):not(.section-heading)');
    if (reduceMotion || !('IntersectionObserver' in window)) {
        items.forEach((el) => el.classList.add('visible'));
        return;
    }
    const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            entry.target.classList.add('visible');
            observer.unobserve(entry.target);
        });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    items.forEach((el) => observer.observe(el));
}

/* ---------- Horizontal project rails: drag, browse button, keyboard ---------- */
function initWorkRails() {
    document.querySelectorAll('.work-rail').forEach((rail) => {
        let dragging = false;
        let moved = false;
        let startX = 0;
        let startScroll = 0;

        rail.addEventListener('pointerdown', (event) => {
            if (event.pointerType !== 'mouse' || event.button !== 0) return;
            dragging = true;
            moved = false;
            startX = event.clientX;
            startScroll = rail.scrollLeft;
            rail.classList.add('is-dragging');
        });
        rail.addEventListener('pointermove', (event) => {
            if (!dragging) return;
            const delta = event.clientX - startX;
            if (Math.abs(delta) > 6) moved = true;
            rail.scrollLeft = startScroll - delta;
        });
        const stop = () => {
            dragging = false;
            rail.classList.remove('is-dragging');
        };
        window.addEventListener('pointerup', stop);
        rail.addEventListener('pointercancel', stop);
        // A drag must not count as a click on the card underneath.
        rail.addEventListener('click', (event) => {
            if (!moved) return;
            event.preventDefault();
            event.stopPropagation();
            moved = false;
        }, true);
    });

    document.querySelectorAll('.work-browse').forEach((button) => {
        button.addEventListener('click', () => {
            const rail = document.getElementById(button.dataset.rail);
            if (!rail) return;
            const card = rail.querySelector('.work-card');
            const distance = card ? card.offsetWidth + 16 : 320;
            const atEnd = rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 12;
            rail.scrollBy({ left: atEnd ? -rail.scrollLeft : distance, behavior: reduceMotion ? 'auto' : 'smooth' });
        });
    });

    document.querySelectorAll('.work-card:not(.work-card--static)').forEach((card) => {
        card.tabIndex = 0;
        card.setAttribute('role', 'link');
        card.addEventListener('keydown', (event) => {
            if (event.key !== 'Enter' && event.key !== ' ') return;
            event.preventDefault();
            card.click();
        });
    });
}

/* ---------- Custom cursor (fine pointers on wide screens only) ---------- */
function initCustomCursor() {
    const dot = document.getElementById('cursorDot');
    const ring = document.getElementById('cursorRing');
    if (!dot || !ring || !finePointer || reduceMotion || window.innerWidth <= 768) return;

    document.body.classList.add('has-custom-cursor');
    let ringX = 0, ringY = 0, targetX = 0, targetY = 0;

    window.addEventListener('pointermove', (event) => {
        targetX = event.clientX;
        targetY = event.clientY;
        dot.style.left = `${targetX}px`;
        dot.style.top = `${targetY}px`;
    });

    const follow = () => {
        ringX += (targetX - ringX) * 0.18;
        ringY += (targetY - ringY) * 0.18;
        ring.style.left = `${ringX}px`;
        ring.style.top = `${ringY}px`;
        requestAnimationFrame(follow);
    };
    requestAnimationFrame(follow);

    document.addEventListener('pointerover', (event) => {
        document.body.classList.toggle('cursor-hover', !!event.target.closest('a, button, .work-card, .skill-group, .achievement'));
        document.body.classList.toggle('cursor-docs', !!event.target.closest('.docs-card-media'));
    });
}

/* ---------- Hero portrait: sparkles drift with the pointer ---------- */
function initPortraitSpark() {
    const portrait = document.querySelector('.hero-portrait');
    if (!portrait || reduceMotion) return;
    portrait.addEventListener('pointermove', (event) => {
        const rect = portrait.getBoundingClientRect();
        portrait.style.setProperty('--px', ((event.clientX - rect.left) / rect.width - 0.5).toFixed(3));
        portrait.style.setProperty('--py', ((event.clientY - rect.top) / rect.height - 0.5).toFixed(3));
    });
    portrait.addEventListener('pointerleave', () => {
        portrait.style.setProperty('--px', '0');
        portrait.style.setProperty('--py', '0');
    });
}

/* ---------- Contact form: opens the visitor's email app with the message filled in ---------- */
const CONTACT_EMAIL = 'andialiyahnurinayah@gmail.com';

function initContactForm() {
    const form = document.getElementById('contact-form');
    if (!form) return;

    const status = document.createElement('p');
    status.className = 'form-status';
    status.setAttribute('role', 'status');
    form.appendChild(status);

    form.addEventListener('submit', (event) => {
        event.preventDefault();
        const name = form.elements.name.value.trim();
        const email = form.elements.email.value.trim();
        const message = form.elements.message.value.trim();

        if (!name || !email || !message) {
            status.textContent = 'Please fill in your name, email, and message.';
            status.dataset.state = 'error';
            return;
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            status.textContent = 'Please enter a valid email address.';
            status.dataset.state = 'error';
            return;
        }

        const subject = encodeURIComponent(`Portfolio message from ${name}`);
        const body = encodeURIComponent(`${message}\n\nFrom: ${name} (${email})`);
        window.location.href = `mailto:${CONTACT_EMAIL}?subject=${subject}&body=${body}`;
        status.textContent = `Your email app should open now. If it does not, write to ${CONTACT_EMAIL}.`;
        status.dataset.state = 'success';
    });
}

/* ---------- Back to top ---------- */
function initBackToTop() {
    const button = document.getElementById('toTop');
    if (!button) return;
    button.addEventListener('click', () => {
        if (window.__lenis) window.__lenis.scrollTo(0);
        else window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
    });
}

/* ---------- Project detail pages (called from inline onclick in index.html) ---------- */
function refreshScrollLayout() {
    window.__lenis?.resize();
    if (typeof ScrollTrigger !== 'undefined') ScrollTrigger.refresh();
}

function showProjectDetail(projectId) {
    const mainContent = document.querySelector('.main-content');
    const detail = document.getElementById(projectId);
    if (!mainContent || !detail) return;

    mainContent.classList.add('hidden');
    detail.classList.add('active');
    window.__lenis ? window.__lenis.scrollTo(0, { immediate: true }) : window.scrollTo(0, 0);
    window.playSplitTitles?.(detail);
    refreshScrollLayout();
}

function hideProjectDetail() {
    document.querySelector('.main-content')?.classList.remove('hidden');
    document.querySelectorAll('.project-detail').forEach((detail) => detail.classList.remove('active'));
    refreshScrollLayout();

    const projects = document.getElementById('projects');
    if (projects) scrollToTarget(projects, true);
}

window.showProjectDetail = showProjectDetail;
window.hideProjectDetail = hideProjectDetail;

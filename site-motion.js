/* ==========================================================================
   site-motion.js: scroll-driven motion.
   GSAP + ScrollTrigger (split titles), Lenis (smooth scroll), Motion (cards).

   Contract with style.css, so content can never get stuck hidden:
   - CSS hides an element only after this file has marked it.
       Cards:  .m-card[data-motion="pending"] is hidden by CSS. The attribute is
               set here, on the exact elements this file reveals, and removed
               from every one of them if Motion fails to load.
       Titles: hidden by GSAP itself (inline), only when GSAP is present.
   - A selector that matches nothing, a blocked CDN, or an error in one setup
     step therefore leaves the page fully visible instead of blank.
   - To change which elements animate, edit CARD_SELECTOR below. CSS needs no
     matching change.
   ========================================================================== */

const MOTION_URL = "https://cdn.jsdelivr.net/npm/motion@12.23.12/+esm";
const MOTION_TIMEOUT_MS = 4000;

const CARD_SELECTOR = ".m-card";
const LIFT_SELECTOR = ".work-card:not(.work-card--static)";
const EASE_OUT = [0.22, 1, 0.36, 1];

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- Split titles (GSAP) ---------- */
function splitWords(element) {
    if (!element || element.dataset.split === "1") return;

    const text = element.textContent.replace(/\s+/g, " ").trim();
    if (!text) return;

    element.dataset.split = "1";
    element.setAttribute("aria-label", text);
    element.textContent = "";

    text.split(" ").forEach((word, index, words) => {
        const wrap = document.createElement("span");
        wrap.className = "split-word";
        const inner = document.createElement("span");
        inner.className = "split-word-inner";
        inner.textContent = word;
        wrap.appendChild(inner);
        element.appendChild(wrap);
        if (index < words.length - 1) {
            element.appendChild(document.createTextNode(" "));
        }
    });
}

function playWords(element) {
    if (!element || element.dataset.splitPlayed === "1") return;
    const inners = element.querySelectorAll(".split-word-inner");
    if (!inners.length || typeof gsap === "undefined") return;

    element.dataset.splitPlayed = "1";
    gsap.fromTo(inners, { yPercent: 110, opacity: 0 }, {
        yPercent: 0,
        opacity: 1,
        duration: 0.72,
        stagger: 0.065,
        ease: "power3.out",
        overwrite: "auto"
    });
}

function prepareTitles() {
    document.querySelectorAll(".hero-name-line, .section-title").forEach(splitWords);

    if (typeof gsap === "undefined") return;

    gsap.set(".split-word-inner", { yPercent: 110, opacity: 0 });

    if (reducedMotion || typeof ScrollTrigger === "undefined") {
        gsap.set(".split-word-inner", { yPercent: 0, opacity: 1 });
        document.querySelectorAll(".hero-name, .section-title").forEach((element) => {
            element.dataset.splitPlayed = "1";
        });
        return;
    }

    gsap.registerPlugin(ScrollTrigger);

    document.querySelectorAll(".hero-name, .main-content .section-title").forEach((element) => {
        ScrollTrigger.create({
            trigger: element,
            start: "top 88%",
            once: true,
            onEnter: () => playWords(element)
        });
    });
}

/* ---------- Smooth scroll (Lenis) ---------- */
function setupLenis() {
    const ready = typeof Lenis !== "undefined"
        && typeof gsap !== "undefined"
        && typeof ScrollTrigger !== "undefined";
    if (reducedMotion || !ready) return;

    const lenis = new Lenis({
        duration: 1.05,
        smoothWheel: true,
        wheelMultiplier: 0.9,
        touchMultiplier: 1.1
    });

    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add((time) => {
        lenis.raf(time * 1000);
    });
    gsap.ticker.lagSmoothing(0);
    window.__lenis = lenis;
}

/* ---------- Cards (Motion) ---------- */
function loadMotion() {
    const timeout = new Promise((_, reject) => {
        setTimeout(() => reject(new Error("Motion took too long to load")), MOTION_TIMEOUT_MS);
    });
    return Promise.race([import(MOTION_URL), timeout]);
}

async function setupCardMotion() {
    if (reducedMotion) return;

    const cards = [...document.querySelectorAll(CARD_SELECTOR)];
    if (!cards.length) return;

    // Mark first so cards do not flash before Motion arrives.
    cards.forEach((card) => { card.dataset.motion = "pending"; });

    let motion;
    try {
        motion = await loadMotion();
    } catch (error) {
        console.warn("[site-motion] Motion unavailable, showing cards without animation.", error);
        cards.forEach((card) => { card.dataset.motion = "done"; });
        return;
    }

    const { animate, hover, inView } = motion;
    document.body.classList.add("motion-ready");

    inView(cards, (element) => {
        if (element.dataset.motion !== "pending") return;
        const done = () => { element.dataset.motion = "done"; };
        const reveal = animate(element, { opacity: [0, 1], y: [28, 0] }, {
            duration: 0.65,
            ease: EASE_OUT
        });
        reveal.finished.then(done, done);
    }, { amount: 0.2 });

    hover(LIFT_SELECTOR, (element) => {
        animate(element, { y: -8 }, { duration: 0.35, ease: EASE_OUT });
        return () => animate(element, { y: 0 }, { duration: 0.4, ease: EASE_OUT });
    });
}

/* ---------- Used by main.js when a project detail page opens ---------- */
window.playSplitTitles = function playSplitTitles(root) {
    if (!root) return;
    root.querySelectorAll(".section-title").forEach((element) => {
        splitWords(element);
        if (reducedMotion && typeof gsap !== "undefined") {
            gsap.set(element.querySelectorAll(".split-word-inner"), { yPercent: 0, opacity: 1 });
            element.dataset.splitPlayed = "1";
            return;
        }
        element.dataset.splitPlayed = "";
        playWords(element);
    });
};

/* ---------- Start: each step is isolated so one failure cannot block the rest ---------- */
function run(step) {
    try {
        const result = step();
        if (result && typeof result.catch === "function") {
            result.catch((error) => console.error(`[site-motion] ${step.name} failed`, error));
        }
    } catch (error) {
        console.error(`[site-motion] ${step.name} failed`, error);
    }
}

run(prepareTitles);
run(setupLenis);
run(setupCardMotion);

if (typeof ScrollTrigger !== "undefined") {
    ScrollTrigger.refresh();
    if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(() => ScrollTrigger.refresh());
    }
}

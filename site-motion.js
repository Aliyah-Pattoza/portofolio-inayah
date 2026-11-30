import { animate, hover, inView } from "https://cdn.jsdelivr.net/npm/motion@12.23.12/+esm";

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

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

function setupLenis() {
    if (reducedMotion || typeof Lenis === "undefined" || typeof gsap === "undefined") return;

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

function setupCardMotion() {
    if (reducedMotion) return;

    document.body.classList.add("motion-ready");

    inView(".project-card", (element) => {
        if (element.dataset.motionIn === "1") return;
        element.dataset.motionIn = "1";
        animate(element, { opacity: [0, 1], y: [28, 0] }, {
            duration: 0.65,
            ease: [0.22, 1, 0.36, 1]
        });
    }, { amount: 0.2 });

    hover(".project-card", (element) => {
        animate(element, { y: -8 }, { duration: 0.35, ease: [0.22, 1, 0.36, 1] });
        return () => animate(element, { y: 0 }, { duration: 0.4, ease: [0.22, 1, 0.36, 1] });
    });
}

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

prepareTitles();
setupLenis();
setupCardMotion();

if (typeof ScrollTrigger !== "undefined") {
    ScrollTrigger.refresh();
    if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(() => ScrollTrigger.refresh());
    }
}

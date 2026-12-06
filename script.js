/* =============================================================
   atiaria.org - client script
   Init blocks:
     - initData             (single source of truth for content)
     - initSmoothScroll
     - initScrollProgress
     - initNavOnScroll
     - initReveal
     - initLightbox          (native <dialog>)
     - initContactForm       (Romanian inline validation, all forms)
     - initContactCategory   (CTA buttons preselect the form category)
     - initCopyButtons       (copy CIF / IBAN)
     - initMap               (Google Maps loads only on request)
     - initTaxDeadline       (Formular 230 badge/note follow the calendar)
     - initBackToTop
     - initCurrentYear
   ============================================================= */

(function () {
  "use strict";

  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* -----------------------------------------------------------
     DATA - single source of truth
     ----------------------------------------------------------- */
  const GALLERY = [
    {
      title: "Sărbători împreună",
      src: "images/SARBATORI-IMPREUNA-1280.jpg",
      webp: "images/SARBATORI-IMPREUNA-1280.webp 1280w, images/SARBATORI-IMPREUNA-640.webp 640w",
      alt: "Membrii asociației la o sărbătoare comună"
    },
    {
      title: "Pelerinaj",
      src: "images/PELERINAJ-1280.jpg",
      webp: "images/PELERINAJ-1280.webp 1280w, images/PELERINAJ-640.webp 640w",
      alt: "Pelerinaj organizat de asociație"
    },
    {
      title: "Grup de suport",
      src: "images/GRUP-DE-SUPORT-1280.jpg",
      webp: "images/GRUP-DE-SUPORT-1280.webp 1280w, images/GRUP-DE-SUPORT-640.webp 640w",
      alt: "Întâlnire a grupului de suport"
    },
    {
      title: "Colaborări",
      src: "images/COLABORARI-1280.jpg",
      webp: "images/COLABORARI-1280.webp 1280w, images/COLABORARI-640.webp 640w",
      alt: "Activități în colaborare cu parteneri"
    }
  ];


  /* -----------------------------------------------------------
     SMOOTH SCROLL - custom eased animator (~900ms, ease-in-out
     cubic) so the click feels deliberate, not teleported.
     ----------------------------------------------------------- */

  // Eased scroll-to-Y. Exposed via closure so back-to-top reuses it.
  // Smooth scroll is *gentle* navigation, not vestibular motion, so we
  // run it even when prefers-reduced-motion is on (WCAG allows this).
  // We just shorten the duration so the trip feels brisk.
  //
  // The visitor stays in control: scrolling, touching, clicking or
  // pressing a navigation key during the trip stops it where it is.
  const SCROLL_KEYS = new Set(["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " ", "Tab"]);
  const TAKEOVER_EVENTS = ["wheel", "touchstart", "pointerdown", "keydown"];
  let stopActiveScroll = null;

  function smoothScrollTo(targetY, duration) {
    if (stopActiveScroll) stopActiveScroll();
    duration = duration || 900;
    if (prefersReducedMotion) duration = Math.min(duration, 450);
    const startY = window.scrollY;
    const distance = targetY - startY;
    if (Math.abs(distance) < 4) { window.scrollTo(0, targetY); return; }
    let startTime = null;
    let stopped = false;

    function onTakeover(e) {
      if (e.type === "keydown" && !SCROLL_KEYS.has(e.key)) return;
      stop();
    }
    function stop() {
      stopped = true;
      TAKEOVER_EVENTS.forEach((type) => window.removeEventListener(type, onTakeover));
      if (stopActiveScroll === stop) stopActiveScroll = null;
    }
    stopActiveScroll = stop;
    TAKEOVER_EVENTS.forEach((type) => window.addEventListener(type, onTakeover, { passive: true }));

    function step(now) {
      if (stopped) return;
      if (startTime === null) startTime = now;
      const t = Math.min((now - startTime) / duration, 1);
      // ease-in-out cubic
      const eased = t < 0.5
        ? 4 * t * t * t
        : 1 - Math.pow(-2 * t + 2, 3) / 2;
      window.scrollTo(0, startY + distance * eased);
      if (t < 1) window.requestAnimationFrame(step);
      else stop();
    }
    window.requestAnimationFrame(step);
  }

  // Compute the offset so the section edge lands flush against the
  // bottom of the floating header pill.
  //
  // The header has TWO sizes: full (at scrollY < 60) and scrolled
  // (smaller padding once .is-scrolled is applied). When the user
  // clicks a nav link while at the top of the page, we're in the
  // full state but after the scroll completes we'll be in the
  // scrolled state. If we use the live (full) bottom for the
  // offset, the section lands too LOW - beneath the now-smaller
  // header - and a strip of the previous section peeks through.
  //
  // So: temporarily add .is-scrolled before measuring, then revert.
  // No paint happens between the two reads, so the user never sees
  // the flicker.
  function computeHeaderOffset() {
    const header = document.getElementById("site-header");
    if (!header) return 80;
    const wasScrolled = header.classList.contains("is-scrolled");
    if (wasScrolled) return header.getBoundingClientRect().bottom;

    // Both the header AND its nav links have padding/font transitions
    // (~400ms). To read the destination size synchronously, we need
    // to suppress transitions everywhere inside the header subtree.
    // We do this by temporarily attaching a stylesheet rule that
    // disables all transitions, take the measurement, then remove it.
    const killTransitions = document.createElement("style");
    killTransitions.textContent =
      "#site-header, #site-header * { transition: none !important; }";
    document.head.appendChild(killTransitions);

    header.classList.add("is-scrolled");
    void header.offsetHeight;  // force layout flush
    const bottom = header.getBoundingClientRect().bottom;
    header.classList.remove("is-scrolled");
    void header.offsetHeight;

    document.head.removeChild(killTransitions);
    return bottom;
  }

  function initSmoothScroll() {
    document.querySelectorAll('a[href^="#"]').forEach((link) => {
      const href = link.getAttribute("href");
      if (!href || href === "#" || href.length < 2) return;

      link.addEventListener("click", (e) => {
        const id = href.slice(1).split("?")[0].split("&")[0];
        const target = document.getElementById(id);
        if (!target) return;

        e.preventDefault();

        const offset = computeHeaderOffset();
        const y = target.getBoundingClientRect().top + window.pageYOffset - offset;
        smoothScrollTo(y, 900);

        // Keep the section in the address bar so the link can be copied,
        // shared or bookmarked. replaceState (not pushState) so menu
        // clicks don't pile up behind the Back button.
        history.replaceState(null, "", id === "home" ? location.pathname + location.search : "#" + id);

        // Move focus to the target for screen reader users
        target.setAttribute("tabindex", "-1");
        target.focus({ preventScroll: true });
        target.addEventListener("blur", () => target.removeAttribute("tabindex"), { once: true });
      });
    });
  }

  // Re-expose for other init blocks
  window.__atiariaScroll = smoothScrollTo;


  /* -----------------------------------------------------------
     SCROLL PROGRESS BAR
     ----------------------------------------------------------- */
  function initScrollProgress() {
    const bar = document.getElementById("scroll-progress");
    if (!bar) return;

    let ticking = false;
    function update() {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const pct = max > 0 ? (window.scrollY / max) * 100 : 0;
      bar.style.width = pct + "%";
      ticking = false;
    }

    window.addEventListener("scroll", () => {
      if (!ticking) {
        window.requestAnimationFrame(update);
        ticking = true;
      }
    }, { passive: true });

    update();
  }


  /* -----------------------------------------------------------
     MOBILE NAV TOGGLE
     ----------------------------------------------------------- */
  function initNavToggle() {
    const toggle = document.querySelector(".nav-toggle");
    const nav    = document.getElementById("primary-nav");
    if (!toggle || !nav) return;

    // Everything outside the header. While the full-screen menu is
    // open these are made inert, so Tab and screen readers stay in
    // the menu instead of wandering into the page hidden behind it.
    const behind = [...document.body.children].filter(
      (el) => !el.contains(toggle) && !["SCRIPT", "DIALOG"].includes(el.tagName)
    );

    function setOpen(open) {
      toggle.setAttribute("aria-expanded", String(open));
      toggle.setAttribute("aria-label", open ? "Închide meniul" : "Deschide meniul");
      nav.classList.toggle("is-open", open);
      document.body.classList.toggle("nav-open", open);
      behind.forEach((el) => { el.inert = open; });
    }

    toggle.addEventListener("click", () => {
      const isOpen = toggle.getAttribute("aria-expanded") === "true";
      setOpen(!isOpen);
    });

    // Close when any nav link is clicked
    nav.querySelectorAll("a").forEach((a) => {
      a.addEventListener("click", () => setOpen(false));
    });

    // Close on Escape
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && toggle.getAttribute("aria-expanded") === "true") {
        setOpen(false);
        toggle.focus();
      }
    });

    // Close on viewport switch to desktop
    const mq = window.matchMedia("(min-width: 900px)");
    mq.addEventListener("change", (e) => { if (e.matches) setOpen(false); });
  }


  /* -----------------------------------------------------------
     NAV ON SCROLL - adds .is-scrolled
     ----------------------------------------------------------- */
  function initNavOnScroll() {
    const header = document.getElementById("site-header");
    if (!header) return;

    // The full-size pill exists to float over the hero image. On
    // pages without a hero (evenimente, live, legal) it would grow/
    // shrink around the 60px scroll boundary over plain background,
    // which reads as a glitch - keep the compact state permanently.
    // (CSS paints these pages compact from the first frame; adding
    // the class here just keeps measurements consistent.)
    if (!document.querySelector(".hero")) {
      header.classList.add("is-scrolled");
      document.documentElement.classList.remove("landed-scrolled");
      return;
    }

    const onScroll = () => {
      header.classList.toggle("is-scrolled", window.scrollY > 60);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    // Hand over from the first-paint CSS state (set by the inline
    // <head> script on hash landings) to the scroll-driven class.
    document.documentElement.classList.remove("landed-scrolled");
  }


  /* -----------------------------------------------------------
     HEADER BUTTON - "Solicită o a doua opinie" in the header leads
     to the contact form. While that form is on screen the button
     has nothing left to offer, so on phones (where it floats over
     the page) it steps aside.
     ----------------------------------------------------------- */
  function initHeaderCta() {
    const header = document.getElementById("site-header");
    const card = document.getElementById("scrie-ne");
    if (!header || !card || !header.querySelector(".header-cta")) return;
    if (!("IntersectionObserver" in window)) return;

    new IntersectionObserver((entries) => {
      entries.forEach((entry) => header.classList.toggle("is-at-form", entry.isIntersecting));
    }, { rootMargin: "-20% 0px -20% 0px" }).observe(card);
  }


  /* -----------------------------------------------------------
     STAGGER - tag children inside .reveal sections so they
     animate in sequence when the section becomes visible.
     Run BEFORE initReveal so CSS picks up --stagger-i on first
     paint and there's no flash of un-staggered content.
     ----------------------------------------------------------- */
  function initStagger() {
    const SELECTOR = [
      ".section__intro",
      ".video-figure",
      ".opinie__grid > .card",
      ".about__grid > .card",
      ".about__grid > .card .people-block",
      ".activity__grid > .card",
      ".involve__grid > .card",
      ".events__grid > .card",
      ".resources__grid > .card",
      ".gallery",
      ".contact__grid > .card"
    ].join(", ");

    document.querySelectorAll(".reveal").forEach((section) => {
      const children = section.querySelectorAll(SELECTOR);
      children.forEach((el, i) => {
        el.classList.add("stagger-child");
        el.style.setProperty("--stagger-i", String(i));
      });
    });
  }


  /* -----------------------------------------------------------
     REVEAL - IntersectionObserver
     ----------------------------------------------------------- */
  function initReveal() {
    const els = document.querySelectorAll(".reveal");
    if (!els.length) return;

    if (prefersReducedMotion || !("IntersectionObserver" in window)) {
      els.forEach((el) => el.classList.add("is-visible"));
      return;
    }

    const io = new IntersectionObserver((entries, obs) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          obs.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -60px 0px" });

    els.forEach((el) => io.observe(el));
  }


  /* -----------------------------------------------------------
     NAV SPY - highlight the section currently in view
     ----------------------------------------------------------- */
  function initNavSpy() {
    const sections = document.querySelectorAll("main section[id]");
    const links = document.querySelectorAll('.site-nav a[href^="#"]');
    if (!sections.length || !links.length) return;

    const linkMap = new Map();
    links.forEach((a) => {
      const href = a.getAttribute("href");
      if (href && href.length > 1) linkMap.set(href.slice(1), a);
    });

    // A section without a menu link of its own (Activitate, Galerie)
    // can name the link that stands for it with data-nav-parent.
    function setActive(id) {
      links.forEach((a) => a.removeAttribute("aria-current"));
      const section = document.getElementById(id);
      const active = linkMap.get(id) || linkMap.get((section && section.dataset.navParent) || "");
      if (active) active.setAttribute("aria-current", "true");
    }

    if (!("IntersectionObserver" in window)) return;

    const io = new IntersectionObserver((entries) => {
      // Pick the most-intersecting section among current entries
      const visible = entries
        .filter((e) => e.isIntersecting)
        .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
      if (visible[0]) setActive(visible[0].target.id);
    }, {
      // A horizontal band roughly in the middle of the viewport
      rootMargin: "-45% 0px -45% 0px",
      threshold: [0, 0.25, 0.5, 1]
    });

    sections.forEach((s) => io.observe(s));
  }


  /* -----------------------------------------------------------
     LIGHTBOX - modern photo viewer
     - Click any gallery tile to open at that image
     - Prev / Next buttons inside, arrow keys, Escape closes
     - Counter (1 / 4), caption with alt text
     ----------------------------------------------------------- */
  function initLightbox() {
    const dialog = document.getElementById("lightbox");
    if (!dialog) return;

    const imgEl       = dialog.querySelector(".lightbox__img");
    const captionEl   = dialog.querySelector("[data-lightbox-caption]");
    const counterEl   = dialog.querySelector("[data-lightbox-counter]");
    const prevBtn     = dialog.querySelector("[data-lightbox-prev]");
    const nextBtn     = dialog.querySelector("[data-lightbox-next]");
    const tiles       = [...document.querySelectorAll("[data-gallery-index]")];

    if (!tiles.length) return;

    let index = 0;

    function render() {
      const item = GALLERY[index];
      if (!item) return;
      // Brief fade while the new image loads
      imgEl.classList.add("is-swapping");
      const next = new Image();
      next.onload = () => {
        imgEl.src = next.src;
        imgEl.alt = item.alt || item.title || "";
        if (next.naturalWidth)  imgEl.setAttribute("width",  next.naturalWidth);
        if (next.naturalHeight) imgEl.setAttribute("height", next.naturalHeight);
        imgEl.classList.remove("is-swapping");
      };
      next.src = item.src;
      if (captionEl) captionEl.textContent = item.title || "";
      if (counterEl) counterEl.textContent = `${index + 1} / ${GALLERY.length}`;
    }

    function openAt(i) {
      index = ((i % GALLERY.length) + GALLERY.length) % GALLERY.length;
      render();
      if (typeof dialog.showModal === "function") dialog.showModal();
      else dialog.setAttribute("open", "");
    }

    function next() { index = (index + 1) % GALLERY.length; render(); }
    function prev() { index = (index - 1 + GALLERY.length) % GALLERY.length; render(); }

    // Tile clicks
    tiles.forEach((tile) => {
      tile.addEventListener("click", () => {
        const i = parseInt(tile.dataset.galleryIndex, 10);
        openAt(Number.isFinite(i) ? i : 0);
      });
    });

    // Nav buttons
    if (prevBtn) prevBtn.addEventListener("click", prev);
    if (nextBtn) nextBtn.addEventListener("click", next);

    // Keyboard inside open dialog
    dialog.addEventListener("keydown", (e) => {
      if (e.key === "ArrowLeft")  { e.preventDefault(); prev(); }
      if (e.key === "ArrowRight") { e.preventDefault(); next(); }
    });

    // Click outside the image (on the backdrop / figure padding) closes
    dialog.addEventListener("click", (e) => {
      // Don't close when clicking the image, caption, top bar, or nav buttons
      if (e.target.closest(".lightbox__img, .lightbox__caption, .lightbox__topbar, .lightbox__nav")) return;
      dialog.close();
    });

    // Basic touch swipe support
    let touchStartX = null;
    dialog.addEventListener("touchstart", (e) => {
      touchStartX = e.touches[0]?.clientX ?? null;
    }, { passive: true });
    dialog.addEventListener("touchend", (e) => {
      if (touchStartX === null) return;
      const dx = (e.changedTouches[0]?.clientX ?? touchStartX) - touchStartX;
      if (Math.abs(dx) > 40) {
        if (dx < 0) next(); else prev();
      }
      touchStartX = null;
    });
  }


  /* -----------------------------------------------------------
     CONTACT FORM - used by the contact, event sign-up and webinar
     question forms (one per page, all with id="contact-form").

     Validation messages are written here, in Romanian, under the
     field they belong to: the browser's own bubbles follow the
     browser's language and vanish after a few seconds. The markup
     has no "novalidate", so with scripts off the browser still
     checks the required fields; this script switches that off and
     takes over.
     ----------------------------------------------------------- */
  function initContactForm() {
    const form   = document.getElementById("contact-form");
    const status = document.getElementById("contact-status");
    if (!form || !status) return;

    form.noValidate = true;

    const fields = () => [...form.querySelectorAll("input, select, textarea")].filter(
      (el) => el.type !== "hidden" && !el.classList.contains("form__honeypot") && !el.closest("[hidden]")
    );

    function messageFor(el) {
      const v = el.validity;
      if (v.valid) return "";
      if (v.valueMissing) {
        if (el.type === "checkbox") return "Bifează această căsuță pentru a continua.";
        if (el.tagName === "SELECT") return "Alege o opțiune din listă.";
        return "Completează acest câmp.";
      }
      if (v.typeMismatch && el.type === "email") return "Scrie o adresă de email validă, de exemplu nume@exemplu.ro.";
      return "Verifică acest câmp.";
    }

    function setError(el, text) {
      const row = el.closest(".form__row") || el.parentElement;
      const id = el.id + "-error";
      let note = document.getElementById(id);
      const described = (el.getAttribute("aria-describedby") || "").split(" ").filter((t) => t && t !== id);

      if (!text) {
        if (note) note.remove();
        el.removeAttribute("aria-invalid");
      } else {
        if (!note) {
          note = document.createElement("p");
          note.id = id;
          note.className = "form__error";
          row.appendChild(note);
        }
        note.textContent = text;
        el.setAttribute("aria-invalid", "true");
        described.push(id);
      }
      if (described.length) el.setAttribute("aria-describedby", described.join(" "));
      else el.removeAttribute("aria-describedby");
    }

    // Once a field has been flagged, re-check it as the visitor fixes it.
    function recheck(e) {
      const el = e.target;
      if (el.getAttribute && el.getAttribute("aria-invalid") === "true") setError(el, messageFor(el));
    }
    form.addEventListener("input", recheck);
    form.addEventListener("change", recheck);

    function clearErrors() {
      form.querySelectorAll('[aria-invalid="true"]').forEach((el) => setError(el, ""));
    }
    form.__clearErrors = clearErrors;

    form.addEventListener("submit", async (e) => {
      e.preventDefault();

      let firstInvalid = null;
      fields().forEach((el) => {
        const text = messageFor(el);
        setError(el, text);
        if (text && !firstInvalid) firstInvalid = el;
      });
      if (firstInvalid) {
        status.textContent = "Mai sunt câmpuri de completat. Le-am marcat mai sus.";
        status.className = "form__status is-error";
        status.setAttribute("role", "alert");
        firstInvalid.focus();
        return;
      }

      const submitBtn = form.querySelector('button[type="submit"]');
      const originalText = submitBtn ? submitBtn.textContent : "";

      status.textContent = "Se trimite mesajul…";
      status.className = "form__status";
      status.setAttribute("role", "status");
      form.setAttribute("aria-busy", "true");
      if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = "Se trimite…"; }

      try {
        const data = new FormData(form);
        const res = await fetch(form.action, {
          method: "POST",
          body: data,
          headers: { Accept: "application/json" }
        });
        const out = await res.json().catch(() => ({}));

        if (res.ok && out.success) {
          status.textContent = form.dataset.success || "Mesajul a fost trimis. Îți mulțumim!";
          status.className = "form__status is-success";
          status.setAttribute("role", "status");
          form.reset();
        } else {
          throw new Error(out.message || "Trimiterea mesajului a eșuat.");
        }
      } catch (err) {
        status.textContent = "Mesajul nu a putut fi trimis. Te rugăm să încerci din nou sau să ne scrii direct la contact@atiaria.org.";
        status.className = "form__status is-error";
        status.setAttribute("role", "alert");
      } finally {
        form.removeAttribute("aria-busy");
        if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = originalText; }
      }
    });
  }


  /* -----------------------------------------------------------
     BACK TO TOP
     ----------------------------------------------------------- */
  function initBackToTop() {
    const btn = document.getElementById("back-to-top");
    if (!btn) return;
    btn.addEventListener("click", () => {
      // Slightly longer than nav scrolls - top-of-page is usually farther
      smoothScrollTo(0, 1100);
    });
  }


  /* -----------------------------------------------------------
     CONTACT CATEGORY - buttons that lead to the contact form can
     carry data-category="..." so the visitor lands on a form that
     already knows what they came for, and data-message="..." to
     start the message for them (only if they have not typed one).

     From another page the category travels in the address:
       index.html?solicitare=a-doua-opinie#scrie-ne

     Some rows depend on the category:
       data-show-for="Voluntariat"        shown only for it
       data-hide-for="A|B|C"              hidden (and not required) for these
     Without scripts the markup's own state applies: optional extras
     stay hidden, consent rows stay visible and required.
     ----------------------------------------------------------- */
  const CATEGORY_SLUGS = {
    "a-doua-opinie": "A doua opinie medicală",
    "voluntariat":   "Voluntariat",
    "sustinere":     "Donații / susținere"
  };

  function initContactCategory() {
    const select = document.getElementById("category");
    if (!select) return;
    const form = select.form;
    const message = form.querySelector("textarea");

    function syncRows() {
      const value = select.value;
      form.querySelectorAll("[data-show-for], [data-hide-for]").forEach((row) => {
        const show = row.dataset.showFor
          ? row.dataset.showFor.split("|").includes(value)
          : !row.dataset.hideFor.split("|").includes(value);
        row.hidden = !show;
        row.querySelectorAll("input, select, textarea").forEach((el) => {
          if (el.dataset.wasRequired === undefined) el.dataset.wasRequired = String(el.required);
          el.required = show && el.dataset.wasRequired === "true";
          el.disabled = !show;          // a hidden field is not sent
          if (!show) el.removeAttribute("aria-invalid");
        });
        if (!show) row.querySelectorAll(".form__error").forEach((note) => note.remove());
      });
    }

    function choose(wanted, text) {
      const match = [...select.options].find((o) => o.value === wanted);
      if (!match) return;
      select.value = wanted;
      select.dispatchEvent(new Event("change", { bubbles: true }));
      if (text && message && !message.value.trim()) message.value = text;
    }

    select.addEventListener("change", syncRows);
    // reset() restores the fields after this event, so sync on the next tick.
    form.addEventListener("reset", () => window.setTimeout(() => {
      if (form.__clearErrors) form.__clearErrors();
      syncRows();
    }, 0));
    syncRows();

    document.querySelectorAll("a[data-category]").forEach((link) => {
      link.addEventListener("click", () => choose(link.dataset.category, link.dataset.message));
    });

    const params = new URLSearchParams(location.search);
    const wanted = CATEGORY_SLUGS[params.get("solicitare") || ""];
    if (wanted) {
      choose(wanted);
      // The choice is in the form now; keep the address clean for sharing.
      history.replaceState(null, "", location.pathname + location.hash);
    }
  }


  /* -----------------------------------------------------------
     COPY BUTTONS - "Copiază" next to the association's CIF and
     IBAN. The buttons are hidden in the markup and shown only
     where the browser can actually copy.
       <span data-copy-value="RO44...">RO44 ...</span>
       <button data-copy hidden>Copiază</button>
     ----------------------------------------------------------- */
  function initCopyButtons() {
    if (!navigator.clipboard || !navigator.clipboard.writeText) return;
    const live = document.querySelector("[data-copy-status]");

    document.querySelectorAll("button[data-copy]").forEach((btn) => {
      const source = btn.parentElement.querySelector("[data-copy-value]");
      if (!source) return;
      const label = btn.textContent;
      btn.hidden = false;

      btn.addEventListener("click", async () => {
        const text = source.dataset.copyValue || source.textContent.trim();
        try {
          await navigator.clipboard.writeText(text);
          btn.textContent = "Copiat";
          btn.classList.add("is-done");
          if (live) live.textContent = "Copiat: " + text;
        } catch (_) {
          btn.textContent = "Nu s-a putut copia";
        }
        window.setTimeout(() => {
          btn.textContent = label;
          btn.classList.remove("is-done");
        }, 2200);
      });
    });
  }


  /* -----------------------------------------------------------
     MAP - the Google Maps embed is only requested after the
     visitor asks for it, so nothing is sent to Google on a
     normal page view (same approach as the YouTube player).
     ----------------------------------------------------------- */
  function initMap() {
    const box = document.querySelector("[data-map]");
    if (!box) return;
    const btn = box.querySelector("[data-map-load]");
    const src = box.dataset.mapSrc;
    if (!btn || !src) return;

    btn.addEventListener("click", () => {
      const iframe = document.createElement("iframe");
      iframe.src = src;
      iframe.title = box.dataset.mapTitle || "Hartă";
      iframe.setAttribute("allowfullscreen", "");
      iframe.setAttribute("referrerpolicy", "no-referrer-when-downgrade");
      iframe.setAttribute("tabindex", "0");
      box.textContent = "";
      box.classList.add("is-loaded");
      box.appendChild(iframe);
      iframe.focus({ preventScroll: true });
    });
  }


  /* -----------------------------------------------------------
     VIDEO - the YouTube player (privacy-enhanced domain) is only
     requested after the visitor presses play. Markup:
       <div class="live-player" data-video data-video-id="...">
         ... <button data-video-play> ...
     ----------------------------------------------------------- */
  function initVideo() {
    document.querySelectorAll("[data-video]").forEach((box) => {
      const btn = box.querySelector("[data-video-play]");
      const id = box.dataset.videoId || "";
      if (!btn || !/^[A-Za-z0-9_-]{11}$/.test(id)) return;

      /* The whole poster starts the video; the button stays the
         keyboard and screen-reader control (its click bubbles here). */
      const trigger = box.querySelector(".live-poster") || btn;
      trigger.addEventListener("click", () => {
        const iframe = document.createElement("iframe");
        iframe.src = "https://www.youtube-nocookie.com/embed/" + id + "?autoplay=1&rel=0";
        iframe.title = box.dataset.videoTitle || "Video";
        iframe.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";
        iframe.setAttribute("allowfullscreen", "");
        /* YouTube refuses to play embeds that arrive without a referrer. */
        iframe.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
        box.textContent = "";
        box.appendChild(iframe);
        iframe.focus({ preventScroll: true });
      });
    });
  }


  /* -----------------------------------------------------------
     TAX DEADLINE - Formularul 230 is filed until 25 May each
     year for the previous year's income. The badge and note
     follow the calendar so the card never shows last year's
     dates. Without JS the HTML keeps a neutral, always-true text.

     The PDF itself is issued by ANAF for one income year, written
     on the card as data-tax230-year. The download is offered only
     while that is the year being filed; otherwise the card offers
     a "let me know" button instead of a form for a closed period.
     When ANAF publishes the new form: replace the PDF in
     documente/ and update data-tax230-year in index.html.
     ----------------------------------------------------------- */
  function initTaxDeadline() {
    const badge = document.querySelector("[data-tax230-badge]");
    const note  = document.querySelector("[data-tax230-note]");
    if (!badge && !note) return;

    const now = new Date();
    const y = now.getFullYear();
    const open = now < new Date(y, 4, 26);   // through 25 May inclusive

    if (badge) {
      badge.textContent = open ? `Până la 25 mai ${y}` : `Revine în ${y + 1}`;
      badge.classList.toggle("involve-card__badge--muted", !open);
    }
    if (note) {
      note.textContent = open
        ? `Formularul 230 pentru veniturile realizate în ${y - 1} se depune la ANAF până la 25 mai ${y}.`
        : `Termenul de depunere a Formularului 230 pentru veniturile din ${y - 1} a trecut (25 mai ${y}). ` +
          `Formularul pentru veniturile realizate în ${y} se va putea depune la ANAF începând cu anul ${y + 1}, ` +
          `până la termenul-limită de 25 mai ${y + 1}.`;
    }

    const card     = document.querySelector("[data-tax230]");
    const download = document.querySelector("[data-tax230-download]");
    const notify   = document.querySelector("[data-tax230-notify]");
    const hint     = document.querySelector("[data-tax230-hint]");
    if (!card || !download || !notify) return;

    const pdfYear = parseInt(card.dataset.tax230Year, 10);
    const current = open && pdfYear === y - 1;
    const nextIncomeYear = open ? y - 1 : y;

    download.hidden = !current;
    if (hint) hint.hidden = !current;
    notify.hidden = current;
    notify.textContent = `Anunță-mă când apare formularul pentru ${nextIncomeYear}`;
    notify.dataset.message = `Aș dori să fiu anunțat(ă) când apare Formularul 230 pentru veniturile din ${nextIncomeYear}.`;
  }


  /* -----------------------------------------------------------
     WEBINAR PROGRAMME - compares each session's date with today
     and tags the ones that have passed ("încheiat") and the next
     one ("Următorul"), so the list on the events page stays right
     without an edit after every webinar. A session counts as
     upcoming through its own day. Without JS the list is plain.
     ----------------------------------------------------------- */
  function initSchedule() {
    const list = document.querySelector("[data-schedule]");
    if (!list) return;

    const pad = (n) => String(n).padStart(2, "0");
    const now = new Date();
    const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;

    const tag = (item, text) => {
      const el = document.createElement("span");
      el.className = "schedule__state";
      el.textContent = text;
      item.appendChild(el);
    };

    let nextFound = false;
    list.querySelectorAll("li").forEach((item) => {
      const time = item.querySelector("time[datetime]");
      // A break has no single day: data-ends holds its last day.
      const day = item.dataset.ends || (time && time.getAttribute("datetime"));
      if (!day) return;

      if (day < today) {            // ISO dates sort as text
        item.classList.add("is-past");
        tag(item, "încheiat");
      } else if (!nextFound && !item.dataset.ends) {
        nextFound = true;
        item.classList.add("is-next");
        tag(item, "Următorul");
      }
    });
  }


  /* -----------------------------------------------------------
     LEGACY CLEANUP - the cookie banner was removed (the site sets
     no optional cookies), so drop the preference it used to store.
     ----------------------------------------------------------- */
  function clearLegacyConsent() {
    try { localStorage.removeItem("atiaria.consent.v1"); } catch (_) { /* ignore */ }
  }


  /* -----------------------------------------------------------
     CURRENT YEAR
     ----------------------------------------------------------- */
  function initCurrentYear() {
    const el = document.getElementById("current-year");
    if (el) el.textContent = String(new Date().getFullYear());
  }


  /* -----------------------------------------------------------
     BOOT
     ----------------------------------------------------------- */
  function boot() {
    initNavToggle();
    initSmoothScroll();
    initScrollProgress();
    initNavOnScroll();
    initHeaderCta();
    initStagger();      // tag children - must run before initReveal
    initReveal();
    initNavSpy();
    initLightbox();
    initContactForm();
    initContactCategory();
    initCopyButtons();
    initMap();
    initVideo();
    initTaxDeadline();
    initSchedule();
    initBackToTop();
    clearLegacyConsent();
    initCurrentYear();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  } else {
    boot();
  }
})();

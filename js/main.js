(() => {
  const prefersReduced = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;

  /* ---------------- CASE DATA (single source of truth) ----------------
     To add a case: push a new object below. Nothing else needs editing —
     both the card grid and the modal read from this array.
     - preview: screenshot shown in card thumbnail AND modal browser frame
     - mediaClass: fallback gradient class (used if preview image is missing)
     - url: shown in modal's fake address bar + "Перейти на сайт" link target
  ------------------------------------------------------------------- */
  const CASES = [
    {
      preview: "assets/cases/svd.png",
      mediaClass: "case__media--a",
      title: "Свет в дом — юридическая фирма",
      tag: "B2B / юр. услуги",
      desc: "Продающий лендинг для юридической фирмы, специализрующейся на помощи в подключении света для бизнеса. Конверсия в заявку выросла на 34%.",
      url: "https://светвдом30.рф",
    },
    {
      preview: "assets/case2.png",
      mediaClass: "case__media--b",
      title: "Глеб Вишнев",
      tag: "Личный сайт портфолио",
      desc: "Корпоративный портал с фильтрацией проектов по масштабу и региону.",
      url: "#",
    },
    {
      preview: "assets/case3.png",
      mediaClass: "case__media--c",
      title: "«Встреча с китами» — экспедиция",
      tag: "ивент",
      desc: "Лендинг-продажа мест в экспедицию, sold out за 5 дней после запуска.",
      url: "#",
    },
    {
      preview: "assets/case4.png",
      mediaClass: "case__media--d",
      title: "Nordic Wave — товары для сёрфинга",
      tag: "e-commerce",
      desc: "Каталог-лендинг с быстрым чекаутом, +19% к среднему чеку.",
      url: "#",
    },
    {
      preview: "assets/case5.png",
      mediaClass: "case__media--e",
      title: "Orbit — SaaS для команд",
      tag: "saas",
      desc: "Лендинг с интерактивным демо прямо на первом экране, +41% к триалам.",
      url: "#",
    },
    {
      preview: "assets/case6.png",
      mediaClass: "case__media--f",
      title: "Northline — частная клиника",
      tag: "медицина",
      desc: "Запись на приём в 2 клика, снижение отказов в форме на 27%.",
      url: "#",
    },
  ];

  /* ---------------- RENDER CASE CARDS FROM CASES ---------------- */
  const track = document.getElementById("workTrack");
  if (track) {
    track.innerHTML = CASES.map(
      (c, i) => `
      <article class="case reveal" tabindex="0" role="button" data-case-index="${i}">
        <div class="case__media ${c.mediaClass}" style="${c.preview ? `background-image:url('${c.preview}')` : ""}"></div>
        <div class="case__body">
          <span class="case__tag"><span class="dot"></span>${c.tag}</span>
          <h3>${c.title}</h3>
          <p>${c.desc}</p>
          <span class="case__open">Смотреть кейс <span class="chev">→</span></span>
        </div>
      </article>
    `,
    ).join("");
  }

  /* ---------------- STARFIELD ---------------- */
  const canvas = document.getElementById("stars");
  const ctx = canvas.getContext("2d");
  let stars = [];
  let w, h, dpr;

  function sizeCanvas() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = window.innerWidth;
    h = document.documentElement.scrollHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    canvas.style.width = w + "px";
    canvas.style.height = h + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function makeStars() {
    const count = Math.round((w * h) / 9000);
    stars = Array.from({ length: count }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      r: Math.random() * 1.1 + 0.15,
      base: Math.random() * 0.5 + 0.15,
      speed: Math.random() * 0.015 + 0.003,
      phase: Math.random() * Math.PI * 2,
    }));
  }

  let t = 0;
  function drawStars() {
    ctx.clearRect(0, 0, w, h);
    for (const s of stars) {
      const twinkle = prefersReduced
        ? s.base
        : s.base + Math.sin(t * s.speed + s.phase) * 0.35;
      ctx.beginPath();
      ctx.fillStyle = `rgba(238,240,244,${Math.max(0, twinkle)})`;
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    t += 1;
    requestAnimationFrame(drawStars);
  }

  sizeCanvas();
  makeStars();
  drawStars();

  let resizeTimer;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      sizeCanvas();
      makeStars();
    }, 200);
  });

  /* ---------------- SIGNATURE RING: subtle cursor tracking ---------------- */
  const ring = document.getElementById("ringSignature");
  if (ring && !prefersReduced && window.matchMedia("(pointer: fine)").matches) {
    let targetX = 0,
      targetY = 0,
      curX = 0,
      curY = 0;
    window.addEventListener("mousemove", (e) => {
      targetX = (e.clientX / window.innerWidth - 0.5) * 24;
      targetY = (e.clientY / window.innerHeight - 0.5) * 24;
    });
    function tick() {
      curX += (targetX - curX) * 0.04;
      curY += (targetY - curY) * 0.04;
      ring.style.transform = `translate(${curX}px, ${curY}px)`;
      requestAnimationFrame(tick);
    }
    tick();
  }

  /* ---------------- GSAP: reveals + hero parallax + counters ---------------- */
  if (window.gsap && window.ScrollTrigger) {
    gsap.registerPlugin(ScrollTrigger);

    gsap.utils.toArray(".reveal").forEach((el, i) => {
      gsap.to(el, {
        opacity: 1,
        y: 0,
        duration: 0.9,
        ease: "power3.out",
        delay: (i % 4) * 0.06,
        scrollTrigger: {
          trigger: el,
          start: "top 88%",
          toggleActions: "play none none reverse",
        },
      });
    });

    if (!prefersReduced) {
      gsap.to(".hero__art", {
        yPercent: 14,
        scale: 1.06,
        ease: "none",
        scrollTrigger: {
          trigger: ".hero",
          start: "top top",
          end: "bottom top",
          scrub: 0.6,
        },
      });
    }

    document.querySelectorAll(".proof__num").forEach((el) => {
      const target = parseInt(el.dataset.count, 10);
      const obj = { val: 0 };
      ScrollTrigger.create({
        trigger: el,
        start: "top 90%",
        once: true,
        onEnter: () => {
          gsap.to(obj, {
            val: target,
            duration: 1.4,
            ease: "power2.out",
            onUpdate: () => {
              el.textContent = Math.round(obj.val);
            },
          });
        },
      });
    });
  } else {
    document.querySelectorAll(".reveal").forEach((el) => {
      el.style.opacity = 1;
      el.style.transform = "none";
    });
    document.querySelectorAll(".proof__num").forEach((el) => {
      el.textContent = el.dataset.count;
    });
  }

  /* ---------------- Smooth-scroll for in-page nav ---------------- */
  document.querySelectorAll('a[href^="#"]').forEach((a) => {
    a.addEventListener("click", (e) => {
      const id = a.getAttribute("href");
      if (id.length > 1) {
        const target = document.querySelector(id);
        if (target) {
          e.preventDefault();
          target.scrollIntoView({
            behavior: prefersReduced ? "auto" : "smooth",
            block: "start",
          });
        }
      }
    });
  });

  /* ---------------- CASE MODAL ---------------- */
  const modal = document.getElementById("caseModal");
  if (modal) {
    const modalPreview = document.getElementById("modalPreview");
    const modalTitle = document.getElementById("modalTitle");
    const modalTag = document.getElementById("modalTag");
    const modalTagText = document.getElementById("modalTagText");
    const modalDesc = document.getElementById("modalDesc");
    const modalLink = document.getElementById("modalLink");
    const modalUrlLabel = document.getElementById("modalUrlLabel");
    let lastFocused = null;

    function prettyUrl(url) {
      if (!url || url === "#") return "preview.site";
      return url.replace(/^https?:\/\//, "").replace(/\/$/, "");
    }

    function openModal(index) {
      const c = CASES[index];
      if (!c) return;

      modalPreview.src = c.preview || "";
      modalPreview.alt = c.title || "";
      modalTitle.textContent = c.title || "";
      modalTagText.textContent = c.tag || "";
      modalDesc.textContent = c.desc || "";
      modalLink.href = c.url || "#";
      modalUrlLabel.textContent = prettyUrl(c.url);

      lastFocused = document.activeElement;
      modal.classList.add("is-open");
      modal.setAttribute("aria-hidden", "false");
      document.body.style.overflow = "hidden";
      modal.querySelector(".modal__close").focus();
    }

    function closeModal() {
      modal.classList.remove("is-open");
      modal.setAttribute("aria-hidden", "true");
      document.body.style.overflow = "";
      if (lastFocused) lastFocused.focus();
    }

    // Event delegation: cards are rendered dynamically, so bind on the track
    if (track) {
      track.addEventListener("click", (e) => {
        const card = e.target.closest("[data-case-index]");
        if (card) openModal(Number(card.dataset.caseIndex));
      });
      track.addEventListener("keydown", (e) => {
        const card = e.target.closest("[data-case-index]");
        if (card && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          openModal(Number(card.dataset.caseIndex));
        }
      });
    }

    modal.querySelectorAll("[data-modal-close]").forEach((el) => {
      el.addEventListener("click", closeModal);
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && modal.classList.contains("is-open"))
        closeModal();
    });
  }
})();

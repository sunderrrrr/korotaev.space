const screenshotName = /^[a-z0-9][a-z0-9_-]*\.(?:webp|png|jpe?g|avif)$/i;
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

function reportGoal(name, context) {
  document.dispatchEvent(new CustomEvent("portfolio:goal", { detail: { name, context } }));
}

document.addEventListener("click", (event) => {
  const link = event.target.closest("a[data-goal]");
  if (link) reportGoal(link.dataset.goal, link.dataset.context);
});

function getWebsiteUrl(value) {
  try {
    const url = new URL(value);
    if ((url.protocol === "https:" || url.protocol === "http:") && !url.username && !url.password) {
      return url.href;
    }
  } catch {
    return null;
  }
  return null;
}

function initArchive(section) {
  const pageSize = 6;
  const number = (value) => String(value).padStart(2, "0");
  const works = (typeof portfolioWorks !== "undefined" && Array.isArray(portfolioWorks) ? portfolioWorks : [])
    .map((work, index) => ({
      ...work,
      anchor: work?.anchor ?? `work-title-${index + 1}`,
      url: getWebsiteUrl(work?.url),
    }))
    .filter((work) => typeof work.screenshot === "string" && screenshotName.test(work.screenshot) &&
      ["title", "type", "task", "solution", "benefit"].every((key) => typeof work[key] === "string" && work[key].trim()));

  const archive = section.querySelector(".work__archive");
  const status = section.querySelector(".work__status");
  const count = section.querySelector(".work__count");
  count.textContent = number(works.length);
  if (!works.length) {
    status.textContent = "Работы пока не добавлены";
    return;
  }

  const filters = [...section.querySelectorAll("[data-filter]")];
  const toggle = section.querySelector(".work__toggle");
  const list = section.querySelector(".work__list");
  const pages = section.querySelector(".work__pages");
  const prev = pages.querySelector("[data-work-prev]");
  const next = pages.querySelector("[data-work-next]");
  const pageNumber = pages.querySelector(":scope > span");
  const project = section.querySelector(".project");
  const heading = project.querySelector("h3");
  const screenshot = project.querySelector(".project__image");
  const website = project.querySelector(".project__link");
  const viewed = new Set();
  let inView = false;
  let results = works;
  let page = 0;
  let current;

  function reportView() {
    if (!inView || !current || viewed.has(current)) return;
    viewed.add(current);
    reportGoal("case_view", current.screenshot);
  }

  function showProject(work) {
    for (const button of list.querySelectorAll("button")) {
      button.setAttribute("aria-pressed", String(results[button.value] === work));
    }
    toggle.querySelector(".work__number").textContent = number(results.indexOf(work) + 1);
    toggle.querySelector(".work__selection").textContent = work.title;
    toggle.setAttribute("aria-label", `Выбрать проект. Сейчас выбран «${work.title}»`);
    if (work === current) return;

    const direction = !current ? "" : works.indexOf(work) > works.indexOf(current) ? "forward" : "back";
    current = work;
    screenshot.id = work.anchor;
    heading.textContent = work.title;
    project.querySelector(".project__type").textContent = work.type;
    project.querySelector("details").open = false;
    for (const field of project.querySelectorAll("[data-case-field]")) {
      field.textContent = work[field.dataset.caseField];
    }
    project.querySelector("[data-case-benefit-title]").textContent = work.benefitTitle ?? "Польза для бизнеса";

    const image = new Image();
    image.alt = `Скриншот проекта «${work.title}»`;
    image.decoding = "async";
    image.loading = direction ? "eager" : "lazy";
    image.onload = () => { image.dataset.reveal = direction; };
    image.src = `assets/cases/${work.screenshot}`;
    screenshot.href = image.src;
    screenshot.dataset.context = work.screenshot;
    screenshot.replaceChildren(image);

    website.hidden = !work.url;
    if (work.url) website.href = work.url;
    else website.removeAttribute("href");
    website.dataset.context = work.screenshot;
    reportView();
  }

  function renderPage(selected) {
    const start = page * pageSize;
    const total = Math.ceil(results.length / pageSize);
    const items = results.slice(start, start + pageSize);
    list.replaceChildren();
    for (const [offset, work] of items.entries()) {
      const row = document.createElement("li");
      const button = document.createElement("button");
      const index = document.createElement("span");
      const label = document.createElement("span");
      index.className = "work__number";
      index.textContent = number(start + offset + 1);
      label.className = "button__label";
      label.textContent = work.title;
      button.className = "button button--plain";
      button.type = "button";
      button.value = start + offset;
      button.setAttribute("aria-controls", project.id);
      if (work.category) button.setAttribute("aria-label", `${work.title} - ${work.category}`);
      button.append(index, label);
      row.append(button);
      list.append(row);
    }
    pages.hidden = total < 2;
    pageNumber.textContent = `${number(page + 1)} / ${number(total)}`;
    prev.disabled = page === 0;
    next.disabled = page === total - 1;
    showProject(selected ?? items[0]);
  }

  function setFilter(group, selected) {
    results = group === "all" ? works : works.filter((work) => work.group === group);
    for (const button of filters) button.setAttribute("aria-pressed", String(button.dataset.filter === group));
    page = selected ? Math.floor(results.indexOf(selected) / pageSize) : 0;
    toggle.setAttribute("aria-expanded", "false");
    renderPage(selected);
  }

  for (const filter of filters) {
    const group = filter.dataset.filter;
    filter.disabled = group !== "all" && !works.some((work) => work.group === group);
    filter.addEventListener("click", () => {
      if (filter.getAttribute("aria-pressed") !== "true") setFilter(group);
    });
  }

  toggle.addEventListener("click", () => {
    toggle.setAttribute("aria-expanded", String(toggle.getAttribute("aria-expanded") !== "true"));
  });
  function closePicker() {
    if (!toggle.offsetWidth) return;
    toggle.setAttribute("aria-expanded", "false");
    toggle.focus();
  }
  section.querySelector(".work__picker").addEventListener("keydown", (event) => {
    if (event.key === "Escape") closePicker();
  });
  list.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;
    showProject(results[button.value]);
    closePicker();
  });

  function changePage(delta) {
    page += delta;
    renderPage();
    if (prev.disabled || next.disabled) (prev.disabled ? next : prev).focus({ preventScroll: true });
  }
  prev.addEventListener("click", () => changePage(-1));
  next.addEventListener("click", () => changePage(1));

  function linkedWork() {
    return works.find((work) => work.anchor === location.hash.slice(1));
  }
  archive.hidden = false;
  setFilter("all", linkedWork());
  window.addEventListener("hashchange", () => {
    const work = linkedWork();
    if (!work) return;
    setFilter("all", work);
    section.scrollIntoView();
  });

  new IntersectionObserver(([entry]) => {
    inView = entry.intersectionRatio >= 0.2;
    reportView();
  }, { threshold: 0.2 }).observe(screenshot);
}

initArchive(document.querySelector("#work"));

for (const question of document.querySelectorAll(".questions details")) {
  const summary = question.querySelector("summary");
  if (typeof question.animate !== "function") continue;

  let motion;
  let nextOpen;

  function settleQuestion() {
    if (!motion) return;
    question.open = nextOpen;
    motion.cancel();
    motion = null;
    question.classList.remove("is-animating", "is-closing");
  }

  summary.addEventListener("click", (event) => {
    if (reducedMotion.matches) return;
    event.preventDefault();

    const from = question.getBoundingClientRect().height;
    nextOpen = motion ? !nextOpen : !question.open;
    motion?.cancel();

    question.open = nextOpen;
    const to = question.getBoundingClientRect().height;
    question.open = true;
    question.classList.add("is-animating");
    question.classList.toggle("is-closing", !nextOpen);

    const animation = question.animate([
      { height: `${from}px` },
      { height: `${to}px` },
    ], {
      duration: nextOpen ? 420 : 360,
      easing: "cubic-bezier(0.25, 0.7, 0.35, 1)",
      fill: "both",
    });

    motion = animation;
    animation.onfinish = () => {
      if (motion === animation) settleQuestion();
    };
  });

  reducedMotion.addEventListener("change", settleQuestion);
}

const hero = document.querySelector("[data-hero]");
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const contactTelegram = document.querySelector("[data-contact-telegram]");
const defaultContactHref = contactTelegram?.href;

const topbar = document.querySelector(".topbar");
if (hero && topbar) {
  const syncHeroHeight = () => {
    const height = topbar.getBoundingClientRect().height;
    document.body.style.setProperty("--topbar-height", `${height}px`);
  };
  syncHeroHeight();
  if ("ResizeObserver" in window) {
    new ResizeObserver(syncHeroHeight).observe(topbar);
  } else {
    window.addEventListener("resize", syncHeroHeight);
  }
}

const magneticMotion = matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)");
let magneticButton;
let magneticFrame = 0;
let magneticPointer;

function resetPull() {
  cancelAnimationFrame(magneticFrame);
  magneticFrame = 0;
  magneticButton?.style.removeProperty("--pull-x");
  magneticButton?.style.removeProperty("--pull-y");
  magneticButton = null;
}

document.addEventListener("pointermove", (event) => {
  if (!magneticMotion.matches || event.pointerType !== "mouse") return;
  const control = event.target.closest(".button:not(:disabled)");
  if (control !== magneticButton) resetPull();
  if (!control) return;
  magneticButton = control;
  magneticPointer = event;
  if (magneticFrame) return;

  magneticFrame = requestAnimationFrame(() => {
    magneticFrame = 0;
    const bounds = control.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    const x = clamp((magneticPointer.clientX - bounds.left) / bounds.width - 0.5, -0.5, 0.5);
    const y = clamp((magneticPointer.clientY - bounds.top) / bounds.height - 0.5, -0.5, 0.5);
    control.style.setProperty("--pull-x", `${x * 10}px`);
    control.style.setProperty("--pull-y", `${y * 7}px`);
  });
}, { passive: true });

document.addEventListener("pointerout", (event) => {
  if (magneticButton && !magneticButton.contains(event.relatedTarget)) resetPull();
});
document.addEventListener("pointercancel", resetPull);
magneticMotion.addEventListener("change", resetPull);

function syncContactDraft() {
  if (!contactTelegram) return;
  const message = location.hash === "#contact" ? history.state?.contactMessage : null;
  const url = new URL(defaultContactHref);
  if (typeof message === "string" && message) url.searchParams.set("text", message);
  contactTelegram.href = url.href;
}

syncContactDraft();
window.addEventListener("popstate", syncContactDraft);
window.addEventListener("hashchange", syncContactDraft);

let anchorFrame = 0;

function stopAnchorScroll() {
  cancelAnimationFrame(anchorFrame);
  anchorFrame = 0;
}

for (const event of ["wheel", "touchstart", "pointerdown", "popstate", "hashchange"]) {
  window.addEventListener(event, stopAnchorScroll, { passive: true });
}
window.addEventListener("keydown", (event) => {
  if (["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " ", "Tab", "Escape"].includes(event.key)) {
    stopAnchorScroll();
  }
});
reducedMotion.addEventListener("change", stopAnchorScroll);

document.addEventListener("click", (event) => {
  const link = event.target.closest('a[href^="#"]');
  if (!link || link.target || link.hasAttribute("download") || event.defaultPrevented ||
      event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey ||
      link.hash === "#main") return;

  const isContact = link.hash === "#contact";
  if (reducedMotion.matches && !isContact) return;

  const target = document.getElementById(link.hash.slice(1));
  if (!target) return;

  event.preventDefault();
  stopAnchorScroll();
  const contactMessage = isContact ? link.dataset.contactMessage ?? null : null;
  if (location.hash !== link.hash || (history.state?.contactMessage ?? null) !== contactMessage) {
    history.pushState(contactMessage ? { contactMessage } : null, "", link.hash);
  }
  syncContactDraft();

  // Keep the keyboard navigation position at the destination without jumping there.
  if (target.tabIndex < 0 && !target.hasAttribute("tabindex")) {
    target.setAttribute("tabindex", "-1");
    target.addEventListener("blur", () => target.removeAttribute("tabindex"), { once: true });
  }
  target.focus({ preventScroll: true });

  if (reducedMotion.matches) {
    target.scrollIntoView();
    return;
  }

  const root = document.documentElement;
  const padding = parseFloat(getComputedStyle(root).scrollPaddingTop) || 0;
  const start = scrollY;
  const end = clamp(start + target.getBoundingClientRect().top - padding, 0, root.scrollHeight - root.clientHeight);
  const distance = end - start;
  if (Math.abs(distance) < 1) return;

  const duration = clamp(280 + Math.abs(distance) * 0.15, 350, 850);
  let startTime;
  function scrollFrame(time) {
    startTime ??= time;
    const progress = Math.min((time - startTime) / duration, 1);
    const eased = progress * progress * progress * (10 + progress * (-15 + progress * 6));
    window.scrollTo(0, start + distance * eased);
    anchorFrame = progress < 1 ? requestAnimationFrame(scrollFrame) : 0;
  }
  anchorFrame = requestAnimationFrame(scrollFrame);
});

const visual = document.querySelector("[data-orbital-visual]");
if (visual) {
  const capsule = visual.querySelector(".hero__capsule-frame img");
  const root = document.documentElement;
  const pending = "capsule-pending";

  function finishArrival(event) {
    if (event && event.animationName !== "capsule-arrival") return;
    root.classList.remove(pending);
    visual.classList.remove("is-arriving");
  }

  function startArrival() {
    if (!root.classList.contains(pending)) return;
    const bounds = visual.getBoundingClientRect();
    if (!reducedMotion.matches && !document.hidden && bounds.bottom > 0 && bounds.top < innerHeight) {
      visual.classList.add("is-arriving");
    }
    root.classList.remove(pending);
  }

  if (root.classList.contains(pending) && capsule.decode) {
    capsule.addEventListener("animationend", finishArrival);
    capsule.addEventListener("animationcancel", finishArrival);
    reducedMotion.addEventListener("change", () => finishArrival());
    capsule.decode().then(startArrival, () => finishArrival());
  } else {
    finishArrival();
  }

  document.querySelector("[data-brand]").addEventListener("dblclick", () => {
    if (!reducedMotion.matches) visual.classList.add("is-echoing");
  });
  const resetEcho = () => visual.classList.remove("is-echoing");
  visual.addEventListener("animationend", (event) => {
    if (event.animationName === "orbit-echo") resetEcho();
  });
  reducedMotion.addEventListener("change", resetEcho);
}

if (hero && visual) {
  const archiveHeading = document.querySelector(".work__heading");
  const beacon = visual.querySelector(".orbit-beacon");
  const orbitArcs = Array.from(visual.querySelectorAll(".orbit-line"), (line) => {
    const path = visual.querySelector(line.getAttribute("href"));
    return { path, plane: line.parentNode, length: path.getTotalLength() };
  });
  const orbitDuration = 8000;
  let visible = false;
  let frame = 0;
  let beaconFrame = 0;
  let orbitTime = 5000;
  let previousBeaconTime;

  function moveBeacon(time) {
    previousBeaconTime ??= time;
    orbitTime = (orbitTime + time - previousBeaconTime) % orbitDuration;
    previousBeaconTime = time;

    const arcProgress = (orbitTime / orbitDuration) * orbitArcs.length;
    const arcIndex = Math.floor(arcProgress);
    const { path, plane, length } = orbitArcs[arcIndex];
    const { x, y } = path.getPointAtLength((arcProgress - arcIndex) * length);
    if (beacon.parentNode !== plane) plane.append(beacon);
    beacon.setAttribute("transform", `translate(${x} ${y})`);
    beaconFrame = requestAnimationFrame(moveBeacon);
  }

  function easeBetween(progress, start, end) {
    const t = clamp((progress - start) / (end - start), 0, 1);
    return t * t * (3 - 2 * t);
  }

  function paintHeroScroll() {
    frame = 0;
    if (reducedMotion.matches || document.hidden) return;
    const travel = clamp(scrollY / hero.getBoundingClientRect().height, 0, 1);
    const zoom = easeBetween(travel, 0, 0.4);
    const archiveProgress = easeBetween(travel, 0.46, 0.92);
    const archiveEntry = easeBetween(archiveProgress, 0.18, 1);

    hero.style.setProperty("--hero-scroll", travel.toFixed(4));
    visual.style.setProperty("--capsule-zoom", zoom);
    archiveHeading?.style.setProperty("--archive-entry", archiveEntry.toFixed(4));
  }

  function scheduleHeroScroll() {
    if (!reducedMotion.matches && !document.hidden && !frame) {
      frame = requestAnimationFrame(paintHeroScroll);
    }
  }

  function syncMotion() {
    const active = visible && !reducedMotion.matches && !document.hidden;
    if (active && !beaconFrame) {
      beaconFrame = requestAnimationFrame(moveBeacon);
    } else if (!active && beaconFrame) {
      cancelAnimationFrame(beaconFrame);
      beaconFrame = 0;
      previousBeaconTime = undefined;
    }
    scheduleHeroScroll();
  }

  syncMotion();
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    syncMotion();
  }).observe(hero);
  window.addEventListener("scroll", () => {
    if (visible) scheduleHeroScroll();
  }, { passive: true });
  window.addEventListener("resize", scheduleHeroScroll);
  window.addEventListener("pageshow", syncMotion);
  document.addEventListener("visibilitychange", syncMotion);
  reducedMotion.addEventListener("change", syncMotion);
}

const portrait = document.querySelector(".about__portrait");
if (portrait && !reducedMotion.matches) {
  const reveal = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    portrait.classList.add("is-visible");
    reveal.disconnect();
  });
  reveal.observe(portrait);
}

const workList = document.querySelector(".work__list");
const workTemplate = document.querySelector("#work-template");
const dialog = document.querySelector("#case-preview");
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

if (workList && workTemplate) {
  const entries = typeof portfolioWorks !== "undefined" && Array.isArray(portfolioWorks) ? portfolioWorks : [];
  const cards = document.createDocumentFragment();
  const workContact = workList.parentElement.querySelector(".work__contact");
  const caseFields = ["type", "task", "solution", "benefit"];

  for (const [index, work] of entries.entries()) {
    if (typeof work?.screenshot !== "string" || !screenshotName.test(work.screenshot) ||
      typeof work.title !== "string" || !work.title.trim() ||
      caseFields.some((field) => typeof work[field] !== "string" || !work[field].trim())) {
      continue;
    }

    const card = workTemplate.content.firstElementChild.cloneNode(true);
    const heading = card.querySelector("h3");
    heading.id = work.anchor ?? `work-title-${index + 1}`;
    heading.textContent = work.title;
    card.setAttribute("aria-labelledby", heading.id);
    card.dataset.case = work.screenshot;
    for (const field of caseFields) {
      card.querySelector(`[data-case-field="${field}"]`).textContent = work[field];
    }
    const benefitTitle = card.querySelector("[data-case-benefit-title]");
    benefitTitle.textContent = work.benefitTitle ?? benefitTitle.textContent;

    const preview = card.querySelector("[data-case-preview]");
    const screenshot = `assets/cases/${work.screenshot}`;
    preview.href = screenshot;
    preview.setAttribute("aria-label", `Открыть скриншот проекта «${work.title}»`);

    const image = new Image();
    image.alt = "";
    image.loading = "lazy";
    image.decoding = "async";
    image.src = screenshot;
    preview.querySelector(".project__image").append(image);

    const website = card.querySelector(".project__link");
    const url = getWebsiteUrl(work.url);
    if (url) {
      website.href = url;
      website.dataset.context = card.dataset.case;
    } else {
      website.remove();
    }
    if (workContact) {
      const caseContact = workContact.cloneNode(true);
      caseContact.removeAttribute("data-enter");
      card.querySelector(".project__actions").prepend(caseContact);
    }
    cards.append(card);
  }

  if (cards.childElementCount) {
    workList.append(cards);
    workContact?.remove();
  } else {
    workList.textContent = "Работы пока не добавлены";
  }
}

let workInView = false;
const viewedCases = new WeakSet();

function reportCaseView() {
  const slide = workList.querySelector(".project:not([inert])");
  if (!workInView || !slide || viewedCases.has(slide)) return;
  viewedCases.add(slide);
  reportGoal("case_view", slide.dataset.case);
}

if (workList?.firstElementChild) {
  new IntersectionObserver(([entry]) => {
    workInView = entry.intersectionRatio >= 0.2;
    reportCaseView();
  }, { threshold: 0.2 }).observe(workList);
}

if (workList?.childElementCount > 1) {
  const slides = [...workList.children];
  const controls = document.querySelector(".work__controls");
  const projectSelect = controls.querySelector(".work__select");
  const position = document.querySelector(".work__position");
  const media = slides.map((slide) => slide.querySelector(".project__media"));
  let current = -1;
  let requested = null;

  workList.classList.add("work__list--carousel");
  workList.tabIndex = 0;
  workList.setAttribute("role", "region");
  workList.setAttribute("aria-label", "Проекты в карусели");
  for (const slide of slides) {
    projectSelect.add(new Option(slide.querySelector("h3").textContent));
  }
  controls.hidden = false;

  function showPosition(index) {
    if (current === index) return;
    const focused = document.activeElement;
    const focusInControls = controls.contains(focused);
    if (!focusInControls && slides[current]?.contains(focused)) {
      workList.focus({ preventScroll: true });
    }

    current = index;
    media[index].append(controls);
    slides.forEach((slide, i) => { slide.inert = i !== index; });
    projectSelect.selectedIndex = index;
    if (focusInControls) focused.focus({ preventScroll: true });
    position.textContent = `${projectSelect.options[index].text}: ${index + 1} из ${slides.length}`;
    reportCaseView();
  }

  function goTo(index, animate = true) {
    const wraps = index < 0 || index >= slides.length;
    requested = (index + slides.length) % slides.length;
    const left = requested * workList.getBoundingClientRect().width;
    const behavior = !animate || reducedMotion.matches || wraps ? "auto" : "smooth";
    workList.scrollTo({ left, behavior });

    if (Math.abs(workList.scrollLeft - left) < 1) {
      showPosition(requested);
      requested = null;
    }
  }

  controls.querySelector("[data-work-prev]").addEventListener("click", () => goTo((requested ?? current) - 1));
  controls.querySelector("[data-work-next]").addEventListener("click", () => goTo((requested ?? current) + 1));
  projectSelect.addEventListener("change", () => goTo(projectSelect.selectedIndex, false));

  workList.addEventListener("keydown", (event) => {
    if (event.target !== workList) return;
    const index = requested ?? current;
    switch (event.key) {
      case "ArrowLeft": goTo(index - 1); break;
      case "ArrowRight": goTo(index + 1); break;
      case "Home": goTo(0); break;
      case "End": goTo(slides.length - 1); break;
      default: return;
    }
    event.preventDefault();
  });

  function trackCurrentSlide() {
    const width = workList.getBoundingClientRect().width;
    if (!width) return;
    const left = workList.scrollLeft;
    if (requested !== null && Math.abs(left - requested * width) > 2) return;
    requested = null;
    const index = Math.max(0, Math.min(slides.length - 1, Math.round(left / width)));
    showPosition(index);
  }

  workList.addEventListener("scroll", trackCurrentSlide, { passive: true });
  workList.addEventListener("pointerdown", () => { requested = null; }, { passive: true });
  workList.addEventListener("wheel", () => { requested = null; }, { passive: true });

  function selectLinkedWork() {
    const id = location.hash.slice(1);
    const index = slides.findIndex((slide) => slide.getAttribute("aria-labelledby") === id);
    if (index >= 0) goTo(index, false);
  }

  showPosition(0);
  selectLinkedWork();
  window.addEventListener("hashchange", selectLinkedWork);
}

if (workList && typeof dialog?.showModal === "function") {
  const title = dialog.querySelector("#preview-title");
  const original = dialog.querySelector(".preview-dialog__footer a");
  const image = new Image();
  image.decoding = "async";
  dialog.querySelector(".preview-dialog__media").append(image);
  let opener;

  for (const preview of workList.querySelectorAll("[data-case-preview]")) {
    preview.setAttribute("aria-haspopup", "dialog");
  }

  workList.addEventListener("click", (event) => {
    const preview = event.target.closest("[data-case-preview]");
    if (!preview || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.defaultPrevented) {
      return;
    }

    const project = preview.closest(".project");
    const name = project.querySelector("h3").textContent;
    event.preventDefault();
    opener = preview;
    title.textContent = name;
    image.alt = `Скриншот проекта «${name}»`;
    image.src = preview.href;
    original.href = preview.href;
    dialog.showModal();
    reportGoal("case_preview", project.dataset.case);
  });

  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) {
      dialog.close();
    }
  });

  dialog.addEventListener("close", () => opener?.focus({ preventScroll: true }));
}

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

if ("IntersectionObserver" in window) {
  const entryInset = 64;
  const entryObserver = new IntersectionObserver((entries, observer) => {
    let order = 0;
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;

      const element = entry.target;
      observer.unobserve(element);
      element.classList.remove("will-enter");
      if (reducedMotion.matches || document.hidden || element.matches(":focus-within")) continue;

      element.style.setProperty("--enter-delay", `${Math.min(order, 3) * 44}ms`);
      element.classList.add("is-entering");
      order += 1;
    }
  }, { rootMargin: `0px 0px -${entryInset}px` });

  // Content already in view stays visible on reload, including when opening a section link.
  const entryLine = document.documentElement.clientHeight - entryInset;
  const upcoming = [...document.querySelectorAll("[data-enter]")]
    .filter((element) => element.getBoundingClientRect().top >= entryLine);
  for (const element of upcoming) {
    element.classList.add("will-enter");
    entryObserver.observe(element);
  }

  function clearEntryMotion(event) {
    if (event.animationName !== "content-arrival") return;
    event.target.classList.remove("is-entering");
    event.target.style.removeProperty("--enter-delay");
  }

  document.addEventListener("animationend", clearEntryMotion);
  document.addEventListener("animationcancel", clearEntryMotion);
}

const hero = document.querySelector("[data-hero]");
const pointerMotion = matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)");
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const contactTelegram = document.querySelector("[data-contact-telegram]");
const defaultContactHref = contactTelegram?.href;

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

function trackPointer(element, xProperty, yProperty, xRange, yRange, target = element) {
  let frame = 0;
  let pointerX;
  let pointerY;

  function reset() {
    cancelAnimationFrame(frame);
    frame = 0;
    target.style.removeProperty(xProperty);
    target.style.removeProperty(yProperty);
  }

  element.addEventListener("pointermove", (event) => {
    if (!pointerMotion.matches || event.pointerType !== "mouse") return;
    pointerX = event.clientX;
    pointerY = event.clientY;
    if (frame) return;

    frame = requestAnimationFrame(() => {
      frame = 0;
      const bounds = element.getBoundingClientRect();
      const x = clamp((pointerX - bounds.left) / bounds.width - 0.5, -0.5, 0.5);
      const y = clamp((pointerY - bounds.top) / bounds.height - 0.5, -0.5, 0.5);
      target.style.setProperty(xProperty, `${(x * xRange).toFixed(2)}px`);
      target.style.setProperty(yProperty, `${(y * yRange).toFixed(2)}px`);
    });
  }, { passive: true });

  element.addEventListener("pointerleave", reset);
  pointerMotion.addEventListener("change", reset);
}

for (const button of document.querySelectorAll("[data-magnetic]")) {
  trackPointer(button, "--pull-x", "--pull-y", 8, 6);
}

for (const preview of document.querySelectorAll("[data-case-preview]")) {
  trackPointer(preview, "--preview-x", "--preview-y", 10, 7);
}

const visual = document.querySelector("[data-orbital-visual]");
if (visual) {
  if (hero) trackPointer(hero, "--orbit-x", "--orbit-y", 26, 18, visual);

  let onScreen = false;
  function syncVisual() {
    visual.classList.toggle("is-visible", onScreen && !document.hidden);
  }

  new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
    syncVisual();
  }).observe(visual);
  document.addEventListener("visibilitychange", syncVisual);

  const capsule = visual.querySelector(".hero__capsule-frame img");
  const root = document.documentElement;
  const pending = "capsule-pending";

  function syncReflectionMask() {
    if (capsule.naturalWidth) {
      capsule.parentElement.style.setProperty("--capsule-mask", `url("${capsule.currentSrc}")`);
    }
  }

  capsule.addEventListener("load", syncReflectionMask);
  if (capsule.complete) syncReflectionMask();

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

  const echo = visual.querySelector(".orbit-echo");
  document.querySelector("[data-brand]").addEventListener("dblclick", () => {
    if (!reducedMotion.matches) echo.classList.add("is-active");
  });
  const resetEcho = () => echo.classList.remove("is-active");
  echo.addEventListener("animationend", resetEcho);
  reducedMotion.addEventListener("change", resetEcho);
}

const paymentSteps = document.querySelector(".payment__steps");
if (paymentSteps && "ResizeObserver" in window) {
  const paymentRows = [...paymentSteps.children];
  const stopProperties = ["--payment-mobile-first-y", "--payment-mobile-second-y", "--payment-mobile-third-y"];

  const paymentObserver = new ResizeObserver(() => {
    const positions = paymentRows.map((row) => row.offsetTop + row.firstElementChild.offsetHeight / 2);
    stopProperties.forEach((property, index) => {
      paymentSteps.style.setProperty(property, `${positions[index]}px`);
    });
    paymentSteps.classList.add("has-mobile-stops");
  });

  paymentObserver.observe(paymentSteps);
  for (const row of paymentRows) paymentObserver.observe(row);
}

const trajectorySections = document.querySelectorAll("[data-trajectory]");
if (trajectorySections.length) {
  const active = new Set();
  const values = new WeakMap();
  const process = document.querySelector("#process");
  const contact = document.querySelector("#contact");
  const signal = contact.querySelector(".signal__diagram");
  const processLayout = process.querySelector(".process__inner");
  const processPlate = process.querySelector(".process__plate");
  const processGraph = process.querySelector(".route svg");
  const processList = process.querySelector(".process__list");
  const phases = [...processList.children];
  const stackedProcess = matchMedia("(max-width: 900px)");
  const path = document.querySelector("#project-trajectory");
  const trace = path.parentElement;
  const marker = document.querySelector("[data-trajectory-marker]");
  const pathLength = path.getTotalLength();
  const phaseStops = [0, ...[204, 349].map((stationX) => {
    // The path moves monotonically to the right, so find each station by its X coordinate.
    let start = 0;
    let end = pathLength;
    while (end - start > 0.05) {
      const midpoint = (start + end) / 2;
      if (path.getPointAtLength(midpoint).x < stationX) start = midpoint;
      else end = midpoint;
    }
    return end / pathLength;
  }), 1];
  trace.setAttribute("stroke-dasharray", pathLength);
  trace.setAttribute("stroke-dashoffset", pathLength);
  let routeProgress;
  let routeTarget;
  let routeTime;
  let currentPhase;
  let routeFrame = 0;
  let routeMotionFrame = 0;

  function positionPhaseIndicator() {
    if (!currentPhase) return;
    processList.style.setProperty("--phase-top", `${currentPhase.offsetTop}px`);
    processList.style.setProperty("--phase-scale", currentPhase.offsetHeight / 100);
  }

  if ("ResizeObserver" in window) {
    new ResizeObserver(positionPhaseIndicator).observe(processList);
  }

  function getRouteTarget(viewportHeight) {
    if (stackedProcess.matches) {
      const cue = viewportHeight * 0.44;
      const listTop = processList.getBoundingClientRect().top;
      const rowTops = phases.map((row) => listTop + row.offsetTop);
      const next = rowTops.findIndex((top) => top > cue);
      if (next === 0) return 0;
      if (next === -1) return 1;
      const start = next - 1;
      const progressBetweenRows = (cue - rowTops[start]) / (rowTops[next] - rowTops[start]);
      return phaseStops[start] + progressBetweenRows * (phaseStops[next] - phaseStops[start]);
    }

    // Use the position in the grid so sticking the diagram does not freeze its progress.
    const flowOffset = processLayout.getBoundingClientRect().top - processPlate.getBoundingClientRect().top;
    const bounds = processGraph.getBoundingClientRect();
    const center = bounds.top + bounds.height / 2 + flowOffset;
    return clamp((viewportHeight * 0.97 - center) / (viewportHeight * 0.90), 0, 1);
  }

  function paintRoute(time) {
    routeMotionFrame = 0;
    if (!active.has(process) || reducedMotion.matches || document.hidden) {
      routeTime = undefined;
      return;
    }

    const elapsed = routeTime === undefined ? 1000 / 60 : Math.min(time - routeTime, 50);
    const progressGap = routeTarget - routeProgress;
    routeProgress = routeProgress === undefined || Math.abs(progressGap) < 0.001
      ? routeTarget
      : routeProgress + progressGap * (1 - Math.exp(-elapsed / 85));

    const distance = pathLength * routeProgress;
    const point = path.getPointAtLength(distance);
    trace.setAttribute("stroke-dashoffset", pathLength - distance);
    marker.setAttribute("cx", point.x.toFixed(2));
    marker.setAttribute("cy", point.y.toFixed(2));

    const nextPhase = phases[phaseStops.findLastIndex((stop) => routeProgress + 0.0015 >= stop)];
    if (currentPhase !== nextPhase) {
      currentPhase?.classList.remove("is-current");
      currentPhase = nextPhase;
      positionPhaseIndicator();
      currentPhase?.classList.add("is-current");
    }

    if (routeProgress === routeTarget) {
      routeTime = undefined;
    } else {
      routeTime = time;
      routeMotionFrame = requestAnimationFrame(paintRoute);
    }
  }

  function setProgress(element, progress) {
    const value = progress.toFixed(3);
    if (value === values.get(element)) return false;
    values.set(element, value);
    element.style.setProperty("--trajectory", value);
    return true;
  }

  function paintTrajectories() {
    routeFrame = 0;
    if (reducedMotion.matches || document.hidden) return;
    const height = document.documentElement.clientHeight;
    const remaining = document.documentElement.scrollHeight - scrollY - height;

    for (const section of active) {
      if (section === hero) {
        const travel = clamp(scrollY / hero.getBoundingClientRect().height, 0, 1);
        setProgress(hero, 0.25 + 0.75 * travel);
      }

      if (section === contact) {
        const top = contact.getBoundingClientRect().top;
        const start = height * 0.89;
        const end = Math.max(top - remaining, height * 0.31);
        setProgress(contact, clamp((start - top) / Math.max(start - end, 1), 0, 1));
      }

      if (section === process) {
        routeTarget = getRouteTarget(height);
        if (routeTarget !== routeProgress && !routeMotionFrame) {
          routeMotionFrame = requestAnimationFrame(paintRoute);
        }
      }
    }
  }

  function scheduleTrajectories() {
    if (active.size && !reducedMotion.matches && !document.hidden && !routeFrame) {
      routeFrame = requestAnimationFrame(paintTrajectories);
    }
  }

  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) active.add(entry.target);
      else active.delete(entry.target);
    }
    scheduleTrajectories();
  });
  for (const section of trajectorySections) observer.observe(section);
  const signalThreshold = 0.3;
  new IntersectionObserver(([entry]) => {
    signal.classList.toggle("is-visible", entry.intersectionRatio >= signalThreshold);
  }, { threshold: signalThreshold }).observe(signal);
  window.addEventListener("scroll", scheduleTrajectories, { passive: true });
  window.addEventListener("resize", scheduleTrajectories);
  document.addEventListener("visibilitychange", scheduleTrajectories);

  reducedMotion.addEventListener("change", () => {
    routeProgress = undefined;
    if (reducedMotion.matches) {
      currentPhase?.classList.remove("is-current");
      currentPhase = undefined;
      const end = path.getPointAtLength(pathLength);
      marker.setAttribute("cx", end.x);
      marker.setAttribute("cy", end.y);
    }
    scheduleTrajectories();
  });

  scheduleTrajectories();
}

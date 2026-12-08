const workList = document.querySelector(".work__list");
const workTemplate = document.querySelector("#work-template");
const dialog = document.querySelector("#case-preview");
const screenshotName = /^[a-z0-9][a-z0-9_-]*\.(?:webp|png|jpe?g|avif)$/i;
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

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

  for (const [index, work] of entries.entries()) {
    if (typeof work?.screenshot !== "string" || !screenshotName.test(work.screenshot) ||
      typeof work.title !== "string" || !work.title.trim() ||
      typeof work.description !== "string" || !work.description.trim()) {
      continue;
    }

    const card = workTemplate.content.firstElementChild.cloneNode(true);
    const heading = card.querySelector("h3");
    heading.id = `work-title-${index + 1}`;
    heading.textContent = work.title;
    card.setAttribute("aria-labelledby", heading.id);
    card.querySelector(".project__index").textContent = `Проект ${String(cards.childElementCount + 1).padStart(2, "0")}`;
    card.querySelector(".project__description").textContent = work.description;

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
    } else {
      website.remove();
    }
    cards.append(card);
  }

  if (cards.childElementCount) {
    workList.append(cards);
  } else {
    workList.textContent = "Работы пока не добавлены.";
  }
}

if (workList?.childElementCount > 1) {
  const slides = [...workList.children];
  const controls = document.querySelector(".work__controls");
  const position = controls.querySelector(".work__position");
  let current = -1;
  let requested = null;

  workList.classList.add("work__list--carousel");
  workList.tabIndex = 0;
  workList.setAttribute("role", "region");
  workList.setAttribute("aria-label", "Проекты в карусели");
  controls.hidden = false;

  function showPosition(index) {
    if (current === index) return;
    if (slides[current]?.contains(document.activeElement)) {
      workList.focus({ preventScroll: true });
    }

    current = index;
    slides.forEach((slide, i) => { slide.inert = i !== index; });
    position.textContent = `${index + 1} из ${slides.length}`;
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
  });

  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) {
      dialog.close();
    }
  });

  dialog.addEventListener("close", () => opener?.focus({ preventScroll: true }));
}

const hero = document.querySelector("[data-hero]");
const canTrackPointer = matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)");

if (hero) {
  const visual = hero.querySelector("[data-orbital-visual]");
  const visibility = new IntersectionObserver(([entry]) => {
    visual.classList.toggle("is-visible", entry.isIntersecting);
  });
  visibility.observe(visual);

  let pointerFrame = 0;
  let pointerX = 0;
  let pointerY = 0;

  hero.addEventListener("pointermove", (event) => {
    if (!canTrackPointer.matches || event.pointerType !== "mouse") {
      return;
    }

    pointerX = event.clientX;
    pointerY = event.clientY;
    if (pointerFrame) return;

    pointerFrame = requestAnimationFrame(() => {
      pointerFrame = 0;
      const bounds = hero.getBoundingClientRect();
      const x = (pointerX - bounds.left) / bounds.width - 0.5;
      const y = (pointerY - bounds.top) / bounds.height - 0.5;
      hero.style.setProperty("--orbit-x", `${(x * 18).toFixed(2)}px`);
      hero.style.setProperty("--orbit-y", `${(y * 14).toFixed(2)}px`);
    });
  }, { passive: true });

  function resetPointer() {
    cancelAnimationFrame(pointerFrame);
    pointerFrame = 0;
    hero.style.removeProperty("--orbit-x");
    hero.style.removeProperty("--orbit-y");
  }

  hero.addEventListener("pointerleave", resetPointer);
  canTrackPointer.addEventListener("change", resetPointer);
}

const processSection = document.querySelector("[data-process]");

if (processSection) {
  let visible = false;
  let routeFrame = 0;

  function paintRoute() {
    routeFrame = 0;
    const height = document.documentElement.clientHeight;
    const travel = (height * 0.85 - processSection.getBoundingClientRect().top) / (height * 0.8);
    const progress = Math.max(0, Math.min(1, travel));
    processSection.style.setProperty("--route-progress", progress.toFixed(3));
  }

  function scheduleRoute() {
    if (visible && !reducedMotion.matches && !routeFrame) {
      routeFrame = requestAnimationFrame(paintRoute);
    }
  }

  const routeVisibility = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    scheduleRoute();
  });
  routeVisibility.observe(processSection);
  window.addEventListener("scroll", scheduleRoute, { passive: true });
  window.addEventListener("resize", scheduleRoute);
  reducedMotion.addEventListener("change", scheduleRoute);
}

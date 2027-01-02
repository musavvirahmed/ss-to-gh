function initBookshelf(shelf, selected) {
  if (!shelf) return;
  const volumes = [...shelf.querySelectorAll(".volume")];
  const stacked = matchMedia("(max-width: 767px)");
  let visible = volumes;
  let current = -1;
  let hoverTimer;
  function cancelHover() {
    clearTimeout(hoverTimer);
    hoverTimer = undefined;
  }

  function select(index, focus = false) {
    cancelHover();
    const target = volumes[index === -1 ? current : index];
    const top = target?.getBoundingClientRect().top;

    for (const i of new Set([current, index])) {
      if (i < 0) continue;
      const volume = volumes[i];
      volume.toggleAttribute("data-open", i === index);
      volume.querySelector("button").hidden = i === index;
      volume.querySelector("a").hidden = i !== index;
    }
    current = index;
    if (!focus) return;

    // Keep the selected book under the pointer when the previous cover closes.
    if (stacked.matches) {
      window.scrollBy(0, target.getBoundingClientRect().top - top);
    }
    target.querySelector(index === -1 ? "button" : "a").focus({ preventScroll: true });
    target.scrollIntoView({ block: "nearest", inline: "nearest" });
  }

  for (const [i, volume] of volumes.entries()) {
    const link = volume.querySelector("a");
    const title = link.querySelector("h2").textContent;
    const author = link.querySelector("p").textContent;
    const year = volume.parentElement.getAttribute("aria-label");
    const button = document.createElement("button");
    button.type = "button";
    button.setAttribute("aria-label", "Show " + title + " by " + author);
    const name = document.createElement("span");
    name.className = "now-building-card-p";
    name.textContent = title;
    const date = document.createElement("span");
    date.className = "now-building-title-lead";
    date.textContent = year === "Currently reading" ? "Now" : year;
    button.append(name);
    if (year !== "Finished") button.append(date);
    button.addEventListener("click", () => select(i, true));
    link.hidden = true;
    volume.prepend(button);

    // Skip books crossed in passing. Use actual movement so a shifting
    // shelf under a stationary cursor cannot override keyboard navigation.
    volume.addEventListener("pointermove", event => {
      if (event.pointerType !== "mouse" || stacked.matches || event.buttons || current === i) return;
      if (hoverTimer !== undefined) return;
      hoverTimer = setTimeout(() => select(i), 90);
    });
    volume.addEventListener("pointerleave", cancelHover);
    volume.addEventListener("pointerdown", cancelHover);

    volume.addEventListener("keydown", event => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const pos = visible.indexOf(volume);
      const keys = { ArrowLeft: pos - 1, ArrowRight: pos + 1, Home: 0, End: visible.length - 1 };
      if (stacked.matches) Object.assign(keys, { ArrowUp: pos - 1, ArrowDown: pos + 1 });
      if (event.key === "Escape" && current !== -1) {
        select(-1, true);
      } else if (Object.hasOwn(keys, event.key)) {
        event.preventDefault();
        const next = visible[Math.max(0, Math.min(visible.length - 1, keys[event.key]))];
        select(volumes.indexOf(next), true);
      }
    });
  }

  // The cover can grow past the edge of a horizontally scrolled shelf.
  shelf.addEventListener("transitionend", event => {
    if (event.propertyName === "flex-basis" && event.target === volumes[current]) {
      event.target.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
  });

  const initial = volumes.findIndex(volume => selected ? volume.id === selected : "#" + volume.id === location.hash);
  shelf.classList.add("ready");
  if (volumes.length <= 13) {
    select(Math.max(initial, 0));
  } else {
    const size = 12;
    const nav = document.createElement("nav");
    nav.className = "shelf-pages";
    nav.setAttribute("aria-label", "Browse books");
    nav.innerHTML = `
      <select class="now-building-card-p" aria-label="Filter books"><option value="">All books</option></select>
      <button class="now-building-card-p" aria-label="Previous books">←</button>
      <span class="now-building-card-p" aria-live="polite"></span>
      <button class="now-building-card-p" aria-label="Next books">→</button>`;
    shelf.before(nav);
    const [filter, back, count, forward] = nav.children;
    const group = volume => volume.parentElement.getAttribute("aria-label");
    for (const year of new Set(volumes.map(group))) {
      if (year !== "Finished") filter.add(new Option(year));
    }
    let page;
    function showPage(number, selected) {
      page = number;
      const matches = volumes.filter(v => !filter.value || group(v) === filter.value);
      const start = page * size;
      visible = matches.slice(start, start + size);
      for (const volume of volumes) volume.hidden = !visible.includes(volume);
      back.disabled = page === 0;
      forward.disabled = start + size >= matches.length;
      count.textContent = `${start + 1}–${start + visible.length} of ${matches.length}`;
      shelf.scrollLeft = 0;
      select(selected ?? volumes.indexOf(visible[0]));
    }
    filter.onchange = () => showPage(0);
    back.onclick = () => showPage(page - 1);
    forward.onclick = () => showPage(page + 1);
    showPage(Math.floor(Math.max(initial, 0) / size), Math.max(initial, 0));
  }
}

initBookshelf(document.querySelector(".books"));

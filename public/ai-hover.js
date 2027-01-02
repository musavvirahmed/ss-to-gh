// Adapted from the five AI prototype prints on musavvir.fyi.
// Each crop is [asset, left, top, width, height] in the original 1024px image.
(() => {
  const selector = '[data-sqsp-text-block-content] h1 a:is([href="/ai"],[href="/ai/"])';
  const desktop = matchMedia("(min-width: 800px) and (any-hover: hover) and (prefers-reduced-motion: no-preference)");
  const crops = [
    ["desktop",256,25,512,525], ["gogoro",385,23,254,528],
    ["android",391,25,243,522], ["pacs",183,33,701,510], ["activity",207,36,621,514],
  ];
  const layer = document.createElement("div");
  layer.className = "ai-scatter";
  layer.setAttribute("aria-hidden", "true");
  const label = document.createElement("span");
  label.className = "focus-copy";
  let timer, active;

  function mount() {
    if (!desktop.matches || layer.isConnected) return;
    for (const [file,x,y,w,h] of crops) {
      const print = document.createElement("span");
      print.className = "print";
      print.style.aspectRatio = w + "/" + h;
      const image = new Image();
      image.alt = "";
      image.style.cssText = `width:${1024/w*100}%;left:${-x/w*100}%;top:${-y/h*100}%`;
      image.src = "/assets/ai-hover/" + file + "-1024.avif";
      print.append(image);
      layer.append(print);
    }
    layer.append(label);
    document.body.append(layer);
  }

  function arrange() {
    if (!active) return;
    const rect = active.getBoundingClientRect();
    const cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2;
    if (cy < 0 || cy > innerHeight || !rect.width) return hide();
    const gap = rect.height / 2;
    const w = Math.min(rect.width * .54, innerWidth * .3, 210);
    const upper = Math.min(w, Math.max(0, cy-gap-12)*.92);
    const lower = Math.min(w, Math.max(0, innerHeight-cy-gap-12)*.95);
    function place(i, dx, dy, width, tilt, delay) {
      const print = layer.children[i];
      const height = width * crops[i][4] / crops[i][3];
      const angle = Math.abs(tilt) * Math.PI / 180;
      const px = (width*Math.cos(angle) + height*Math.sin(angle))/2 + 6;
      const py = (height*Math.cos(angle) + width*Math.sin(angle))/2 + 6;
      if (dy === 0) {
        const clearance = rect.width * .55 + 2 * px;
        if (innerWidth - cx < clearance) dx = -dx;
        print.hidden = Math.max(innerWidth - cx, cx) < clearance;
      } else {
        print.hidden = width < 24 || (dy < 0 ? cy : innerHeight-cy) < gap + 2*py;
      }
      const x = Math.min(innerWidth-px, Math.max(px,cx+dx)) - cx;
      const y = Math.min(innerHeight-py, Math.max(py,cy+dy)) - cy;
      Object.assign(print.style, {width: width+"px", left: cx+"px", top: cy+"px"});
      print.style.setProperty("--x", x+"px");
      print.style.setProperty("--y", y+"px");
      print.style.setProperty("--angle", tilt+"deg");
      print.style.setProperty("--delay", delay+"ms");
    }
    place(0, -w*.49, -gap-upper*.57, upper*.76, -13, 45);
    place(1, w*.54, -gap-upper*.69, upper*.46, 8, 105);
    place(2, w*.68, gap+lower*.72, lower*.43, 12, 65);
    place(3, -w*.41, gap+lower*.54, lower, -7, 130);
    place(4, w*1.77, 0, w*.77, -8, 0);
    const style = getComputedStyle(active.querySelector("strong") || active);
    Object.assign(label.style, {left: cx+"px", top: cy+"px", font: style.font,
      letterSpacing: style.letterSpacing, textTransform: style.textTransform});
  }

  function show(link) {
    if (!desktop.matches || !link.isConnected) return;
    mount();
    active = link;
    label.textContent = link.textContent;
    const stroke = document.querySelector('.TextShape-node[data-shape="scribble"] svg');
    if (stroke) label.append(stroke.cloneNode(true));
    arrange();
    layer.classList.add("active");
  }
  function hide() {
    clearTimeout(timer);
    active = null;
    layer.classList.remove("active");
  }
  // Delegation also handles the draft bio being replaced in the CMS.
  document.addEventListener("pointerover", event => {
    const link = event.target.closest(selector);
    if (!link || link.contains(event.relatedTarget) || event.pointerType === "touch" || !desktop.matches) return;
    clearTimeout(timer);
    timer = setTimeout(() => show(link), 65);
  });
  document.addEventListener("pointerout", event => {
    const link = event.target.closest(selector);
    if (link && !link.contains(event.relatedTarget) && !link.matches(":focus-visible")) hide();
  });
  document.addEventListener("focusin", ({target}) => {
    if (target.matches(selector) && target.matches(":focus-visible")) show(target);
  });
  document.addEventListener("focusout", ({target}) => { if (target === active) hide(); });
  document.addEventListener("keydown", event => { if (event.key === "Escape") hide(); });
  desktop.addEventListener("change", () => { hide(); mount(); });
  window.addEventListener("scroll", arrange, { passive: true });
  window.addEventListener("resize", arrange);
  window.addEventListener("pagehide", hide);
  mount();
})();

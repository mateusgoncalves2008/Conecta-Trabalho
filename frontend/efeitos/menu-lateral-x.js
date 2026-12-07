/* Menu lateral de ícone e texto — ConectaTrabalho */
(() => {
  if (!document.getElementById("ef-menu-lateral-x")) {
    const s = document.createElement("style");
    s.id = "ef-menu-lateral-x";
    s.textContent = `
:where([data-efeito~="menu-lateral-x"]) { --ef-fundo: #fff; --ef-texto: #24364b; --ef-destaque: rgb(36 54 75 / .09); --ef-contagem: #c95730; position: relative; display: flex; flex-direction: column; gap: 4px; box-sizing: border-box; width: max-content; max-width: 100%; padding: 10px; border-radius: 16px; background: var(--menu-x-fundo, var(--ef-fundo)); color: var(--menu-x-texto, var(--ef-texto)); font-family: inherit; isolation: isolate; }
:where([data-efeito~="menu-lateral-x"][data-tema="escuro"]) { --ef-fundo: #1c2838; --ef-texto: #e7edf5; --ef-destaque: rgb(231 237 245 / .10); }
[data-efeito~="menu-lateral-x"] .ef-menux-destaque { position: absolute; z-index: 0; left: 10px; right: 10px; top: 0; height: 0; border-radius: 999px; background: var(--menu-x-destaque, var(--ef-destaque)); pointer-events: none; opacity: 0; transition: transform .3s cubic-bezier(.3,1.2,.5,1), height .3s cubic-bezier(.3,1.2,.5,1), opacity .2s; }
[data-efeito~="menu-lateral-x"] > .ef-menux-item { position: relative; z-index: 1; display: flex; align-items: center; gap: 15px; min-height: 52px; padding: 0 16px; margin: 0; border: 0; border-radius: 999px; background: none; color: inherit; text-align: left; font: inherit; font-size: var(--menu-x-tamanho, 14px); font-weight: 500; line-height: 1.2; text-decoration: none; cursor: pointer; -webkit-tap-highlight-color: transparent; }
[data-efeito~="menu-lateral-x"] > .ef-menux-item:focus-visible { outline: 2px solid #c95730; outline-offset: -2px; }
[data-efeito~="menu-lateral-x"] > .ef-menux-item:disabled, [data-efeito~="menu-lateral-x"] > .ef-menux-item[aria-disabled="true"] { opacity: .4; pointer-events: none; }
.ef-menux-icone { position: relative; flex: none; display: grid; place-items: center; width: 21px; height: 21px; }
.ef-menux-icone svg { width: 100%; height: 100%; stroke-width: 1.8; transition: stroke-width .2s; }
.ef-menux-texto { display: grid; }
.ef-menux-texto::after { content: attr(data-texto); height: 0; overflow: hidden; visibility: hidden; font-weight: 700; user-select: none; pointer-events: none; }
.ef-menux-item[aria-current] { font-weight: 700; color: var(--orange, #c95730); }
.ef-menux-item[aria-current] .ef-menux-icone svg { stroke-width: 2.6; }
.ef-menux-item.ef-pulo .ef-menux-icone svg { animation: ef-menux-pulo .45s cubic-bezier(.3,1.6,.5,1); }
.ef-menux-contagem { position: absolute; top: -6px; right: -9px; min-width: 18px; height: 18px; padding: 0 5px; box-sizing: border-box; border-radius: 9px; background: var(--menu-x-contagem, var(--ef-contagem)); color: #fff; font-size: 11px; font-weight: 700; line-height: 14px; text-align: center; border: 2px solid var(--menu-x-fundo, var(--ef-fundo)); }
@keyframes ef-menux-pulo { 0% { transform: scale(1); } 40% { transform: scale(1.18) rotate(-5deg); } 100% { transform: none; } }
@media (prefers-reduced-motion: reduce) { .ef-menux-destaque { transition: opacity .2s; } .ef-menux-item.ef-pulo .ef-menux-icone svg { animation: none; } }`;
    document.head.append(s);
  }

  const P = {
    casa: '<path d="M3.5 10.5 12 3.5l8.5 7V20.5h-6v-6h-5v6h-6z"/>',
    busca: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m20.5 20.5-5.4-5.4"/>',
    sino: '<path d="M5.5 16.5V11a6.5 6.5 0 0 1 13 0v5.5l1.5 2h-16z"/><path d="M9.8 21h4.4"/>',
    mensagem: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m3.5 7.5 8.5 6 8.5-6"/>',
    marcador: '<path d="M6 3.5h12v17L12 16l-6 4.5z"/>',
    lista: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
    usuario: '<circle cx="12" cy="8" r="4"/><path d="M4 21c.7-4.5 3.8-7 8-7s7.3 2.5 8 7"/>',
    config: '<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3m0 13v3m-9.5-9.5h3m13 0h3M5.3 5.3l2.1 2.1m9.2 9.2 2.1 2.1m-13.4 0 2.1-2.1m9.2-9.2 2.1-2.1"/>',
    coracao: '<path d="M12 20.5s-8-4.8-8-10.7A4.6 4.6 0 0 1 12 7a4.6 4.6 0 0 1 8 2.8c0 5.9-8 10.7-8 10.7z"/>',
    grade: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
    mais: '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>'
  };
  const svg = n => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n] || P.grade}</svg>`;

  function iniciar(el) {
    if (el.dataset.efMenux) return;
    el.dataset.efMenux = "1";
    const itens = [...el.children].filter(x => x.matches("a, button"));
    if (!itens.length) return;
    const sem = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const destaque = document.createElement("span");
    destaque.className = "ef-menux-destaque";
    destaque.setAttribute("aria-hidden", "true");
    el.prepend(destaque);
    itens.forEach(it => {
      it.classList.add("ef-menux-item");
      const texto = it.textContent.trim();
      const conta = it.dataset.contagem;
      it.textContent = "";
      const ic = document.createElement("span");
      ic.className = "ef-menux-icone";
      const iconePorAba = { account: "usuario", security: "config", visibility: "busca", privacy: "marcador", notifications: "sino", general: "lista" };
      const nomeIcone = it.dataset.icone || iconePorAba[it.dataset.settingsTab] || "grade";
      ic.innerHTML = svg(nomeIcone);
      if (conta) {
        const c = document.createElement("span");
        c.className = "ef-menux-contagem";
        c.textContent = conta;
        c.setAttribute("aria-hidden", "true");
        ic.append(c);
        it.setAttribute("aria-label", `${texto}, ${conta} novas`);
      }
      const t = document.createElement("span");
      t.className = "ef-menux-texto";
      t.textContent = texto;
      t.dataset.texto = texto;
      it.append(ic, t);
    });
    const posicionar = it => {
      if (!it) { destaque.style.opacity = 0; return; }
      const navRect = el.getBoundingClientRect();
      const itemRect = it.getBoundingClientRect();
      const y = itemRect.top - navRect.top + el.scrollTop;
      const primeira = destaque.style.opacity === "0" || destaque.style.opacity === "";
      if (primeira) destaque.style.transition = "none";
      destaque.style.height = itemRect.height + "px";
      destaque.style.transform = `translate3d(0, ${y}px, 0)`;
      if (primeira) { void destaque.offsetHeight; destaque.style.transition = ""; }
      destaque.style.opacity = 1;
    };
    // O destaque acompanha cada item conforme o ponteiro atravessa o menu.
    el.addEventListener("pointermove", e => {
      const alvo = e.target.closest(".ef-menux-item");
      if (alvo && el.contains(alvo)) posicionar(alvo);
    });
    itens.forEach((it, i) => {
      it.addEventListener("focus", () => { if (it.matches(":focus-visible")) posicionar(it); });
      it.addEventListener("click", e => {
        if (it.getAttribute("href") === "#") e.preventDefault();
        itens.forEach(o => o.removeAttribute("aria-current"));
        it.setAttribute("aria-current", "page");
        posicionar(it);
        if (!sem) { it.classList.remove("ef-pulo"); void it.offsetWidth; it.classList.add("ef-pulo"); }
        el.dispatchEvent(new CustomEvent("menu-item", { bubbles: true, detail: { indice: i } }));
      });
      it.addEventListener("animationend", () => it.classList.remove("ef-pulo"));
    });
    const atual = itens.find(it => it.hasAttribute("aria-current"));
    if (atual) posicionar(atual);
    el.addEventListener("pointerleave", () => { if (!el.querySelector(":focus-visible")) posicionar(el.querySelector('[aria-current="page"]')); });
    el.addEventListener("focusout", () => { if (!el.matches(":hover")) posicionar(el.querySelector('[aria-current="page"]')); });
  }
  const tudo = () => document.querySelectorAll('[data-efeito~="menu-lateral-x"]').forEach(iniciar);
  document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", tudo) : tudo();
  (window.Efeitos ||= {})["menu-lateral-x"] = iniciar;
})();

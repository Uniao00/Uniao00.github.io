// O que as telas e os dois bancos (o de verdade e o de demonstração) usam em comum.

/** Erro com uma frase pronta para mostrar à pessoa. */
export class Aviso extends Error {}

export const SENHA_MINIMA = 4;

export function guardar(chave, valor) { try { localStorage.setItem(chave, JSON.stringify(valor)); } catch {} }
export function lembrar(chave, padrao) { try { return JSON.parse(localStorage.getItem(chave)) ?? padrao; } catch { return padrao; } }

/** Cria um elemento. Texto entra sempre como texto, então nome de pessoa nunca vira código na página. */
export function h(tag, props = {}, ...filhos) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v == null || v === false) continue;
    if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (k === "class") el.className = v;
    else if (k in el && !k.startsWith("aria") && typeof v !== "string") el[k] = v;
    else el.setAttribute(k, v === true ? "" : v);
  }
  el.append(...filhos.flat(Infinity).filter((f) => f != null && f !== false));
  return el;
}

const TRACOS = {
  entrada: '<path d="M14 4h5v16h-5M4 12h10M10 8l4 4-4 4"/>',
  almoco: '<path d="M7 3v7a2 2 0 0 0 4 0V3M9 12v9M17 21v-7h-2V7c0-2 1-4 2-4z"/>',
  saida: '<path d="M10 4H5v16h5M10 12h10M16 8l4 4-4 4"/>',
  folga: '<path d="M4 11a8 8 0 0 1 16 0zM12 11v8a2 2 0 0 0 4 0M12 3V2"/>',
  ferias: '<path d="M4 8h16v12H4zM9 8V5h6v3M9 12v4M15 12v4"/>',
  vazio: '<path d="M5 5h14v15H5zM5 9h14M9 3v4M15 3v4"/>',
  escala: '<path d="M4 6h16v14H4zM4 10h16M8 3v5M16 3v5M8 14h3M13 14h3"/>',
  equipe: '<circle cx="9" cy="8" r="3.5"/><path d="M3 20c0-4 2.5-6 6-6s6 2 6 6M16 5a3.5 3.5 0 0 1 0 6.5M18 14.5c2 .8 3 2.700 3 5.500"/>',
  antes: '<path d="M15 5l-7 7 7 7"/>',
  depois: '<path d="M9 5l7 7-7 7"/>',
  estrela: '<path d="M12 3l2.700 5.800 6.300.800-4.600 4.400 1.200 6.300L12 17.200 6.400 20.300l1.200-6.300L3 9.600l6.300-.800z" fill="currentColor"/>',
  olho: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  camera: '<path d="M4 8h4l2-3h4l2 3h4v11H4z"/><circle cx="12" cy="13" r="3.500"/>',
  imagem: '<path d="M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4"/>',
  mais: '<path d="M12 5v14M5 12h14"/>',
  fechar: '<path d="M6 6l12 12M18 6L6 18"/>',
  pincel: '<path d="M4 20h16M6 16V6h12v10zM6 11h12M12 6v10"/>',
  baixar: '<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>',
  sair: '<path d="M10 4H5v16h5M10 12h10M16 8l4 4-4 4"/>',
};
export function icone(nome, classe = "") {
  const caixa = document.createElement("span");
  caixa.className = "ico " + classe;
  caixa.setAttribute("aria-hidden", "true");
  caixa.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.400" stroke-linecap="round" stroke-linejoin="round">${TRACOS[nome]}</svg>`;
  return caixa;
}

/* ---------- Recado no pé da tela ---------- */
let relogio;
export function recado(texto, acao) {
  document.querySelector(".recado")?.remove();
  const el = h("div", { class: "recado", role: "status" }, h("span", {}, texto),
    acao && h("button", { type: "button", onclick: () => { el.remove(); acao.fazer(); } }, acao.nome));
  (document.querySelector("dialog[open]") ?? document.body).append(el);
  clearTimeout(relogio);
  relogio = setTimeout(() => el.remove(), acao ? 10000 : 3500);
}

/* ---------- Janelas ---------- */
/** Abre uma janela. montar(fechar) devolve o conteúdo. */
export function janela(titulo, montar, { subtitulo } = {}) {
  const fechar = () => d.close();
  const d = h("dialog", { class: "janela", "aria-label": titulo },
    h("header", {}, h("div", {}, h("h2", {}, titulo), subtitulo && h("p", {}, subtitulo)),
      h("button", { type: "button", class: "redondo", "aria-label": "Fechar", onclick: fechar }, icone("fechar"))));
  d.append(h("div", { class: "janela-corpo" }, montar(fechar)));
  d.addEventListener("close", () => d.remove());
  d.addEventListener("pointerdown", (e) => { if (e.target === d) fechar(); });
  document.body.append(d);
  d.showModal();
  return d;
}

/** Pergunta de sim ou não. Devolve true se a pessoa confirmar. */
export function perguntar(titulo, texto, { sim, nao = "Cancelar", perigo = false }) {
  return new Promise((resolver) => {
    let resposta = false;
    const d = janela(titulo, (fechar) => [
      h("p", { class: "texto" }, texto),
      h("div", { class: "botoes" },
        h("button", { type: "button", class: "botao " + (perigo ? "perigo" : "forte"), onclick: () => { resposta = true; fechar(); } }, sim),
        h("button", { type: "button", class: "botao", onclick: fechar }, nao)),
    ]);
    d.addEventListener("close", () => resolver(resposta));
  });
}

/** Formulário que trava o botão enquanto salva e mostra o erro no próprio lugar. */
export function formulario(props, campos, enviar) {
  const erro = h("p", { class: "erro", role: "alert", hidden: true });
  const f = h("form", { ...props, novalidate: true, onsubmit: async (e) => {
    e.preventDefault();
    if (f.dataset.ocupado) return;
    f.dataset.ocupado = "1"; erro.hidden = true;
    try { await enviar(f); }
    catch (err) {
      if (!(err instanceof Aviso)) console.error(err);
      erro.textContent = err instanceof Aviso ? err.message : "Não deu certo. Tente de novo.";
      erro.hidden = false;
      erro.scrollIntoView({ block: "nearest" });
    } finally { delete f.dataset.ocupado; }
  } }, campos);
  const lugar = f.querySelector("[data-erro]");
  if (lugar) lugar.replaceWith(erro); else f.prepend(erro);
  return f;
}

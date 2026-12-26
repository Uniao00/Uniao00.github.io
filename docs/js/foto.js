// Foto do rosto: opcional, tirada na hora ou escolhida no aparelho.
// Vira um quadradinho leve (uns 15 KB) antes de sair do celular.
import { Aviso, h, icone, recado } from "./comum.js";

const LADO = 256;

async function prepararFoto(arquivo) {
  let imagem;
  try { imagem = await createImageBitmap(arquivo); }
  catch { throw new Aviso("Não consegui abrir essa foto. Tente outra."); }
  const corte = Math.min(imagem.width, imagem.height);
  const tela = h("canvas", { width: LADO, height: LADO });
  const c = tela.getContext("2d");
  c.fillStyle = "#fff"; c.fillRect(0, 0, LADO, LADO);
  // Em foto em pé, o rosto costuma ficar um pouco acima do meio.
  c.drawImage(imagem, (imagem.width - corte) / 2, (imagem.height - corte) * 0.4, corte, corte, 0, 0, LADO, LADO);
  imagem.close();
  return tela.toDataURL("image/jpeg", 0.82);
}

/** Rosto da pessoa em um círculo; sem foto, mostra as iniciais. */
export function rosto(pessoa, classe = "") {
  if (pessoa.foto) return h("img", { class: "rosto " + classe, src: pessoa.foto, alt: "" });
  return h("span", { class: "rosto " + classe, "aria-hidden": "true" }, pessoa.nome.split(" ").filter((p) => /^\p{Lu}/u.test(p)).slice(0, 2).map((p) => p[0]).join(""));
}

/** Botões para tirar ou escolher a foto. ler() devolve a foto ou null. */
export function escolhaDeFoto(pessoa) {
  let foto = pessoa.foto ?? null;
  const vitrine = h("div", { class: "vitrine" });
  const tirar = h("button", { type: "button", class: "botao pequeno", onclick: () => { foto = null; mostrar(); } }, "Remover foto");
  function mostrar() { vitrine.replaceChildren(rosto({ ...pessoa, foto }, "grande")); tirar.hidden = !foto; }
  const botao = (nome, ico, camera) => {
    const entrada = h("input", { type: "file", accept: "image/*", capture: camera ? "user" : null, onchange: async () => {
      const arquivo = entrada.files[0];
      entrada.value = "";
      if (!arquivo) return;
      try { foto = await prepararFoto(arquivo); mostrar(); } catch (e) { recado(e instanceof Aviso ? e.message : "Não consegui usar essa foto. Tente outra."); }
    } });
    return h("label", { class: "botao pequeno arquivo" }, icone(ico), nome, entrada);
  };
  mostrar();
  return { ler: () => foto, el: h("div", { class: "escolha-foto" }, vitrine,
    h("div", { class: "botoes" }, botao("Usar a câmera", "camera", true), botao("Escolher foto", "imagem", false), tirar)) };
}

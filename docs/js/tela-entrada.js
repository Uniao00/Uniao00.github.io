// Tela de entrada: funcionário com nome e senha, chefe com a conta do Google.
import { Aviso, SENHA_MINIMA, formulario, guardar, h, icone, janela, lembrar } from "./comum.js";
import { arrumarNome, chaveDoNome } from "./datas.js";
import { escolhaDeFoto } from "./foto.js";

/** Primeiro e segundo nome, usado aqui e quando o chefe põe alguém na equipe. */
export function camposDeNome(valor = {}) {
  return h("div", { class: "dupla" },
    h("label", { class: "campo" }, "Primeiro nome", h("input", { name: "primeiro", autocomplete: "given-name", autocapitalize: "words", maxlength: "30", value: valor.primeiro ?? "" })),
    h("label", { class: "campo" }, "Segundo nome", h("input", { name: "segundo", autocomplete: "family-name", autocapitalize: "words", maxlength: "30", value: valor.segundo ?? "" })));
}
export function lerNome(f) {
  const primeiro = arrumarNome(f.elements.primeiro.value), segundo = arrumarNome(f.elements.segundo.value);
  if (!chaveDoNome(primeiro)) throw new Aviso("Escreva o primeiro nome.");
  if (!chaveDoNome(segundo)) throw new Aviso("Escreva também o segundo nome.");
  return { primeiro, segundo, nome: `${primeiro} ${segundo}` };
}
export function campoDeSenha(rotulo, autocomplete) {
  const entrada = h("input", { name: "senha", type: "password", autocomplete, maxlength: "40" });
  return h("label", { class: "campo" }, rotulo, h("span", { class: "com-olho" }, entrada,
    h("button", { type: "button", "aria-label": "Mostrar ou esconder a senha", onclick: () => { entrada.type = entrada.type === "password" ? "text" : "password"; } }, icone("olho"))));
}

export function telaEntrada({ dados, motivo, instalar }) {
  const senha = campoDeSenha("Senha", "current-password");
  const f = formulario({ class: "entrar" }, [
    camposDeNome(lembrar("uniao-nome", {})), senha,
    h("i", { "data-erro": "" }),
    h("button", { class: "botao forte largo" }, icone("entrada"), "Entrar"),
    h("p", { class: "dica" }, "Primeira vez aqui? Escreva seu nome, invente uma senha e toque em Entrar."),
  ], async (f) => {
    const { primeiro, segundo, nome } = lerNome(f), s = f.elements.senha.value;
    if (!s) throw new Aviso("Escreva a senha.");
    if (await dados.situacaoDoNome(nome) === "usado") await dados.entrarComNome(nome, s);
    else {
      if (s.length < SENHA_MINIMA) throw new Aviso(`A senha precisa ter pelo menos ${SENHA_MINIMA} letras ou números.`);
      if (!await primeiraVez(dados, primeiro, nome, s)) return;
    }
    guardar("uniao-nome", { primeiro, segundo });
  });

  const google = formulario({ class: "google" }, [
    h("i", { "data-erro": "" }),
    h("button", { class: "botao largo" }, "Sou administrador: entrar com Google"),
  ], () => dados.entrarComGoogle());

  return h("main", { class: "portao" },
    h("div", { class: "cartaz" },
      h("div", { class: "marca" }, h("img", { src: "icones/icone.svg", alt: "", width: "72", height: "72" }), h("h1", {}, "União")),
      h("p", { class: "chamada" }, "Sua escala, sem precisar perguntar."),
      h("div", { class: "semaforo", "aria-hidden": "true" },
        h("div", { class: "faixa entrada" }, icone("entrada"), h("span", { class: "faixa-nome" }, "Verde: você entra")),
        h("div", { class: "faixa almoco" }, icone("almoco"), h("span", { class: "faixa-nome" }, "Amarelo: você almoça")),
        h("div", { class: "faixa saida" }, icone("saida"), h("span", { class: "faixa-nome" }, "Vermelho: você sai")))),
    h("div", { class: "ficha" },
      motivo && h("p", { class: "aviso", role: "status" }, motivo),
      dados.demo && h("p", { class: "aviso" }, "Demonstração. Para testar como funcionário, use Ana Souza com a senha 1234."),
      f, h("hr"), google, instalar()));
}

/** Primeira entrada: confirma o nome e oferece a foto. Devolve true se a entrada foi criada. */
function primeiraVez(dados, primeiro, nome, senha) {
  return new Promise((resolver) => {
    let criou = false;
    const d = janela(`É a sua primeira vez, ${primeiro}?`, (fechar) => {
      const foto = escolhaDeFoto({ nome });
      return formulario({}, [
        h("p", { class: "texto" }, `Ainda não existe entrada para ${nome}. Ela será criada com a senha que você inventou. Guarde bem essa senha.`),
        h("h3", {}, "Quer colocar uma foto do seu rosto?"),
        h("p", { class: "dica" }, "Não é obrigatório. Só você e os administradores veem."),
        foto.el, h("i", { "data-erro": "" }),
        h("div", { class: "botoes" }, h("button", { class: "botao forte" }, "Criar minha entrada"), h("button", { type: "button", class: "botao", onclick: fechar }, "Corrigir o nome")),
      ], async () => { await dados.primeiraVez(nome, senha, foto.ler()); criou = true; fechar(); });
    });
    d.addEventListener("close", () => resolver(criou));
  });
}

/** Botão de instalar. No Android e no computador o navegador instala; no iPhone é preciso mostrar o caminho. */
export function criarInstalador() {
  let convite = null;
  const lugares = new Set();
  const jaInstalado = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone;
  const iphone = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const atualizar = () => lugares.forEach((b) => (b.isConnected || b.novo ? (b.hidden = jaInstalado() || !(convite || iphone)) : lugares.delete(b)));
  addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); convite = e; atualizar(); });
  addEventListener("appinstalled", () => { convite = null; atualizar(); });
  return () => {
    const b = h("button", { type: "button", class: "botao largo instalar", onclick: async () => {
      if (convite) { convite.prompt(); await convite.userChoice; convite = null; return atualizar(); }
      janela("Instalar no iPhone", () => h("ol", { class: "passos" },
        h("li", {}, "Abra este link no Safari."),
        h("li", {}, "Toque no botão Compartilhar, o quadrado com uma seta para cima."),
        h("li", {}, "Escolha “Adicionar à Tela de Início” e toque em Adicionar.")));
    } }, icone("baixar"), "Instalar no aparelho");
    b.novo = true; lugares.add(b); atualizar(); setTimeout(() => { b.novo = false; }, 1000);
    return b;
  };
}

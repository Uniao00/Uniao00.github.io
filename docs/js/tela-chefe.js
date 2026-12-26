// O que o administrador vê: a escala de todos, com edição, e a lista da equipe.
import { Aviso, SENHA_MINIMA, formulario, guardar, h, icone, janela, lembrar, perguntar, recado } from "./comum.js";
import { SEMANA_CURTA, conferirHorario, dataCompleta, dataCurta, datasDoDia, dataLonga, diaDaSemana, diaDe, diaVermelho, diasDoMes, duracao, hoje, intervalo, isoDe, mesComAno, mesDe } from "./datas.js";
import { TIPOS, calendario, datasDoMes, falar, legenda, listaDeDatas, miolo, trocaMes } from "./pecas.js";
import { rosto } from "./foto.js";
import { campoDeSenha, camposDeNome, lerNome } from "./tela-entrada.js";

const HORARIO_PADRAO = { entrada: "08:00", almoco: "12:00", volta: "13:00", saida: "17:00" };
const primeiroNome = (nome) => nome.split(" ")[0];

/* ---------- Escolher o tipo do dia e os horários ---------- */
function campoDoDia(inicial) {
  const base = inicial?.tipo === "trabalho" ? inicial : { ...HORARIO_PADRAO, ...lembrar("uniao-ultimo-horario", {}) };
  let tipo = inicial?.tipo ?? "trabalho";
  const total = h("p", { class: "total", "aria-live": "polite" });
  const hora = (nome, rotulo, classe, ico) => h("label", { class: "hora-campo " + classe }, h("span", {}, icone(ico), rotulo), h("input", { type: "time", name: nome, value: base[nome] ?? "", oninput: contar }));
  const almoco = h("div", { class: "horas-almoco" }, hora("almoco", "Sai para o almoço", "almoco", "almoco"), hora("volta", "Volta do almoço", "almoco", "almoco"));
  const semAlmoco = h("input", { type: "checkbox", checked: inicial?.tipo === "trabalho" && !inicial.almoco, onchange: contar });
  const horas = h("div", { class: "horas" }, hora("entrada", "Entrada", "entrada", "entrada"), almoco, hora("saida", "Saída", "saida", "saida"),
    h("label", { class: "marcar" }, semAlmoco, "Dia sem almoço"), total);
  const tipos = h("div", { class: "tipos", role: "radiogroup", "aria-label": "O que é este dia" }, Object.entries(TIPOS).map(([t, nome]) =>
    h("label", { class: t }, h("input", { type: "radio", name: "tipo", value: t, checked: t === tipo, onchange: () => { tipo = t; horas.hidden = t !== "trabalho"; el.dispatchEvent(new Event("mudou")); } }), h("span", {}, icone(t === "trabalho" ? "entrada" : t), nome))));
  horas.hidden = tipo !== "trabalho";
  const el = h("div", { class: "campo-dia" }, tipos, horas);

  const valor = (n) => horas.querySelector(`[name=${n}]`).value;
  function juntar() {
    const d = { tipo: "trabalho", entrada: valor("entrada"), saida: valor("saida") };
    if (!semAlmoco.checked) Object.assign(d, { almoco: valor("almoco"), volta: valor("volta") });
    return d;
  }
  const conferir = (d) => (!semAlmoco.checked && !d.almoco && !d.volta ? { erro: "Preencha o almoço ou marque “Dia sem almoço”." } : conferirHorario(d));
  function contar() {
    almoco.hidden = semAlmoco.checked;
    const c = conferir(juntar());
    total.textContent = c.erro ?? `${duracao(c.trabalho)} de trabalho${c.almoco ? ` e ${duracao(c.almoco)} de almoço` : ", sem almoço"}`;
    total.classList.toggle("ruim", !!c.erro);
  }
  contar();
  return { el, tipo: () => tipo, ler() {
    if (tipo !== "trabalho") return { tipo };
    const d = juntar(), c = conferir(d);
    if (c.erro) throw new Aviso(c.erro);
    guardar("uniao-ultimo-horario", { entrada: d.entrada, saida: d.saida, ...(d.almoco && { almoco: d.almoco, volta: d.volta }) });
    return d;
  } };
}

/** Salva, fecha a janela e oferece desfazer: guarda antes como estavam os dias que vão mudar. */
async function salvarComVolta(dados, mudancas, texto, fechar) {
  const antes = await Promise.all(mudancas.map(async ({ id, dias }) => {
    const meses = [...new Set(Object.keys(dias).map(mesDe))];
    const lidos = Object.fromEntries(await Promise.all(meses.map(async (m) => [m, await dados.lerMes(m, id)])));
    return { id, dias: Object.fromEntries(Object.keys(dias).map((iso) => [iso, lidos[mesDe(iso)][diaDe(iso)] ?? null])) };
  }));
  await dados.salvarDias(mudancas);
  fechar(); // antes do recado, senão ele nasce dentro da janela e some com ela
  recado(texto, { nome: "Desfazer", fazer: () => dados.salvarDias(antes).then(() => recado("Pronto, voltou como estava."), (e) => recado(e.message)) });
}

function editarDia({ dados, pessoa, iso, dia, mercado }) {
  janela(pessoa.nome, (fechar) => {
    const campo = campoDoDia(dia);
    return [listaDeDatas(iso, mercado.datas), formulario({}, [campo.el, h("i", { "data-erro": "" }),
      h("div", { class: "botoes" },
        h("button", { class: "botao forte" }, "Salvar"),
        dia && h("button", { type: "button", class: "botao", onclick: () => salvarComVolta(dados, [{ id: pessoa.id, dias: { [iso]: null } }], "Dia apagado.", fechar).catch((e) => recado(e.message)) }, "Apagar este dia"))],
    async () => {
      const novo = campo.ler();
      await salvarComVolta(dados, [{ id: pessoa.id, dias: { [iso]: novo } }], `${primeiroNome(pessoa.nome)}, ${dataCurta(iso)}: salvo.`, fechar);
    })];
  }, { subtitulo: dataCompleta(iso) });
}

/** Preenche um período inteiro de uma vez, para uma ou mais pessoas. */
function preencher({ dados, equipe, escolhida, mes }) {
  const dias = diasDoMes(mes), comeco = mes === mesDe(hoje()) ? hoje() : dias[0];
  janela("Preencher vários dias", (fechar) => {
    const campo = campoDoDia(null);
    const pessoas = h("div", { class: "fichas" }, equipe.map((p) => h("label", {}, h("input", { type: "checkbox", name: "quem", value: p.id, checked: p.id === escolhida, onchange: contar }), h("span", {}, p.nome))));
    const semana = h("div", { class: "fichas semana" }, SEMANA_CURTA.map((s, i) => h("label", {}, h("input", { type: "checkbox", name: "folga", value: String(i), onchange: contar }), h("span", {}, s))));
    const folgas = h("fieldset", {}, h("legend", {}, "Folga em quais dias da semana?"), semana);
    const de = h("input", { type: "date", name: "de", value: comeco, oninput: contar }), ate = h("input", { type: "date", name: "ate", value: dias.at(-1), oninput: contar });
    const conta = h("p", { class: "conta", "aria-live": "polite" });
    const marcados = (caixa) => [...caixa.querySelectorAll("input:checked")].map((i) => i.value);
    function plano() {
      if (!de.value || !ate.value) return { erro: "Escolha o primeiro e o último dia." };
      if (ate.value < de.value) return { erro: "O último dia vem antes do primeiro." };
      const todos = intervalo(de.value, ate.value);
      if (todos.length > 366) return { erro: "Escolha no máximo um ano por vez." };
      const quem = marcados(pessoas), folga = campo.tipo() === "trabalho" ? marcados(semana).map(Number) : [];
      if (!quem.length) return { erro: "Escolha pelo menos uma pessoa." };
      return { quem, todos, eFolga: (iso) => folga.includes(diaDaSemana(iso)) };
    }
    function contar() {
      folgas.hidden = campo.tipo() !== "trabalho";
      const p = plano();
      conta.classList.toggle("ruim", !!p.erro);
      if (p.erro) return void (conta.textContent = p.erro);
      const f = p.todos.filter(p.eFolga).length, t = p.todos.length - f;
      const nome = { trabalho: "de trabalho", folga: "de folga", ferias: "de férias" }[campo.tipo()];
      const plural = (n) => `${n} ${n === 1 ? "dia" : "dias"}`;
      conta.textContent = `Vai marcar ${plural(t)} ${nome}${f ? ` e ${plural(f)} de folga` : ""} para ${p.quem.length === 1 ? equipe.find((x) => x.id === p.quem[0]).nome : `${p.quem.length} pessoas`}. O que já estava nesses dias será trocado.`;
    }
    campo.el.addEventListener("mudou", contar);
    contar();
    return formulario({}, [
      h("fieldset", {}, h("legend", {}, "Para quem?"), pessoas),
      h("div", { class: "dupla" }, h("label", { class: "campo" }, "Do dia", de), h("label", { class: "campo" }, "Até o dia", ate)),
      campo.el, folgas, conta, h("i", { "data-erro": "" }),
      h("div", { class: "botoes" }, h("button", { class: "botao forte" }, "Preencher")),
    ], async () => {
      const p = plano();
      if (p.erro) throw new Aviso(p.erro);
      const dia = campo.ler();
      const doPeriodo = Object.fromEntries(p.todos.map((iso) => [iso, p.eFolga(iso) ? { tipo: "folga" } : dia]));
      await salvarComVolta(dados, p.quem.map((id) => ({ id, dias: doPeriodo })), "Dias preenchidos.", fechar);
    });
  });
}

/* ---------- Quadro com todo mundo ---------- */
function quadro({ mes, equipe, escala, mercado, tocar, abrir }) {
  const dias = diasDoMes(mes);
  const classeDia = (iso) => [iso === hoje() && "hoje", diaVermelho(iso, mercado.datas) && "vermelho"].filter(Boolean).join(" ");
  return h("div", { class: "quadro", tabindex: "0", role: "region", "aria-label": `Escala de ${mesComAno(mes)}` }, h("table", {},
    h("thead", {}, h("tr", {}, h("th", { scope: "col", class: "canto" }, "Nome"), dias.map((iso) => {
      const datas = datasDoDia(iso, mercado.datas);
      return h("th", { scope: "col", class: classeDia(iso), title: [dataLonga(iso), ...datas.map((d) => d.nome)].join(", ") },
        h("b", {}, Number(diaDe(iso))), h("span", {}, SEMANA_CURTA[diaDaSemana(iso)]), datas[0] && icone("estrela"));
    }))),
    h("tbody", {}, equipe.map((p) => h("tr", {},
      h("th", { scope: "row" }, h("button", { type: "button", onclick: () => abrir(p.id), title: "Ver o calendário de " + p.nome }, rosto(p), h("span", {}, p.nome))),
      dias.map((iso) => { const d = escala[p.id]?.[diaDe(iso)]; return h("td", { class: iso === hoje() ? "hoje" : "" }, h("button", { type: "button", class: "casa " + (d?.tipo ?? "nada"), "aria-label": `${p.nome}: ${falar(iso, d, mercado.datas)}`, onclick: () => tocar(p, iso) }, miolo(d))); })))),
    h("tfoot", {}, h("tr", {}, h("th", { scope: "row" }, "Trabalham no dia"), dias.map((iso) => h("td", { class: iso === hoje() ? "hoje" : "" }, equipe.filter((p) => escala[p.id]?.[diaDe(iso)]?.tipo === "trabalho").length))))));
}

export function telaEscala({ dados, mes, equipe, escala, mercado, escolhida, mudarMes, escolher, irParaEquipe }) {
  if (!equipe) return h("main", { class: "chefe" }, h("p", { class: "carregando" }, "Abrindo a escala…"));
  if (!equipe.length) return h("main", { class: "chefe" }, h("section", { class: "vazio-equipe" }, h("h1", {}, "Falta a equipe"),
    h("p", {}, "Mande o link do aplicativo para os funcionários. Assim que cada um entrar com o nome, ele aparece aqui para você marcar a escala."),
    h("button", { type: "button", class: "botao forte", onclick: irParaEquipe }, icone("equipe"), "Ir para a equipe")));
  const pessoa = equipe.find((p) => p.id === escolhida);
  const tocar = (p, iso) => editarDia({ dados, pessoa: p, iso, dia: escala[p.id]?.[diaDe(iso)], mercado });
  const aba = (id, nome) => h("button", { type: "button", "aria-pressed": String((pessoa?.id ?? "") === id), onclick: () => escolher(id) }, id && rosto(equipe.find((p) => p.id === id)), nome);
  return h("main", { class: "chefe" },
    h("div", { class: "comandos" }, trocaMes(mes, mudarMes),
      h("button", { type: "button", class: "botao forte", onclick: () => preencher({ dados, equipe, escolhida: pessoa?.id, mes }) }, icone("pincel"), "Preencher vários dias")),
    h("nav", { class: "pessoas", "aria-label": "Ver a escala de" }, aba("", "Todos"), equipe.map((p) => aba(p.id, p.nome))),
    pessoa ? h("div", { class: "de-um" }, h("div", {}, h("h1", { class: "com-rosto" }, rosto(pessoa, "medio"), pessoa.nome), calendario({ mes, dias: escala[pessoa.id] ?? {}, doMercado: mercado.datas, aoTocar: (iso) => tocar(pessoa, iso) })), datasDoMes(mes, mercado.datas))
      : [quadro({ mes, equipe, escala, mercado, tocar, abrir: escolher }), h("div", { class: "pe-quadro" }, h("div", {}, h("p", { class: "dica" }, "Toque em qualquer dia para marcar ou mudar."), legenda()), datasDoMes(mes, mercado.datas))]);
}

/* ---------- Equipe ---------- */
export function telaEquipe({ dados, equipe, mercado, link, escolher }) {
  const mensagem = `Oi! Esta é a escala de trabalho do União. Abra o link, escreva seu primeiro e segundo nome e invente uma senha: ${link}`;
  const novaPessoa = () => janela("Colocar funcionário", (fechar) => formulario({}, [camposDeNome(), h("i", { "data-erro": "" }),
    h("p", { class: "dica" }, "Na primeira vez que entrar com esse nome, a própria pessoa inventa a senha."),
    h("div", { class: "botoes" }, h("button", { class: "botao forte" }, "Colocar na equipe"))],
  async (f) => { const { nome } = lerNome(f); await dados.adicionar(nome); fechar(); recado(`${nome} entrou na equipe.`); }));
  const novaSenha = (p) => janela("Senha nova", (fechar) => formulario({}, [campoDeSenha(`Senha nova para ${primeiroNome(p.nome)}`, "new-password"), h("i", { "data-erro": "" }),
    h("p", { class: "dica" }, "A senha antiga para de funcionar. Avise a pessoa qual é a nova."),
    h("div", { class: "botoes" }, h("button", { class: "botao forte" }, "Trocar a senha"))],
  async (f) => { const s = f.elements.senha.value; if (s.length < SENHA_MINIMA) throw new Aviso(`A senha precisa ter pelo menos ${SENHA_MINIMA} letras ou números.`); await dados.trocarSenha(p, s); fechar(); recado(`Senha de ${primeiroNome(p.nome)} trocada.`); }), { subtitulo: p.nome });
  const remover = async (p) => {
    if (!await perguntar(`Remover ${p.nome}?`, "A pessoa perde a entrada e toda a escala dela é apagada. Não dá para desfazer.", { sim: "Remover", perigo: true })) return;
    dados.remover(p).then(() => recado(`${p.nome} saiu da equipe.`), (e) => recado(e.message));
  };
  const verFoto = (p) => janela(p.nome, (fechar) => [rosto(p, "grande"), h("div", { class: "botoes" }, h("button", { type: "button", class: "botao pequeno perigo-leve",
    onclick: () => { fechar(); dados.salvarFoto(p.id, null).then(() => recado("Foto retirada.", { nome: "Desfazer", fazer: () => dados.salvarFoto(p.id, p.foto) }), (e) => recado(e.message)); } }, "Remover esta foto"))]);
  const novaData = () => janela("Nova data do mercado", (fechar) => formulario({}, [
    h("label", { class: "campo" }, "Nome da data", h("input", { name: "nome", maxlength: "40", placeholder: "Aniversário da cidade" })),
    h("label", { class: "campo" }, "Dia", h("input", { type: "date", name: "dia" })),
    h("label", { class: "marcar" }, h("input", { type: "checkbox", name: "sempre", checked: true }), "Repetir todo ano"),
    h("i", { "data-erro": "" }), h("div", { class: "botoes" }, h("button", { class: "botao forte" }, "Salvar"))],
  async (f) => { const { nome, dia, sempre } = f.elements; if (!nome.value.trim() || !dia.value) throw new Aviso("Escreva o nome e escolha o dia."); await dados.salvarData(sempre.checked ? dia.value.slice(5) : dia.value, nome.value.trim()); fechar(); }));
  const ordemDatas = Object.entries(mercado.datas).sort(([a], [b]) => a.slice(-5).localeCompare(b.slice(-5)));

  return h("main", { class: "chefe equipe" },
    h("section", { class: "lista" },
      h("div", { class: "comandos" }, h("h1", {}, "Equipe"), h("button", { type: "button", class: "botao", onclick: novaPessoa }, icone("mais"), "Colocar funcionário")),
      !equipe?.length ? h("p", { class: "nenhum" }, equipe ? "Ninguém entrou ainda. Mande o link para a equipe." : "Abrindo…")
        : h("ul", {}, equipe.map((p) => h("li", {},
          p.foto ? h("button", { type: "button", class: "abrir-foto", "aria-label": `Ver a foto de ${p.nome}`, onclick: () => verFoto(p) }, rosto(p, "medio")) : rosto(p, "medio"),
          h("div", { class: "quem" }, h("b", {}, p.nome), p.uid ? h("span", { class: "ok" }, p.entrouEm ? `Entrou no app em ${dataCurta(isoDe(p.entrouEm.getFullYear(), p.entrouEm.getMonth() + 1, p.entrouEm.getDate()))}` : "Já tem senha") : h("span", { class: "falta" }, "Ainda não entrou no app")),
          h("div", { class: "acoes" },
            h("button", { type: "button", class: "botao pequeno", onclick: () => escolher(p.id) }, icone("escala"), "Escala"),
            h("button", { type: "button", class: "botao pequeno", onclick: () => novaSenha(p) }, "Senha nova"),
            h("button", { type: "button", class: "botao pequeno perigo-leve", onclick: () => remover(p) }, "Remover")))))),
    h("aside", {},
      h("section", { class: "convite" }, h("h2", {}, "Chamar a equipe"), h("p", {}, "Mande este link. Cada um entra com o nome e a senha que inventar, e aparece na lista."),
        h("code", {}, link),
        h("div", { class: "botoes" },
          h("a", { class: "botao verde", href: "https://wa.me/?text=" + encodeURIComponent(mensagem), target: "_blank", rel: "noopener" }, "Mandar no WhatsApp"),
          h("button", { type: "button", class: "botao", onclick: () => navigator.clipboard.writeText(link).then(() => recado("Link copiado."), () => recado("Não deu para copiar. Selecione o link e copie.")) }, "Copiar link"))),
      h("section", {}, h("h2", {}, "Datas do mercado"), h("p", {}, "Os feriados nacionais já vêm prontos. Coloque aqui os da cidade, os do estado e os dias especiais da loja."),
        ordemDatas.length > 0 && h("ul", { class: "datas-loja" }, ordemDatas.map(([chave, nome]) => h("li", {}, h("span", {}, h("b", {}, nome), chave.length === 5 ? `${dataCurta("2028-" + chave)}, todo ano` : `${dataCurta(chave)} de ${chave.slice(0, 4)}`),
          h("button", { type: "button", class: "redondo", "aria-label": `Tirar ${nome}`, onclick: () => dados.salvarData(chave, null).then(() => recado(`${nome} foi tirado.`, { nome: "Desfazer", fazer: () => dados.salvarData(chave, nome) }), (e) => recado(e.message)) }, icone("fechar"))))),
        h("button", { type: "button", class: "botao pequeno", onclick: novaData }, icone("mais"), "Nova data"))));
}

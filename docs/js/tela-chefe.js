// O que o administrador vê: a escala de todos, com edição, e a lista da equipe.
import { Aviso, SENHA_MINIMA, formulario, guardar, h, icone, janela, lembrar, perguntar, recado } from "./comum.js";
import { SEMANA_CURTA, conferirHorario, dataCompleta, dataCurta, datasDoDia, dataLonga, diaDaSemana, diaDe, diaVermelho, diasDoMes, duracao, hoje, intervalo, isoDe, mesComAno, mesDe } from "./datas.js";
import { TIPOS, calendario, datasDoMes, falar, iniciais, legenda, listaDeDatas, miolo, trocaMes } from "./pecas.js";
import { campoDeSenha, camposDeNome, lerNome } from "./tela-entrada.js";

const HORARIO_PADRAO = { entrada: "08:00", almoco: "12:00", volta: "13:00", saida: "17:00" };
const primeiroNome = (nome) => nome.split(" ")[0];
const soHoras = (d) => (d?.entrada ? { entrada: d.entrada, saida: d.saida, ...(d.almoco && { almoco: d.almoco, volta: d.volta }) } : null);
const mesmasHoras = (a, b) => ["entrada", "almoco", "volta", "saida"].every((c) => (a?.[c] ?? "") === (b?.[c] ?? ""));
const ultimoHorario = () => lembrar("uniao-ultimo-horario", HORARIO_PADRAO);
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

/* ---------- Horas: entrada, intervalo e saída ---------- */
/** Com "opcional", tudo em branco vale e ler() devolve null. */
function camposDeHora(base, { opcional = false, aoMudar } = {}) {
  const total = h("p", { class: "total", "aria-live": "polite" });
  const hora = (nome, rotulo, classe, ico) => h("label", { class: "hora-campo " + classe }, h("span", {}, icone(ico), rotulo), h("input", { type: "time", name: nome, value: base?.[nome] ?? "", oninput: contar }));
  const intervalo = h("div", { class: "horas-almoco" }, hora("almoco", "Sai para o intervalo", "almoco", "almoco"), hora("volta", "Volta do intervalo", "almoco", "almoco"));
  const sem = h("input", { type: "checkbox", name: "sem", checked: !!base?.entrada && !base.almoco, onchange: contar });
  const el = h("div", { class: "horas" }, hora("entrada", "Entrada", "entrada", "entrada"), intervalo, hora("saida", "Saída", "saida", "saida"),
    h("label", { class: "marcar" }, sem, "Dia sem intervalo"), total);
  const valor = (n) => el.querySelector(`[name=${n}]`).value;
  const juntar = () => ({ entrada: valor("entrada"), saida: valor("saida"), ...(!sem.checked && { almoco: valor("almoco"), volta: valor("volta") }) });
  const vazio = (d) => opcional && !Object.values(d).some(Boolean);
  const conferir = (d) => (!sem.checked && d.entrada && d.saida && !d.almoco && !d.volta ? { erro: "Preencha o intervalo ou marque “Dia sem intervalo”." } : conferirHorario(d));
  function contar() {
    intervalo.hidden = sem.checked;
    const d = juntar(), c = vazio(d) ? { nada: true } : conferir(d);
    total.textContent = c.nada ? "Pode deixar em branco e preencher depois." : c.erro ?? `${duracao(c.trabalho)} de trabalho${c.almoco ? ` e ${duracao(c.almoco)} de intervalo` : ", sem intervalo"}`;
    total.classList.toggle("ruim", !!c.erro);
    aoMudar?.();
  }
  contar();
  return { el, ler() {
    const d = juntar();
    if (vazio(d)) return null;
    const c = conferir(d);
    if (c.erro) throw new Aviso(c.erro);
    guardar("uniao-ultimo-horario", d);
    return d;
  } };
}

/** O que é o dia (trabalha, folga ou férias) e, se trabalha, as horas. */
function campoDoDia(inicial, horario) {
  let tipo = inicial?.tipo ?? "trabalho";
  const horas = camposDeHora(inicial?.tipo === "trabalho" ? inicial : horario ?? ultimoHorario());
  const tipos = h("div", { class: "tipos", role: "radiogroup", "aria-label": "O que é este dia" }, Object.entries(TIPOS).map(([t, nome]) =>
    h("label", { class: t }, h("input", { type: "radio", name: "tipo", value: t, checked: t === tipo, onchange: () => { tipo = t; horas.el.hidden = t !== "trabalho"; el.dispatchEvent(new Event("mudou")); } }), h("span", {}, icone(t === "trabalho" ? "entrada" : t), nome))));
  horas.el.hidden = tipo !== "trabalho";
  const el = h("div", { class: "campo-dia" }, tipos, horas.el);
  return { el, tipo: () => tipo, ler: () => (tipo === "trabalho" ? { tipo, ...horas.ler() } : { tipo }) };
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
    const campo = campoDoDia(dia, pessoa.horario);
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
  janela("Férias ou vários dias", (fechar) => {
    const campo = campoDoDia(null, equipe.find((p) => p.id === escolhida)?.horario);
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
      const d = (n) => plural(n, "dia", "dias");
      conta.textContent = `Vai marcar ${d(t)} ${nome}${f ? ` e ${d(f)} de folga` : ""} para ${p.quem.length === 1 ? equipe.find((x) => x.id === p.quem[0]).nome : `${p.quem.length} pessoas`}. O que já estava nesses dias será trocado.`;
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

/** O jeito rápido de fazer a escala: escolhe a pessoa, toca nas folgas e salva. O resto do mês vira trabalho. */
function montarMes({ dados, equipe, escolhida, mes, escala, mercado }) {
  const todos = diasDoMes(mes), dias = todos.filter((iso) => iso >= hoje());
  if (!dias.length) return recado("Este mês já passou. Use as setas para ir ao próximo.");
  janela(`Montar ${mesComAno(mes).toLowerCase()}`, (fechar) => {
    let pessoa, atual, folgas, base, horas;
    const lugarHoras = h("div"), grade = h("div", { class: "marca-dias" }), conta = h("p", { class: "conta", "aria-live": "polite" });
    const quem = h("div", { class: "fichas" }, equipe.map((p) => h("label", {}, h("input", { type: "radio", name: "quem", value: p.id, checked: p.id === (escolhida ?? equipe[0].id), onchange: () => trocar(p.id) }), h("span", {}, p.nome))));
    const deFerias = (iso) => atual[diaDe(iso)]?.tipo === "ferias";
    function contar() {
      const livres = dias.filter((iso) => folgas.has(iso)).length, ferias = dias.filter(deFerias).length;
      conta.textContent = `${primeiroNome(pessoa.nome)}: ${plural(dias.length - livres - ferias, "dia", "dias")} de trabalho e ${plural(livres, "folga", "folgas")}${ferias ? `, mais ${plural(ferias, "dia", "dias")} de férias` : ""}.`;
    }
    function trocar(id) {
      pessoa = equipe.find((p) => p.id === id);
      atual = escala[id] ?? {};
      folgas = new Set(dias.filter((iso) => atual[diaDe(iso)]?.tipo === "folga"));
      base = pessoa.horario ?? soHoras(Object.values(atual).find((d) => d.tipo === "trabalho"));
      horas = camposDeHora(base ?? ultimoHorario());
      lugarHoras.replaceChildren(horas.el);
      grade.replaceChildren(...SEMANA_CURTA.map((s, i) => h("b", { class: i ? "" : "vermelho" }, s)), ...todos.map((iso, i) => {
        const texto = h("small"), datas = datasDoDia(iso, mercado.datas);
        const b = h("button", { type: "button", disabled: iso < hoje() || deFerias(iso), style: i ? null : `grid-column:${diaDaSemana(iso) + 1}`, onclick: () => { folgas.has(iso) ? folgas.delete(iso) : folgas.add(iso); mostrar(); contar(); } },
          h("span", { class: diaVermelho(iso, mercado.datas) ? "vermelho" : "" }, Number(diaDe(iso))), texto);
        function mostrar() {
          const f = folgas.has(iso);
          b.className = deFerias(iso) ? "ferias" : f ? "folga" : "";
          texto.textContent = deFerias(iso) ? "Férias" : f ? "Folga" : datas[0]?.tipo === "feriado" ? "Feriado" : "";
          b.setAttribute("aria-pressed", String(f));
          b.setAttribute("aria-label", [dataLonga(iso), ...datas.map((d) => d.nome), f ? "Folga" : "Trabalha"].join(", "));
        }
        mostrar();
        return b;
      }));
      contar();
    }
    trocar(escolhida ?? equipe[0].id);
    return formulario({}, [
      h("fieldset", {}, h("legend", {}, "1. De quem é a escala?"), quem),
      h("fieldset", {}, h("legend", {}, "2. Toque nos dias de folga"), grade),
      h("fieldset", {}, h("legend", {}, "3. Horário nos dias de trabalho"), lugarHoras),
      conta, h("i", { "data-erro": "" }),
      h("div", { class: "botoes" }, h("button", { class: "botao forte" }, "Salvar o mês")),
    ], async () => {
      const novas = horas.ler(), mudouHora = !mesmasHoras(novas, base), mudar = {};
      for (const iso of dias) {
        const d = atual[diaDe(iso)];
        if (d?.tipo === "ferias") continue;
        if (folgas.has(iso)) { if (d?.tipo !== "folga") mudar[iso] = { tipo: "folga" }; }
        else if (d?.tipo !== "trabalho" || (mudouHora && !mesmasHoras(d, novas))) mudar[iso] = { tipo: "trabalho", ...novas };
      }
      if (!mesmasHoras(novas, pessoa.horario)) await dados.editar(pessoa, { nome: pessoa.nome, horario: novas });
      if (!Object.keys(mudar).length) { fechar(); return recado("Nada mudou neste mês."); }
      await salvarComVolta(dados, [{ id: pessoa.id, dias: mudar }], `${mesComAno(mes)} de ${primeiroNome(pessoa.nome)}: salvo.`, fechar);
    });
  });
}

/** Todo mundo em um dia só, em letras grandes. */
function verDia({ iso, equipe, escala, mercado, tocar }) {
  const diaDa = (p) => escala[p.id]?.[diaDe(iso)];
  const n = equipe.filter((p) => diaDa(p)?.tipo === "trabalho").length;
  janela(dataLonga(iso), (fechar) => [listaDeDatas(iso, mercado.datas),
    h("ul", { class: "do-dia" }, equipe.map((p) => { const d = diaDa(p); return h("li", {}, h("button", { type: "button", onclick: () => { fechar(); tocar(p, iso); } }, h("b", {}, p.nome),
      d?.tipo === "trabalho" ? h("span", { class: "vai" }, h("span", { class: "entra" }, d.entrada), " às ", h("span", { class: "sai" }, d.saida)) : h("span", { class: "etiqueta " + (d?.tipo ?? "nada") }, d ? TIPOS[d.tipo] : "Sem horário"))); })),
    h("p", { class: "dica" }, "Toque em uma pessoa para mudar.")], { subtitulo: n ? `${plural(n, "pessoa trabalha", "pessoas trabalham")}` : "Ninguém trabalha" });
}

/* ---------- Quadro com todo mundo ---------- */
function quadro({ mes, equipe, escala, mercado, tocar, abrir, abrirDia }) {
  const dias = diasDoMes(mes);
  const classeDia = (iso) => [iso === hoje() && "hoje", diaVermelho(iso, mercado.datas) && "vermelho"].filter(Boolean).join(" ");
  return h("div", { class: "quadro", tabindex: "0", role: "region", "aria-label": `Escala de ${mesComAno(mes)}` }, h("table", {},
    h("thead", {}, h("tr", {}, h("th", { scope: "col", class: "canto" }, "Nome"), dias.map((iso) => {
      const datas = datasDoDia(iso, mercado.datas);
      return h("th", { scope: "col", class: classeDia(iso), title: [dataLonga(iso), ...datas.map((d) => d.nome)].join(", ") },
        h("button", { type: "button", "aria-label": `Ver todos em ${dataLonga(iso)}`, onclick: () => abrirDia(iso) }, h("b", {}, Number(diaDe(iso))), h("span", {}, SEMANA_CURTA[diaDaSemana(iso)]), datas[0] && icone("estrela")));
    }))),
    h("tbody", {}, equipe.map((p) => h("tr", {},
      h("th", { scope: "row" }, h("button", { type: "button", onclick: () => abrir(p.id), title: "Ver o calendário de " + p.nome }, iniciais(p.nome), h("span", {}, p.nome))),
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
  const aba = (id, nome) => h("button", { type: "button", "aria-pressed": String((pessoa?.id ?? "") === id), onclick: () => escolher(id) }, id && iniciais(nome), nome);
  return h("main", { class: "chefe" },
    h("div", { class: "comandos" }, trocaMes(mes, mudarMes),
      h("button", { type: "button", class: "botao forte", onclick: () => montarMes({ dados, equipe, escolhida: pessoa?.id, mes, escala, mercado }) }, icone("escala"), `Montar ${mesComAno(mes).split(" ")[0].toLowerCase()}`)),
    h("nav", { class: "pessoas", "aria-label": "Ver a escala de" }, aba("", "Todos"), equipe.map((p) => aba(p.id, p.nome))),
    pessoa ? h("div", { class: "de-um" }, h("div", {}, h("h1", { class: "com-iniciais" }, iniciais(pessoa.nome, "medio"), pessoa.nome), calendario({ mes, dias: escala[pessoa.id] ?? {}, doMercado: mercado.datas, aoTocar: (iso) => tocar(pessoa, iso) })), datasDoMes(mes, mercado.datas))
      : [quadro({ mes, equipe, escala, mercado, tocar, abrir: escolher, abrirDia: (iso) => verDia({ iso, equipe, escala, mercado, tocar }) }), h("div", { class: "pe-quadro" }, h("div", {}, h("p", { class: "dica" }, "Para mudar um dia, toque no horário. Para ver todo mundo em um dia, toque no número dele."), legenda()), datasDoMes(mes, mercado.datas))],
    h("button", { type: "button", class: "botao", onclick: () => preencher({ dados, equipe, escolhida: pessoa?.id, mes }) }, icone("ferias"), "Férias ou vários dias"));
}

/* ---------- Equipe ---------- */
export function telaEquipe({ dados, equipe, mercado, link, escolher }) {
  const mensagem = `Oi! Esta é a escala de trabalho do União. Abra o link, escreva seu primeiro e segundo nome e invente uma senha: ${link}`;
  /** O mesmo formulário para colocar (sem p) e para editar. */
  async function ficha(p) {
    let base = p?.horario ?? null;
    // Quem ainda não tem horário de sempre: usa o que já está marcado na escala dele.
    if (p && !base) for (const mes of [...p.meses].sort().reverse()) { base = soHoras(Object.values(await dados.lerMes(mes, p.id).catch(() => ({}))).find((d) => d.tipo === "trabalho")); if (base) break; }
    const partes = p?.nome.split(" ") ?? [], proximos = p?.meses.filter((m) => m >= mesDe(hoje())) ?? [];
    janela(p ? `Editar ${primeiroNome(p.nome)}` : "Colocar funcionário", (fechar) => {
      const horas = camposDeHora(base, { opcional: true });
      return formulario({}, [
        camposDeNome({ primeiro: partes[0], segundo: partes.slice(1).join(" ") }, "Segundo (se quiser)"),
        p?.uid && h("p", { class: "dica" }, `Se mudar o nome, ${primeiroNome(p.nome)} continua entrando no app com o nome de antes.`),
        h("fieldset", {}, h("legend", {}, "Horário de sempre"), horas.el),
        proximos.length > 0 && h("label", { class: "marcar" }, h("input", { type: "checkbox", name: "trocar", checked: true }), "Se eu mudar o horário, trocar também nos dias já marcados, de hoje em diante"),
        h("i", { "data-erro": "" }),
        h("div", { class: "botoes" }, h("button", { class: "botao forte" }, p ? "Salvar" : "Colocar na equipe")),
        p && h("div", { class: "botoes" },
          h("button", { type: "button", class: "botao pequeno", onclick: () => { fechar(); novaSenha(p); } }, "Dar senha nova"),
          h("button", { type: "button", class: "botao pequeno perigo-leve", onclick: () => { fechar(); remover(p); } }, "Remover da equipe")),
      ], async (f) => {
        const { nome } = lerNome(f), novas = horas.ler();
        if (!p) { await dados.adicionar(nome, novas); fechar(); return recado(`${nome} entrou na equipe.`); }
        await dados.editar(p, { nome, horario: novas });
        const mudar = {};
        if (novas && !mesmasHoras(novas, base) && f.elements.trocar?.checked) for (const mes of proximos) {
          for (const [d, dia] of Object.entries(await dados.lerMes(mes, p.id))) if (`${mes}-${d}` >= hoje() && dia.tipo === "trabalho" && !mesmasHoras(dia, novas)) mudar[`${mes}-${d}`] = { tipo: "trabalho", ...novas };
        }
        const n = Object.keys(mudar).length;
        if (n) return salvarComVolta(dados, [{ id: p.id, dias: mudar }], `Horário trocado em ${plural(n, "dia", "dias")}.`, fechar);
        fechar(); recado(`${nome}: salvo.`);
      });
    });
  }
  const novaSenha = (p) => janela("Senha nova", (fechar) => formulario({}, [campoDeSenha(`Senha nova para ${primeiroNome(p.nome)}`, "new-password"), h("i", { "data-erro": "" }),
    h("p", { class: "dica" }, "A senha antiga para de funcionar. Avise a pessoa qual é a nova."),
    h("div", { class: "botoes" }, h("button", { class: "botao forte" }, "Trocar a senha"))],
  async (f) => { const s = f.elements.senha.value; if (s.length < SENHA_MINIMA) throw new Aviso(`A senha precisa ter pelo menos ${SENHA_MINIMA} letras ou números.`); await dados.trocarSenha(p, s); fechar(); recado(`Senha de ${primeiroNome(p.nome)} trocada.`); }), { subtitulo: p.nome });
  const remover = async (p) => {
    if (!await perguntar(`Remover ${p.nome}?`, "A pessoa perde a entrada e toda a escala dela é apagada. Não dá para desfazer.", { sim: "Remover", perigo: true })) return;
    dados.remover(p).then(() => recado(`${p.nome} saiu da equipe.`), (e) => recado(e.message));
  };
  const novaData = () => janela("Nova data do mercado", (fechar) => formulario({}, [
    h("label", { class: "campo" }, "Nome da data", h("input", { name: "nome", maxlength: "40", placeholder: "Aniversário da cidade" })),
    h("label", { class: "campo" }, "Dia", h("input", { type: "date", name: "dia" })),
    h("label", { class: "marcar" }, h("input", { type: "checkbox", name: "sempre", checked: true }), "Repetir todo ano"),
    h("i", { "data-erro": "" }), h("div", { class: "botoes" }, h("button", { class: "botao forte" }, "Salvar"))],
  async (f) => { const { nome, dia, sempre } = f.elements; if (!nome.value.trim() || !dia.value) throw new Aviso("Escreva o nome e escolha o dia."); await dados.salvarData(sempre.checked ? dia.value.slice(5) : dia.value, nome.value.trim()); fechar(); }));
  const ordemDatas = Object.entries(mercado.datas).sort(([a], [b]) => a.slice(-5).localeCompare(b.slice(-5)));

  return h("main", { class: "chefe equipe" },
    h("section", { class: "lista" },
      h("div", { class: "comandos" }, h("h1", {}, "Equipe"), h("button", { type: "button", class: "botao forte", onclick: () => ficha() }, icone("mais"), "Colocar funcionário")),
      !equipe?.length ? h("p", { class: "nenhum" }, equipe ? "Ninguém entrou ainda. Mande o link para a equipe." : "Abrindo…")
        : h("ul", {}, equipe.map((p) => h("li", {},
          iniciais(p.nome, "medio"),
          h("div", { class: "quem" }, h("b", {}, p.nome), p.uid ? h("span", { class: "ok" }, p.entrouEm ? `Entrou no app em ${dataCurta(isoDe(p.entrouEm.getFullYear(), p.entrouEm.getMonth() + 1, p.entrouEm.getDate()))}` : "Já tem senha") : h("span", { class: "falta" }, "Ainda não entrou no app"),
            p.horario && h("span", {}, `${p.horario.entrada} às ${p.horario.saida}${p.horario.almoco ? `, intervalo ${p.horario.almoco} às ${p.horario.volta}` : ""}`)),
          h("div", { class: "acoes" },
            h("button", { type: "button", class: "botao pequeno", onclick: () => ficha(p) }, icone("lapis"), "Editar"),
            h("button", { type: "button", class: "botao pequeno", onclick: () => escolher(p.id) }, icone("escala"), "Ver escala")))))),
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

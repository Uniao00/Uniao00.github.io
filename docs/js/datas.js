// Datas, feriados e contas de horário. Só funções puras: nada aqui mexe na tela nem no banco.
// Uma data é sempre o texto "AAAA-MM-DD" e um mês é "AAAA-MM", para não haver erro de fuso.

export const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
export const SEMANA = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];
export const SEMANA_CURTA = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

const dois = (n) => String(n).padStart(2, "0");
const paraDate = (iso) => new Date(iso + "T12:00:00");
const deDate = (d) => `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}`;

export const hoje = () => deDate(new Date());
export const isoDe = (ano, mes, dia) => `${ano}-${dois(mes)}-${dois(dia)}`;
export const mesDe = (iso) => iso.slice(0, 7);
export const diaDe = (iso) => iso.slice(8, 10);
export const diaDaSemana = (iso) => paraDate(iso).getDay();
export const somaDias = (iso, n) => { const d = paraDate(iso); d.setDate(d.getDate() + n); return deDate(d); };
export function somaMeses(mes, n) {
  const [a, m] = mes.split("-").map(Number);
  const total = a * 12 + (m - 1) + n;
  return `${Math.floor(total / 12)}-${dois((total % 12) + 1)}`;
}
export function diasDoMes(mes) {
  const [a, m] = mes.split("-").map(Number);
  return Array.from({ length: new Date(a, m, 0).getDate() }, (_, i) => isoDe(a, m, i + 1));
}
export function intervalo(de, ate) {
  const lista = [];
  for (let d = de; d <= ate && lista.length < 400; d = somaDias(d, 1)) lista.push(d);
  return lista;
}

const maiuscula = (s) => s.charAt(0).toUpperCase() + s.slice(1);
export const nomeDoMes = (mes) => maiuscula(MESES[Number(mes.slice(5)) - 1]);
export const mesComAno = (mes) => `${nomeDoMes(mes)} de ${mes.slice(0, 4)}`;
export const dataCurta = (iso) => `${Number(diaDe(iso))} de ${MESES[Number(iso.slice(5, 7)) - 1]}`;
export const dataLonga = (iso) => `${maiuscula(SEMANA[diaDaSemana(iso)])}, ${dataCurta(iso)}`;
export const dataCompleta = (iso) => `${dataLonga(iso)} de ${iso.slice(0, 4)}`;

/* ---------- Feriados do Brasil ---------- */

/** Domingo de Páscoa (algoritmo de Meeus/Jones/Butcher). */
export function pascoa(ano) {
  const a = ano % 19, b = Math.floor(ano / 100), c = ano % 100;
  const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  return isoDe(ano, Math.floor(n / 31), (n % 31) + 1);
}

/** O enésimo dia da semana de um mês. Ex.: 2º domingo de maio. */
function enesimo(ano, mes, semana, n) {
  const primeiro = diaDaSemana(isoDe(ano, mes, 1));
  return isoDe(ano, mes, 1 + ((semana - primeiro + 7) % 7) + (n - 1) * 7);
}

const memoria = new Map();
/** Datas do ano: { "AAAA-MM-DD": [{ nome, curto, tipo }] }, em que tipo é feriado, facultativo ou data. */
export function feriadosDoAno(ano) {
  if (memoria.has(ano)) return memoria.get(ano);
  const p = pascoa(ano);
  const lista = [
    [isoDe(ano, 1, 1), "Ano Novo", "Ano Novo", "feriado"],
    [somaDias(p, -48), "Segunda-feira de Carnaval", "Carnaval", "facultativo"],
    [somaDias(p, -47), "Carnaval", "Carnaval", "facultativo"],
    [somaDias(p, -46), "Quarta-feira de Cinzas", "Cinzas", "facultativo"],
    [somaDias(p, -2), "Sexta-feira Santa", "Sexta Santa", "feriado"],
    [p, "Páscoa", "Páscoa", "data"],
    [isoDe(ano, 4, 21), "Tiradentes", "Tiradentes", "feriado"],
    [isoDe(ano, 5, 1), "Dia do Trabalhador", "Trabalhador", "feriado"],
    [enesimo(ano, 5, 0, 2), "Dia das Mães", "Mães", "data"],
    [somaDias(p, 60), "Corpus Christi", "Corpus Christi", "facultativo"],
    [isoDe(ano, 6, 12), "Dia dos Namorados", "Namorados", "data"],
    [isoDe(ano, 6, 24), "São João", "São João", "data"],
    [enesimo(ano, 8, 0, 2), "Dia dos Pais", "Pais", "data"],
    [isoDe(ano, 9, 7), "Independência do Brasil", "Independência", "feriado"],
    [isoDe(ano, 10, 12), "Nossa Senhora Aparecida e Dia das Crianças", "Aparecida", "feriado"],
    [isoDe(ano, 11, 2), "Finados", "Finados", "feriado"],
    [isoDe(ano, 11, 15), "Proclamação da República", "República", "feriado"],
    [isoDe(ano, 11, 20), "Dia da Consciência Negra", "Consciência Negra", "feriado"],
    [somaDias(enesimo(ano, 11, 4, 4), 1), "Black Friday", "Black Friday", "data"],
    [isoDe(ano, 12, 24), "Véspera de Natal", "Véspera", "data"],
    [isoDe(ano, 12, 25), "Natal", "Natal", "feriado"],
    [isoDe(ano, 12, 31), "Véspera de Ano Novo", "Véspera", "data"],
  ];
  const mapa = {};
  for (const [iso, nome, curto, tipo] of lista) (mapa[iso] ??= []).push({ nome, curto, tipo });
  memoria.set(ano, mapa);
  return mapa;
}

/**
 * Datas especiais de um dia, juntando os feriados do Brasil com as datas que o chefe cadastrou.
 * As do mercado têm a chave "MM-DD" (todo ano) ou "AAAA-MM-DD" (só naquele ano).
 */
export function datasDoDia(iso, doMercado = {}) {
  const lista = [...(feriadosDoAno(Number(iso.slice(0, 4)))[iso] ?? [])];
  for (const chave of [iso, iso.slice(5)]) {
    if (doMercado[chave]) lista.push({ nome: doMercado[chave], curto: doMercado[chave], tipo: "mercado", chave });
  }
  return lista;
}
/** Dia em vermelho na folhinha: domingo, feriado ou data do mercado. */
export const diaVermelho = (iso, doMercado) => diaDaSemana(iso) === 0 || datasDoDia(iso, doMercado).some((d) => d.tipo === "feriado" || d.tipo === "mercado");
export const TIPO_DE_DATA = { feriado: "Feriado nacional", facultativo: "Ponto facultativo", data: "Data comemorativa", mercado: "Data do mercado" };

/* ---------- Horários ---------- */

const minutos = (hhmm) => { const [h, m] = hhmm.split(":").map(Number); return h * 60 + m; };
const depois = (de, ate) => (minutos(ate) - minutos(de) + 1440) % 1440; // aceita virar a meia-noite
export function duracao(min) {
  const h = Math.floor(min / 60), m = min % 60;
  if (!h) return `${m} min`;
  return m ? `${h}h${dois(m)}` : `${h}h`;
}

/**
 * Confere um dia de trabalho { entrada, almoco, volta, saida }.
 * Devolve { erro } com a explicação, ou { trabalho, almoco } em minutos.
 */
export function conferirHorario({ entrada, almoco, volta, saida }) {
  if (!entrada || !saida) return { erro: "Preencha a hora de entrada e a de saída." };
  const total = depois(entrada, saida);
  if (total === 0) return { erro: "A entrada e a saída estão na mesma hora." };
  if (total > 16 * 60) return { erro: `Da entrada até a saída dá ${duracao(total)}. Confira se não trocou os horários.` };
  if (!almoco && !volta) return { trabalho: total, almoco: 0 };
  if (!almoco || !volta) return { erro: "Preencha as duas horas do intervalo: quando sai e quando volta." };
  const ida = depois(entrada, almoco), retorno = depois(entrada, volta);
  if (!(ida > 0 && ida < retorno && retorno < total)) return { erro: "O intervalo precisa ficar entre a entrada e a saída." };
  return { trabalho: total - (retorno - ida), almoco: retorno - ida };
}

/* ---------- Nomes ---------- */

export const arrumarNome = (s) => s.trim().replace(/\s+/g, " ").split(" ").map((p) => (/^(de|da|do|das|dos|e)$/i.test(p) ? p.toLowerCase() : p.charAt(0).toLocaleUpperCase("pt-BR") + p.slice(1))).join(" ");
/** "João  da Silva" vira "joao-da-silva": com ou sem acento e maiúscula, é a mesma pessoa. */
export const chaveDoNome = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

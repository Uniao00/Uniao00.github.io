// Avisa o funcionário do que mudou na escala desde a última vez que ele olhou.
// Cada aparelho guarda a escala que a pessoa já viu e compara com a de agora.
import { guardar, lembrar } from "./comum.js";

const CHAVE = "uniao-visto-";
const igual = (a, b) => ["tipo", "entrada", "almoco", "volta", "saida"].every((c) => (a?.[c] ?? "") === (b?.[c] ?? ""));

/**
 * visto e agora: { "AAAA-MM": { "01": dia } }. Devolve { novos: [meses que saíram], dias: [{ iso, antes, agora }] }.
 * Dias que já passaram não contam.
 */
export function comparar(visto, agora, hoje) {
  const novos = [], dias = [];
  for (const mes of Object.keys(agora).sort()) {
    if (mes < hoje.slice(0, 7) || visto[mes] === undefined) continue;
    const a = visto[mes], b = agora[mes];
    const mudou = [...new Set([...Object.keys(a), ...Object.keys(b)])].sort().filter((d) => `${mes}-${d}` >= hoje && !igual(a[d], b[d]));
    if (!mudou.length) continue;
    if (!Object.keys(a).length) novos.push(mes);
    else dias.push(...mudou.map((d) => ({ iso: `${mes}-${d}`, antes: a[d], agora: b[d] })));
  }
  return { novos, dias };
}

/** Compara com o que este aparelho guardou. Na primeira vez que vê um mês, só guarda. */
export function novidades(id, meses, hoje) {
  const visto = lembrar(CHAVE + id, {}), faltam = Object.keys(meses).filter((m) => visto[m] === undefined);
  if (faltam.length) { for (const m of faltam) visto[m] = meses[m]; guardar(CHAVE + id, visto); }
  return comparar(visto, meses, hoje);
}
export const marcarVisto = (id, meses) => guardar(CHAVE + id, { ...lembrar(CHAVE + id, {}), ...meses });
export function esquecerVisto() { try { for (const k of Object.keys(localStorage)) if (k.startsWith(CHAVE)) localStorage.removeItem(k); } catch {} }

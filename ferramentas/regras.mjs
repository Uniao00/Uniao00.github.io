// Monta segredos/firestore.rules com os e-mails de segredos/administradores.txt (um por linha).
// Rodar com: node ferramentas/regras.mjs
import fs from "node:fs";
const raiz = new URL("../", import.meta.url);
const emails = fs.readFileSync(new URL("segredos/administradores.txt", raiz), "utf8").split(/\r?\n/).map((l) => l.trim().toLowerCase()).filter(Boolean);
if (!emails.length || emails.some((e) => !/^[^\s'@]+@[^\s'@]+\.[^\s'@]+$/.test(e))) throw new Error("Confira segredos/administradores.txt: um e-mail por linha.");
const regras = fs.readFileSync(new URL("firestore.rules", raiz), "utf8").replace("[ADMINISTRADORES]", `[${emails.map((e) => `'${e}'`).join(", ")}]`);
fs.writeFileSync(new URL("segredos/firestore.rules", raiz), regras);
console.log(`segredos/firestore.rules pronto, com ${emails.length} administradores.`);

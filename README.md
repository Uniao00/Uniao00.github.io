# União: escala de trabalho

Aplicativo de escala para a equipe do mercado. Os administradores entram com o Google e montam a escala. Cada funcionário entra com primeiro e segundo nome e uma senha, e vê só os próprios dias, horários e folgas.

Abre pelo navegador e pode ser instalado na tela inicial do celular. Para experimentar sem entrar, abra o endereço com `?demo` no final.

## Pastas

- `docs/`: o aplicativo, publicado pelo GitHub Pages. Não precisa de nenhuma etapa de montagem.
- `firestore.rules`: quem pode ver e mudar cada coisa. Os e-mails dos administradores não ficam aqui.
- `testes/`: feriados e horários (`node --test testes/datas.test.mjs`) e as regras de proteção, que usam o simulador do Firebase.

## Trocar os administradores

1. Escreva um e-mail por linha em `segredos/administradores.txt` (essa pasta não vai para o GitHub).
2. Rode `node ferramentas/regras.mjs`.
3. Copie `segredos/firestore.rules` para Firebase, Firestore Database, Regras, e publique.

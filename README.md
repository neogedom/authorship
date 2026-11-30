# Mini-app de Decisões (Vercel)

Interface web para marcar decisões de revisão (`Aplicar`, `Rejeitar`, `Adiar`, `Dúvida`) e anotações de qualquer navegador ou celular, salvando automaticamente em `docs/revisoes/rodada-NN-decisoes.json` no repositório `neogedom/Livro`.

## Como publicar na Vercel (1 vez só)

1. Na Vercel, clique em **Add New → Project** e importe `neogedom/authorship`.
2. Em **Root Directory**, deixe `./` (raiz do repositório).
3. Em **Framework Preset**, deixe **Other** (sem build step).
4. Configure as **Environment Variables**:
   - `GITHUB_TOKEN`: Personal Access Token (Fine-grained) com permissão **Contents: Read and write** em `neogedom/Livro`.
   - `APP_SECRET`: uma senha ou PIN curto para proteger o acesso à página.
   - `GITHUB_REPO`: `neogedom/Livro` (opcional, padrão).
   - `GITHUB_BRANCH`: `main` (opcional, padrão).
5. Clique em **Deploy**.

## Como funciona por capítulo

1. `/revisar-proposta NN` gera `docs/revisoes/rodada-NN-cards.json`.
2. Você abre a URL da Vercel (ex.: `https://sua-app.vercel.app/?cap=53`), marca aos poucos e fecha quando quiser — cada clique/nota salva no GitHub após ~800ms.
3. `/fechar-rodada NN` lê diretamente `docs/revisoes/rodada-NN-decisoes.json` do repositório.

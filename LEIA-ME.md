# Gerador de Simulados: versão para Cloudflare Pages + Groq

## O que tem nesta pasta

- `index.html`: o gerador (mesmo visual e funções da versão no Claude)
- `curriculo-ppc.json`: conteúdos do PPC, do 6º ano ao 3º EM
- `logo-escola.png`: logo do Colégio Adventista do Paraná
- `functions/api/gerar.js`: rota `/api/gerar`, que guarda a chave do Groq em segredo e chama o modelo

## 1. Criar a chave do Groq

1. Entre em console.groq.com e crie uma conta (não precisa de cartão).
2. Vá em **API Keys** → **Create API Key** e copie a chave (começa com `gsk_`).

## 2. Publicar no Cloudflare Pages

Atenção: o envio por **arrastar e soltar** no painel do Cloudflare **não ativa a pasta `functions`**. Sem ela, a geração por IA não funciona. Use um destes dois caminhos (o mesmo que você usou no painel da Ouvidoria):

**Pelo GitHub (recomendado)**
1. Crie um repositório e envie esta pasta inteira.
2. No Cloudflare: Workers e Pages → Criar → Pages → Conectar ao Git → escolha o repositório.
3. Configuração de build: framework **Nenhum**, comando de build **vazio**, diretório de saída **/**.

**Pelo Wrangler (linha de comando)**
```
npx wrangler pages deploy . --project-name gerador-simulados
```

## 3. Configurar as variáveis

No projeto do Cloudflare: **Configurações → Variáveis e segredos**, em Produção:

| Nome | Tipo | Valor |
|---|---|---|
| `GROQ_API_KEY` | Secret | a chave `gsk_...` |
| `SENHA_ESCOLA` | Secret | uma senha para a orientadora (recomendado) |
| `GROQ_MODEL` | Texto (opcional) | padrão: `openai/gpt-oss-120b` |

Depois de salvar, faça um novo deploy para as variáveis valerem.

## 4. Testar

- Abra `https://SEU-SITE.pages.dev/api/gerar` no navegador. Deve aparecer `{"ok":true,...}`.
- Abra o site, gere uma prova curta (5 questões). Na primeira vez ele pede a senha e guarda no navegador.

## Como funciona o limite do Groq

- No plano gratuito, o limite é por minuto e por dia, e é dividido por todos que usam a mesma chave.
- Quando o limite **por minuto** é atingido, o gerador espera sozinho e continua (aparece uma contagem na tela). Uma prova de 45 questões pode levar de 6 a 10 minutos.
- Quando o limite **diário** acaba, as questões já geradas ficam na tela; dá para continuar no dia seguinte com o botão **Trocar** ou gerando o restante.
- Os limites atuais da sua conta ficam em console.groq.com → Settings → Limits.

## Trocar de modelo depois

Basta mudar `GROQ_MODEL` no Cloudflare (por exemplo, outro modelo do Groq) e fazer novo deploy. Para usar outro provedor (como a API do Claude), só o arquivo `functions/api/gerar.js` precisa mudar; o site continua igual.

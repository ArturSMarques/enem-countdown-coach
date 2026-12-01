# Ícone do Reta Enem (fase 20)

- `original-equipe.jpg`: o arquivo enviado pela equipe (182 × 157 px, com o fundo da tela e o nome "Aceleração" embaixo).
- `icone-mestre.png`: o quadrado do ícone recortado (485 px), com os cantos arredondados transparentes. É a base de todos os tamanhos em `public/`.

## Como o mestre foi feito

1. Recorte só do quadrado azul (sem o fundo cinza, a sombra e a legenda).
2. Ampliação 4× com o Real-ESRGAN (modelo geral `realesrgan-x4plus`, pacote `realesrgan-ncnn-py`), que ficou mais fiel às cores e aos degradês que o modelo para desenhos. Nada foi redesenhado.
3. Cantos: máscara arredondada com o raio medido no próprio ícone, para tirar o fundo da tela.

## Tamanhos gerados (em `public/`)

| Arquivo | Uso |
|---|---|
| `favicon.ico` | aba do navegador (16, 24... 64 px) |
| `icon-192.png` | navegadores que preferem PNG, menu do site e página offline |
| `icon-512.png` | app instalado |
| `icon-maskable-512.png` | Android (pode cortar em círculo): o ícone fica dentro da área segura de 80 %, sobre o azul da borda (`#003889`) |
| `apple-touch-icon.png` | iPhone na tela inicial (180 px, fundo cheio: o iOS arredonda sozinho) |

Os PNGs passaram pelo `pngquant` (qualidade 88–100) e pelo `optipng`, sem diferença visível.

**Qualidade:** o original tem só ~125 px de lado, então a ampliação tem limite. Se quem criou o ícone tiver o arquivo grande (SVG ou PNG de 1024 px ou mais), troque o mestre e gere os tamanhos de novo; aumente `CACHE` em `public/sw.js` para o app instalado pegar o ícone novo.

# Grande Hotel

Simulador de gestão hoteleira para Windows, em português. Escolha o tamanho do hotel e da equipa e faça o caminho até às cinco estrelas.

## Instalar

1. Descarregue `GrandeHotel-Instalador-….exe` (separador **Actions** do GitHub, última execução de "Instalador Windows", secção *Artifacts*).
2. Abra o ficheiro e siga os passos. Não precisa de permissões de administrador.
3. O instalador não tem assinatura digital, por isso o Windows pode mostrar "O Windows protegeu o seu PC". Escolha **Mais informações** e depois **Executar mesmo assim**.

O jogo funciona sem internet e guarda-se sozinho em `%APPDATA%\Grande Hotel`.

## Como se joga

- **Painel**: ocupação, indicadores, o edifício piso a piso e o que precisa de atenção.
- **Planta**: cada piso desenhado, com o estado de cada quarto. Escolher um quarto mostra quem lá está.
- **Receção**: atribuir quartos a quem chega. Acertar no pedido do hóspede vale satisfação e gorjeta.
- **Gestão**: finanças, preços, remodelações, equipa e novas instalações.
- **Configurar hotel**: número de quartos por categoria (incluindo suites VIP), quartos por piso, empregados, instalações, dinheiro, reputação e estrelas. Está disponível ao criar o hotel ("Personalizar o hotel") e a meio do jogo. O máximo são 96 quartos: 12 pisos de 8.
- De vez em quando surge um acontecimento que pede uma decisão. O tempo pára até responder.

Teclado: espaço pausa; `1`, `2` e `3` mudam a velocidade; `Ctrl` com `+` ou `-` aproxima o ecrã; `F11` ecrã inteiro.

## Visão

Tema escuro e tema claro, quatro tamanhos de texto, contraste máximo, sem animações e leitura em voz alta dos acontecimentos. Cada estado de um quarto distingue-se por cor, ícone e palavra. A letra é a Atkinson Hyperlegible, criada para baixa visão.

## Estrutura

| Pasta | O que é |
|---|---|
| `app1/` | Front-end do jogo (React) |
| `app2/` | Gestão (React e Ant Design) |
| `app3/` | API e motor de simulação (Fastify) |
| `desktop/` | Aplicação Windows (Electron), que junta as três |
| `shared/` | Tipos, textos, tema e gráficos comuns |

Não usa Docker: obrigaria o jogador a instalá-lo. A API corre dentro da aplicação e só responde no próprio computador.

## Desenvolvimento

```bash
npm install
npm start          # no navegador, em http://127.0.0.1:3300
npm run desktop    # em Electron
npm test
npm run dist:win   # instalador em release/ (em Linux precisa do Wine)
```

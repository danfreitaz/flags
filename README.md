# FLAGS — Capture a Bandeira

Jogo de bolinhas (Sistema Freito) de captura de bandeira numa arena cyberpunk pixel art.

1. **Preparação** — cada time monta sua metade do mapa arrastando paredes, barreiras de energia, holo-paredes, portais, fossos, minas, bumpers, esteiras e piche (orçamento de créditos). O lado inimigo fica oculto.
2. **Partida** — o mapa se revela. Pegue a bandeira inimiga e leve até a sua área **com a sua bandeira em casa**. Murro máximo (carga cheia) derruba a bandeira.

- Até 8 bolinhas (8 cores de faixa), times desproporcionais, bots ruim/normal/bom/mestre.
- Vitória por tempo (3–10 min, padrão 5) ou capturas (3–10, padrão 5). Preparação de 30 s a 3 min ou sem limite.
- Online P2P (WebRTC/PeerJS) com salas públicas listadas via Neon (`/api/rooms`) ou código de 4 letras.
- Arte e áudio 100% procedurais (canvas + Web Audio), sem assets externos.

Controles: WASD mover · clique esq. murro (segure para carregar) · clique dir./Espaço dash · Q/Shift escudo · E/Alt pulso ou arremessar bandeira · TAB placar · meio/1-4 comunicação · T tela cheia · Esc/P pausa.

Stack: HTML/JS puro (sem build) · Vercel (estático + função) · Neon Postgres (env `DATABASE_URL`).

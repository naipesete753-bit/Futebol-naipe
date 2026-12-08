# NAIPE — Futebol de Campo

Protótipo jogável de futebol feito para navegador, com identidade, clubes, atletas, escudos e liga totalmente originais e fictícios. Não usa nomes, elencos, marcas ou imagens de equipes reais.

## Rodar

Requer Python 3 e um navegador moderno. Na raiz do repositório:

```bash
npm run dev
```

Abra `http://localhost:5173`. Também é possível executar `python3 -m http.server 5173 --bind 0.0.0.0` diretamente.

## O que já funciona

- Abertura com arte original e o nome NAIPE; capa exportada em `assets/naipe-cover-poster.png`.
- Criação de carreira local, escolha de clube e central do clube.
- Elenco com atributos individuais, funções e estilos de jogo distintos; visualização de atleta, reservas, contratações e escalação.
- Três formações que afetam o posicionamento e a movimentação inicial da partida.
- Partida 7 contra 7 em Canvas, com dois tempos, troca de lado, placar, gols, IA para as duas equipes, aceleração, corrida, fôlego, passe, chute, desarme e goleiros.
- Teclado no computador e joystick/ações por toque em telas móveis.
- Mercado simples, resultados e créditos persistidos no armazenamento local do navegador.
- PWA instalável e cache offline básico.

### Controles

- **WASD** ou **setas**: mover o atleta controlado.
- **Shift**: correr (consome fôlego).
- **Espaço**: passe; **E**: chute; **F**: desarme; **Q**: trocar de jogador.
- No celular, use o direcional virtual e os botões de ação.

## Android / APK

O app também tem um invólucro Android via Capacitor e um workflow para compilar um APK de teste no GitHub Actions (`Android APK`). Após enviar estas alterações ao GitHub, execute esse workflow em **Actions** e baixe o artefato `naipe-futebol-debug-apk`.

**Um arquivo APK não foi gerado nesta sessão:** o ambiente local não tem Java/JDK ou Android SDK. Não seria correto entregar um `.apk` falso ou um arquivo que não instala. O jogo pode ser testado agora pelo preview e instalado como PWA em um navegador compatível. Para compilar localmente, instale Node 22, JDK 21 e Android SDK 36; depois execute `npm ci` e `npm run android:apk`.

## Observação

Este é um protótipo single-player jogável, não um produto AAA finalizado: as partidas são rápidas, não há servidor ou multiplayer online, e o save fica no navegador/dispositivo.

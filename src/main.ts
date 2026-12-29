import './ui/styles.css';
import { checkWebGL2Support } from './core/Renderer';
import { Game } from './core/Game';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement | null;
const uiRoot = document.getElementById('ui-root') as HTMLElement | null;

if (!canvas || !uiRoot) {
  throw new Error('Missing root elements #game-canvas or #ui-root');
}

if (!checkWebGL2Support()) {
  uiRoot.innerHTML = `
    <div class="loading-screen">
      <h1 class="loading-title">WHAT THE BIN?!</h1>
      <div class="modal-card" style="max-width:480px;text-align:center;">
        <h2 style="color:var(--danger);margin-top:0;">WebGL2 Required</h2>
        <p style="color:var(--muted);">
          Your browser or GPU driver currently has WebGL2 disabled. Please enable hardware acceleration or open What The Bin?! in a modern version of Chrome, Edge, Firefox, or Safari.
        </p>
      </div>
    </div>
  `;
} else {
  const game = new Game(canvas, uiRoot);
  // Expose lightweight debug handle for automated browser verification
  (window as unknown as { __WHAT_THE_BIN__?: Game }).__WHAT_THE_BIN__ = game;
  void game.boot();
}

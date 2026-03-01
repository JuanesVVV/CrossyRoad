import React, { useEffect, useRef, useState } from 'react';

// Configuraciones Globales
const COLUMNS = 10;
const VISIBLE_ROWS = 14; 
const MOVE_COOLDOWN = 170; // Milisegundos entre saltos

const App = () => {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const [score, setScore] = useState(0);
  const [gameOver, setGameOver] = useState(false);
  const [dimensions, setDimensions] = useState({ width: 0, height: 0, grid: 0 });
  
  // Refs de estado interno (Física y Cámara)
  const player = useRef({ x: 5, y: 2 }); 
  const world = useRef([]); 
  const obstacles = useRef([]);
  const cameraY = useRef(0);
  const lastTime = useRef(0);
  const isMoving = useRef(false);

  // --- Funciones de Dibujo Detallado ---

  const drawPlayer = (ctx, x, y, size) => {
    ctx.save();
    ctx.translate(x, y);

    // Cuerpo principal (Rana)
    ctx.fillStyle = '#4CAF50'; // Verde oscuro
    ctx.beginPath();
    ctx.ellipse(size / 2, size / 2, size * 0.45, size * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();

    // Manchas en la espalda
    ctx.fillStyle = '#8BC34A'; // Verde claro
    ctx.beginPath(); ctx.arc(size * 0.3, size * 0.4, size * 0.1, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(size * 0.7, size * 0.4, size * 0.1, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(size * 0.5, size * 0.7, size * 0.1, 0, Math.PI * 2); ctx.fill();

    // Ojos grandes
    ctx.fillStyle = 'white';
    ctx.beginPath(); ctx.arc(size * 0.25, size * 0.25, size * 0.15, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(size * 0.75, size * 0.25, size * 0.15, 0, Math.PI * 2); ctx.fill();

    // Pupilas
    ctx.fillStyle = 'black';
    ctx.beginPath(); ctx.arc(size * 0.25, size * 0.2, size * 0.08, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(size * 0.75, size * 0.2, size * 0.08, 0, Math.PI * 2); ctx.fill();

    ctx.restore();
  };

  const drawCar = (ctx, x, y, width, height, color, direction) => {
    ctx.save();
    ctx.translate(x, y);

    // 1. Cuerpo Principal (Chasis)
    ctx.fillStyle = color;
    const cornerRadius = 10;
    ctx.beginPath();
    ctx.roundRect(0, height * 0.1, width, height * 0.8, cornerRadius);
    ctx.fill();

    // 2. Techo/Cabina (Vidrios)
    ctx.fillStyle = 'rgba(255, 255, 255, 0.4)'; // Cristal ahumado
    const windShieldW = width * 0.6;
    const windShieldX = (width - windShieldW) / 2;
    ctx.fillRect(windShieldX, height * 0.2, windShieldW, height * 0.6);

    // 3. Ruedas
    ctx.fillStyle = '#222'; // Goma negra
    const wheelW = width * 0.15;
    const wheelH = height * 0.2;
    // Traseras
    ctx.fillRect(width * 0.1, 0, wheelW, wheelH);
    ctx.fillRect(width * 0.1, height * 0.8, wheelW, wheelH);
    // Delanteras
    ctx.fillRect(width * 0.75, 0, wheelW, wheelH);
    ctx.fillRect(width * 0.75, height * 0.8, wheelW, wheelH);

    // 4. Luces y Detalles de Dirección
    const headlightS = height * 0.2;
    const taillightS = height * 0.15;

    if (direction > 0) { // Derecha
      // Faros Delanteros (Amarillos)
      ctx.fillStyle = '#FFEB3B';
      ctx.fillRect(width - headlightS/2, height*0.15, headlightS/2, headlightS);
      ctx.fillRect(width - headlightS/2, height*0.65, headlightS/2, headlightS);
      // Luces Traseras (Rojas)
      ctx.fillStyle = '#D32F2F';
      ctx.fillRect(0, height*0.15, taillightS/2, taillightS);
      ctx.fillRect(0, height*0.7, taillightS/2, taillightS);
    } else { // Izquierda
      // Faros Delanteros (Amarillos)
      ctx.fillStyle = '#FFEB3B';
      ctx.fillRect(0, height*0.15, headlightS/2, headlightS);
      ctx.fillRect(0, height*0.65, headlightS/2, headlightS);
      // Luces Traseras (Rojas)
      ctx.fillStyle = '#D32F2F';
      ctx.fillRect(width - taillightS/2, height*0.15, taillightS/2, taillightS);
      ctx.fillRect(width - taillightS/2, height*0.7, taillightS/2, taillightS);
    }

    ctx.restore();
  };

  // --- Lógica del Mundo e Infinito ---

  const generateRow = (rowIndex) => {
    const isRoad = rowIndex > 5 && Math.random() > 0.45;
    world.current[rowIndex] = isRoad ? 'road' : 'grass';
    
    if (isRoad) {
      const direction = Math.random() > 0.5 ? 1 : -1;
      const speed = (Math.random() * 0.2 + 0.15) * direction; 
      // Variedad de colores de autos
      const carColors = ['#f44336', '#2196F3', '#FF9800', '#9C27B0', '#E91E63'];
      const color = carColors[Math.floor(Math.random() * carColors.length)];

      obstacles.current.push({
        x: Math.random(),
        row: rowIndex,
        speed,
        widthCells: 1.8 + Math.random() * 0.6,
        color,
        direction
      });
    }
  };

  if (world.current.length === 0) {
    for (let i = 0; i < 100; i++) generateRow(i);
  }

  // --- Responsividad ---
  useEffect(() => {
    const handleResize = () => {
      if (!containerRef.current) return;
      const grid = Math.min(containerRef.current.clientWidth / COLUMNS, window.innerHeight * 0.06);
      setDimensions({ width: grid * COLUMNS, height: grid * VISIBLE_ROWS, grid });
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // --- Controles y Movimiento con Freno ---
  const movePlayer = (key) => {
    if (gameOver || isMoving.current) return;
    
    isMoving.current = true;
    setTimeout(() => { isMoving.current = false; }, MOVE_COOLDOWN);

    const p = player.current;
    if (key === 'ArrowUp') {
      p.y++;
      setScore(s => Math.max(s, p.y - 2));
      if (p.y > world.current.length - 20) {
        for (let i = 0; i < 20; i++) generateRow(world.current.length);
      }
    } else if (key === 'ArrowDown' && p.y > Math.floor(cameraY.current) + 1) {
      p.y--;
    } else if (key === 'ArrowLeft' && p.x > 0) {
      p.x--;
    } else if (key === 'ArrowRight' && p.x < COLUMNS - 1) {
      p.x++;
    }
  };

  // --- Game Loop (Ciclo de Animación) ---
  useEffect(() => {
    if (dimensions.grid === 0) return;
    const ctx = canvasRef.current.getContext('2d');
    let frameId;

    const loop = (timestamp) => {
      // Delta Time ( dt )
      const dt = (timestamp - lastTime.current) / 1000;
      lastTime.current = timestamp;

      ctx.clearRect(0, 0, dimensions.width, dimensions.height);

      // 1. Cámara Suave
      const targetCam = Math.max(0, player.current.y - 4);
      cameraY.current += (targetCam - cameraY.current) * 0.12;

      // 2. Dibujar Terreno
      const startRow = Math.floor(cameraY.current);
      for (let i = startRow; i < startRow + VISIBLE_ROWS + 1; i++) {
        const drawY = dimensions.height - (i - cameraY.current + 1) * dimensions.grid;
        // Textura simple para el césped
        if (world.current[i] === 'grass') {
          ctx.fillStyle = '#7cb342'; ctx.fillRect(0, drawY, dimensions.width, dimensions.grid);
          ctx.fillStyle = '#689f38'; ctx.fillRect(0, drawY + dimensions.grid*0.8, dimensions.width, dimensions.grid*0.2);
        } else {
          ctx.fillStyle = '#37474F'; ctx.fillRect(0, drawY, dimensions.width, dimensions.grid);
          // Líneas de carril
          ctx.fillStyle = 'rgba(255,255,255,0.1)';
          ctx.fillRect(0, drawY + dimensions.grid*0.48, dimensions.width, dimensions.grid*0.04);
        }
      }

      // 3. Obstáculos y Colisiones
      obstacles.current.forEach(obs => {
        // Movimiento sincronizado
        obs.x += obs.speed * (dt || 0.016); 
        if (obs.x > 1.3) obs.x = -0.4;
        if (obs.x < -0.4) obs.x = 1.3;

        const drawY = dimensions.height - (obs.row - cameraY.current + 1) * dimensions.grid;
        
        if (drawY > -dimensions.grid * 2 && drawY < dimensions.height) {
          const xPos = obs.x * dimensions.width;
          const w = obs.widthCells * dimensions.grid;
          const h = dimensions.grid;

          drawCar(ctx, xPos, drawY, w, h, obs.color, obs.direction);

          // Caja de Colisión (Un poco más estrecha que el auto visual)
          const collisionPadding = dimensions.grid * 0.15;
          const pX = player.current.x * dimensions.grid + collisionPadding;
          const pY = dimensions.height - (player.current.y - cameraY.current + 1) * dimensions.grid + collisionPadding;
          const pS = dimensions.grid - collisionPadding * 2;

          if (pX < xPos + w && pX + pS > xPos && pY < drawY + h && pY + pS > drawY) {
            setGameOver(true);
          }
        }
      });

      // 4. Dibujar Jugador (Rana)
      const pX = player.current.x * dimensions.grid;
      const pY = dimensions.height - (player.current.y - cameraY.current + 1) * dimensions.grid;
      drawPlayer(ctx, pX, pY, dimensions.grid);

      // 5. Muerte por salir de cámara
      if (player.current.y < cameraY.current - 0.2) setGameOver(true);

      if (!gameOver) frameId = requestAnimationFrame(loop);
    };

    frameId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frameId);
  }, [dimensions, gameOver]);

  // Captura de teclas
  useEffect(() => {
    const handleKey = (e) => movePlayer(e.key);
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [gameOver]);

  // --- Renderizado de UI ---
  return (
    <div ref={containerRef} style={containerStyle}>
      <div style={uiStyle}>
        <h1 style={{ margin: 0, color: '#8BC34A', fontSize: '1.2rem' }}>FROG CROSSING</h1>
        <p style={{ margin: 0, fontWeight: 'bold' }}>PUNTOS: {score}</p>
      </div>

      <canvas ref={canvasRef} width={dimensions.width} height={dimensions.height} style={canvasStyle} />

      {gameOver && (
        <div style={gameOverOverlay}>
          <h2 style={{ color: '#ff5252', margin: '0 0 15px 0' }}>¡CHOCASTE!</h2>
          <p>Puntuación Final: {score}</p>
          <button onClick={() => window.location.reload()} style={restartBtn}>REINTENTAR</button>
        </div>
      )}

      {/* Controles para móvil */}
      <div style={mobileControls}>
        <div /><button onPointerDown={() => movePlayer('ArrowUp')} style={btnStyle}>↑</button><div />
        <button onPointerDown={() => movePlayer('ArrowLeft')} style={btnStyle}>←</button>
        <button onPointerDown={() => movePlayer('ArrowDown')} style={btnStyle}>↓</button>
        <button onPointerDown={() => movePlayer('ArrowRight')} style={btnStyle}>→</button>
      </div>
    </div>
  );
};

// Estilos Integrados
const containerStyle = { width: '100vw', height: '100vh', backgroundColor: '#101010', display: 'flex', flexDirection: 'column', alignItems: 'center', color: 'white', touchAction: 'none', overflow: 'hidden', fontFamily: 'sans-serif' };
const uiStyle = { padding: '15px', textAlign: 'center' };
const canvasStyle = { border: '5px solid #222', borderRadius: '20px', boxShadow: '0 15px 50px rgba(0,0,0,0.8)', backgroundColor: '#37474F' };
const gameOverOverlay = { position: 'absolute', top: '35%', backgroundColor: 'rgba(0,0,0,0.92)', padding: '40px', borderRadius: '25px', textAlign: 'center', border: '2px solid #555', zIndex: 10, boxShadow: '0 0 30px rgba(255,82,82,0.3)' };
const restartBtn = { padding: '12px 25px', backgroundColor: '#4CAF50', border: 'none', color: 'white', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold', fontSize: '1rem' };
const mobileControls = { display: 'grid', gridTemplateColumns: 'repeat(3, 75px)', gap: '15px', marginTop: 'auto', marginBottom: '35px' };
const btnStyle = { padding: '20px', fontSize: '1.6rem', backgroundColor: '#252525', color: 'white', border: '1px solid #444', borderRadius: '18px', cursor: 'pointer', userSelect: 'none' };

export default App;
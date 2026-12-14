import * as T from 'three';

// One decal for the entire group of taped sheets. The empty gaps reveal the actual wall.
export function createPosters(): T.Group {
  const canvas = document.createElement('canvas');
  canvas.width = 1536;
  canvas.height = 768;
  const c = canvas.getContext('2d')!;
  const ink = '#454153';
  c.lineCap = c.lineJoin = 'round';
  function line(data: string, color = ink, width = 1.6, fill?: string) {
    const path = new Path2D(data);
    if (fill) {
      c.fillStyle = fill;
      c.fill(path);
    }
    c.lineWidth = width;
    c.strokeStyle = color;
    c.stroke(path);
  }
  function note(x: number, y: number, text: string, size: number, max: number, color = ink) {
    c.font = `600 ${size}px "Segoe Print", "Comic Sans MS", cursive`;
    c.fillStyle = color;
    c.fillText(text, x, y, max);
  }
  function sheet(
    x: number,
    y: number,
    w: number,
    h: number,
    angle: number,
    color: string,
    draw: () => void,
  ) {
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.fillStyle = color;
    c.shadowColor = '#21182860';
    c.shadowOffsetY = 4;
    c.shadowBlur = 6;
    c.fillRect(0, 0, w, h);
    c.shadowColor = 'transparent';
    draw();
    // Fold in the centre, light along the slightly curling edge and translucent masking tape.
    const shade = c.createLinearGradient(0, 0, w, 3);
    shade.addColorStop(0, '#2f283024');
    shade.addColorStop(0.04, '#ffffff19');
    shade.addColorStop(0.47, '#4434400e');
    shade.addColorStop(0.5, '#fffef937');
    shade.addColorStop(0.87, '#ffffff06');
    shade.addColorStop(0.97, '#34272e20');
    shade.addColorStop(1, '#fffef945');
    c.fillStyle = shade;
    c.fillRect(0, 0, w, h);
    for (const side of [-1, 1]) {
      c.save();
      c.translate(side < 0 ? 9 : w - 9, 6);
      c.rotate(0.55 * side);
      c.fillStyle = '#e5decba0';
      c.fillRect(-17, -5, 34, 10);
      c.restore();
    }
    c.restore();
  }

  sheet(30, 188, 369, 296, -0.026, '#dcd2ef', () => {
    note(38, 36, 'HUESOS DE LA CARA', 26, 296, '#564179');
    line('M34 43 Q192 46 332 41', '#9173aa', 2);
    note(16, 96, '• Frontal', 18, 112);
    note(16, 139, '• Nasal', 18, 97);
    note(16, 175, '• Cigomático', 18, 118);
    note(16, 215, '• Maxilar', 18, 113);
    note(16, 258, '• Mandíbula', 18, 118);
    line(
      'M118 91L240 101M99 135L242 162M133 170L186 179M121 210L214 211M129 253L220 250',
      '#856c91',
      1.3,
    );
    c.translate(253, 57);
    for (const s of [-1, 1]) {
      c.save();
      c.scale(s, 1);
      line('M0 1C56 -1 94 34 79 98L65 124L0 139', '#625b72', 2, '#f5ede2');
      line('M0 95C30 86 51 79 75 93L65 113L74 126L42 142L35 168H0', '#514e76', 2, '#8a9cdc');
      line('M10 108Q39 86 59 104Q67 130 28 131Q13 129 10 108Z', '#322f48', 3, '#3c3952');
      line('M0 114L11 137L0 134', ink, 1.8, '#3e374c');
      line('M0 152L27 148L33 173L48 139L64 134L53 185L27 209L0 214', '#765c6e', 2, '#daacca');
      for (let i = 0; i < 5; i++) {
        c.fillStyle = '#fff8dd';
        c.fillRect(i * 6.5, 151 - i, 5.6, 16);
      }
      line('M0 160L31 156M9 200Q29 193 29 187', '#75596c');
      c.restore();
    }
  });

  function list(x: number, y: number, rows: string[], width: number, size = 14) {
    rows.forEach((text, i) => note(x, y + i * size * 1.52, text, size, width));
  }
  sheet(517, 207, 123, 152, 0.043, '#e1ede8', () => {
    note(13, 25, 'En clase', 16, 94, '#276660');
    list(12, 51, ['Observar', 'Preguntar', 'Tomar notas', 'Practicar', 'Compartir'], 99, 13);
  });
  sheet(383, 328, 117, 90, 0.022, '#cee0f2', () => {
    list(12, 24, ['Trabajo', 'en equipo'], 93);
  });
  sheet(381, 383, 367, 218, -0.022, '#fffcf9', () => {
    note(82, 34, 'Normas internas', 24, 225, '#934d63');
    line('M80 41Q182 45 307 39', '#ba7886');
    for (const [i, rows] of [
      ['Puntualidad', 'Llegar a', 'horario y', 'preparar los', 'materiales.'],
      ['Respeto', 'Escuchar a', 'los demás y', 'respetar los', 'turnos.'],
      ['Orden', 'Cuidar los', 'equipos y', 'dejar limpio', 'el espacio.'],
    ].entries()) {
      note(16 + i * 119, 74, rows[0], 16, 99, '#465980');
      list(16 + i * 119, 102, rows.slice(1), 104);
    }
  });
  sheet(597, 567, 164, 151, 0.038, '#faf9f7', () => {
    note(14, 28, 'Materiales', 18, 125, '#884466');
    list(14, 55, ['• Cuaderno', '• Marcadores', '• Láminas', '• Carpeta'], 129);
  });

  sheet(793, 164, 591, 408, 0.014, '#f5e99e', () => {
    const pen = '#70623c';
    note(30, 49, 'SISTEMA RESPIRATORIO', 32, 358, pen);
    line('M30 55Q170 59 393 53', pen);
    note(23, 95, 'Tráquea', 18, 120, pen);
    note(16, 323, 'Pulmón', 18, 100, pen);
    note(461, 139, 'Bronquios', 18, 117, pen);
    line('M110 90H282M101 319L175 301M458 135H415L341 205', pen);
    c.translate(298, 71);
    for (const s of [-1, 1]) {
      c.save();
      c.scale(s, 1);
      line('M0 2H14L16 99Q17 112 66 140L55 156Q22 138 0 125', pen, 2.1, '#fff3b0');
      for (let i = 0; i < 10; i++) line(`M0 ${7 + i * 10}h16`, pen);
      line(
        'M28 115C19 -11 107 38 143 124C160 162 183 261 150 278Q113 266 60 263C6 265 14 196 32 144',
        pen,
        2.7,
        '#bda55d2e',
      );
      line(
        'M61 148Q110 167 108 233M92 177L125 157M97 188L70 216M57 137L79 97M66 119L56 103M109 222L129 236',
        pen,
        3.4,
      );
      line(
        'M125 157L126 141M73 214L77 231M70 215L53 217M78 100L86 92M128 236L139 232M138 220L117 215',
        pen,
      );
      line('M0 304Q89 250 186 312', pen, 2.8);
      c.restore();
    }
  });
  sheet(1199, 40, 303, 162, -0.034, '#b74749', () => {
    note(32, 39, 'Salud bucal', 23, 211, '#fff1d5');
    c.fillStyle = '#fffaf3';
    c.fillRect(24, 50, 250, 95);
    line(
      'M60 90Q45 50 86 67Q124 50 111 91C99 132 96 144 87 110C75 98 79 163 60 90Z',
      '#8f7155',
      2.4,
      '#f8edd2',
    );
    list(140, 75, ['Esmalte', 'Dentina', 'Pulpa'], 114);
  });
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  const display = new T.Mesh(
    new T.PlaneGeometry(3.2, 1.6),
    new T.MeshLambertMaterial({ map, transparent: true, depthWrite: false }),
  );
  display.position.set(2.424, 1.54, -2.36);
  display.rotation.y = -Math.PI / 2;
  return new T.Group().add(display);
}

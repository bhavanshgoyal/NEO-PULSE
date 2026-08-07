// Custom Canvas Chart — recolors from the shared --mood token at draw time,
// so it tracks the current stress state instead of always being violet.

let canvas, ctx;

function hexToRgb(hex) {
    const clean = hex.trim().replace('#', '');
    const n = parseInt(clean.length === 3
        ? clean.split('').map(c => c + c).join('')
        : clean, 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

function currentMoodRgb() {
    const hex = getComputedStyle(document.documentElement).getPropertyValue('--mood') || '#7bf1c4';
    return hexToRgb(hex);
}

export function initChart() {
    canvas = document.getElementById('hr-chart');
    if (!canvas) return;

    const resizeObserver = new ResizeObserver(() => {
        const rect = canvas.parentNode.getBoundingClientRect();
        canvas.width = rect.width * window.devicePixelRatio;
        canvas.height = rect.height * window.devicePixelRatio;
        ctx = canvas.getContext('2d');
        ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
    });
    resizeObserver.observe(canvas.parentNode);

    const rect = canvas.parentNode.getBoundingClientRect();
    canvas.width = rect.width * window.devicePixelRatio;
    canvas.height = rect.height * window.devicePixelRatio;
    ctx = canvas.getContext('2d');
    ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
}

export function drawChart(historyHR) {
    if (!ctx || !canvas) return;

    const w = canvas.width / window.devicePixelRatio;
    const h = canvas.height / window.devicePixelRatio;
    const pad = { top: 20, bottom: 20, left: 10, right: 10 };

    ctx.clearRect(0, 0, w, h);

    if (!historyHR || historyHR.length < 2) return;

    const minHR = 0;
    const maxHR = 21;
    const range = maxHR - minHR;
    const drawW = w - pad.left - pad.right;
    const drawH = h - pad.top - pad.bottom;
    const stepX = drawW / (historyHR.length - 1);

    // Draw subtle grid lines
    ctx.strokeStyle = 'rgba(255,255,255,0.04)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
        const y = pad.top + (drawH / 4) * i;
        ctx.beginPath();
        ctx.moveTo(pad.left, y);
        ctx.lineTo(w - pad.right, y);
        ctx.stroke();
    }

    // Build points
    const points = historyHR.map((val, i) => ({
        x: pad.left + i * stepX,
        y: pad.top + (1 - (val - minHR) / range) * drawH
    }));

    const mood = currentMoodRgb();
    const moodSolid = `rgb(${mood.r}, ${mood.g}, ${mood.b})`;

    // Gradient fill under the curve
    const grad = ctx.createLinearGradient(0, pad.top, 0, h);
    grad.addColorStop(0, `rgba(${mood.r}, ${mood.g}, ${mood.b}, 0.22)`);
    grad.addColorStop(1, `rgba(${mood.r}, ${mood.g}, ${mood.b}, 0)`);

    ctx.beginPath();
    ctx.moveTo(points[0].x, h - pad.bottom);
    for (const p of points) ctx.lineTo(p.x, p.y);
    ctx.lineTo(points[points.length - 1].x, h - pad.bottom);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    // Main line — smooth curve
    ctx.beginPath();
    ctx.strokeStyle = moodSolid;
    ctx.lineWidth = 2.5;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // Soft shadow
    ctx.shadowBlur = 8;
    ctx.shadowColor = `rgba(${mood.r}, ${mood.g}, ${mood.b}, 0.45)`;

    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) {
        const cpX = (points[i - 1].x + points[i].x) / 2;
        ctx.quadraticCurveTo(points[i - 1].x, points[i - 1].y, cpX, (points[i - 1].y + points[i].y) / 2);
    }
    ctx.lineTo(points[points.length - 1].x, points[points.length - 1].y);
    ctx.stroke();

    ctx.shadowBlur = 0;

    // Latest point dot
    const last = points[points.length - 1];
    ctx.beginPath();
    ctx.arc(last.x, last.y, 4, 0, Math.PI * 2);
    ctx.fillStyle = moodSolid;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(last.x, last.y, 7, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(${mood.r}, ${mood.g}, ${mood.b}, 0.3)`;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Value label
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.font = '500 11px "JetBrains Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillText(Math.round(historyHR[historyHR.length - 1]) + ' lvl', last.x - 10, last.y - 10);
}

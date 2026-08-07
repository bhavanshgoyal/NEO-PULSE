// Anime.js animation helpers for the Neuro-Pulse dashboard
// Works alongside the mascot system

export function initEntranceAnimations() {
    // Staggered card reveal - organic spring feel
    anime({
        targets: '.card',
        opacity: [0, 1],
        translateY: [30, 0],
        scale: [0.97, 1],
        delay: anime.stagger(120, { start: 200 }),
        duration: 700,
        easing: 'easeOutCubic'
    });

    // Brand name subtle slide
    anime({
        targets: '.brand-name',
        opacity: [0, 1],
        translateX: [-10, 0],
        duration: 600,
        delay: 100,
        easing: 'easeOutCubic'
    });

    // Buddy entrance - pop in from below
    anime({
        targets: '#buddy',
        opacity: [0, 1],
        translateY: [40, 0],
        scale: [0.5, 1],
        duration: 800,
        delay: 1200,
        easing: 'easeOutElastic(1, .6)'
    });
}

export function animateCounter(elementId, endValue, decimals = 2) {
    const el = document.getElementById(elementId);
    if (!el) return;

    const current = parseFloat(el.innerText) || 0;
    const obj = { val: current };

    anime({
        targets: obj,
        val: endValue,
        duration: 600,
        easing: 'easeOutCubic',
        round: decimals === 0 ? 1 : Math.pow(10, decimals),
        update: function () {
            el.textContent = obj.val.toFixed(decimals);
        }
    });
}

export function animateBar(barId, percent) {
    const bar = document.getElementById(barId);
    if (!bar) return;
    anime({
        targets: bar,
        width: Math.min(percent, 100) + '%',
        duration: 700,
        easing: 'easeOutCubic'
    });
}

export function updateWellnessText(stressLevel) {
    const container = document.getElementById('wellness-content');
    if (!container) return;

    let tips = [];

    if (stressLevel < 0.5) {
        tips = [
            { text: 'Stress is low \u2014 you\u2019re in a good state.', cls: 'tip-good' },
            { text: 'Stay hydrated and keep your current rhythm.', cls: 'tip-good' },
            { text: 'Good window for focused study or creative work.', cls: 'tip-good' }
        ];
    } else if (stressLevel < 1.5) {
        tips = [
            { text: 'Moderate stress detected.', cls: 'tip-warn' },
            { text: 'Try a 5-minute breathing exercise.', cls: 'tip-warn' },
            { text: 'Consider a short screen break.', cls: 'tip-warn' }
        ];
    } else {
        tips = [
            { text: 'High stress levels \u2014 worth taking action now.', cls: 'tip-bad' },
            { text: 'Prioritize rest; your body needs recovery.', cls: 'tip-bad' },
            { text: 'Step outside for fresh air if you can.', cls: 'tip-bad' }
        ];
    }

    container.innerHTML = tips
        .map((t, i) => `<div class="tip-line ${t.cls}" style="animation-delay: ${i * 100}ms">${t.text}</div>`)
        .join('');
}

export function pulseEffect(elementId) {
    const el = document.getElementById(elementId);
    if (!el) return;
    anime({
        targets: el,
        scale: [1, 1.08, 1],
        duration: 400,
        easing: 'easeOutElastic(1, .6)'
    });
}

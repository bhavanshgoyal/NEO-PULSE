import { state, predictStress, toggleStream, onPredictionUpdate } from './api.js?v=9';
import { initEntranceAnimations, animateCounter, animateBar, updateWellnessText, pulseEffect } from './animations.js?v=9';
import { initChart, drawChart } from './charts.js?v=9';
import { initThreeScene, updateParticleColor } from './three-scene.js?v=9';
import { initMascot, setMood, getMoodFromStress, updateOrgans, updateOrgansFromVitals, buddyInteractWithSlider, buddyNudgeScore } from './mascot.js?v=9';

// Mirrors --mood-* in frontend/css/tokens.css. Set directly on the root
// element so every CSS rule using var(--mood) — buttons, the chart, the
// wellness ring, the neural background — shifts together as one accent.
const MOOD_COLORS = { calm: '#7bf1c4', neutral: '#5fa8ff', elevated: '#ffab6e', high: '#ff6b85' };
function applyMood(stressLevel) {
    const color = stressLevel < 0.5 ? MOOD_COLORS.calm
        : stressLevel < 1.2 ? MOOD_COLORS.neutral
        : stressLevel < 1.5 ? MOOD_COLORS.elevated
        : MOOD_COLORS.high;
    document.documentElement.style.setProperty('--mood', color);
}

document.addEventListener('DOMContentLoaded', () => {

    initEntranceAnimations();
    initThreeScene();
    initChart();
    initMascot();
    drawChart(state.historyHR);

    const inputs = [
        'anxiety_level', 'self_esteem', 'depression', 'headache', 'blood_pressure',
        'sleep_quality', 'safety', 'basic_needs', 'academic_performance',
        'teacher_student_relationship', 'future_career_concerns', 'social_support',
        'extracurricular_activities', 'bullying', 'academic_pressure_ratio'
    ];

    const streamBtn = document.getElementById('toggle-stream');
    const statusText = document.getElementById('status-text');
    const simBadge = document.getElementById('sim-badge');
    const modelBadge = document.getElementById('model-badge');

    // Reduce-motion toggle — independent of (and in addition to) the OS-level
    // prefers-reduced-motion, which tokens.css already respects globally.
    // Persisted so the choice sticks across visits. Note: this stops CSS
    // transitions/animations only; gating the three.js rAF loop itself is
    // REDESIGN_PLAN.md Phase 9.
    const motionToggle = document.getElementById('motion-toggle');
    const applyMotionPref = (reduced) => {
        document.documentElement.classList.toggle('reduced-motion', reduced);
        motionToggle.classList.toggle('active', reduced);
        motionToggle.setAttribute('aria-pressed', String(reduced));
    };
    applyMotionPref(localStorage.getItem('neuro-pulse-reduced-motion') === 'true');
    motionToggle.addEventListener('click', () => {
        const next = !document.documentElement.classList.contains('reduced-motion');
        localStorage.setItem('neuro-pulse-reduced-motion', String(next));
        applyMotionPref(next);
    });

    // Hide/show the companion — persisted the same way. mascot.js's
    // buddyInteractWithSlider/buddyNudgeScore both check html.buddy-hidden
    // before moving it, so hiding it also stops it reacting, not just
    // hides it visually.
    const buddyToggle = document.getElementById('buddy-toggle');
    const applyBuddyPref = (hidden) => {
        document.documentElement.classList.toggle('buddy-hidden', hidden);
        buddyToggle.classList.toggle('active', hidden);
        buddyToggle.setAttribute('aria-pressed', String(hidden));
    };
    applyBuddyPref(localStorage.getItem('neuro-pulse-buddy-hidden') === 'true');
    buddyToggle.addEventListener('click', () => {
        const next = !document.documentElement.classList.contains('buddy-hidden');
        localStorage.setItem('neuro-pulse-buddy-hidden', String(next));
        applyBuddyPref(next);
    });

    const updateInputsUI = () => {
        inputs.forEach(key => {
            const valEl = document.getElementById(`${key}-val`);
            const sliderEl = document.getElementById(key);
            if (valEl) valEl.innerText = state.vitals[key];
            if (sliderEl) sliderEl.value = state.vitals[key];
        });
    };

    const handleManualInput = () => {
        if (state.isStreaming) return;
        
        inputs.forEach(key => {
            const sliderEl = document.getElementById(key);
            if (sliderEl) {
                state.vitals[key] = parseFloat(sliderEl.value);
            }
        });

        updateInputsUI();

        // IMMEDIATELY update organ faces from vitals (no API wait)
        updateOrgansFromVitals(state.vitals);

        setMood('thinking');
        predictStress();
    };

    let sliderTimeout;
    const debouncedInput = (e) => {
        const key = e.target.id;
        const valEl = document.getElementById(`${key}-val`);
        if (valEl) valEl.innerText = e.target.value;

        // Update vitals state immediately
        state.vitals[key] = parseFloat(e.target.value);

        // Instant organ face update on every slider tick
        updateOrgansFromVitals(state.vitals);

        // The neural background otherwise only recolors after the debounced
        // /predict round-trip (~500ms + network) — give it an immediate,
        // rough estimate from anxiety_level alone so dragging the slider
        // feels instant, then let the real prediction correct it below.
        updateParticleColor((state.vitals.anxiety_level / 21) * 2);

        // Make buddy fly over and "push" the slider
        buddyInteractWithSlider(e.target, e.target.value);

        clearTimeout(sliderTimeout);
        sliderTimeout = setTimeout(handleManualInput, 500);
    };

    inputs.forEach(key => {
        const sliderEl = document.getElementById(key);
        if (sliderEl) {
            sliderEl.addEventListener('input', debouncedInput);
        }
    });

    streamBtn.addEventListener('click', () => {
        toggleStream((isStreaming) => {
            simBadge.classList.toggle('visible', isStreaming);
            streamBtn.setAttribute('aria-pressed', String(isStreaming));
            if (isStreaming) {
                streamBtn.textContent = 'Stop stream';
                streamBtn.classList.add('active');
                statusText.textContent = 'Streaming';
                setMood('excited');
            } else {
                streamBtn.textContent = 'Live stream';
                streamBtn.classList.remove('active');
                statusText.textContent = 'Ready';
                setMood('idle');
            }
        });
    });

    onPredictionUpdate((newState) => {
        updateInputsUI();
        applyMood(newState.predictions.stress);
        modelBadge.classList.toggle('visible', newState.predictions.model_source === 'fallback');

        animateCounter('pred-stress', newState.predictions.stress, 2);
        animateCounter('pred-ratio', newState.predictions.ratio, 2);
        animateCounter('pred-sleep', newState.predictions.sleep, 1);
        animateCounter('pred-screen', newState.predictions.screen, 1);

        animateBar('stress-bar', (newState.predictions.stress / 2) * 100);
        animateBar('sleep-bar', (newState.predictions.sleep / 12) * 100);
        animateBar('screen-bar', (newState.predictions.screen / 16) * 100);

        pulseEffect('pred-stress');
        updateWellnessText(newState.predictions.stress);
        drawChart(newState.historyHR);
        updateParticleColor(newState.predictions.stress);

        // Full organ update with predictions (neural connections, atmosphere, etc.)
        updateOrgans(newState.vitals, newState.predictions);

        // Nudge buddy
        buddyNudgeScore(newState.predictions.stress);
    });

    // Initial
    setMood('thinking');
    updateOrgansFromVitals(state.vitals);
    predictStress();
});

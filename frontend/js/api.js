// State management and API handling
export const state = {
    vitals: {
        anxiety_level: 10,
        self_esteem: 15,
        depression: 10,
        headache: 2,
        blood_pressure: 2,
        sleep_quality: 3,
        safety: 3,
        basic_needs: 3,
        academic_performance: 3,
        teacher_student_relationship: 3,
        future_career_concerns: 3,
        social_support: 2,
        extracurricular_activities: 2,
        bullying: 0,
        academic_pressure_ratio: 2.5
    },
    predictions: {
        stress: 0,
        ratio: 0,
        sleep: 0,
        screen: 0,
        model_source: 'trained' // 'trained' | 'fallback' — see backend/main.py predict_stress()
    },
    isStreaming: false,
    historyHR: Array(20).fill(10) // We'll plot anxiety level instead of HR now
};

const API_URL = ''; // Use relative path since frontend and backend are on same server
let eventSource = null;

let onPredictionUpdateCb = null;
export function onPredictionUpdate(cb) {
    onPredictionUpdateCb = cb;
}

export async function predictStress() {
    try {
        const res = await fetch(`${API_URL}/predict`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(state.vitals)
        });
        if (!res.ok) throw new Error('API Error');
        const data = await res.json();
        
        state.predictions = {
            stress: data.stress_level,
            ratio: data.sleep_stress_ratio,
            sleep: data.sleep_hours,
            screen: data.screen_time_hours,
            model_source: data.model_source
        };
        
        // Plot anxiety as the primary metric timeline
        state.historyHR.push(state.vitals.anxiety_level);
        if(state.historyHR.length > 20) state.historyHR.shift();
        
        if (onPredictionUpdateCb) onPredictionUpdateCb(state);
    } catch (e) {
        console.error("Prediction failed:", e);
    }
}

export function toggleStream(onStatusChange) {
    if (state.isStreaming) {
        if (eventSource) {
            eventSource.close();
            eventSource = null;
        }
        state.isStreaming = false;
        if(onStatusChange) onStatusChange(false);
    } else {
        eventSource = new EventSource(`${API_URL}/stream`);
        eventSource.onmessage = (e) => {
            const data = JSON.parse(e.data);
            
            // Update state
            state.vitals = data.vitals;
            
            state.predictions.stress = data.predictions.stress_level;
            state.predictions.ratio = data.predictions.sleep_stress_ratio;
            state.predictions.sleep = data.predictions.sleep_hours;
            state.predictions.screen = data.predictions.screen_time_hours;
            state.predictions.model_source = data.predictions.model_source;
            
            state.historyHR.push(state.vitals.anxiety_level);
            if(state.historyHR.length > 20) state.historyHR.shift();
            
            if (onPredictionUpdateCb) onPredictionUpdateCb(state);
        };
        eventSource.onerror = (e) => {
            console.error("SSE Error:", e);
            eventSource.close();
            state.isStreaming = false;
            if(onStatusChange) onStatusChange(false);
        };
        
        state.isStreaming = true;
        if(onStatusChange) onStatusChange(true);
    }
}

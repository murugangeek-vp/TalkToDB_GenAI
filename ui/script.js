// DOM Elements
const dbForm = document.getElementById('db-form');
const connectBtn = document.getElementById('connect-btn');
const statusIndicator = document.getElementById('connection-status');
const statusDot = statusIndicator.querySelector('.dot');
const statusText = statusIndicator.querySelector('.text');
const toastEl = document.getElementById('toast');

const promptInput = document.getElementById('prompt');
const voiceBtn = document.getElementById('voice-btn');
const generateBtn = document.getElementById('generate-btn');
const sqlOutput = document.getElementById('generated-sql');
const runBtn = document.getElementById('run-btn');
const resultsContainer = document.getElementById('results-container');

// State
let isConnected = false;
let isRecording = false;
let recognition = null;

// Initialize Speech Recognition
if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = 'en-US';

    recognition.onresult = (event) => {
        const transcript = event.results[0][0].transcript;
        promptInput.value = promptInput.value ? promptInput.value + ' ' + transcript : transcript;
        showToast('Speech recognized', 'success');
        stopRecording();
    };

    recognition.onerror = (event) => {
        console.error('Speech recognition error', event.error);
        showToast(`Microphone error: ${event.error}`, 'error');
        stopRecording();
    };

    recognition.onend = () => {
        stopRecording();
    };
} else {
    voiceBtn.style.display = 'none';
    console.warn('Speech Recognition API not supported in this browser.');
}

// Event Listeners

// DB Connection
dbForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const formData = new FormData(dbForm);
    const data = Object.fromEntries(formData.entries());
    
    setLoading(connectBtn, true, 'Connecting...');
    
    try {
        const res = await fetch('/api/connect', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });
        
        const result = await res.json();
        
        if (res.ok && result.status === 'success') {
            isConnected = true;
            statusIndicator.classList.add('connected');
            statusText.textContent = 'Connected';
            showToast(result.message, 'success');
        } else {
            throw new Error(result.message || 'Connection failed');
        }
    } catch (err) {
        isConnected = false;
        statusIndicator.classList.remove('connected');
        statusText.textContent = 'Disconnected';
        showToast(err.message, 'error');
    } finally {
        setLoading(connectBtn, false, 'Connect Db');
    }
});

// Voice Input toggle
voiceBtn.addEventListener('click', () => {
    if (!recognition) return;
    
    if (isRecording) {
        recognition.stop();
    } else {
        recognition.start();
        isRecording = true;
        voiceBtn.classList.add('recording');
        voiceBtn.textContent = '⏸️'; // Change icon while recording
    }
});

function stopRecording() {
    if (isRecording) {
        isRecording = false;
        voiceBtn.classList.remove('recording');
        voiceBtn.textContent = '🎤';
    }
}

// Generate SQL
generateBtn.addEventListener('click', async () => {
    if (!isConnected) {
        showToast('Please connect to the database first.', 'error');
        return;
    }

    const promptText = promptInput.value.trim();
    if (!promptText) {
        showToast('Please enter a prompt.', 'error');
        return;
    }

    setLoading(generateBtn, true, 'Generating...');
    
    try {
        const res = await fetch('/api/generate_sql', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ prompt: promptText })
        });
        
        const result = await res.json();
        
        if (res.ok && result.status === 'success') {
            sqlOutput.value = result.sql;
            showToast('SQL Generated Successfully', 'success');
        } else {
            throw new Error(result.message || 'Generation failed');
        }
    } catch (err) {
        showToast(err.message, 'error');
    } finally {
        setLoading(generateBtn, false, 'Generate SQL');
    }
});

// Run SQL
runBtn.addEventListener('click', async () => {
    if (!isConnected) {
        showToast('Please connect to the database first.', 'error');
        return;
    }

    const sqlText = sqlOutput.value.trim();
    if (!sqlText) {
        showToast('No SQL query to run. Generate one first.', 'error');
        return;
    }

    setLoading(runBtn, true, 'Running...');
    
    try {
        const res = await fetch('/api/execute_sql', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ sql: sqlText })
        });
        
        const result = await res.json();
        
        if (res.ok && result.status === 'success') {
            renderResults(result.columns, result.data);
            showToast(`Query executed successfully. ${result.data.length} rows returned.`, 'success');
        } else {
            throw new Error(result.message || 'Execution failed');
        }
    } catch (err) {
        showToast(err.message, 'error');
    } finally {
        setLoading(runBtn, false, '▶ Run Query');
    }
});

// Helper Functions
function setLoading(button, isLoading, text) {
    if (isLoading) {
        button.disabled = true;
        button.dataset.originalText = button.textContent;
        button.innerHTML = `<span style="display:inline-block; animation: pulse 1s infinite alternate;">⏳</span> ${text}`;
        button.style.opacity = '0.7';
    } else {
        button.disabled = false;
        button.textContent = button.dataset.originalText || text;
        button.style.opacity = '1';
    }
}

function renderResults(columns, data) {
    if (!columns || columns.length === 0) {
        resultsContainer.innerHTML = '<p class="placeholder-text">Query executed successfully but no data returned.</p>';
        return;
    }

    if (data.length === 0) {
        resultsContainer.innerHTML = '<p class="placeholder-text">0 rows match the criteria.</p>';
        return;
    }

    let html = '<table><thead><tr>';
    columns.forEach(col => {
        html += `<th>${escapeHTML(col)}</th>`;
    });
    html += '</tr></thead><tbody>';

    data.forEach(row => {
        html += '<tr>';
        columns.forEach(col => {
            const val = row[col] !== null ? String(row[col]) : 'NULL';
            html += `<td>${escapeHTML(val)}</td>`;
        });
        html += '</tr>';
    });

    html += '</tbody></table>';
    resultsContainer.innerHTML = html;
}

function escapeHTML(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
}

let toastTimeout;
function showToast(message, type = 'success') {
    toastEl.textContent = message;
    toastEl.className = `toast toast-${type} show`;
    
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => {
        toastEl.classList.remove('show');
    }, 4000);
}

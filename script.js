// API Configuration
const apiKey = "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";
const imageApiKey = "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";

// DOM Elements
const talkBtn = document.getElementById('talk-btn');
const chatArea = document.getElementById('chat-area');
const statusText = document.getElementById('status');
const textInput = document.getElementById('text-input');
const sendBtn = document.getElementById('send-btn');

// History UI Elements
const historyBtn = document.getElementById('history-btn');
const historyPanel = document.getElementById('history-panel');
const historyContent = document.getElementById('history-content');
const clearHistoryBtn = document.getElementById('clear-history-btn');
const closeHistoryBtn = document.getElementById('close-history');

// Initialize Speech Recognition
const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
const recognition = new SpeechRecognition();

// Logic Variables
let isListening = false;
let wakeLock = null;
let keepListening = false;
// Database for Chat History
let chatHistory = JSON.parse(localStorage.getItem('chatHistory')) || [];

// 1. SETUP RECOGNITION
recognition.onstart = () => {
    isListening = true;
    statusText.innerText = "Listening...";
    talkBtn.classList.add('listening');
};

recognition.onend = () => {
    isListening = false;
    statusText.innerText = "Processing...";
    talkBtn.classList.remove('listening');
    
    if (keepListening) {
        setTimeout(() => {
            if (!isListening) recognition.start();
        }, 500);
    }
};

recognition.onresult = (event) => {
    const current = event.resultIndex;
    const transcript = event.results[current][0].transcript;
    const lowerTranscript = transcript.toLowerCase();
    const wakeWord = "hey alok";

    if (lowerTranscript.includes(wakeWord)) {
        addUserMessage(transcript);
        const command = lowerTranscript.replace(wakeWord, "").trim();
        if (command) {
            processCommand(command);
        } else {
            speak("Yes, I am here.");
        }
    } else if (!keepListening) {
        // If not in background mode (manual click), accept all input
        addUserMessage(transcript);
        processCommand(lowerTranscript);
    }
};

// 2. BUTTON LISTENER
talkBtn.addEventListener('click', () => {
    if(!isListening) {
        recognition.start();
        requestWakeLock();
    } else {
        recognition.stop(); // Optional toggle
        keepListening = false;
    }
});

// TEXT INPUT LISTENERS
sendBtn.addEventListener('click', handleTextInput);
textInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') handleTextInput();
});

function handleTextInput() {
    const text = textInput.value.trim();
    if (text) {
        addUserMessage(text);
        processCommand(text.toLowerCase());
        textInput.value = '';
    }
}

// 3. CORE LOGIC (THE BRAIN)
function processCommand(message) {
    
    // GREETINGS
    if (message.includes('hello') || message.includes('hi')) {
        speak("Hello there. How can I assist you?");
    
    // TIME
    } else if (message.includes('time')) {
        const time = new Date().toLocaleTimeString();
        speak(`The current time is ${time}`);
    
    // DATE
    } else if (message.includes('date')) {
        const date = new Date().toLocaleDateString();
        speak(`Today's date is ${date}`);
    
    // OPEN CAMERA
    } else if ((message.includes('open') || message.includes('start')) && message.includes('camera')) {
        speak("Opening your camera.");
        openCamera();

    // OPEN WEBSITES
    } else if (message.includes('open')) {
        const site = message.replace('open', '').trim();
        speak(`Opening ${site}`);
        window.open(`https://${site.replace(/\s/g, '')}.com`, "_blank");
    
    // WEATHER (Using Open-Meteo Free API - No Key Needed)
    } else if (message.includes('weather')) {
        speak("Checking the weather...");
        getWeather();

    // REMINDERS
    } else if (message.includes('remind me')) {
        // Parse: "Remind me to [task] in [number] [unit]"
        const timeRegex = /(\d+)\s*(second|minute|hour)s?/;
        const match = message.match(timeRegex);

        if (match) {
            const amount = parseInt(match[1]);
            const unit = match[2];
            let delay = 0;

            if (unit.startsWith('second')) delay = amount * 1000;
            else if (unit.startsWith('minute')) delay = amount * 60 * 1000;
            else if (unit.startsWith('hour')) delay = amount * 60 * 60 * 1000;

            let task = message.replace('remind me', '')
                              .replace(/in\s*\d+\s*(second|minute|hour)s?/, '')
                              .replace(/^to\s+/, '')
                              .trim();
            if (!task) task = "check your task";

            speak(`Okay, I will remind you to ${task} in ${amount} ${unit}s.`);
            
            if ("Notification" in window && Notification.permission !== "granted") {
                Notification.requestPermission();
            }

            setTimeout(() => {
                speak(`Reminder: ${task}`);
                addBotMessage(`🔔 REMINDER: ${task}`);
                
                if ("Notification" in window && Notification.permission === "granted") {
                    new Notification("Reminder", { body: task });
                }

                const audio = new Audio('https://actions.google.com/sounds/v1/alarms/beep_short.ogg');
                audio.play().catch(e => console.log("Audio play failed", e));
            }, delay);
        } else {
            speak("Please specify a time, like 'in 5 minutes'.");
        }

    // ALARMS
    } else if (message.includes('alarm')) {
        // Parse: "Set alarm for [HH:MM] [AM/PM]"
        const timeMatch = message.match(/for\s+(\d{1,2})(:(\d{2}))?\s*(am|pm)?/i);
        
        if (timeMatch) {
            let hours = parseInt(timeMatch[1]);
            let minutes = timeMatch[3] ? parseInt(timeMatch[3]) : 0;
            let period = timeMatch[4] ? timeMatch[4].toLowerCase() : null;
            
            const now = new Date();
            let alarmTime = new Date();
            
            if (period === 'pm' && hours < 12) hours += 12;
            if (period === 'am' && hours === 12) hours = 0;
            
            alarmTime.setHours(hours, minutes, 0, 0);
            
            if (alarmTime <= now) {
                alarmTime.setDate(alarmTime.getDate() + 1);
            }
            
            const delay = alarmTime - now;
            speak(`Alarm set for ${alarmTime.toLocaleTimeString()}.`);
            
            if ("Notification" in window && Notification.permission !== "granted") {
                Notification.requestPermission();
            }

            setTimeout(() => {
                speak("Time is up! Alarm ringing.");
                addBotMessage("⏰ ALARM RINGING!");

                if ("Notification" in window && Notification.permission === "granted") {
                    new Notification("Alarm", { body: "Time is up!" });
                }

                const audio = new Audio('https://actions.google.com/sounds/v1/alarms/alarm_clock.ogg');
                audio.play().catch(e => console.log("Audio play failed", e));
            }, delay);
        } else {
            speak("Please say a time, like 'Set alarm for 8:00 AM'.");
        }

    // IDENTITY
    } else if (message.includes('who are you')) {
        speak("Hello, I am Alok K AI, your personal voice assistant created to help you with various tasks. Made by Alok kumar to assist him.");
    }
    // SYSTEM CHECK
    else if (message.includes('check api') || message.includes('check system')) {
        askOpenAI("Hello, this is a system check.");
    }
    // NEWS
    else if (message.includes('news')) {
        getNews();
    }
    // CALCULATOR
    else if (message.includes('calculate') || message.includes('math')) {
        askOpenAI(message);
    }
    // IMAGE GENERATION
    else if (message.includes('generate image') || message.includes('create image') || message.includes('draw') || message.includes('make a picture')) {
        let prompt = message.replace(/(generate|create|make|show)\s*(me)?\s*(an?|the)?\s*(image|picture|photo)\s*(of)?/g, '')
                            .replace(/draw\s*(me)?\s*(an?|the)?\s*(picture|image|photo)?\s*(of)?/g, '')
                            .trim();
        if (prompt) {
            generateImage(prompt);
        } else {
            speak("Please tell me what to generate.");
        }
    }
    // VIDEO GENERATION
    else if (message.includes('generate video') || message.includes('create video')) {
        speak("Video generation is not currently supported with this API. I can generate an image instead if you like.");
    }
    // BACKGROUND / WAKE LOCK
    else if (message.includes('stay awake') || message.includes('keep running') || message.includes('background mode')) {
        speak("I will keep the screen on and listen continuously.");
        requestWakeLock();
        keepListening = true;
    }
    else if (message.includes('stop listening') || message.includes('stop background')) {
        keepListening = false;
        speak("I have stopped continuous listening.");
    }
    // CLEAR HISTORY
    else if (message.includes('clear history') || message.includes('delete history')) {
        localStorage.removeItem('chatHistory');
        chatHistory = [];
        chatArea.innerHTML = '';
        renderHistoryList();
        speak("I have cleared the chat history.");
    }

    // DEFAULT
     else {
        askOpenAI(message);
    }
}

// 4. API FUNCTIONS

async function getWeather() {
    showThinking();
    // Check if browser supports geolocation
    if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(async (position) => {
            const lat = position.coords.latitude;
            const lon = position.coords.longitude;
            
            // Using Open-Meteo API
            const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current_weather=true`;
            
            try {
                const response = await fetch(url);
                const data = await response.json();
                const temp = data.current_weather.temperature;
                const wind = data.current_weather.windspeed;
                
                const weatherText = `It is currently ${temp} degrees celsius with a wind speed of ${wind} kilometers per hour.`;
                removeThinking();
                speak(weatherText);
            } catch (error) {
                removeThinking();
                speak("I couldn't fetch the weather data.");
                console.error(error);
            }
        }, () => {
            removeThinking();
            speak("I couldn't get your location.");
        });
    } else {
        removeThinking();
        speak("Geolocation is not supported by this browser.");
    }
}

async function askOpenAI(question) {
    showThinking();
    // Use the API key to ask OpenAI
    const url = "https://api.openai.com/v1/chat/completions";

    try {
        const response = await fetch(url, {
            method: 'POST',
            headers: { 
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${apiKey}`
            },
            body: JSON.stringify({
                model: "gpt-4o-mini",
                messages: [{ role: "user", content: question }]
            })
        });

        const data = await response.json();

        // Handle API errors (e.g., invalid key, quota exceeded)
        if (data.error) {
            throw new Error(`API Error: ${data.error.message}`);
        }

        let answer = data.choices[0].message.content;
        answer = answer.replace(/\*\*/g, ''); // Remove markdown
        removeThinking();
        speak(answer);
    } catch (error) {
        removeThinking();
        console.error(error);
        if (error.message.includes('API Error')) {
            speak(error.message);
        } else {
            speak("I am having trouble connecting to the AI brain.");
        }
    }
}

async function getNews() {
    showThinking();
    // 1. Go to https://newsapi.org/ to get a free API Key
    // 2. Paste it inside the quotes below:
    const newsApiKey = "0b616026b8824e6387fb3cce7e651929";
    const url = `https://newsapi.org/v2/top-headlines?country=us&apiKey=${newsApiKey}`;

    try {
        const response = await fetch(url);
        const data = await response.json();

        if (data.articles) {
            // Get the top 3 headlines
            const articles = data.articles.slice(0, 3);
            const headlines = articles.map(art => art.title).join('. ');
            removeThinking();
            speak(`Here are the latest headlines: ${headlines}`);
        } else {
            throw new Error("No news found or API key invalid.");
        }
    } catch (error) {
        removeThinking();
        console.error(error);
        // Fallback to simulated news if API fails (common with CORS)
        const headlines = [
            "Global tech markets see a rise in AI development.",
            "New sustainable energy solutions proposed at the world summit.",
            "Local sports team wins the championship in a stunning upset.",
            "Scientists discover a new species in the Amazon rainforest."
        ];
        const selectedNews = headlines[Math.floor(Math.random() * headlines.length)];
        speak(`I couldn't access live news, but here is a headline: ${selectedNews}`);
    }
}

async function generateImage(prompt) {
    showThinking();
    // Using OpenAI DALL-E
    const url = "https://api.openai.com/v1/images/generations";

    try {
        const response = await fetch(url, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${imageApiKey}`
            },
            body: JSON.stringify({
                model: "dall-e-3",
                prompt: prompt,
                n: 1,
                size: "1024x1024"
            })
        });

        const data = await response.json();
        if (data.data && data.data[0].url) {
            removeThinking();
            speak("Here is the image you requested.");
            addBotImage(data.data[0].url);
        } else if (data.error) {
            throw new Error(`OpenAI Error: ${data.error.message}`);
        } else {
            throw new Error("No image URL returned.");
        }
    } catch (error) {
        removeThinking();
        console.error(error);
        speak("I couldn't generate the image.");
    }
}

async function openCamera() {
    try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true });
        
        const msgDiv = document.createElement('div');
        msgDiv.classList.add('message', 'bot-message');
        
        const video = document.createElement('video');
        video.srcObject = stream;
        video.autoplay = true;
        video.style.maxWidth = "100%";
        video.style.borderRadius = "10px";
        
        const stopBtn = document.createElement('button');
        stopBtn.innerText = "Close Camera";
        stopBtn.style.marginTop = "10px";
        stopBtn.style.padding = "5px 10px";
        stopBtn.style.cursor = "pointer";
        stopBtn.onclick = () => {
            stream.getTracks().forEach(track => track.stop());
            msgDiv.remove();
        };

        msgDiv.appendChild(video);
        msgDiv.appendChild(stopBtn);
        chatArea.appendChild(msgDiv);
        chatArea.scrollTop = chatArea.scrollHeight;
    } catch (error) {
        console.error(error);
        speak("I couldn't access the camera. Please check your browser permissions.");
    }
}

// 6. BACKGROUND / WAKE LOCK HANDLING
async function requestWakeLock() {
    if ('wakeLock' in navigator) {
        try {
            wakeLock = await navigator.wakeLock.request('screen');
            console.log('Screen Wake Lock active');
        } catch (err) {
            console.error(`${err.name}, ${err.message}`);
        }
    }
}

document.addEventListener('visibilitychange', async () => {
    if (wakeLock !== null && document.visibilityState === 'visible') {
        await requestWakeLock();
    }
});

// HISTORY PANEL LOGIC
historyBtn.addEventListener('click', () => {
    historyPanel.classList.toggle('hidden');
    renderHistoryList();
});

closeHistoryBtn.addEventListener('click', () => {
    historyPanel.classList.add('hidden');
});

function renderHistoryList() {
    historyContent.innerHTML = '';
    if (chatHistory.length === 0) {
        historyContent.innerHTML = '<p style="text-align:center; padding:10px;">No history saved.</p>';
        return;
    }
    
    chatHistory.forEach((msg) => {
        const div = document.createElement('div');
        div.classList.add('history-item', msg.sender);
        const senderName = msg.sender === 'user' ? 'You' : 'AI';
        let content = msg.content;
        if (msg.type === 'image') content = '[Image Generated]';
        
        div.innerHTML = `<strong>${senderName}:</strong> ${content}`;
        historyContent.appendChild(div);
    });
}

clearHistoryBtn.addEventListener('click', () => {
    if(confirm("Are you sure you want to delete all chat history?")) {
        localStorage.removeItem('chatHistory');
        chatHistory = [];
        chatArea.innerHTML = ''; // Clear main chat
        renderHistoryList(); // Clear list view
        speak("History deleted.");
        historyPanel.classList.add('hidden');
    }
});

// 5. HELPER FUNCTIONS (UI & TTS)

function speak(text) {
    statusText.innerText = "Speaking...";
    addBotMessage(text);
    
    const utterance = new SpeechSynthesisUtterance(text);
    // Optional: Change voice
    // const voices = window.speechSynthesis.getVoices();
    // utterance.voice = voices[0]; 
    
    utterance.volume = 1;
    utterance.rate = 1;
    utterance.pitch = 1;
    
    window.speechSynthesis.speak(utterance);
    
    utterance.onend = () => {
        statusText.innerText = "System Idle";
    };
}

function addUserMessage(text, save = true) {
    const msgDiv = document.createElement('div');
    msgDiv.classList.add('message', 'user-message');
    msgDiv.innerText = text;
    chatArea.appendChild(msgDiv);
    chatArea.scrollTop = chatArea.scrollHeight; // Auto scroll

    if (save) {
        chatHistory.push({ sender: 'user', type: 'text', content: text });
        localStorage.setItem('chatHistory', JSON.stringify(chatHistory));
    }
}

function addBotMessage(text, save = true) {
    const msgDiv = document.createElement('div');
    msgDiv.classList.add('message', 'bot-message');
    msgDiv.innerText = text;
    chatArea.appendChild(msgDiv);
    chatArea.scrollTop = chatArea.scrollHeight;

    if (save) {
        chatHistory.push({ sender: 'bot', type: 'text', content: text });
        localStorage.setItem('chatHistory', JSON.stringify(chatHistory));
    }
}

function addBotImage(src, save = true) {
    const msgDiv = document.createElement('div');
    msgDiv.classList.add('message', 'bot-message');
    const img = document.createElement('img');
    img.src = src;
    img.style.maxWidth = "100%";
    img.style.borderRadius = "10px";
    img.onload = () => {
        chatArea.scrollTop = chatArea.scrollHeight;
    };
    msgDiv.appendChild(img);
    chatArea.appendChild(msgDiv);
    chatArea.scrollTop = chatArea.scrollHeight;

    if (save) {
        chatHistory.push({ sender: 'bot', type: 'image', content: src });
        localStorage.setItem('chatHistory', JSON.stringify(chatHistory));
    }
}

function showThinking() {
    const msgDiv = document.createElement('div');
    msgDiv.classList.add('message', 'bot-message', 'thinking');
    msgDiv.innerText = "Thinking...";
    msgDiv.style.opacity = "0.7";
    msgDiv.style.fontStyle = "italic";
    chatArea.appendChild(msgDiv);
    chatArea.scrollTop = chatArea.scrollHeight;
}

function removeThinking() {
    const thinkingMsg = document.querySelector('.thinking');
    if (thinkingMsg) thinkingMsg.remove();
}

// LOAD HISTORY ON START
window.addEventListener('DOMContentLoaded', () => {
    if (chatHistory.length > 0) {
        // Clear default greeting if history exists
        chatArea.innerHTML = '';
        chatHistory.forEach(msg => {
            if (msg.sender === 'user') {
                addUserMessage(msg.content, false);
            } else if (msg.sender === 'bot') {
                if (msg.type === 'image') {
                    addBotImage(msg.content, false);
                } else {
                    addBotMessage(msg.content, false);
                }
            }
        });
    }
});
const STEPS = 16;
const tracks = [
  {
    id: "kick",
    name: "Kick",
    kind: "Bass drum",
    icon: '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="6.4"/><circle cx="10" cy="10" r="2.1"/><path d="M10 3.6v2.3"/></svg>',
    pattern: [0, 8],
  },
  {
    id: "snare",
    name: "Snare",
    kind: "Snare drum",
    icon: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 6.5h12l-1 8H5z"/><path d="M6 4.5h8M6.5 16v-1.5m2.3 1.5v-1.5m2.4 1.5v-1.5m2.3 1.5v-1.5"/></svg>',
    pattern: [4, 12],
  },
  {
    id: "closed-hat",
    name: "Closed hat",
    kind: "Tight & bright",
    icon: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 7h12l-2 2H6zM4 12h12l-2 2H6zM10 9v3"/></svg>',
    pattern: [0, 2, 4, 6, 8, 10, 12, 14],
  },
  {
    id: "open-hat",
    name: "Open hat",
    kind: "Loose & airy",
    icon: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 8h12l-2 2H6zM5 13h10M7 5l1 1m5-2-1 2"/></svg>',
    pattern: [6, 14],
  },
].map((track) => ({
  ...track,
  steps: Array.from({ length: STEPS }, (_, index) => track.pattern.includes(index)),
}));

const tracksElement = document.querySelector("#tracks");
const rulerElement = document.querySelector(".step-ruler");
const tempoSlider = document.querySelector("#tempo");
const tempoOutput = document.querySelector("#tempo-value");
const playButton = document.querySelector("#play-button");
const stopButton = document.querySelector("#stop-button");

let audioContext;
let noiseBuffer;
let isPlaying = false;
let currentStep = 0;
let nextStepTime = 0;
let schedulerId;
const uiTimeouts = new Set();

function renderSequencer() {
  rulerElement.innerHTML = Array.from({ length: STEPS }, (_, index) => {
    const number = String(index + 1).padStart(2, "0");
    const beatClass = index % 4 === 0 ? "beat-number" : "";
    return `<span class="${beatClass}">${number}</span>`;
  }).join("");

  tracksElement.innerHTML = tracks.map((track) => `
    <div class="track-row track-${track.id}" data-track="${track.id}">
      <div class="track-info">
        <span class="track-icon" aria-hidden="true">${track.icon}</span>
        <span class="track-meta">
          <span class="track-name">${track.name}</span>
          <span class="track-kind">${track.kind}</span>
        </span>
      </div>
      ${track.steps.map((active, index) => `
        <button
          class="step${active ? " is-active" : ""}"
          type="button"
          data-track="${track.id}"
          data-step="${index}"
          aria-label="${track.name}, step ${index + 1}${active ? ", active" : ", inactive"}"
          aria-pressed="${active}"
        ></button>
      `).join("")}
    </div>
  `).join("");
}

function updateTempo() {
  const tempo = Number(tempoSlider.value);
  tempoOutput.innerHTML = `${tempo} <span>BPM</span>`;
  const progress = ((tempo - Number(tempoSlider.min)) / (Number(tempoSlider.max) - Number(tempoSlider.min))) * 100;
  tempoSlider.style.background = `linear-gradient(90deg, #a48aff 0%, #a48aff ${progress}%, #41414a ${progress}%, #41414a 100%)`;
}

function createAudioContext() {
  const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextConstructor) {
    throw new Error("This browser does not support the Web Audio API.");
  }

  audioContext = new AudioContextConstructor();
  noiseBuffer = audioContext.createBuffer(1, audioContext.sampleRate, audioContext.sampleRate);
  const channel = noiseBuffer.getChannelData(0);
  for (let index = 0; index < channel.length; index += 1) {
    channel[index] = Math.random() * 2 - 1;
  }
}

function getAudioContext() {
  if (!audioContext) createAudioContext();
  return audioContext;
}

function playKick(time) {
  const context = getAudioContext();
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = "sine";
  oscillator.frequency.setValueAtTime(155, time);
  oscillator.frequency.exponentialRampToValueAtTime(46, time + 0.13);
  gain.gain.setValueAtTime(0.0001, time);
  gain.gain.exponentialRampToValueAtTime(0.9, time + 0.006);
  gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.34);
  oscillator.connect(gain);
  gain.connect(context.destination);
  oscillator.start(time);
  oscillator.stop(time + 0.35);
}

function playNoise(time, { frequency, resonance = 0.7, volume, decay }) {
  const context = getAudioContext();
  const source = context.createBufferSource();
  const filter = context.createBiquadFilter();
  const gain = context.createGain();
  source.buffer = noiseBuffer;
  filter.type = "highpass";
  filter.frequency.setValueAtTime(frequency, time);
  filter.Q.setValueAtTime(resonance, time);
  gain.gain.setValueAtTime(0.0001, time);
  gain.gain.exponentialRampToValueAtTime(volume, time + 0.004);
  gain.gain.exponentialRampToValueAtTime(0.0001, time + decay);
  source.connect(filter);
  filter.connect(gain);
  gain.connect(context.destination);
  source.start(time);
  source.stop(time + decay + 0.01);
}

function playSnare(time) {
  playNoise(time, { frequency: 1400, volume: 0.42, decay: 0.19 });
  const context = getAudioContext();
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = "triangle";
  oscillator.frequency.setValueAtTime(185, time);
  oscillator.frequency.exponentialRampToValueAtTime(105, time + 0.09);
  gain.gain.setValueAtTime(0.24, time);
  gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.11);
  oscillator.connect(gain);
  gain.connect(context.destination);
  oscillator.start(time);
  oscillator.stop(time + 0.12);
}

function playClosedHat(time) {
  playNoise(time, { frequency: 7200, volume: 0.2, decay: 0.055 });
}

function playOpenHat(time) {
  playNoise(time, { frequency: 5700, volume: 0.23, decay: 0.28 });
}

function playTrack(trackId, time) {
  const sound = {
    kick: playKick,
    snare: playSnare,
    "closed-hat": playClosedHat,
    "open-hat": playOpenHat,
  }[trackId];
  sound(time);
}

function showCurrentStep(step, delay) {
  const timeoutId = window.setTimeout(() => {
    uiTimeouts.delete(timeoutId);
    if (!isPlaying) return;
    document.querySelectorAll(".step.is-current").forEach((button) => {
      button.classList.remove("is-current");
    });
    document.querySelectorAll(`.step[data-step="${step}"]`).forEach((button) => {
      button.classList.add("is-current");
    });
  }, delay);
  uiTimeouts.add(timeoutId);
}

function scheduleStep(step, time) {
  tracks.forEach((track) => {
    if (track.steps[step]) playTrack(track.id, time);
  });
  const delay = Math.max(0, (time - audioContext.currentTime) * 1000);
  showCurrentStep(step, delay);
}

function scheduler() {
  while (nextStepTime < audioContext.currentTime + 0.1) {
    scheduleStep(currentStep, nextStepTime);
    nextStepTime += 60 / Number(tempoSlider.value) / 4;
    currentStep = (currentStep + 1) % STEPS;
  }
}

async function startPlayback() {
  if (isPlaying) return;
  try {
    const context = getAudioContext();
    await context.resume();
    isPlaying = true;
    currentStep = 0;
    nextStepTime = context.currentTime + 0.05;
    playButton.classList.add("is-playing");
    playButton.querySelector("span").textContent = "Playing";
    playButton.setAttribute("aria-label", "Sequence is playing");
    stopButton.disabled = false;
    scheduler();
    schedulerId = window.setInterval(scheduler, 25);
  } catch (error) {
    console.error("Unable to start the drum machine:", error);
    playButton.querySelector("span").textContent = "Try again";
    window.setTimeout(() => {
      if (!isPlaying) playButton.querySelector("span").textContent = "Play";
    }, 1800);
  }
}

function stopPlayback() {
  isPlaying = false;
  window.clearInterval(schedulerId);
  uiTimeouts.forEach((timeoutId) => window.clearTimeout(timeoutId));
  uiTimeouts.clear();
  document.querySelectorAll(".step.is-current").forEach((button) => {
    button.classList.remove("is-current");
  });
  playButton.classList.remove("is-playing");
  playButton.querySelector("span").textContent = "Play";
  playButton.setAttribute("aria-label", "Play sequence");
  stopButton.disabled = true;
}

tracksElement.addEventListener("click", (event) => {
  const button = event.target.closest(".step");
  if (!button) return;
  const track = tracks.find((item) => item.id === button.dataset.track);
  const step = Number(button.dataset.step);
  track.steps[step] = !track.steps[step];
  button.classList.toggle("is-active", track.steps[step]);
  button.setAttribute("aria-pressed", String(track.steps[step]));
  button.setAttribute(
    "aria-label",
    `${track.name}, step ${step + 1}, ${track.steps[step] ? "active" : "inactive"}`,
  );
});

tempoSlider.addEventListener("input", updateTempo);
playButton.addEventListener("click", startPlayback);
stopButton.addEventListener("click", stopPlayback);

renderSequencer();
updateTempo();

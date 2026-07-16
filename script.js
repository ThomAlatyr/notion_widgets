(() => {
  "use strict";

  const clock = document.querySelector("#clock");
  const timezone = document.querySelector("#timezone");
  const weekdayName = document.querySelector("#weekdayName");
  const monthName = document.querySelector("#monthName");
  const year = document.querySelector("#year");
  const days = document.querySelector("#days");
  const monthFormatter = new Intl.DateTimeFormat("en-GB", { month: "long" });
  const weekdayFormatter = new Intl.DateTimeFormat("en-GB", { weekday: "long" });
  const spokenFormatter = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const parisClockFormatter = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  const parisZoneFormatter = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Paris", timeZoneName: "short" });
  let today = startOfDay(new Date());
  let selected = new Date(today);
  let visibleMonth = new Date(today.getFullYear(), today.getMonth(), 1);

  function startOfDay(date) { return new Date(date.getFullYear(), date.getMonth(), date.getDate()); }
  function sameDay(a, b) { return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate(); }
  function capitalize(value) { return value.charAt(0).toUpperCase() + value.slice(1); }

  function renderClock() {
    const now = new Date();
    const parisTime = parisClockFormatter.format(now).replace(" h ", ":");
    const parisZone = parisZoneFormatter.formatToParts(now).find((part) => part.type === "timeZoneName")?.value || "CET";
    clock.textContent = parisTime;
    clock.dateTime = parisTime;
    timezone.textContent = `Paris · ${parisZone}`;
    const currentDay = startOfDay(now);
    if (!sameDay(currentDay, today)) {
      const followedToday = sameDay(selected, today);
      today = currentDay;
      if (followedToday) {
        selected = new Date(today);
        visibleMonth = new Date(today.getFullYear(), today.getMonth(), 1);
      }
      renderCalendar();
    }
  }

  function renderCalendar() {
    weekdayName.textContent = weekdayFormatter.format(selected);
    monthName.textContent = `${String(selected.getDate()).padStart(2, "0")} ${monthFormatter.format(selected)}`;
    year.textContent = selected.getFullYear();
    days.replaceChildren();
    const monthStart = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth(), 1);
    const gridStart = new Date(monthStart);
    gridStart.setDate(1 - (monthStart.getDay() + 6) % 7);

    for (let index = 0; index < 42; index += 1) {
      const date = new Date(gridStart);
      date.setDate(gridStart.getDate() + index);
      const button = document.createElement("button");
      const outside = date.getMonth() !== visibleMonth.getMonth();
      button.type = "button";
      button.className = "day";
      button.setAttribute("role", "gridcell");
      button.setAttribute("aria-label", spokenFormatter.format(date));
      button.textContent = date.getDate();
      if (date < today && !outside) button.classList.add("past");
      if (sameDay(date, today)) { button.classList.add("today"); button.setAttribute("aria-current", "date"); }
      if (sameDay(date, selected)) button.classList.add("selected");
      if (outside) button.classList.add("outside");
      button.addEventListener("click", () => selectDate(date));
      days.append(button);
    }
    days.setAttribute("aria-label", `${capitalize(monthFormatter.format(visibleMonth))} ${visibleMonth.getFullYear()}`);
  }

  function selectDate(date) {
    selected = startOfDay(date);
    visibleMonth = new Date(selected.getFullYear(), selected.getMonth(), 1);
    renderCalendar();
  }

  function changeMonth(offset) {
    visibleMonth = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth() + offset, 1);
    selected = new Date(visibleMonth);
    renderCalendar();
  }

  document.querySelector("#previousMonth").addEventListener("click", () => changeMonth(-1));
  document.querySelector("#nextMonth").addEventListener("click", () => changeMonth(1));
  document.querySelector("#todayButton").addEventListener("click", () => selectDate(today));
  renderCalendar();
  renderClock();
  window.setInterval(renderClock, 1000);
})();

(() => {
  "use strict";

  const dashboard = document.querySelector(".dashboard");
  const horizontalLayout = window.matchMedia("(min-width: 821px)");

  function syncTileSize() {
    if (!horizontalLayout.matches) {
      dashboard.style.removeProperty("--tile-size");
      dashboard.style.removeProperty("--dashboard-width");
      return;
    }

    const styles = window.getComputedStyle(dashboard);
    const bodyStyles = window.getComputedStyle(document.body);
    const availableWidth = document.documentElement.clientWidth
      - Number.parseFloat(bodyStyles.paddingLeft)
      - Number.parseFloat(bodyStyles.paddingRight);
    const availableHeight = window.innerHeight
      - Number.parseFloat(bodyStyles.paddingTop)
      - Number.parseFloat(bodyStyles.paddingBottom);
    const gap = Number.parseFloat(styles.columnGap);
    const widthLimitedTile = (Math.min(availableWidth, 1180) - (gap * 5)) / 6;
    const tileSize = Math.min(widthLimitedTile, availableHeight);
    const nextValue = `${Math.max(0, tileSize).toFixed(2)}px`;
    const nextWidth = `${Math.max(0, (tileSize * 6) + (gap * 5)).toFixed(2)}px`;

    if (dashboard.style.getPropertyValue("--tile-size") !== nextValue) {
      dashboard.style.setProperty("--tile-size", nextValue);
    }
    if (dashboard.style.getPropertyValue("--dashboard-width") !== nextWidth) {
      dashboard.style.setProperty("--dashboard-width", nextWidth);
    }
  }

  if (window.ResizeObserver) {
    new ResizeObserver(syncTileSize).observe(dashboard);
  }

  horizontalLayout.addEventListener("change", syncTileSize);
  window.addEventListener("resize", syncTileSize);
  syncTileSize();
})();

(() => {
  "use strict";

  const API_URL = "https://api.open-meteo.com/v1/forecast?latitude=48.8989&longitude=2.0938&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,is_day&hourly=temperature_2m,weather_code,is_day&timezone=Europe%2FParis&forecast_days=2";
  const CACHE_KEY = "saint-germain-en-laye-weather-cache-v1";
  const currentIcon = document.querySelector("#currentIcon");
  const temperature = document.querySelector("#temperature");
  const condition = document.querySelector("#condition");
  const details = document.querySelector("#details");
  const forecast = document.querySelector("#forecast");
  const refreshButton = document.querySelector("#refreshButton");

  function weatherLabel(code, isDay) {
    if (code === 0) return isDay ? "Sunny" : "Clear night";
    if (code === 1) return "Mostly clear";
    if (code === 2) return "Partly cloudy";
    if (code === 3) return "Overcast";
    if ([45, 48].includes(code)) return "Foggy";
    if ([51, 53, 55, 56, 57].includes(code)) return "Drizzle";
    if ([61, 63, 65, 66, 67].includes(code)) return "Rain";
    if ([71, 73, 75, 77].includes(code)) return "Snow";
    if ([80, 81, 82].includes(code)) return "Showers";
    if ([85, 86].includes(code)) return "Snow showers";
    if ([95, 96, 99].includes(code)) return "Thunderstorm";
    return "Variable";
  }

  function weatherType(code, isDay) {
    if (code === 0) return isDay ? "clear" : "clear-night";
    if ([1, 2].includes(code)) return isDay ? "partly" : "partly-night";
    if (code === 3) return "cloudy";
    if ([45, 48].includes(code)) return "fog";
    if ([51, 53, 55, 56, 57].includes(code)) return "drizzle";
    if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return "rain";
    if ([71, 73, 75, 77, 85, 86].includes(code)) return "snow";
    if ([95, 96, 99].includes(code)) return "storm";
    return "cloudy";
  }

  function iconMarkup(type) {
    return `<div class="weather-icon" data-weather="${type}" aria-hidden="true">
      <span class="icon-part icon-sun"></span><span class="icon-part icon-moon"></span>
      <span class="icon-part icon-cloud"></span>
      <span class="icon-part icon-rain icon-rain-one"></span><span class="icon-part icon-rain icon-rain-two"></span><span class="icon-part icon-rain icon-rain-three"></span>
      <span class="icon-part icon-snow icon-snow-one"></span><span class="icon-part icon-snow icon-snow-two"></span><span class="icon-part icon-snow icon-snow-three"></span>
      <span class="icon-part icon-lightning"></span>
      <span class="icon-part icon-fog icon-fog-one"></span><span class="icon-part icon-fog icon-fog-two"></span>
    </div>`;
  }

  function renderWeather(data) {
    const current = data.current;
    const hourly = data.hourly;
    const isDay = current.is_day === 1;
    currentIcon.dataset.weather = weatherType(current.weather_code, isDay);
    temperature.textContent = `${Math.round(current.temperature_2m)}°`;
    condition.textContent = weatherLabel(current.weather_code, isDay);
    details.textContent = `Feels like ${Math.round(current.apparent_temperature)}° · Humidity ${current.relative_humidity_2m}%`;
    const start = Math.max(0, hourly.time.findIndex(value => value >= current.time));
    forecast.replaceChildren(...hourly.time.slice(start, start + 6).map((value, offset) => {
      const index = start + offset;
      const item = document.createElement("article");
      const label = weatherLabel(hourly.weather_code[index], hourly.is_day[index] === 1);
      const degrees = Math.round(hourly.temperature_2m[index]);
      item.className = "forecast-item";
      item.setAttribute("aria-label", `${value.slice(11, 13)}:00, ${label}, ${degrees} degrees`);
      item.innerHTML = `<p class="forecast-time">${value.slice(11, 13)}:00</p>${iconMarkup(weatherType(hourly.weather_code[index], hourly.is_day[index] === 1))}<p class="forecast-temperature">${degrees}°</p>`;
      return item;
    }));
  }

  function readCache() { try { return JSON.parse(localStorage.getItem(CACHE_KEY)); } catch { return null; } }
  function writeCache(data) { try { localStorage.setItem(CACHE_KEY, JSON.stringify(data)); } catch { /* stockage facultatif */ } }

  async function fetchWeather() {
    refreshButton.disabled = true;
    condition.textContent = "Refreshing";
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 8000);
    try {
      const response = await fetch(API_URL, { signal: controller.signal });
      if (!response.ok) throw new Error("Weather request failed");
      const data = await response.json();
      writeCache(data);
      renderWeather(data);
    } catch {
      const cached = readCache();
      if (cached) renderWeather(cached);
      else { condition.textContent = "Weather unavailable"; details.textContent = "Tap the temperature to try again"; }
    } finally {
      window.clearTimeout(timeout);
      refreshButton.disabled = false;
    }
  }

  refreshButton.addEventListener("click", fetchWeather);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") fetchWeather(); });
  fetchWeather();
  window.setInterval(fetchWeather, 15 * 60 * 1000);
})();

(() => {
  "use strict";

  const TOTAL_SECONDS = 25 * 60;
  const TICK_COUNT = 30;
  const timer = document.querySelector("#timer");
  const timerToggle = document.querySelector("#timerToggle");
  const timerAction = document.querySelector("#timerAction");
  const pauseButton = document.querySelector("#pauseButton");
  const resetButton = document.querySelector("#resetButton");
  const tickRing = document.querySelector("#tickRing");
  let remaining = TOTAL_SECONDS;
  let state = "idle";
  let endTime = 0;
  let intervalId = null;
  let audioContext = null;

  const ticks = Array.from({ length: TICK_COUNT }, (_, index) => {
    const tick = document.createElement("span");
    tick.className = "tick";
    tick.style.setProperty("--angle", `${180 + index * 360 / TICK_COUNT}deg`);
    tickRing.append(tick);
    return tick;
  });

  function formatTime(seconds) { return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`; }

  function renderTimer() {
    const elapsed = TOTAL_SECONDS - remaining;
    const progress = Math.min(100, Math.max(0, elapsed / TOTAL_SECONDS * 100));
    const elapsedTicks = Math.ceil(progress / 100 * TICK_COUNT);
    timer.textContent = formatTime(remaining);
    timer.dateTime = `PT${remaining}S`;
    timerAction.textContent = remaining === 0 ? "Done" : state === "running" ? "Running" : state === "paused" ? "Resume" : "Start";
    timerAction.disabled = state === "running";
    timerToggle.setAttribute("aria-label", state === "running" ? "Pause timer" : state === "paused" ? "Resume timer" : "Start timer");
    pauseButton.disabled = state !== "running";
    ticks.forEach((tick, index) => tick.classList.toggle("elapsed", index < elapsedTicks));
    tickRing.setAttribute("aria-valuenow", String(elapsed));
    tickRing.setAttribute("aria-valuetext", `${Math.round(progress)}% elapsed`);
  }

  function unlockAudio() {
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      audioContext ||= new AudioContext();
      if (audioContext.state === "suspended") audioContext.resume();
    } catch { audioContext = null; }
  }

  function signal() {
    try {
      unlockAudio();
      if (!audioContext) return;
      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();
      oscillator.frequency.value = 720;
      gain.gain.setValueAtTime(.0001, audioContext.currentTime);
      gain.gain.exponentialRampToValueAtTime(.06, audioContext.currentTime + .03);
      gain.gain.exponentialRampToValueAtTime(.0001, audioContext.currentTime + .35);
      oscillator.connect(gain);
      gain.connect(audioContext.destination);
      oscillator.start();
      oscillator.stop(audioContext.currentTime + .36);
    } catch { /* son facultatif */ }
  }

  function tick() {
    remaining = Math.max(0, Math.ceil((endTime - Date.now()) / 1000));
    renderTimer();
    if (remaining === 0) {
      clearInterval(intervalId);
      intervalId = null;
      state = "idle";
      signal();
      renderTimer();
    }
  }

  function startTimer() {
    if (state === "running") return;
    if (remaining === 0) remaining = TOTAL_SECONDS;
    unlockAudio();
    endTime = Date.now() + remaining * 1000;
    state = "running";
    clearInterval(intervalId);
    intervalId = window.setInterval(tick, 250);
    renderTimer();
  }

  function pauseTimer() {
    if (state !== "running") return;
    remaining = Math.max(0, Math.ceil((endTime - Date.now()) / 1000));
    clearInterval(intervalId);
    intervalId = null;
    state = "paused";
    renderTimer();
  }

  function resetTimer() { clearInterval(intervalId); intervalId = null; remaining = TOTAL_SECONDS; state = "idle"; renderTimer(); }
  function toggleTimer() { state === "running" ? pauseTimer() : startTimer(); }

  timerAction.addEventListener("click", startTimer);
  timerToggle.addEventListener("click", toggleTimer);
  pauseButton.addEventListener("click", pauseTimer);
  resetButton.addEventListener("click", resetTimer);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && state === "running") tick(); });
  renderTimer();
})();

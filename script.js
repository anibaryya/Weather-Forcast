// ====== API setup ======
const API_KEY='ed467782746fcd72390c82e73810d4fa';// <-- put your OpenWeatherMap key here
const WEATHER_URL  = 'https://api.openweathermap.org/data/2.5/weather';
const FORECAST_URL = 'https://api.openweathermap.org/data/2.5/forecast';
const AIR_URL      = 'https://api.openweathermap.org/data/2.5/air_pollution';

const icons = {
  '01d':'☀️','01n':'🌙','02d':'⛅','02n':'☁️','03d':'☁️','03n':'☁️',
  '04d':'☁️','04n':'☁️','09d':'🌧️','09n':'🌧️','10d':'🌦️','10n':'🌧️',
  '11d':'⛈️','11n':'⛈️','13d':'❄️','13n':'❄️','50d':'🌫️','50n':'🌫️'
};

// ====== DOM ======
const cityInput = document.getElementById('cityInput');
const loadingEl = document.getElementById('loading');
const errorEl   = document.getElementById('error');

cityInput.addEventListener('keypress', e => e.key === 'Enter' && searchWeather());

// ====== Helpers ======
const showLoading = () => { loadingEl.style.display='block'; errorEl.style.display='none'; };
const hideLoading = () => { loadingEl.style.display='none'; };
const showError   = msg => { errorEl.textContent = msg; errorEl.style.display='block'; hideLoading(); };

const pad2 = n => String(n).padStart(2,'0');
const time = (unix, tz=0) => {
  const d = new Date((unix + tz) * 1000);
  return `${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())}`;
};

// ====== Render ======
function renderCurrent(d){
  hideLoading();
  document.getElementById('cityName').textContent = `${d.name}, ${d.sys.country}`;
  document.getElementById('weatherIcon').textContent = icons[d.weather[0].icon] || '🌤️';
  document.getElementById('temperature').textContent = `${Math.round(d.main.temp)}°C`;
  document.getElementById('description').textContent = d.weather[0].description;

  document.getElementById('feelsLike').textContent = `${Math.round(d.main.feels_like)}°C`;
  document.getElementById('humidity').textContent  = `${d.main.humidity}%`;
  document.getElementById('windSpeed').textContent = `${d.wind.speed} m/s`;
  document.getElementById('pressure').textContent  = `${d.main.pressure} hPa`;

  const tz = d.timezone || 0;
  document.getElementById('sunrise').textContent = time(d.sys.sunrise, tz);
  document.getElementById('sunset').textContent  = time(d.sys.sunset,  tz);
}

function renderExtras({forecast, air}){
  // Rain chance (max pop) & precip (mm) next 12h (4x3h)
  if (forecast?.list?.length){
    const next12 = forecast.list.slice(0,4);
    const popMax = Math.max(...next12.map(i => i.pop ?? 0));
    const mmSum  = next12.reduce((a,i)=>a+(i.rain?.['3h']||0),0);
    document.getElementById('rainChance').textContent = `${Math.round(popMax*100)}%`;
    document.getElementById('precip').textContent     = `${mmSum.toFixed(1)} mm expected`;
  } else {
    document.getElementById('rainChance').textContent = 'N/A';
    document.getElementById('precip').textContent     = '—';
  }

  // Air quality
  if (air?.list?.[0]){
    const aqi = air.list[0].main.aqi;
    const label = {1:'Good',2:'Fair',3:'Moderate',4:'Poor',5:'Very Poor'}[aqi] || '—';
    const c = air.list[0].components || {};
    document.getElementById('airQuality').textContent = `${label} (${aqi})`;
    document.getElementById('airSub').textContent =
      `PM2.5 ${Math.round(c.pm2_5||0)} µg/m³ · PM10 ${Math.round(c.pm10||0)} µg/m³`;
  } else {
    document.getElementById('airQuality').textContent = 'N/A';
    document.getElementById('airSub').textContent = '—';
  }
}

// ====== Fetch ======
async function fetchAll(query){
  showLoading();
  try{
    const res = await fetch(`${WEATHER_URL}?${query}&appid=${API_KEY}&units=metric`);
    if (!res.ok) throw new Error('notfound');
    const data = await res.json();
    renderCurrent(data);

    const {lat, lon} = data.coord || {};
    let f = null, a = null;
    if (lat!=null && lon!=null){
      const [fRes, aRes] = await Promise.allSettled([
        fetch(`${FORECAST_URL}?lat=${lat}&lon=${lon}&appid=${API_KEY}&units=metric`),
        fetch(`${AIR_URL}?lat=${lat}&lon=${lon}&appid=${API_KEY}`)
      ]);
      if (fRes.status==='fulfilled' && fRes.value.ok) f = await fRes.value.json();
      if (aRes.status==='fulfilled' && aRes.value.ok) a = await aRes.value.json();
    }
    renderExtras({forecast:f, air:a});
  }catch(e){
    showError(e.message==='notfound' ? 'City not found.' : 'Unable to fetch weather data.');
  }
}

// ====== Actions ======
function searchWeather(){
  const q = cityInput.value.trim();
  if (!q) return showError('Please enter a city name');
  if (!API_KEY || API_KEY === 'YOUR_API_KEY_HERE')
    return showError('Add your OpenWeatherMap API key.');
  fetchAll(`q=${encodeURIComponent(q)}`);
}
function getCurrentLocation(){
  if (!navigator.geolocation) return showError('Geolocation not supported.');
  if (!API_KEY || API_KEY === 'YOUR_API_KEY_HERE')
    return showError('Add your OpenWeatherMap API key.');
  showLoading();
  navigator.geolocation.getCurrentPosition(
    ({coords}) => fetchAll(`lat=${coords.latitude}&lon=${coords.longitude}`),
    () => showError('Could not get location.')
  );
}

// Optional demo if key not set – shows layout but blocks live search
window.addEventListener('load', () => {
  if (API_KEY === 'YOUR_API_KEY_HERE'){
    const demo = { name:'Kolkata', sys:{country:'IN',sunrise:1723704000,sunset:1723756200},
      timezone:19800, main:{temp:27,feels_like:31,humidity:83,pressure:1002},
      weather:[{description:'overcast clouds',icon:'04d'}], wind:{speed:2.7}, coord:{lat:22.57,lon:88.36}};
    renderCurrent(demo);
    renderExtras({forecast:null, air:null});
  }
});

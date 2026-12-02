// MONSOON GARDEN — pure rules: crops, weather, growth, prices, ranks.
// No DOM, no canvas: the same file runs in the browser and under node for
// the balance test. Weather is the game's clock and its dice — the 7-day
// forecast is printed on the calendar strip from the first morning, so
// every planting decision is made against a known sky.
'use strict';

const CROPS = {
  kangkung: { name: 'Kangkung', cost: 15, grow: 7, sell: 48, loves: 'rain', color: '#58b368', dark: '#3a7d44' },
  cabai: { name: 'Cabai', cost: 25, grow: 9, sell: 85, loves: 'sun', color: '#e5484d', dark: '#a92f35' },
  tomat: { name: 'Tomat', cost: 50, grow: 12, sell: 155, loves: 'any', color: '#ff7043', dark: '#c24e24' },
  melon: { name: 'Melon', cost: 110, grow: 16, sell: 390, loves: 'any', color: '#a5d6a7', dark: '#6f9e72' },
};
const CROP_KEYS = ['kangkung', 'cabai', 'tomat', 'melon'];

// The season: fixed forecast, known from day one. Rain is free water with
// a flood attached; the storm on day 6 is the season's exam.
const WEATHER_CALENDAR = ['sun', 'sun', 'rain', 'cloud', 'rain', 'storm', 'sun'];
const WEATHER = {
  sun: { label: 'Sunny', icon: '☀', dry: 0.028, rain: 0, flood: 0, snails: 0 },
  cloud: { label: 'Cloudy', icon: '☁', dry: 0.014, rain: 0, flood: 0, snails: 0.004 },
  rain: { label: 'Rain', icon: '🌧', dry: 0, rain: 0.05, flood: 0.011, snails: 0.012 },
  storm: { label: 'Storm', icon: '⛈', dry: 0, rain: 0.085, flood: 0.026, snails: 0.03 },
};

const START_GOLD = 120;
const DAY_SECONDS = 60;
const GOAL_GOLD = 9000;
const TANK_BASE = 6;

const SHOP = [
  { id: 'bigcan', name: 'Big Rain Tank', desc: 'Tank holds 12 water instead of 6', price: 300 },
  { id: 'boots', name: 'Monsoon Boots', desc: 'Walk 35% faster through the mud', price: 280 },
  { id: 'sprinkler', name: 'Dawn Sprinkler', desc: 'Waters every planted bed at dawn', price: 500 },
  { id: 'duck', name: 'Guard Duck', desc: 'Eats a snail every few seconds', price: 420 },
  { id: 'fertilizer', name: 'Compost ×3', desc: 'Instant +40% growth, click a bed to apply', price: 150 },
];

function growthRate(cropKey, weatherKey) {
  const loves = CROPS[cropKey].loves;
  if (loves === 'rain' && (weatherKey === 'rain' || weatherKey === 'storm')) return 2;
  if (loves === 'sun' && weatherKey === 'sun') return 2;
  if (weatherKey === 'storm') return 0.8; // the storm batters everything else
  return 1;
}

// Growth progress 0..1 → visual stage: 0 seed, 1 sprout, 2 growing, 3 ripe.
function stageOf(progress) {
  if (progress >= 1) return 3;
  if (progress >= 0.55) return 2;
  if (progress >= 0.18) return 1;
  return 0;
}

function rankFor(gold) {
  if (gold >= 14000) return 'Monsoon Raja — legend of the wet season';
  if (gold >= GOAL_GOLD) return 'Monsoon Gardener — the goal is met!';
  if (gold >= 5000) return 'Kebun Basah Keeper — a real garden now';
  if (gold >= 2000) return 'Sprout Keeper — the beds are alive';
  return 'Seedling — the rain took more than it gave';
}

// The growth formula itself, shared by the game and the balance test:
// progress gained over `seconds` of moist-soil game time under one weather.
function simulateGrowth(cropKey, weatherKey, seconds) {
  const rate = growthRate(cropKey, weatherKey);
  return Math.min(1, (seconds / CROPS[cropKey].grow) * rate);
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { CROPS, CROP_KEYS, WEATHER_CALENDAR, WEATHER, START_GOLD, DAY_SECONDS, GOAL_GOLD, TANK_BASE, SHOP, growthRate, stageOf, rankFor, simulateGrowth };
}

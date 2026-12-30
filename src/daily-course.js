'use strict';
// All competitors use the early-game difficulty. The eight themes rotate
// independently of the campaign, so even returning players see the same course.
const DAILY_THEMES = [...THEMES, BAKERY, TEA, SMOKEHOUSE];
function dailyCourse(day) {
  const biome = DAILY_THEMES[day % DAILY_THEMES.length];
  const seed = Math.imul(day, 0x9e3779b1) >>> 0;
  return {day, seed, n:3, theme:biome.id, rows:36};
}
function buildDailyTower(course) {
  const {n, seed, theme, rows} = course;
  const biome = DAILY_THEMES.find(t => t.id === theme);
  const tp = {...towerParams(n), daily:true, rows, baseRows:rows, height:rows*ROW_H,
    par:rows*2.4, theme, uniques:biome.unique.slice()};
  // The kitchen places its knife and board together after the path is built.
  // Other themes introduce their special platform on the very first jump.
  return generateTower(n, seed, theme !== 'kitchen', tp);
}
function startDailyTower(course) {
  startTower(course.n, 0, true, course);
}
expose({dailyCourse, startDailyTower});

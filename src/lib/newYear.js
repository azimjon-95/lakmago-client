/*
 * Yangi yil bezagi mavsumi: 1-dekabr … 15-yanvar (mijoz qurilmasi sanasi bo'yicha).
 * Mavsumdan tashqarida bezak AVTOMATIK o'chadi — qo'lda olib tashlash shart emas.
 */
export function isNewYearSeason(d = new Date()) {
  const m = d.getMonth(); // 0 = yanvar
  const day = d.getDate();
  return m === 11 || (m === 0 && day <= 15);
}

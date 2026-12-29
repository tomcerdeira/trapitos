document.querySelector('#language')!.addEventListener('click', () => {
  const lang = document.documentElement.lang === 'es' ? 'en' : 'es'
  document.documentElement.lang = lang
  try { localStorage.setItem('trapitos-idioma', lang) } catch (e) { console.warn('Language not saved', e) }
})

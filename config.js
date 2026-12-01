/* Подключение к облаку (Supabase). Оба значения публичные — их безопасно хранить в репозитории:
   данные защищены паролем и правилами доступа в самой базе. Пока поля пустые, приложение работает только локально. */
window.CLOUD_CONFIG = {
  url: '',   // например: 'https://abcdxyz.supabase.co'
  key: ''    // «anon / publishable» ключ из Supabase → Project Settings → API
};

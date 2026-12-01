/* Подключение к облаку (Supabase). Оба значения публичные — их безопасно хранить в репозитории:
   данные защищены паролем и правилами доступа в самой базе. Пока поля пустые, приложение работает только локально. */
window.CLOUD_CONFIG = {
  url: 'https://kgdpjnoompibnxmjarbb.supabase.co',
  key: 'sb_publishable_1gmzqKo2LjU6msWtSantTQ_Hj5X2_QT'   // публичный publishable-ключ (secret/service_role сюда нельзя)
};

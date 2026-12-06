# Как бесплатно установить Dayflow на iPhone как отдельное приложение (без Mac и без $99/год)

В проекте уже настроен облачный сборщик **GitHub Actions** ([build-ios-ipa.yml](.github/workflows/build-ios-ipa.yml)), который сам соберёт автономный файл `Dayflow.ipa` на сервере macOS GitHub — бесплатно.

---

## Шаг 1. Загрузить проект на GitHub и получить `Dayflow.ipa`

1. Создайте новый репозиторий на [github.com/new](https://github.com/new) (можно **Private** или **Public** — на бесплатном тарифе GitHub даёт 2000 минут/мес для приватных репозиториев, а для публичных — безлимит).
2. В папке проекта выполните в терминале:
   ```powershell
   cd C:\Users\yesse\.gemini\antigravity\scratch\dayflow-planner
   git add -A
   git commit -m "Initial Dayflow iOS planner"
   git branch -M main
   git remote add origin https://github.com/<ВАШ_ЛОГИН>/<ИМЯ_РЕПОЗИТОРИЯ>.git
   git push -u origin main
   ```
3. Откройте репозиторий на GitHub → вкладка **Actions** → **Build Standalone iOS IPA (Unsigned)**.
4. Дождитесь завершения сборки (~8–15 минут) и скачайте архив **`Dayflow-iOS-IPA`** (внутри лежит `Dayflow.ipa`).

---

## Шаг 2. Установить `Dayflow.ipa` на iPhone (Windows)

### Способ А: Через **Sideloadly** (самый быстрый)
1. Скачайте **Sideloadly** на Windows с официального сайта [sideloadly.io](https://sideloadly.io/) (и установите iTunes/Apple Devices с сайта Apple, если просит драйверы).
2. Подключите iPhone к ПК кабелем (на iPhone нажмите «Доверять»).
3. Перетащите скачанный `Dayflow.ipa` в окно Sideloadly.
4. Введите ваш обычный **бесплатный Apple ID** и нажмите **Start**.
5. После установки на iPhone откройте: **Настройки → Основные → VPN и управление устройством** → нажмите на ваш Apple ID → **Доверять**.
6. Готово! На рабочем столе iPhone появится отдельная иконка **Dayflow**. Компьютер больше не нужен для запуска приложения.

### Способ Б: Через **AltStore / SideStore** (удобно обновлять подпись без кабеля)
- Если установить через **AltStore** ([altstore.io](https://altstore.io/)) или **SideStore** ([sidestore.io](https://sidestore.io/)), приложение сможет автоматически обновлять 7-дневную подпись по Wi-Fi.

---

## Важные ограничения бесплатной подписи Apple

- **Переподпись раз в 7 дней:** бесплатный Apple ID выдаёт сертификат на 7 дней. Раз в неделю нужно нажать Refresh в Sideloadly (по кабелю/Wi-Fi) или в AltStore/SideStore. Данные внутри приложения (`AsyncStorage`) при этом **не удаляются**.
- **Лимит Apple:** не более 3 таких сторонних приложений одновременно на одном iPhone.
- **Уведомления:** локальные уведомления в бесплатном профиле могут быть ограничены системой iOS, но весь планировщик, таймлайн, списки, заметки, граф и доска работают полноценно и офлайн.

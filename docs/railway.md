# Розгортання на Railway

Проєкт складається з трьох частин: MySQL, backend і frontend. nginx не потрібен, HTTPS і домени дає Railway. Усе нижче налаштовується в панелі Railway, у репозиторії лише Dockerfile і код

## Сервіси

| Сервіс | Джерело | Dockerfile |
| --- | --- | --- |
| MySQL | плагін Railway | - |
| backend | цей репозиторій | `docker/backend.Dockerfile` |
| frontend | цей репозиторій | `docker/frontend.Dockerfile` |

Кореневий каталог обох сервісів - корінь репозиторію, Dockerfile вказується в налаштуваннях сервісу (`RAILWAY_DOCKERFILE_PATH`)

## Backend

Змінні:

| Змінна | Значення |
| --- | --- |
| `DB_HOST` | `${{MySQL.MYSQLHOST}}` |
| `DB_PORT` | `${{MySQL.MYSQLPORT}}` |
| `DB_USER` | `${{MySQL.MYSQLUSER}}` |
| `DB_PASSWORD` | `${{MySQL.MYSQLPASSWORD}}` |
| `DB_NAME` | `${{MySQL.MYSQLDATABASE}}` |
| `JWT_SECRET` | довільний довгий рядок |
| `FRONTEND_ORIGIN` | публічна адреса frontend, наприклад `https://shop.up.railway.app` (без `/` в кінці) |
| `STORAGE_DIR` | `/data` |

- **Volume**: підключіть один том до backend з точкою монтування `/data`. Фото лежать у `/data/uploads`, резервні копії в `/data/backups`. Без тому вони зникають при кожному деплої
- **Права на том**: Railway монтує його від `root`, тому `ENTRYPOINT` образу передає `STORAGE_DIR` користувачу `node` і запускає застосунок уже від нього. Змінна `RAILWAY_RUN_UID` не потрібна
- **Pre-deploy command**: `prisma migrate deploy && node import-products.js`. Імпорт заливає каталог лише в порожню базу, повторні деплої його пропускають. У образ потрапляє тільки `products/products.csv`, тож фото товарів беруться за посиланнями з CSV
- **Healthcheck path**: `/api/health`
- Порт задає Railway через `PORT`, застосунок його читає

## Frontend

- Build argument `VITE_API_URL` - публічна адреса backend з `/api`, наприклад `https://api.up.railway.app/api`. Значення вшивається під час збірки, після зміни потрібен новий деплой
- Сервер `frontend/serve.js` слухає `PORT`, віддає `dist` і повертає `index.html` для маршрутів SPA

## Безпека

- Rate limit за IP бере адресу з `X-Real-IP`, який Railway виставляє на публічному вході. Запити через `*.railway.internal` цей заголовок не очищають, тому backend не варто викликати з приватної мережі від недовірених сервісів
- Файл резервної копії містить bcrypt-хеші паролів, його треба берегти
- Демо-паролі `123456` лишені для демо, на публічному стенді їх варто змінити

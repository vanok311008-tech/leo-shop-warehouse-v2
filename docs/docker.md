# Запуск у Docker

Локально проєкт запускається через Docker Compose: база даних, backend і frontend працюють у контейнерах. nginx не використовується, frontend віддає власний невеликий сервер `frontend/serve.js`. Розгортання на Railway описане в `docs/railway.md`

## Підготовка

Скопіюйте `.env.example` у `.env` у корені проєкту та заповніть `DB_PASSWORD`, `DB_ROOT_PASSWORD` і `JWT_SECRET` довільними рядками. Значення з `$` або `#` беріть в одинарні лапки

## Запуск

```sh
docker compose up --build -d
```

- Застосунок: `http://localhost:8080`
- API: `http://localhost:4000/api`, перевірка стану - `http://localhost:4000/api/health`
- MySQL: `127.0.0.1:3306`

```sh
docker compose logs -f backend
docker compose logs migrate
docker compose down
```

`docker compose down -v` видаляє також базу даних, фото та бекапи

Сервіс `migrate` одноразовий: стан `Exited (0)` означає, що він успішно завершився. Контейнери сервісів, яких уже немає в `compose.yaml` (наприклад старий `nginx`), прибирає `docker compose up --build -d --remove-orphans`

## Що відбувається під час старту

1. Піднімається MySQL 8.4. На новому томі `db-data` скрипт `docker/db-init.sql` дає користувачу `leo` права на бази `leo_*`, зокрема на shadow-базу для `migrate dev`
2. Коли база готова, одноразовий сервіс `migrate` виконує три кроки. Помилка на будь-якому зупиняє запуск:
   - `prisma migrate deploy` застосовує нові міграції з `backend/prisma/migrations`
   - `prisma migrate diff --exit-code` перевіряє, що база відповідає `schema.prisma`
   - `backend/import-products.js` заливає каталог лише в порожню таблицю `products`: 100 товарів із `products/products.csv` без дублікатів (за назвою, фото та `item_group_id`), товари зі знижкою отримують мітку `sale`. Якщо в базі вже є товари, імпорт нічого не змінює. Правила відбору лежать у `backend/src/application/catalogImport`
3. Після успішного `migrate` стартує `backend`, `server.js` створює демо-користувачів у порожній базі
4. Стартує `frontend` на порту 8080. Адреса API вшивається в збірку через `VITE_API_URL`, у compose це `http://localhost:4000/api`

`backend` і `frontend` перезапускаються самі, зокрема після перезавантаження комп'ютера. Міграції при цьому не повторюються, вони виконуються під час `docker compose up`

## Доступ до бази з коду

Всі запити виконуються через Prisma Client. Вони лежать у `backend/src/infrastructure/repositories`

## Зміна схеми

1. Запустіть базу: `docker compose up -d db`
2. Впишіть у кореневий `.env` змінні `DB_HOST=127.0.0.1`, `DB_USER=leo`, `DB_NAME=leo_warehouse` (приклад у `.env.example`). Root-пароль не потрібен: shadow-базу `leo_warehouse_shadow` створює сам користувач `leo`
3. Змініть `backend/prisma/schema.prisma`
4. У `backend` виконайте `bun install`, потім `bunx prisma migrate dev --name <опис>`

Якщо том `db-data` створений до появи `docker/db-init.sql`, видайте права один раз:

```sh
docker compose exec db mysql -uroot -p -e "GRANT ALL PRIVILEGES ON \`leo\_%\`.* TO 'leo'@'%';"
```

## Резервні копії

- Копія - це каталог `backend/backups/backup-<мітка>/` з `data.json` (права `0600`) і папкою `uploads` із фото. Старі копії у вигляді одного `backup-*.json` також відновлюються, але без фото
- `data.json` містить bcrypt-хеші паролів, тому файл треба берегти і не передавати стороннім
- Завантажити копію на сервер можна кнопкою "Завантажити копію з комп'ютера" в панелі адміністратора або запитом `POST /api/admin/backups/upload` з вмістом `data.json` у тілі (приклад у `bruno-collection/Untitled Collection/Upload Backup.yml`). Така копія не містить фото
- Копії формату v2 (з полями `snake_case`) відновлюються, вони автоматично перетворюються на v3

## Обмеження

- Папка `products` підключається в контейнер `migrate` лише для читання
- У CSV немає залишків і штрихкодів: товар "in stock" отримує 25 шт., штрихкод дорівнює ID
- Порти 3306, 4000 і 8080 мають бути вільними, вони доступні лише з цього комп'ютера

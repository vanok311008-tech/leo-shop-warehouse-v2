# Запуск у Docker

Проєкт запускається лише через Docker: база даних, backend і frontend працюють у контейнерах

## Підготовка

Скопіюйте `.env.example` у `.env` у корені проєкту та заповніть `DB_PASSWORD`, `DB_ROOT_PASSWORD` і `JWT_SECRET` довільними рядками. Паролі мають складатися лише з літер і цифр, бо потрапляють в `DATABASE_URL`

## Запуск

```sh
docker compose up --build -d
```

- Frontend (nginx): `http://localhost:8080`
- API (backend): `http://localhost:4000`
- MySQL: `127.0.0.1:3306`

```sh
docker compose logs -f backend
docker compose down
```

`docker compose down -v` видаляє також базу даних, фото та бекапи

## Що відбувається під час старту

1. Піднімається MySQL 8.4, застосунок чекає, доки вона буде готова
2. `prisma migrate deploy` застосовує нові міграції з `backend/prisma/migrations`
3. `prisma migrate diff` виводить у лог розбіжності між базою та `schema.prisma`. Запуск він не зупиняє
4. `backend/import-products.js` вибирає з `products/products.csv` 100 товарів без дублікатів (за назвою, фото та `item_group_id`) і додає ті, яких ще немає. Демо-товари та решту товарів із CSV він прибирає з бази, крім тих, що є в накладних. Наявні товари не перезаписує
5. `server.js` створює демо-користувачів у порожній базі

## Доступ до бази з коду

Всі запити виконуються через Prisma Client. Вони лежать у `backend/src/infrastructure/repositories`

## Зміна схеми

1. Запустіть базу: `docker compose up -d db`
2. Впишіть `DATABASE_URL` у кореневий `.env` (приклад у `.env.example`). Потрібен користувач `root`, бо `migrate dev` створює тимчасову shadow-базу
3. Змініть `backend/prisma/schema.prisma`
4. У `backend` виконайте `bun install`, потім `bunx prisma migrate dev --name <опис>`

## Обмеження

- Папка `products` підключається в контейнер лише для читання
- У CSV немає залишків і штрихкодів: товар "in stock" отримує 25 шт., штрихкод дорівнює ID
- Порти 3306, 4000 і 8080 мають бути вільними, вони доступні лише з цього комп'ютера

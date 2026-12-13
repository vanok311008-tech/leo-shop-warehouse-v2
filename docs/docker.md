# Запуск у Docker

Проєкт запускається лише через Docker: база даних, backend, frontend і nginx працюють у контейнерах

## Підготовка

Скопіюйте `.env.example` у `.env` у корені проєкту та заповніть `DB_PASSWORD`, `DB_ROOT_PASSWORD` і `JWT_SECRET` довільними рядками. Значення з `$` або `#` беріть в одинарні лапки

## Запуск

```sh
docker compose up --build -d
```

- Застосунок (nginx): `http://localhost:8080`
- API: `http://localhost:8080/api`, напряму в backend - `http://localhost:4000/api`
- MySQL: `127.0.0.1:3306`

```sh
docker compose logs -f backend
docker compose logs migrate
docker compose down
```

`docker compose down -v` видаляє також базу даних, фото та бекапи

## Що відбувається під час старту

1. Піднімається MySQL 8.4
2. Коли база готова, одноразовий сервіс `migrate` виконує три кроки. Помилка на будь-якому зупиняє запуск:
   - `prisma migrate deploy` застосовує нові міграції з `backend/prisma/migrations`
   - `prisma migrate diff --exit-code` перевіряє, що база відповідає `schema.prisma`
   - `backend/import-products.js` вибирає з `products/products.csv` 100 товарів без дублікатів (за назвою, фото та `item_group_id`) і додає ті, яких ще немає. Демо-товари та решту товарів із CSV він прибирає з бази, крім тих, що є в накладних. Наявні товари не перезаписує
3. Після успішного `migrate` стартує `backend`, `server.js` створює демо-користувачів у порожній базі
4. `nginx` приймає запити на порту 8080

`backend` і `nginx` перезапускаються самі, зокрема після перезавантаження комп'ютера. Міграції при цьому не повторюються, вони виконуються під час `docker compose up`

## Nginx

Конфіг лежить у `nginx/default.conf` і підключається в контейнер без перезбирання образів:

- `/api/` та `/uploads/` йдуть у `backend`
- усе інше йде у `frontend`

Після зміни конфігу виконайте `docker compose restart nginx`

## Доступ до бази з коду

Всі запити виконуються через Prisma Client. Вони лежать у `backend/src/infrastructure/repositories`

## Зміна схеми

1. Запустіть базу: `docker compose up -d db`
2. Впишіть `DATABASE_URL` у кореневий `.env` (приклад у `.env.example`). Потрібен користувач `root`, бо `migrate dev` створює тимчасову shadow-базу
3. Змініть `backend/prisma/schema.prisma`
4. У `backend` виконайте `bun install`, потім `bunx prisma migrate dev --name <опис>`

## Обмеження

- Папка `products` підключається в контейнер `migrate` лише для читання
- У CSV немає залишків і штрихкодів: товар "in stock" отримує 25 шт., штрихкод дорівнює ID
- Порти 3306, 4000 і 8080 мають бути вільними, вони доступні лише з цього комп'ютера

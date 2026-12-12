# Пример: модуль пользователей

Страница загружает список и добавляет пользователя. Сервер возвращает массив по `GET /api/users` и созданного пользователя с идентификатором по `POST /api/users`. Запросы выполняются в браузере после монтирования. Это позволяет использовать относительный URL и один HTTP-клиент.

## Структура модуля

Создайте в `modules/UserManagement` файлы `types/user.types.ts`, `api/userApi.ts`, компонент и публичный вход `index.ts`. Для SvelteKit корень модулей находится в `src/lib`. Форма и список принадлежат одному экземпляру компонента.

## Типы

```ts
// modules/UserManagement/types/user.types.ts
export interface User {
  id: string
  name: string
  email: string
  role: 'admin' | 'user'
}

export interface CreateUserDto {
  name: string
  email: string
  role: 'admin' | 'user'
}
```

## HTTP API

```ts
// modules/UserManagement/api/userApi.ts
import type { User, CreateUserDto } from '../types/user.types'
export const userApi = {
  async getAll(): Promise<User[]> {
    const response = await fetch('/api/users')
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    return response.json()
  },

  async create(dto: CreateUserDto): Promise<User> {
    const response = await fetch('/api/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(dto),
    })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    return response.json()
  },
}
```

## Состояние списка

Форма отправляет имя и почту нового пользователя с ролью `user`. Дождитесь начальной загрузки, чтобы поздний ответ GET не затёр уже добавленного пользователя. Во время POST кнопка заблокирована. При ошибке оставьте введённые значения для повтора.

## Компоненты

<!-- @include components: ./_users/view -->

## Публичный API

Наружу достаточно экспортировать компонент. Страница не знает, где хранятся данные и как выполняется POST.

## Использование на странице

<!-- @include variants: ./_users/page -->

Проверьте три ответа сервера. При пустом списке форма доступна, после успешного POST появляется одна строка с новым именем, а при ошибке POST прежние строки остаются на месте.

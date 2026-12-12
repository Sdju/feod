# Переход на FEOD

Возьмём приложение на Vue, где список задач зависит от `components/TodoList.vue`
и `store/todos.js`. Цель переноса — дать странице один стабильный импорт
`@/modules/Todos`. Тогда смена хранилища затронет только Todos.

## С чего начать

1. Запишите исходный сценарий. Откройте список по прямой ссылке, создайте задачу, отметьте её выполненной и обновите страницу. Сохраните тест и результат сборки.
2. Найдите все места, которые читают или изменяют задачи. Учитывайте ленивые импорты маршрутов и тесты. Выберите одну страницу для первого переноса.
3. Определите временную границу. Если старый код выделен в каталог, опишите его [отдельным слоем legacy](/linting/migration#legacy-как-отдельный-слой). Если файлы перемешаны, начните с проверки новых каталогов и расширяйте область постепенно.

В примере алиас `@` ведёт в `src`. Сохраните действующие адреса страниц.
Перенос файлов, замену роутера и смену хранилища удобно проверять отдельно.
Порядок ниже можно менять. Если запуск приложения сложнее всего, начните
с одного модуля из шага 4.

## Пошаговый план миграции

### Шаг 1: Выделение App

Начните с выделения **app** для входной точки приложения. Соберите всё, что относится к запуску и настройке приложения:

- Роутер
- Конфигурации
- Интеграции с внешними сервисами
- Лейауты
- Точки входа (entry.ts, main.ts)

**До:**
<FileTree>
  <FileTreeNode name="src" type="folder">
    <FileTreeNode name="router" type="folder" />
    <FileTreeNode name="config" type="folder" />
    <FileTreeNode name="main.ts" type="file" />
    <FileTreeNode name="App.vue" type="file" />
  </FileTreeNode>
</FileTree>

**После:**
<FileTree>
  <FileTreeNode name="src" type="folder">
    <FileTreeNode name="app" type="folder">
      <FileTreeNode name="router" type="folder" />
      <FileTreeNode name="config" type="folder" />
      <FileTreeNode name="entry.ts" type="file" />
      <FileTreeNode name="App.vue" type="file" />
    </FileTreeNode>
  </FileTreeNode>
</FileTree>

### Шаг 2: Определение Pages

Определите и структурируйте **pages**. Соберите все страницы приложения и организуйте их по файловой структуре, соответствующей роутингу.

**До:**
<FileTree>
  <FileTreeNode name="src" type="folder">
    <FileTreeNode name="views" type="folder">
      <FileTreeNode name="Home.vue" type="file" />
      <FileTreeNode name="About.vue" type="file" />
      <FileTreeNode name="Login.vue" type="file" />
    </FileTreeNode>
  </FileTreeNode>
</FileTree>

**После:**
<FileTree>
  <FileTreeNode name="src" type="folder">
    <FileTreeNode name="pages" type="folder">
      <FileTreeNode name="home.vue" type="file" />
      <FileTreeNode name="about.vue" type="file" />
      <FileTreeNode name="login.vue" type="file" />
    </FileTreeNode>
  </FileTreeNode>
</FileTree>

### Шаг 3: Выделение Common

Выделите **common** для общих утилит и компонентов. Переместите всё, что используется в разных частях приложения и не привязано к конкретной бизнес-логике.

**До:**
<FileTree>
  <FileTreeNode name="src" type="folder">
    <FileTreeNode name="components" type="folder">
      <FileTreeNode name="Button.vue" type="file" />
      <FileTreeNode name="Input.vue" type="file" />
    </FileTreeNode>
    <FileTreeNode name="utils" type="folder">
      <FileTreeNode name="clamp.ts" type="file" />
      <FileTreeNode name="formatDate.ts" type="file" />
    </FileTreeNode>
  </FileTreeNode>
</FileTree>

**После:**
<FileTree>
  <FileTreeNode name="src" type="folder">
    <FileTreeNode name="common" type="folder">
      <FileTreeNode name="ui" type="folder">
        <FileTreeNode name="Button.vue" type="file" />
        <FileTreeNode name="Input.vue" type="file" />
      </FileTreeNode>
      <FileTreeNode name="utilities" type="folder">
        <FileTreeNode name="clamp.ts" type="file" />
        <FileTreeNode name="formatDate.ts" type="file" />
      </FileTreeNode>
    </FileTreeNode>
  </FileTreeNode>
</FileTree>

### Шаг 4: Постепенное выделение модулей

Перенесите список, форму, запросы и хранилище задач в `modules/Todos`.
Внутренние ссылки замените относительными путями. Не импортируйте собственный
`index.ts` из реализации, иначе легко получить цикл реэкспортов.

Если все потребители не помещаются в одно изменение, временно сохраните
старый путь к хранилищу. Этот вариант предполагает, что старому слою
разрешён импорт из modules.

```js
// src/store/todos.js — временная совместимость
export { useTodosStore } from '@/modules/Todos'
```

Новый модуль должен уже использовать свой локальный файл `./store/todos`.
Проверьте, что добавление через старую форму сразу отражается в новом
списке. Две копии состояния часто обнаруживаются именно здесь.
После переноса последнего потребителя удалите временный экспорт.

### Шаг 5: Создайте Global

Если приложению нужно расширение типов, например для Vue Router,
подключите декларацию через TypeScript. Для имени каталога `globals`
задайте `layerDirs.global: "globals"`. Если расширений нет, пропустите шаг.
[Пример объявления](/structure/global) показывает, как обойтись без импорта
из прикладного кода.

## Пример полной миграции

Рассмотрим пример миграции небольшого приложения для управления задачами (Todo App).

### Исходная структура

<FileTree>
  <FileTreeNode name="src" type="folder">
    <FileTreeNode name="components" type="folder">
      <FileTreeNode name="TodoList.vue" type="file" />
      <FileTreeNode name="TodoItem.vue" type="file" />
      <FileTreeNode name="TodoForm.vue" type="file" />
      <FileTreeNode name="Button.vue" type="file" />
      <FileTreeNode name="Input.vue" type="file" />
    </FileTreeNode>
    <FileTreeNode name="views" type="folder">
      <FileTreeNode name="Home.vue" type="file" />
      <FileTreeNode name="About.vue" type="file" />
    </FileTreeNode>
    <FileTreeNode name="store" type="folder">
      <FileTreeNode name="todos.js" type="file" />
    </FileTreeNode>
    <FileTreeNode name="router" type="folder">
      <FileTreeNode name="index.js" type="file" />
    </FileTreeNode>
    <FileTreeNode name="utils" type="folder">
      <FileTreeNode name="formatDate.ts" type="file" />
    </FileTreeNode>
    <FileTreeNode name="api" type="folder">
      <FileTreeNode name="todos.js" type="file" />
    </FileTreeNode>
    <FileTreeNode name="App.vue" type="file" />
    <FileTreeNode name="main.js" type="file" />
  </FileTreeNode>
</FileTree>

### Структура после миграции

<FileTree>
  <FileTreeNode name="src" type="folder">
    <FileTreeNode name="app" type="folder">
      <FileTreeNode name="router.ts" type="file" />
      <FileTreeNode name="entry.ts" type="file" />
      <FileTreeNode name="App.vue" type="file" />
    </FileTreeNode>
    <FileTreeNode name="pages" type="folder">
      <FileTreeNode name="home.vue" type="file" />
      <FileTreeNode name="about.vue" type="file" />
    </FileTreeNode>
    <FileTreeNode name="modules" type="folder">
      <FileTreeNode name="Todos" type="folder">
        <FileTreeNode name="components" type="folder">
          <FileTreeNode name="TodoList.vue" type="file" />
          <FileTreeNode name="TodoItem.vue" type="file" />
          <FileTreeNode name="TodoForm.vue" type="file" />
        </FileTreeNode>
        <FileTreeNode name="store" type="folder">
          <FileTreeNode name="todos.js" type="file" />
        </FileTreeNode>
        <FileTreeNode name="api" type="folder">
          <FileTreeNode name="todos.js" type="file" />
        </FileTreeNode>
        <FileTreeNode name="index.ts" type="file" bold />
      </FileTreeNode>
    </FileTreeNode>
    <FileTreeNode name="common" type="folder">
      <FileTreeNode name="ui" type="folder">
        <FileTreeNode name="Button.vue" type="file" />
        <FileTreeNode name="Input.vue" type="file" />
      </FileTreeNode>
      <FileTreeNode name="utilities" type="folder">
        <FileTreeNode name="formatDate.ts" type="file" />
      </FileTreeNode>
    </FileTreeNode>
  </FileTreeNode>
</FileTree>

Точка входа `main.js` перенесена в `app/entry.ts`; `index.html` подключает её через `<script type="module" src="/src/app/entry.ts">`.

### Детали миграции

#### 1. Создание модуля Todos

<!-- @include: ./_migration/todos-module-index--ts.md -->

#### 2. Обновление импортов

**До:**

<!-- @include: ./_migration/imports-before--vue.md -->

**После:**

<!-- @include: ./_migration/imports-after--vue.md -->

#### 3. Обновление роутера

**До:**

<!-- @include: ./_migration/router-before--ts.md -->

**После:**

<!-- @include: ./_migration/router-after--ts.md -->

## Как проверить каждый этап

| После изменения | Что проверить |
| --- | --- |
| Вход и роутер | Сборка и прямой вход по старому URL, переход назад |
| Компоненты Common | Кнопка работает и в форме задачи, и в другом контексте |
| Публичный API Todos | Страница работает через `@/modules/Todos`, прямой импорт внутреннего файла отклоняется |
| Перенос состояния | Создание, обновление и удаление отражаются во всех представлениях |
| Удаление совместимости | Поиск по старым путям пуст, все потребители включены в линт |

Если проверка сломалась, верните последний переключённый импорт на старый
путь и выясните, какого контракта не хватило. Большой `ignore` скроет
и обращения к внутренним файлам исключённой части.

## Типичные проблемы при миграции

### Циклические зависимости

Если Todos импортирует фильтры, а фильтры читают хранилище Todos,
соберите их на странице. Передайте в список выбранный статус. Проверьте
[граф импортов](/tools/analyzer) до и после. Другие варианты разобраны
в статье [о связях модулей](/articles/module-links).

### Слишком большие модули

**Проблема:** Модуль становится слишком большим и содержит несвязанную функциональность.

**Решение:** Разбейте модуль на подмодули или выделите отдельные модули.

### Неясность, куда поместить сущность

**Проблема:** Непонятно, относится ли сущность к common или к модулю.

**Решение:**
- Если сущность привязана к бизнес-логике → модуль
- Если сущность универсальна и не привязана к бизнесу → common

## Чеклист миграции

- [ ] Исходный сценарий проходит после каждого переноса.
- [ ] Сохранены адреса и загрузка страниц.
- [ ] Внешние потребители используют публичный вход Todos.
- [ ] Удалены временные реэкспорты и разрешения на legacy.
- [ ] Проверки охватывают перенесённые файлы, включая намеренное нарушение.
- [ ] Команда знает, где добавлять следующую операцию над задачами.

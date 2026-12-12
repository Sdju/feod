Добавьте `RouterLink` из `@angular/router` в `imports` компонента. Передайте сегменты отдельно.

```html
<a [routerLink]="['/catalog', 42]">Товар 42</a>
```

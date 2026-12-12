```ts
// Счётчик одного экземпляра
export class Counter {
  count = 0
  increment() {
    this.count++
  }
  get doubled() { return this.count * 2 }
}
```

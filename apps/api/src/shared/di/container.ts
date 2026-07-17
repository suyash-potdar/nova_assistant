export class Container {
  private instances = new Map<string, any>();
  private factories = new Map<string, (c: Container) => any>();

  register<T>(name: string, instance: T): void {
    this.instances.set(name, instance);
  }

  registerFactory<T>(name: string, factory: (c: Container) => T): void {
    this.factories.set(name, factory);
  }

  resolve<T>(name: string): T {
    if (this.instances.has(name)) {
      return this.instances.get(name);
    }
    if (this.factories.has(name)) {
      const factory = this.factories.get(name)!;
      const instance = factory(this);
      this.instances.set(name, instance);
      return instance;
    }
    throw new Error(`Dependency not registered: ${name}`);
  }

  reset(): void {
    this.instances.clear();
    this.factories.clear();
  }
}

export const container = new Container();
export default container;

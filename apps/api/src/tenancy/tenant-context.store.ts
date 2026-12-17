import { AsyncLocalStorage } from 'async_hooks';

export interface TenantRequestContext {
  tenantId: string | null;
  tenantSlug?: string | null;
  bypassRls: boolean;
}

class TenantContextStoreImpl {
  private readonly storage = new AsyncLocalStorage<TenantRequestContext>();

  run<T>(context: TenantRequestContext, fn: () => T): T {
    return this.storage.run(context, fn);
  }

  get(): TenantRequestContext | undefined {
    return this.storage.getStore();
  }

  setTenantId(tenantId: string | null, bypassRls = false): void {
    const store = this.storage.getStore();
    if (store) {
      store.tenantId = tenantId;
      store.bypassRls = bypassRls;
    }
  }
}

export const TenantContextStore = new TenantContextStoreImpl();


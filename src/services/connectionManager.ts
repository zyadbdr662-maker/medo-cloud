class ConnectionManager {
  private online: boolean = navigator.onLine;
  private listeners: ((isOnline: boolean) => void)[] = [];
  private syncTimer: any = null;

  constructor() {
    window.addEventListener('online', () => {
      this.online = true;
      this.notifyListeners();
      // Wait 3 seconds then dispatch sync-needed
      if (this.syncTimer) clearTimeout(this.syncTimer);
      this.syncTimer = setTimeout(() => {
        window.dispatchEvent(new CustomEvent('sync-needed'));
      }, 3000);
    });

    window.addEventListener('offline', () => {
      this.online = false;
      this.notifyListeners();
    });
  }

  public isOnline(): boolean {
    return this.online;
  }

  public subscribe(listener: (isOnline: boolean) => void) {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter(l => l !== listener);
    };
  }

  private notifyListeners() {
    this.listeners.forEach(l => l(this.online));
  }
}

export const connectionManager = new ConnectionManager();

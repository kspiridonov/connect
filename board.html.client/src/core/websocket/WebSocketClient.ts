import type WebSocketClientListener from "./WebSocketClientListener";

export default class WebSocketClient {
    ws?: WebSocket;
    listeners: Array<WebSocketClientListener> = new Array<WebSocketClientListener>();
    firstTime: boolean = true;
    uri: string;
    opened: boolean = false;
    constructor(uri: string) {
        this.uri = uri;
        this.connect(uri);
    }
    public addListener(listener: WebSocketClientListener) {
        this.removeListener(listener);
        this.listeners.push(listener);
    }
    public removeListener(listener: WebSocketClientListener) {
        let indexForDelete = -1;
        for (var i = 0; i < this.listeners.length; i++) {
            if (this.listeners[i] === listener) {
                indexForDelete = i;
                break;
            }
        }
        if (indexForDelete != -1) {
            this.listeners.splice(indexForDelete, 1);
        }
    }
    public sendMessage(message: string): boolean {
        if (this.opened) {
            //console.trace(`Send message: ${message}`);
            this.ws?.send(message);
            return true;
        } else {
            console.warn(`Try to send message when connection is closed. Message: ${message}`);
            return false;
        }
    }
    public close() {
        this.listeners = [];
        if (this.ws) {
            this.ws.onopen = () => { };
            this.ws.onclose = () => { };
            this.ws.onerror = () => { };
            this.ws.close();
        }
    }
    private connect(uri: string) {
        console.debug(`Try to connect to ${uri}`);
        this.ws = new WebSocket(uri);
        this.ws.onopen = () => {
            console.debug(`Ws opened: ${uri}`);
            this.opened = true;
            if (this.firstTime) {
                this.fireWsOpened();
            } else {
                this.fireWsReOpened();
            }
            this.firstTime = false;
        };
        this.ws.onmessage = (ev: MessageEvent) => {
            this.fireWsMessage(ev.data);
        }
        this.ws.onclose = (ev: CloseEvent) => {
            this.opened = false;
            this.fireWsClosed();
            setTimeout(() => {
                this.connect(this.uri);
            }, 10000);
        }
        this.ws.onerror = (ev: any) => {
            this.fireWsError(ev);
            if (!this.opened) {
                this.closeWs();
                setTimeout(() => {
                    this.connect(this.uri);
                }, 10000);
            }
        }
    }
    private fireWsOpened() {
        for (var listener of this.listeners) {
            listener.wsOpened();
        }
    }
    private fireWsReOpened() {
        for (var listener of this.listeners) {
            listener.wsReOpened();
        }
    }
    private fireWsMessage(message: any) {
        for (var listener of this.listeners) {
            listener.wsMessage(message);
        }
    }
    private fireWsClosed() {
        for (var listener of this.listeners) {
            listener.wsClosed();
        }
    }
    private fireWsError(error: any) {
        for (var listener of this.listeners) {
            listener.wsError(error);
        }
    }
    private closeWs() {
        if (this.ws) {
            this.ws.onopen = null;
            this.ws.onerror = null;
            this.ws.onmessage = null;
            this.ws.onclose = null;
            this.ws.close();
        }

    }
}

export default interface WebSocketClientListener {
    wsOpened(): void;
    wsReOpened(): void;
    wsClosed(): void;
    wsMessage(message: any): void;
    wsError(error: any): void;
}
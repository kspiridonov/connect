import _settings from './settings.json'
export default class Settings {
    static getMode(): string {
        return (_settings as any).mode;
    }
    static getCanvasId(): string {
        return (_settings as any).canvasId ?? "canvas-id";
    }

    static getBoardWidth(): number {
        return (_settings as any).boardWidth ?? 3000;
    }

    static getBoardHeight(): number {
        return (_settings as any).boardHeight ?? 3000;
    }
}
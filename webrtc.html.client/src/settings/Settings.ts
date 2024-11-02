import _settings from './settings.json'
export default class Settings {
    static getMode(): string {
        return (_settings as any).mode;
    }
    static getVideoServiceRestartTimeout() {
        let videoServiceRestartTimeout = (_settings as any).videoServiceRestartTimeout
        return videoServiceRestartTimeout ? videoServiceRestartTimeout : 5000;
    }
}
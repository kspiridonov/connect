import Settings from "@/settings/Settings";
import { format } from "date-fns";
export interface _Console extends Console {
    _levels: any,
    _globalLevel: string
    _isNeedToSkip(level: string): any
    isLevelEnabled(level: string): any
    isTraceEnabled(): any
    isDebugEnabled(): any
    _getLogCaller(): any
    _currentDatetimeToString(): any
    _log(msg: string, type?: any): any
    _escape(str: string): any
    setTraceLevel(): any
    setDebugLevel(): any
    setInfoLevel(): any
    setErrorLevel(): any
    Console: any
}
export default class LogServices {
    static init(origConsole: any) {
        var _console: _Console = {
            Console: origConsole,
            _levels: ["*", "TRACE", "DEBUG", "INFO", "LOG", "WARN", "ERR"],
            _globalLevel: Settings.getMode(),
            _isNeedToSkip: function (level: string) {
                level = level.trim().toUpperCase();
                return this._levels.indexOf(level) < this._levels.indexOf(this._globalLevel);
            },
            isLevelEnabled: function (level: string) {
                return !this._isNeedToSkip(level);
            },
            isTraceEnabled: function () {
                return this.isLevelEnabled("TRACE");
            },
            isDebugEnabled: function () {
                return this.isLevelEnabled("DEBUG");
            },
            _getLogCaller: function () {
                try {
                    throw new Error();
                } catch (e: any) {
                    var stack = e.stack.split('\n');
                    var caller = "";
                    var index = 2;
                    if (stack[0] && (stack[0] == "Error" || stack[0] == "Error: ")) {
                        index = 3;
                    }
                    if (stack[index]) {
                        caller = stack[index].split("/");
                        caller = caller[caller.length - 1];
                    }
                    caller = caller.replace(/\?t=[0-9]+/,"")
                    if (caller && caller.length > 25) {
                        caller = "..." + caller.substring(caller.length - 26, caller.length - 1);
                    }
                    return caller;
                }

            },
            _currentDatetimeToString: function () {
                var now = Date.now();
                return format(new Date(now),'hh:mm:ss.SSS') + " " + now;

            },
            trace: function (obj: any) {
                if (!this._isNeedToSkip("trace")) {
                    var msg: string = this._currentDatetimeToString() + " [tr][" + this._getLogCaller() + "] " + obj;
                    this._log(msg);
                }
            },
            debug: function (obj: any, color?: any) {
                if (!this._isNeedToSkip("debug")) {
                    var msg = this._currentDatetimeToString() + " [dbg][" + this._getLogCaller() + "] " + obj;
                    if (color) {
                        this._log(msg, color);
                    } else {
                        this._log(msg);
                    }
                }
            },
            info: function (obj: any) {
                if (!this._isNeedToSkip("info")) {
                    var msg = this._currentDatetimeToString() + " [inf][" + this._getLogCaller() + "] " + obj;
                    this._log(msg);
                }
            },
            log: function (obj: any) {
                if (!this._isNeedToSkip("log")) {
                    var msg = this._currentDatetimeToString() + " [log][" + this._getLogCaller() + "] " + obj;
                    this._log(msg);
                }
            },
            warn: function (obj: any) {
                if (!this._isNeedToSkip("warn")) {
                    var msg = this._currentDatetimeToString() + " [wrn][" + this._getLogCaller() + "] " + obj
                    this._log(msg, "warn");
                }
            },
            error: function (obj: any, err: any) {

                if (!this._isNeedToSkip("err")) {
                    if (obj instanceof Object) {
                        try {
                            obj = JSON.stringify(obj);
                        } catch (e) {
                            origConsole.error(e);
                        }
                    }
                    var msg = this._currentDatetimeToString() + " [error][" + this._getLogCaller() + "] " + obj + (err ? ((err.message ? (", " + err.message) : "") + ", stack:" + err.stack) : "");
                    this._log(msg, "error");
                }
            },
            _log: function (msg: string, type?: any) {

                msg = this._escape(msg);
                if (type && type == "warn") {
                    origConsole.warn && origConsole.warn.apply(origConsole, [arguments[0]]);
                } else if (type && type == "green") {
                    origConsole.log && origConsole.log.apply(origConsole, [arguments[0]]);
                } else if (type && type == "blue") {
                    origConsole.log && origConsole.log.apply(origConsole, [arguments[0]]);
                } else if (type && type == "yellow") {
                    origConsole.log && origConsole.log.apply(origConsole, [arguments[0]]);
                } else if (type && type == "error") {
                    origConsole.error && origConsole.error.apply(origConsole, [arguments[0]]);
                } else {
                    origConsole.log && origConsole.log.apply(origConsole, [arguments[0]]);
                }

            },
            _escape: function (str: string) {
                if (str.indexOf("<") >= 0) {
                    str = str.replace(/&/g, "&amp;");
                    str = str.replace(/>/g, "&gt;");
                    str = str.replace(/</g, "&lt;");
                    str = str.replace(/"/g, "&quot;");
                    str = str.replace(/'/g, "&#039;");
                }
                return str;
            },
            setTraceLevel: function () {
                this._globalLevel = "TRACE";
            },
            setDebugLevel: function () {
                this._globalLevel = "DEBUG";
            },
            setInfoLevel: function () {
                this._globalLevel = "INFO";
            },
            setErrorLevel: function () {
                this._globalLevel = "ERR";
            },

            assert: function (value: any, message?: string, ...optionalParams: any[]): void { },
            clear: function (): void { },
            count: function (label?: string): void { },
            countReset: function (label?: string): void { },
            dir: function (obj: any): void { },
            dirxml(...data: any[]): void { },
            group(...label: any[]): void { },
            groupCollapsed(...label: any[]): void { },
            groupEnd(): void { },
            table(tabularData: any, properties?: ReadonlyArray<string>): void { },
            time(label?: string): void { },
            timeEnd(label?: string): void { },
            timeLog(label?: string, ...data: any[]): void { },
            timeStamp(label?: string): void { }
        };
        console = _console
    }
}